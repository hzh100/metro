import { describe, expect, it } from 'vitest'
import { simulateNormalFare } from './normalFare'

const policy = { thresholdCents: 4200, discountBasisPoints: 9000, rounding: 'floor' as const, verification: 'pending' as const }
const commuteDay = (date: string, rides: number, paymentChannel?: 'alipay' | 'wechat') => ({ date, rides, status: 'workday' as const, label: '工作日', isManual: false, paymentChannel })

describe('simulateNormalFare', () => {
  it('calculates 30 continuous commute days from the individual ride charges', () => {
    const days = Array.from({ length: 30 }, (_, index) => commuteDay('2026-01-' + String(index + 1).padStart(2, '0'), 2))
    const result = simulateNormalFare(days, 700, 'alipay', { ...policy, thresholdCents: 9000 })
    expect(result.rides).toBe(60)
    expect(result.totalCents).toBe(38710)
  })

  it('charges each ride and applies the configured discount only after reaching the monthly threshold', () => {
    const result = simulateNormalFare([commuteDay('2026-01-05', 7)], 700, 'alipay', policy)
    expect(result.totalCents).toBe(4200 + 630)
    expect(result.days[0].rideFaresCents).toEqual([700, 700, 700, 700, 700, 700, 630])
  })

  it('resets the threshold at a new calendar month and isolates payment channels', () => {
    const result = simulateNormalFare([
      commuteDay('2026-01-30', 1, 'alipay'),
      commuteDay('2026-02-02', 1, 'alipay'),
      commuteDay('2026-02-03', 1, 'wechat'),
    ], 700, 'alipay', policy)
    expect(result.totalCents).toBe(2100)
    expect(result.days.map((day) => day.rideFaresCents)).toEqual([[700], [700], [700]])
  })
})
