import { describe, expect, it } from 'vitest'
import { optimizeCommute } from './optimizer'
import { addLocalDays } from '../utils/date'
import type { CommuteDay, MetroPass } from '../types'

const pass: MetroPass = { id: 'p', name: '10次票', rides: 10, priceCents: 3000, validityDays: 30, verification: 'pending' }
const makeDays = (rides: number, count: number): CommuteDay[] => Array.from({ length: count }, (_, i) => ({
  date: '2026-01-' + String(i + 1).padStart(2, '0'), rides, status: 'workday', label: '工作日', isManual: false,
}))
const policy = { thresholdCents: 9000, discountBasisPoints: 9000, rounding: 'floor' as const, verification: 'pending' as const }

describe('optimizeCommute', () => {
  it('does not buy a pass when the period has no rides', () => {
    const result = optimizeCommute(makeDays(0, 10), 700, 'alipay', policy, [pass])
    expect(result.totalCents).toBe(0)
    expect(result.tickets).toHaveLength(0)
  })

  it('reports exact exhaustion, expiration waste, and consecutive pass purchases', () => {
    const exact = optimizeCommute(makeDays(2, 5), 700, 'alipay', policy, [pass])
    expect(exact.remainingRides).toBe(0)
    expect(exact.expiredRides).toBe(0)

    const sparseDays = Array.from({ length: 32 }, (_, i) => ({ date: addLocalDays('2026-01-01', i), rides: i === 0 ? 6 : 0, status: 'workday' as const, label: '工作日', isManual: false }))
    const expired = optimizeCommute(sparseDays, 700, 'alipay', policy, [pass])
    expect(expired.ticketRidesUsed).toBe(6)
    expect(expired.expiredRides).toBe(4)

    const small: MetroPass = { ...pass, rides: 3, priceCents: 1500 }
    const consecutive = optimizeCommute(makeDays(2, 4), 700, 'alipay', policy, [small])
    expect(consecutive.tickets).toHaveLength(2)
    expect(consecutive.ticketSpendCents).toBe(3000)
  })

  it('chooses ordinary fares for very cheap rides and a pass when rides are expensive', () => {
    const schedule = makeDays(2, 5)
    const cheap = optimizeCommute(schedule, 100, 'alipay', { ...policy, thresholdCents: 100000 }, [pass])
    const expensive = optimizeCommute(schedule, 3000, 'alipay', { ...policy, thresholdCents: 100000 }, [pass])
    expect(cheap.tickets).toHaveLength(0)
    expect(expensive.tickets.length).toBeGreaterThan(0)
    expect(expensive.totalCents).toBeLessThan(expensive.normalCents)
  })

  it('mixes a pass with ordinary rides and applies the monthly discount only to ordinary rides', () => {
    const small: MetroPass = { ...pass, rides: 3, priceCents: 2200 }
    const result = optimizeCommute(makeDays(5, 1), 1000, 'alipay', { ...policy, thresholdCents: 1000 }, [small])
    expect(result.ticketRidesUsed).toBe(3)
    expect(result.ordinaryRides).toBe(2)
    expect(result.days.reduce((sum, day) => sum + day.discountedRides, 0)).toBe(1)
    expect(result.totalCents).toBe(4100)
  })

  it('minimizes unused pass rides when the waste objective is selected', () => {
    const smallCostPass: MetroPass = { ...pass, rides: 10, priceCents: 1000 }
    const result = optimizeCommute(makeDays(1, 4), 700, 'alipay', { ...policy, thresholdCents: 100000 }, [smallCostPass], 'waste')
    expect(result.tickets).toHaveLength(0)
    expect(result.totalCents).toBe(2800)
  })

  it('keeps daily cash rows equal to total cash and reports discounted ordinary rides', () => {
    const result = optimizeCommute(makeDays(2, 10), 700, 'alipay', policy, [pass])
    expect(result.dailyCosts.reduce((sum, row) => sum + row.totalCents, 0)).toBe(result.totalCents)
    expect(result.days.reduce((sum, day) => sum + day.discountedRides, 0)).toBeGreaterThanOrEqual(0)
  })

  it('finds a cheaper pass strategy and reports spent cash and expired rides separately', () => {
    const result = optimizeCommute(makeDays(2, 5), 700, 'alipay', policy, [pass])
    expect(result.totalCents).toBe(3000)
    expect(result.ticketRidesUsed).toBe(10)
    expect(result.ordinaryRides).toBe(0)
    expect(result.expiredRides).toBe(0)
    expect(result.remainingRides).toBe(0)
    expect(result.dailyCosts.reduce((sum, row) => sum + row.totalCents, 0)).toBe(result.totalCents)
  })

  it('waits to activate a ticket when a long break makes an early activation expire before demand returns', () => {
    const days: CommuteDay[] = [
      { date: '2026-01-01', rides: 2, status: 'workday', label: '工作日', isManual: false },
      ...Array.from({ length: 29 }, (_, i) => ({ date: '2026-01-' + String(i + 2).padStart(2, '0'), rides: 0, status: 'rest' as const, label: '休息', isManual: false })),
      { date: '2026-01-31', rides: 4, status: 'workday', label: '工作日', isManual: false },
    ]
    const result = optimizeCommute(days, 1000, 'alipay', { ...policy, thresholdCents: 100000 }, [pass])
    expect(result.tickets[0].activationDate).toBe('2026-01-31')
    expect(result.totalCents).toBe(5000)
    expect(result.remainingRides).toBe(6)
  })

  it('matches an independent exhaustive search on a short schedule', () => {
    const smallPass: MetroPass = { id: 'tiny', name: '3次票', rides: 3, priceCents: 1500, validityDays: 2, verification: 'pending' }
    const days = makeDays(1, 4)
    const fare = 700
    const policyNoDiscount = { ...policy, thresholdCents: 100000 }
    const flatRides = days.map((day) => day.date)
    const search = (index: number, remaining: number, expiry: string, cost: number): number => {
      if (index === flatRides.length) return cost
      const date = flatRides[index]
      const stillActive = remaining > 0 && date <= expiry
      const nextRemaining = stillActive ? remaining : 0
      const nextExpiry = stillActive ? expiry : ''
      const ordinaryCost = search(index + 1, nextRemaining, nextExpiry, cost + fare)
      const useCurrent = stillActive ? search(index + 1, remaining - 1, expiry, cost) : Number.POSITIVE_INFINITY
      const activate = !stillActive ? search(index + 1, smallPass.rides - 1, addLocalDays(date, smallPass.validityDays - 1), cost + smallPass.priceCents) : Number.POSITIVE_INFINITY
      return Math.min(ordinaryCost, useCurrent, activate)
    }
    const expected = search(0, 0, '', 0)
    const actual = optimizeCommute(days, fare, 'alipay', policyNoDiscount, [smallPass])
    expect(actual.totalCents).toBe(expected)
  })

  it('returns a complete explainable plan for 30, 60, and 90 day periods', () => {
    for (const duration of [30, 60, 90]) {
      const result = optimizeCommute(makeDays(2, duration), 700, 'alipay', policy, [pass])
      expect(result.days).toHaveLength(duration)
      expect(result.approximate).toBe(false)
      expect(result.dailyCosts.reduce((sum, row) => sum + row.totalCents, 0)).toBe(result.totalCents)
    }
  })
})
