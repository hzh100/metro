import type { AppSettings, CommuteDay, MetroPass, OptimizedPlan } from '../types'
import { farePolicy } from '../data/farePolicy'
import { metroPasses } from '../data/passConfig'
import { optimizeCommute } from './optimizer'

export interface EstimateInput {
  days: CommuteDay[]
  fareCents: number
  channel: AppSettings['paymentChannel']
  target: AppSettings['target']
}
export interface CommuteEstimate {
  plan: OptimizedPlan
  scenarios: { pass: MetroPass; plan: OptimizedPlan }[]
}
export function estimateCommute({ days, fareCents, channel, target }: EstimateInput): CommuteEstimate {
  const plan = optimizeCommute(days, fareCents, channel, farePolicy, metroPasses, target)
  const scenarios = plan.rides ? metroPasses.map((pass) => ({
    pass, plan: optimizeCommute(days, fareCents, channel, farePolicy, [pass], 'cost', 'one-ticket'),
  })) : []
  return { plan, scenarios }
}
