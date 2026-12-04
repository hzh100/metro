import { computed, reactive, ref, watch } from 'vue'
import { holidayRecords } from '../data/holidays'
import { defaultFareCents } from '../data/farePolicy'
import type { AppSettings, DayOverride } from '../types'
import { addLocalDays, dayDistance, localDateString, resolveCommuteDays } from '../utils/date'
import { clearSettings, loadSettings, saveSettings } from '../utils/storage'

export const presets = [30, 60, 90] as const

function defaultSettings(): AppSettings {
  const startDate = localDateString()
  return {
    singleFareCents: defaultFareCents, dailyTrips: 2, startDate, endDate: addLocalDays(startDate, 29),
    periodMode: 'preset', calculationDays: 30, commuteWeekdays: [1, 2, 3, 4, 5],
    paymentChannel: 'alipay', overrides: {}, target: 'cost',
  }
}
function normalizePeriod(settings: AppSettings): AppSettings {
  const mode = settings.periodMode ?? (presets.some((days) => days === settings.calculationDays) ? 'preset' : 'custom')
  const customEnd = settings.endDate ?? addLocalDays(settings.startDate, settings.calculationDays - 1)
  const count = mode === 'custom' ? Math.max(1, Math.min(366, dayDistance(settings.startDate, customEnd) + 1)) : settings.calculationDays
  return { ...settings, periodMode: mode, calculationDays: count, endDate: addLocalDays(settings.startDate, count - 1) }
}

export function useCommuteSettings() {
  const settings = reactive(normalizePeriod(loadSettings() ?? defaultSettings()))
  const storageWarning = ref(false)
  let skipSave = false
  watch(settings, () => {
    if (!skipSave) storageWarning.value = !saveSettings(settings)
    skipSave = false
  })

  const days = computed(() => resolveCommuteDays(settings.startDate, settings.calculationDays,
    settings.commuteWeekdays, holidayRecords, settings.overrides, settings.dailyTrips))
  const upcomingHoliday = computed(() => {
    const end = settings.endDate ?? days.value[days.value.length - 1].date
    const nearby = addLocalDays(end, 14)
    return holidayRecords.find((record) => record.type === 'holiday' && record.date > end && record.date <= nearby)
  })
  function setPeriod(changes: Partial<AppSettings>) {
    Object.assign(settings, normalizePeriod({ ...settings, ...changes }))
  }
  function updateDay(date: string, override: DayOverride | null) {
    if (override) settings.overrides[date] = override
    else delete settings.overrides[date]
  }
  function updateDays(from: string, to: string, override: DayOverride | null) {
    for (const { date } of days.value) {
      if (date >= from && date <= to) updateDay(date, override)
    }
  }
  function replaceSettings(next: AppSettings) {
    Object.assign(settings, normalizePeriod(next))
  }
  function restore() {
    replaceSettings(defaultSettings())
  }
  function clear() {
    skipSave = true
    storageWarning.value = !clearSettings()
    restore()
  }
  return { settings, days, upcomingHoliday, storageWarning, setPeriod, updateDay, updateDays, replaceSettings, restore, clear }
}
