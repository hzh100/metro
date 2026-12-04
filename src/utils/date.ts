import type { CommuteDay, DayOverride, DayStatus, HolidayRecord } from '../types'
export function localDateString(date = new Date()): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
export function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}
export function isLocalDate(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) && localDateString(parseLocalDate(value)) === value
}
export function addLocalDays(value: string, amount: number): string {
  const date = parseLocalDate(value); date.setDate(date.getDate() + amount); return localDateString(date)
}
export function dayDistance(from: string, to: string): number {
  return Math.round((parseLocalDate(to).getTime() - parseLocalDate(from).getTime()) / 86400000)
}
const labelByStatus: Record<DayStatus, string> = { workday: '工作日', rest: '休息', holiday: '节假日', makeup: '调休补班', leave: '请假', travel: '出差', custom: '自定义通勤' }
export function resolveCommuteDays(start: string, count: number, weekdays: number[], holidays: HolidayRecord[], overrides: Record<string, DayOverride>, dailyTrips = 2): CommuteDay[] {
  const holidayMap = new Map(holidays.map((record) => [record.date, record]))
  return Array.from({ length: count }, (_, index) => {
    const date = addLocalDays(start, index); const override = overrides[date]; const holiday = holidayMap.get(date)
    const weekday = parseLocalDate(date).getDay() || 7
    let status: DayStatus = holiday?.type === 'holiday' ? 'holiday' : holiday?.type === 'workday' ? 'makeup' : weekdays.includes(weekday) ? 'workday' : 'rest'
    if (override) status = override.status
    const rides = override ? override.rides : status === 'workday' || status === 'makeup' ? dailyTrips : 0
    return { date, rides: Math.max(0, Math.floor(rides)), status, label: labelByStatus[status], isManual: Boolean(override), holidayName: holiday?.name }
  })
}
export function monthGrid(year: number, monthIndex: number, weekStart = 0): Array<string | null> {
  const first = (new Date(year, monthIndex, 1).getDay() - weekStart + 7) % 7; const total = new Date(year, monthIndex + 1, 0).getDate()
  return [...Array.from({ length: first }, () => null), ...Array.from({ length: total }, (_, i) => [year, String(monthIndex + 1).padStart(2, '0'), String(i + 1).padStart(2, '0')].join('-'))]
}
