import type { CommuteDay, DailyCost, FarePolicy, MetroPass, OptimizedPlan, PaymentChannel, TicketPlan } from '../types'
import { ordinaryRideCharge, simulateNormalFare } from './normalFare'
import { createPassTicket, expirePass } from './passSimulation'
import { addLocalDays } from '../utils/date'

type Target = 'cost' | 'average' | 'waste'
type Mode = 'flexible' | 'one-ticket'
interface Step {
  previous: Step | null
  charge: number | null
  discounted: boolean
  purchase?: MetroPass
}
interface State {
  cost: number
  balance: number
  remaining: number
  validThrough: number
  mustUseBeforeBreak: boolean
  expiredRides: number
  purchases: number
  step: Step | null
}

function isBetter(a: State, b: State, target: Target, final = false) {
  const wasteDifference = a.expiredRides - b.expiredRides + (final ? a.remaining - b.remaining : 0)
  const costDifference = a.cost - b.cost
  const ranking = target === 'waste' ? wasteDifference || costDifference : costDifference || wasteDifference
  return (ranking || a.purchases - b.purchases) < 0
}

/** A feasible upper bound from fully used tickets followed by ordinary fares. */
function costLimit(days: CommuteDay[], fareCents: number, channel: PaymentChannel, policy: FarePolicy,
  passes: MetroPass[], baseline: number) {
  const rides = days.flatMap((day, index) => Array<number>(day.rides).fill(index))
  let limit = baseline
  for (const pass of passes) {
    const ordinary = days.map((day) => ({ ...day, rides: 0 }))
    let ticketCost = 0
    for (let ride = 0; ride < rides.length;) {
      const day = rides[ride]
      const last = rides[ride + pass.rides - 1]
      if (last !== undefined && days[last].date <= addLocalDays(days[day].date, pass.validityDays - 1)) {
        ticketCost += pass.priceCents
        ride += pass.rides
      } else {
        ordinary[day].rides += 1
        ride += 1
      }
    }
    limit = Math.min(limit, ticketCost + simulateNormalFare(ordinary, fareCents, channel, policy).totalCents)
  }
  return limit
}

/**
 * Exact dynamic programming over rides in chronological order. Each live state stores
 * only future-relevant balances, available ticket rides and a decision backpointer.
 * For R rides, S maximum live states and P passes, the search takes O(R × S × (P+1))
 * time, with O(S) live states and up to O(R × S) linked decisions for reconstruction.
 */
export function optimizeCommute(
  days: CommuteDay[], fareCents: number, channel: PaymentChannel, policy: FarePolicy,
  passes: MetroPass[], target: Target = 'cost', mode: Mode = 'flexible',
  noRideBreakDates: ReadonlySet<string> = new Set(),
): OptimizedPlan {
  const oneTicket = mode === 'one-ticket'
  const baseline = simulateNormalFare(days, fareCents, channel, policy)
  const monthlyRides = new Map<string, number>()
  const ridesThrough: number[] = []
  let scheduledRides = 0
  for (const day of days) {
    ridesThrough.push(scheduledRides += day.rides)
    const month = day.date.slice(0, 7)
    monthlyRides.set(month, (monthlyRides.get(month) ?? 0) + day.rides)
  }
  const thresholdRides = Math.ceil(policy.thresholdCents / fareCents)
  // Each channel has one digit in the encoded balance. At constant fare, ride counts
  // suffice, and all counts at or above the discount threshold are interchangeable.
  const radix = Math.min(thresholdRides, Math.max(0, ...monthlyRides.values())) + 1
  const remainingRadix = 1 + Math.max(0, ...passes.map((pass) => pass.rides))
  const breakDates = [...noRideBreakDates].sort()
  const breakRadix = breakDates.length ? 2 : 1
  const purchaseRadix = oneTicket ? 2 : 1
  const ticketRadix = remainingRadix * (days.length + 1) * breakRadix * purchaseRadix
  const canUseNumericKey = Number.isSafeInteger(radix ** 3 * ticketRadix)
  let states = [{ cost: 0, balance: 0, remaining: 0, validThrough: -1, mustUseBeforeBreak: false, expiredRides: 0, purchases: 0, step: null }] as State[]
  let month = ''
  let monthChannels: PaymentChannel[] = []
  const ordinaryDiscount = ordinaryRideCharge(fareCents, policy.thresholdCents, policy)
  const upperBound = oneTicket ? Infinity : breakDates.length ? baseline.totalCents
    : costLimit(days, fareCents, channel, policy, passes, baseline.totalCents)
  // Relax expiry and give every ordinary ride the maximum discount for a lower bound.
  const lowerBound = [0]
  for (let rides = 1; rides <= baseline.rides; rides += 1) {
    let cost = Math.min(fareCents, ordinaryDiscount) + lowerBound[rides - 1]
    for (const pass of passes) cost = Math.min(cost, pass.priceCents + lowerBound[Math.max(0, rides - pass.rides)])
    lowerBound.push(cost)
  }
  let ridesAhead = baseline.rides
  let nextBreak = 0
  for (const [dayIndex, day] of days.entries()) {
    if (!day.rides) continue
    const currentMonth = day.date.slice(0, 7)
    const resetBalance = currentMonth !== month
    if (resetBalance) {
      month = currentMonth
      monthChannels = []
    }
    const payWith = day.paymentChannel ?? channel
    if (!monthChannels.includes(payWith)) monthChannels.push(payWith)
    const channelUnit = radix ** monthChannels.indexOf(payWith)
    while (nextBreak < breakDates.length && breakDates[nextBreak] <= day.date) nextBreak += 1
    const options = passes.map((pass) => {
      const expiry = addLocalDays(day.date, pass.validityDays - 1)
      let validThrough = dayIndex
      const breakDate = breakDates[nextBreak]
      const mustUseBeforeBreak = breakDate !== undefined && breakDate <= expiry
      while (validThrough + 1 < days.length && days[validThrough + 1].date <= expiry &&
          (!mustUseBeforeBreak || days[validThrough + 1].date < breakDate)) validThrough += 1
      const rides = ridesThrough[validThrough] - (ridesThrough[dayIndex - 1] ?? 0)
      return { pass, validThrough, mustUseBeforeBreak, rides }
    })
    for (let ride = 0; ride < day.rides; ride += 1) {
      ridesAhead -= 1
      const next = new Map<number | string, State>()
      const processedRides = baseline.rides - ridesAhead
      const offer = (cost: number, balance: number, remaining: number, validThrough: number, mustUseBeforeBreak: boolean,
        expiredRides: number, purchases: number, previous: Step | null, charge: number | null, discounted: boolean, purchase?: MetroPass) => {
        // Ordinary-only is a zero-waste plan. The upper bound also uses only fully used tickets.
        if (!oneTicket && ((target === 'waste' && expiredRides > 0) || cost + lowerBound[Math.max(0, ridesAhead - remaining)] > upperBound)) return
        // Reject any path that can no longer use all remaining rides before the break.
        if (mustUseBeforeBreak && remaining > ridesThrough[validThrough] - processedRides) return
        const ticketState = ((validThrough + 1) * remainingRadix + remaining) * breakRadix + Number(mustUseBeforeBreak)
        const ticketKey = ticketState * purchaseRadix + (oneTicket ? purchases : 0)
        const key = canUseNumericKey ? balance * ticketRadix + ticketKey : `${balance}|${ticketKey}`
        const existing = next.get(key)
        if (existing) {
          const preferred = target === 'waste' ? expiredRides - existing.expiredRides || cost - existing.cost
            : cost - existing.cost || expiredRides - existing.expiredRides
          if ((preferred || purchases - existing.purchases) >= 0) return
        }
        next.set(key, { cost, balance, remaining, validThrough, mustUseBeforeBreak, expiredRides, purchases, step: { previous, charge, discounted, purchase } })
      }
      for (const previous of states) {
        const { cost, step, purchases } = previous
        const balance = resetBalance && ride === 0 ? 0 : previous.balance
        const expired = previous.validThrough < dayIndex
        const remaining = expired ? 0 : previous.remaining
        const validThrough = expired ? -1 : previous.validThrough
        const unused = previous.expiredRides + (expired ? previous.remaining : 0)
        const count = Math.floor(balance / channelUnit) % radix
        const discounted = count >= thresholdRides
        const charge = discounted ? ordinaryDiscount : fareCents
        const afterPayment = count < radix - 1 ? balance + channelUnit : balance
        const mustUseBeforeBreak = !expired && previous.mustUseBeforeBreak
        offer(cost + charge, afterPayment, remaining, validThrough, mustUseBeforeBreak, unused, purchases, step, charge, discounted)
        if (remaining) {
          offer(cost, balance, remaining - 1, remaining === 1 ? -1 : validThrough, remaining > 1 && mustUseBeforeBreak, unused, purchases, step, null, false)
        } else if (!oneTicket || !purchases) {
          for (const option of options) {
            const { pass } = option
            const usable = Math.min(pass.rides, option.rides - ride)
            if (option.mustUseBeforeBreak && usable < pass.rides) continue
            // Base fares bound the benefit from above. Paying normally can only increase later discounts.
            if (!oneTicket && (usable * fareCents <= pass.priceCents || (target === 'waste' && usable < pass.rides))) continue
            offer(cost + pass.priceCents, balance, pass.rides - 1, pass.rides === 1 ? -1 : option.validThrough,
              pass.rides > 1 && option.mustUseBeforeBreak, unused, purchases + 1, step, null, false, pass)
          }
        }
      }
      states = [...next.values()]
    }
  }

  const eligible = oneTicket && states.some((state) => state.purchases) ? states.filter((state) => state.purchases) : states
  const winner = eligible.reduce((best, state) => isBetter(state, best, target, true) ? state : best)
  return buildPlan(days, winner, baseline.totalCents)
}

function buildPlan(days: CommuteDay[], winner: State, normalCents: number): OptimizedPlan {
  const steps: Step[] = []
  for (let step = winner.step; step; step = step.previous) steps.push(step)
  const tickets: TicketPlan[] = []
  const discountedPerDay: number[] = []
  const dailyCosts = days.map((day): DailyCost => {
    const row: DailyCost = { date: day.date, rides: day.rides, ticketRides: 0, ordinaryRides: 0, totalCents: 0, ticketCents: 0, ordinaryCents: 0, rideFaresCents: [] }
    let discountedRides = 0
    for (let ride = 0; ride < day.rides; ride += 1) {
      const step = steps.pop()!
      if (step.purchase) {
        tickets.push(createPassTicket(step.purchase, day.date))
        row.ticketCents += step.purchase.priceCents
      }
      row.rideFaresCents.push(step.charge ?? 0)
      if (step.charge === null) {
        row.ticketRides += 1
        const ticket = tickets[tickets.length - 1]
        ticket.ridesUsed += 1
        ticket.remainingRides -= 1
        ticket.usedByDate[day.date] = (ticket.usedByDate[day.date] ?? 0) + 1
      } else {
        row.ordinaryRides += 1
        row.ordinaryCents += step.charge
        if (step.discounted) discountedRides += 1
      }
    }
    row.totalCents = row.ticketCents + row.ordinaryCents
    discountedPerDay.push(discountedRides)
    return row
  })
  // Valid through the last date. An unused ride expires only after the expiry date.
  const endDate = days[days.length - 1]?.date ?? ''
  const settledTickets = tickets.map((ticket) => expirePass(ticket, endDate))
  const expiredRides = settledTickets.reduce((sum, ticket) => sum + ticket.expiredRides, 0)
  const remainingRides = settledTickets.reduce((sum, ticket) => sum + ticket.remainingRides, 0)
  const ticketRidesUsed = tickets.reduce((sum, ticket) => sum + ticket.ridesUsed, 0)
  const rides = days.reduce((sum, day) => sum + day.rides, 0)
  return {
    totalCents: winner.cost, normalCents, rides, ticketRidesUsed, ordinaryRides: rides - ticketRidesUsed,
    ticketSpendCents: tickets.reduce((sum, ticket) => sum + ticket.priceCents, 0),
    expiredRides, remainingRides, tickets: settledTickets, dailyCosts, approximate: false,
    explanation: tickets.length ? [`${tickets.length} 张计次票覆盖 ${ticketRidesUsed} 次乘车，其余 ${rides - ticketRidesUsed} 次按普通乘车计费。`] : ['整个周期按普通乘车计费。'],
    days: dailyCosts.map((row, i) => ({ date: row.date, rides: row.rides, rideFaresCents: row.rideFaresCents, totalCents: row.totalCents, discountedRides: discountedPerDay[i] })),
  }
}
