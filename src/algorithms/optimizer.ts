import type { CommuteDay, DailyCost, FarePolicy, MetroPass, OptimizedPlan, PaymentChannel, TicketPlan } from '../types'
import { simulateNormalFare } from './normalFare'
import { createPassTicket } from './passSimulation'
interface State { cost: number; monthGross: number; monthKey: string; activeId: string | null; remaining: number; expires: string; expiredSoFar: number; tickets: TicketPlan[]; rows: DailyCost[] }
function discount(fare: number, policy: FarePolicy): number {
  const value = fare * policy.discountBasisPoints / 10000
  return policy.rounding === 'ceil' ? Math.ceil(value) : policy.rounding === 'round' ? Math.round(value) : Math.floor(value)
}
function keyOf(state: State, monthKey: string, gross: number): string { return [monthKey, gross, state.activeId ?? '-', state.remaining, state.expires, state.expiredSoFar].join('|') }
/** Exact ride-by-ride dynamic programming. Future-equivalent fare and ticket states merge. */
export function optimizeCommute(days: CommuteDay[], fareCents: number, channel: PaymentChannel, policy: FarePolicy, passes: MetroPass[], target: 'cost' | 'average' | 'waste' = 'cost'): OptimizedPlan {
  const baseline = simulateNormalFare(days, fareCents, channel, policy)
  let states: State[] = [{ cost: 0, monthGross: 0, monthKey: '', activeId: null, remaining: 0, expires: '', expiredSoFar: 0, tickets: [], rows: days.map((day) => ({ date: day.date, rides: day.rides, ticketRides: 0, ordinaryRides: 0, totalCents: 0, ticketCents: 0, ordinaryCents: 0, rideFaresCents: [] })) }]
  days.forEach((day, dayIndex) => {
    const monthKey = day.date.slice(0, 7) + ':' + (day.paymentChannel ?? channel)
    for (let rideIndex = 0; rideIndex < day.rides; rideIndex += 1) {
      const next = new Map<string, State>()
      const offer = (candidate: State, gross: number) => { const key = keyOf(candidate, monthKey, gross); const old = next.get(key); if (!old || candidate.cost < old.cost) next.set(key, candidate) }
      for (const original of states) {
        let state = original; const gross = state.monthKey === monthKey ? state.monthGross : 0
        if (state.activeId && state.expires < day.date) {
          const ticket = state.tickets[state.tickets.length - 1]
          state = { ...state, activeId: null, remaining: 0, expires: '', expiredSoFar: state.expiredSoFar + state.remaining, tickets: [...state.tickets.slice(0, -1), { ...ticket, expiredRides: ticket.expiredRides + state.remaining, remainingRides: 0 }] }
        }
        const normalCharge = gross >= policy.thresholdCents ? discount(fareCents, policy) : fareCents
        const normalRows = [...state.rows]; const normalRow = normalRows[dayIndex]
        normalRows[dayIndex] = { ...normalRow, ordinaryRides: normalRow.ordinaryRides + 1, ordinaryCents: normalRow.ordinaryCents + normalCharge, totalCents: normalRow.totalCents + normalCharge, rideFaresCents: [...normalRow.rideFaresCents, normalCharge] }
        offer({ ...state, cost: state.cost + normalCharge, monthKey, monthGross: gross + fareCents, rows: normalRows }, gross + fareCents)
        if (state.activeId && state.remaining > 0) {
          const tickets = state.tickets.map((ticket, index) => index === state.tickets.length - 1 ? { ...ticket, ridesUsed: ticket.ridesUsed + 1, remainingRides: ticket.remainingRides - 1, usedByDate: { ...ticket.usedByDate, [day.date]: (ticket.usedByDate[day.date] ?? 0) + 1 } } : ticket)
          const rows = [...state.rows]; rows[dayIndex] = { ...rows[dayIndex], ticketRides: rows[dayIndex].ticketRides + 1, rideFaresCents: [...rows[dayIndex].rideFaresCents, 0] }
          offer({ ...state, monthKey, monthGross: gross, remaining: state.remaining - 1, activeId: state.remaining === 1 ? null : state.activeId, expires: state.remaining === 1 ? '' : state.expires, tickets, rows }, gross)
        } else {
          for (const pass of passes) {
            const ticket = createPassTicket(pass, day.date)
            ticket.ridesUsed = 1; ticket.remainingRides -= 1; ticket.usedByDate[day.date] = 1
            const rows = [...state.rows]; rows[dayIndex] = { ...rows[dayIndex], ticketRides: rows[dayIndex].ticketRides + 1, ticketCents: rows[dayIndex].ticketCents + pass.priceCents, totalCents: rows[dayIndex].totalCents + pass.priceCents, rideFaresCents: [...rows[dayIndex].rideFaresCents, 0] }
            offer({ ...state, cost: state.cost + pass.priceCents, monthKey, monthGross: gross, activeId: ticket.remainingRides ? pass.id : null, remaining: ticket.remainingRides, expires: ticket.remainingRides ? ticket.expiryDate : '', tickets: [...state.tickets, ticket], rows }, gross)
          }
        }
      }
      states = [...next.values()]
    }
    if (!day.rides) states = states.map((state) => state.monthKey === monthKey ? state : { ...state, monthKey, monthGross: 0 })
  })
  const endDate = days.length ? days[days.length - 1].date : ''
  const completed = states.map((state) => ({ ...state, tickets: state.tickets.map((ticket) => ticket.expiryDate < endDate && ticket.remainingRides > 0 ? { ...ticket, expiredRides: ticket.expiredRides + ticket.remainingRides, remainingRides: 0 } : ticket) }))
  const wasteCount = (state: State) => state.tickets.reduce((sum, ticket) => sum + ticket.expiredRides + ticket.remainingRides, 0)
  const winner = completed.reduce((best, state) => {
    if (target === 'waste' && wasteCount(state) !== wasteCount(best)) return wasteCount(state) < wasteCount(best) ? state : best
    return state.cost < best.cost ? state : best
  })
  const tickets = winner.tickets; const ordinaryRides = winner.rows.reduce((sum, row) => sum + row.ordinaryRides, 0); const ticketRidesUsed = winner.rows.reduce((sum, row) => sum + row.ticketRides, 0)
  const expiredRides = tickets.reduce((sum, ticket) => sum + ticket.expiredRides, 0); const remainingRides = tickets.reduce((sum, ticket) => sum + ticket.remainingRides, 0)
  const ticketSpendCents = tickets.reduce((sum, ticket) => sum + ticket.priceCents, 0)
  const explanation = tickets.length ? [
    '计算周期内启用' + tickets.length + '张计次票，共覆盖' + ticketRidesUsed + '次乘车。',
    ordinaryRides ? '另有' + ordinaryRides + '次使用普通乘车，按自然月及支付渠道计算优惠。' : '普通乘车优惠未影响该方案，因为所有乘车均由计次票覆盖。',
    expiredRides ? expiredRides + '次票额在有效期内未使用并作废，票款仍计入现金支出。' : remainingRides ? '周期结束时仍有' + remainingRides + '次有效票额，票款已计入本周期支出。' : '计次票票额均已使用。',
  ] : ['当前周期全部采用普通乘车，未购买计次票。']
  return { totalCents: winner.cost, normalCents: baseline.totalCents, ticketSpendCents, ticketRidesUsed, ordinaryRides, expiredRides, remainingRides, tickets, dailyCosts: winner.rows, days: winner.rows.map((row) => ({ date: row.date, rides: row.rides, rideFaresCents: row.rideFaresCents, totalCents: row.totalCents, discountedRides: row.rideFaresCents.filter((amount) => amount > 0 && amount < fareCents).length })), rides: baseline.rides, explanation, approximate: false }
}
