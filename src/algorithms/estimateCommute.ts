import type { AppSettings, CommuteDay, MetroPass, OptimizedPlan, TicketPlan } from '../types'
import { farePolicy } from '../data/farePolicy'
import { metroPasses } from '../data/passConfig'
import { addLocalDays } from '../utils/date'
import { optimizeCommute } from './optimizer'

export interface EstimateInput {
  days: CommuteDay[]
  fareCents: number
  channel: AppSettings['paymentChannel']
  target: AppSettings['target']
}
interface RideBreak {
  name: string
  from: string
  to: string
  days: number
}
export interface CommuteEstimate {
  plan: OptimizedPlan
  scenarios: { pass: MetroPass; plan: OptimizedPlan }[]
  holidayAdvice: { breaks: RideBreak[]; idleDays: number; alternative?: OptimizedPlan }
}

function getBreaks(days: CommuteDay[]) {
  const breaks: RideBreak[] = []
  const dates = new Set<string>()
  for (const day of days) {
    const markedBreak = day.status === 'holiday' || (day.isManual && ['rest', 'leave', 'travel'].includes(day.status))
    if (day.rides || !markedBreak) continue
    const name = day.status === 'holiday' ? day.holidayName ?? day.label : day.label
    dates.add(day.date)
    const last = breaks[breaks.length - 1]
    if (last?.name === name && day.date === addLocalDays(last.to, 1)) {
      last.to = day.date
      last.days += 1
    } else {
      breaks.push({ name, from: day.date, to: day.date, days: 1 })
    }
  }
  return { breaks, dates }
}

function hasUnusedRidesOn(ticket: TicketPlan, date: string) {
  if (date < ticket.activationDate || date > ticket.expiryDate) return false
  if (ticket.ridesUsed < ticket.rides) return true
  // An exhausted ticket has unused rides only before its final ride.
  return Object.keys(ticket.usedByDate).some((usedOn) => usedOn > date)
}

export function estimateCommute({ days, fareCents, channel, target }: EstimateInput): CommuteEstimate {
  let plan = optimizeCommute(days, fareCents, channel, farePolicy, metroPasses, target)
  const { breaks, dates } = getBreaks(days)
  let idleDays = [...dates].filter((date) => plan.tickets.some((ticket) => hasUnusedRidesOn(ticket, date))).length
  let alternative: OptimizedPlan | undefined
  if (idleDays) {
    alternative = optimizeCommute(days, fareCents, channel, farePolicy, metroPasses, target, 'flexible', dates)
    // On an otherwise equivalent result, prefer having no unused ticket on a break.
    if (alternative.totalCents === plan.totalCents && alternative.expiredRides + alternative.remainingRides <= plan.expiredRides + plan.remainingRides) {
      plan = alternative
      idleDays = 0
      alternative = undefined
    }
  }
  const scenarios = plan.rides ? metroPasses.map((pass) => ({
    pass, plan: optimizeCommute(days, fareCents, channel, farePolicy, [pass], 'cost', 'one-ticket'),
  })) : []
  return { plan, scenarios, holidayAdvice: { breaks, idleDays, alternative } }
}
