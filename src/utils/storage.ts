import type { AppSettings, DayOverride, DayStatus, PaymentChannel } from '../types'
import { isLocalDate } from './date'

const STORAGE_KEY = 'metro-saving-assistant:v1'
const statuses: DayStatus[] = ['workday', 'rest', 'holiday', 'makeup', 'leave', 'travel', 'custom']
const channels: PaymentChannel[] = ['alipay', 'wechat', 'transit-card']
const targets: AppSettings['target'][] = ['cost', 'average', 'waste']
export interface StoredSettings { version: 1; settings: AppSettings }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function integerWithin(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}
export function parseSettings(raw: string): AppSettings | null {
  try {
    const input: unknown = JSON.parse(raw)
    if (!isRecord(input) || input.version !== 1 || !isRecord(input.settings)) return null
    const { singleFareCents, dailyTrips, startDate, endDate, calculationDays, commuteWeekdays, paymentChannel, target, overrides, periodMode } = input.settings
    if (!integerWithin(singleFareCents, 1, Math.floor(Number.MAX_SAFE_INTEGER / (366 * 12))) ||
        !integerWithin(dailyTrips, 1, 12) || !integerWithin(calculationDays, 1, 366) ||
        !isLocalDate(startDate) || (endDate !== undefined && !isLocalDate(endDate)) ||
        !Array.isArray(commuteWeekdays) || !commuteWeekdays.every((day) => integerWithin(day, 1, 7)) ||
        !channels.includes(paymentChannel as PaymentChannel) || !targets.includes(target as AppSettings['target']) ||
        (periodMode !== undefined && periodMode !== 'preset' && periodMode !== 'custom') || !isRecord(overrides)) return null
    const cleanOverrides: Record<string, DayOverride> = {}
    for (const [date, override] of Object.entries(overrides)) {
      if (!isLocalDate(date) || !isRecord(override) || !integerWithin(override.rides, 0, 12) || !statuses.includes(override.status as DayStatus)) return null
      cleanOverrides[date] = { status: override.status as DayStatus, rides: override.rides }
    }
    return { singleFareCents, dailyTrips, startDate, endDate, calculationDays,
      commuteWeekdays: [...new Set<number>(commuteWeekdays)].sort(), paymentChannel: paymentChannel as PaymentChannel,
      target: target as AppSettings['target'], overrides: cleanOverrides, periodMode }
  } catch { return null }
}
export function loadSettings(): AppSettings | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? parseSettings(raw) : null
  } catch { return null }
}
export function saveSettings(settings: AppSettings): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, settings } satisfies StoredSettings))
    return true
  } catch { return false }
}
export function clearSettings(): boolean {
  try {
    localStorage.removeItem(STORAGE_KEY)
    return true
  } catch { return false }
}
