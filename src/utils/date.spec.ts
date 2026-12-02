import { describe, expect, it } from 'vitest'
import { addLocalDays, localDateString, resolveCommuteDays } from './date'

describe('local calendar dates', () => {
  it('defaults Saturday and Sunday to rest, then uses a yearly make-up workday record', () => {
    const days = resolveCommuteDays('2027-01-30', 2, [1, 2, 3, 4, 5], [
      { date: '2027-01-31', type: 'workday', name: '春节补班' },
    ], {}, 3)
    expect(days.map((day) => day.rides)).toEqual([0, 3])
    expect(days[0].status).toBe('rest')
    expect(days[1].status).toBe('makeup')
  })

  it('adds days without UTC date shifting across leap day and year boundaries', () => {
    expect(addLocalDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addLocalDays('2024-02-29', 1)).toBe('2024-03-01')
    expect(addLocalDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(localDateString(new Date(2026, 0, 2, 0, 5))).toBe('2026-01-02')
  })

  it('uses explicit holiday and make-up workday records over weekday defaults', () => {
    const days = resolveCommuteDays('2026-01-01', 4, [1, 2, 3, 4, 5], [
      { date: '2026-01-01', type: 'holiday', name: '元旦' },
      { date: '2026-01-04', type: 'workday', name: '补班' },
    ], {})
    expect(days.map((day) => day.rides)).toEqual([0, 2, 0, 2])
    expect(days[0].status).toBe('holiday')
    expect(days[3].status).toBe('makeup')
  })

  it('lets manual leave and custom ride counts override calendar defaults', () => {
    const days = resolveCommuteDays('2026-01-05', 2, [1, 2, 3, 4, 5], [], {
      '2026-01-05': { status: 'leave', rides: 0 },
      '2026-01-06': { status: 'custom', rides: 3 },
    })
    expect(days.map((day) => day.rides)).toEqual([0, 3])
    expect(days.every((day) => day.isManual)).toBe(true)
  })
})
