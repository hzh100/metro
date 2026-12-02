import type { OptimizedPlan } from '../types'
import { formatMoney } from './currency'

type PlanSummaryInput = Pick<OptimizedPlan, 'totalCents' | 'normalCents' | 'ticketSpendCents' | 'rides' | 'ticketRidesUsed' | 'ordinaryRides' | 'expiredRides' | 'remainingRides'> & {
  dailyCosts: Array<{ ordinaryCents: number }>
}

export function summarizePlan(plan: PlanSummaryInput): string {
  const ordinarySpendCents = plan.dailyCosts.reduce((sum, row) => sum + row.ordinaryCents, 0)
  const averageCents = plan.rides ? Math.round(plan.totalCents / plan.rides) : 0
  const differenceCents = plan.normalCents - plan.totalCents
  const comparison = differenceCents >= 0
    ? `节省 ¥${formatMoney(differenceCents)}`
    : `多支出 ¥${formatMoney(Math.abs(differenceCents))}`

  return `计次票 ¥${formatMoney(plan.ticketSpendCents)} · 普通乘车 ¥${formatMoney(ordinarySpendCents)} · ${plan.rides} 次（计次票 ${plan.ticketRidesUsed} / 普通 ${plan.ordinaryRides}）· 浪费 ${plan.expiredRides} · 期末余次 ${plan.remainingRides} · 均次 ¥${formatMoney(averageCents)} · ${comparison}`
}
