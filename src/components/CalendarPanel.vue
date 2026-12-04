<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import AppDialog from './AppDialog.vue'
import type { CommuteDay, DayOverride, DayStatus } from '../types'
import { isLocalDate, localDateString, monthGrid, parseLocalDate } from '../utils/date'

const props = defineProps<{
  days: CommuteDay[]; startDate: string; endDate: string; dailyTrips: number; holidayYears: number[]
}>()
const emit = defineEmits<{ day: [date: string, override: DayOverride | null]; batch: [from: string, to: string, override: DayOverride | null] }>()
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const dayOptions: { value: DayStatus; label: string }[] = [
  { value: 'workday', label: '正常通勤' }, { value: 'rest', label: '休息' }, { value: 'leave', label: '请假' },
  { value: 'travel', label: '出差' }, { value: 'custom', label: '自定义' },
  { value: 'holiday', label: '节假日' }, { value: 'makeup', label: '调休补班' },
]
const dayMark: Partial<Record<DayStatus, string>> = { rest: '休', holiday: '假', makeup: '补', leave: '请', travel: '差' }
const shown = ref(props.startDate.slice(0, 7))
const monthText = computed(() => `${Number(shown.value.slice(0, 4))} 年 ${Number(shown.value.slice(5))} 月`)
const byDate = computed(() => new Map(props.days.map((day) => [day.date, day])))
const cells = computed(() => {
  const date = parseLocalDate(`${shown.value}-01`)
  return monthGrid(date.getFullYear(), date.getMonth(), 1).map((date) => ({ date, day: date ? byDate.value.get(date) : undefined }))
})
const today = localDateString()
const rideCount = computed(() => props.days.reduce((sum, day) => sum + day.rides, 0))
const rideDays = computed(() => props.days.filter((day) => day.rides > 0).length)
const missingYears = computed(() => [...new Set(props.days.map((day) => Number(day.date.slice(0, 4))))].filter((year) => !props.holidayYears.includes(year)))

const selected = ref<string>()
const activeDay = computed(() => selected.value ? byDate.value.get(selected.value) : undefined)
const status = ref<DayStatus>('workday')
const rides = ref<number | string>(props.dailyTrips)
const from = ref(props.startDate)
const to = ref(props.startDate)
const batchStatus = ref<DayStatus | 'auto'>('leave')
const batchRides = ref<number | string>(0)
const batchOpen = ref(false)
const validRange = computed(() => isLocalDate(from.value) && isLocalDate(to.value) && from.value >= props.startDate && to.value <= props.endDate && from.value <= to.value)

watch(() => props.startDate, (start) => {
  shown.value = start.slice(0, 7)
  from.value = to.value = start
  selected.value = undefined
})
watch(() => props.endDate, (end) => {
  if (shown.value > end.slice(0, 7)) shown.value = end.slice(0, 7)
  if (from.value > end) from.value = end
  if (to.value > end) to.value = end
  if (selected.value && selected.value > end) selected.value = undefined
})
function moveMonth(offset: number) {
  const date = parseLocalDate(`${shown.value}-01`)
  date.setMonth(date.getMonth() + offset)
  shown.value = localDateString(date).slice(0, 7)
}
function setMonthRange() {
  const monthDays = props.days.filter((day) => day.date.startsWith(shown.value))
  from.value = monthDays[0].date
  to.value = monthDays[monthDays.length - 1].date
}
function defaultRides(value: DayStatus) {
  if (value === 'workday' || value === 'makeup') return props.dailyTrips
  return value === 'custom' ? props.dailyTrips : 0
}
function normalizeRides(value: number | string) {
  return Math.min(12, Math.max(0, Math.round(Number(value)) || 0))
}
function openDay(day: CommuteDay) {
  status.value = day.status
  rides.value = day.rides
  selected.value = day.date
}
function saveDay(override: DayOverride | null) {
  if (selected.value) emit('day', selected.value, override)
  selected.value = undefined
}
function applyBatch() {
  if (!validRange.value) return
  emit('batch', from.value, to.value, batchStatus.value === 'auto' ? null : { status: batchStatus.value, rides: normalizeRides(batchRides.value) })
  batchOpen.value = false
}
</script>

<template>
  <section id="calendar" class="panel" aria-labelledby="calendar-title">
    <header class="section-heading">
      <div class="section-icon"><CalendarDays :size="21" /></div>
      <div><h2 id="calendar-title">核对日历</h2><p>已排好通勤日。请假、出差或加班时，点当天修改。</p></div>
    </header>
    <div class="calendar-toolbar">
      <div class="month-control">
        <button type="button" class="icon-button" aria-label="上个月" :disabled="shown <= startDate.slice(0, 7)" @click="moveMonth(-1)"><ChevronLeft :size="20" /></button>
        <strong aria-live="polite">{{ monthText }}</strong>
        <button type="button" class="icon-button" aria-label="下个月" :disabled="shown >= endDate.slice(0, 7)" @click="moveMonth(1)"><ChevronRight :size="20" /></button>
      </div>
      <span class="calendar-count">{{ rideDays }} 天出行 · {{ rideCount }} 次</span>
    </div>
    <div class="calendar-grid">
      <span v-for="name in weekdays" :key="name" class="weekday-label">{{ name }}</span>
      <div v-for="({ date, day }, index) in cells" :key="date ?? index" class="calendar-cell">
        <button v-if="day" type="button" class="calendar-day" :class="[`day-${day.status}`, { 'manual-day': day.isManual, 'today': date === today }]"
          :aria-current="date === today ? 'date' : undefined" :aria-label="`${date} ${day.label} ${day.rides} 次${day.isManual ? '，已调整' : ''}`" @click="openDay(day)">
          <span class="day-date">{{ Number(date?.slice(8)) }}<i v-if="day.isManual" /></span>
          <span class="day-tag">{{ dayMark[day.status] ?? (day.rides ? `${day.rides}次` : '—') }}</span>
        </button>
        <span v-else-if="date" class="outside-date">{{ Number(date.slice(8)) }}</span>
      </div>
    </div>
    <div class="calendar-legend">
      <span><i class="legend-work" />通勤</span><span><i class="legend-rest" />休息</span>
      <span><i class="legend-holiday" />节假日</span><span><i class="legend-makeup" />补班</span>
      <span><i class="legend-manual" />已调整</span>
    </div>
    <p v-if="missingYears.length" class="note">{{ missingYears.join('、') }} 年未录入节假日安排，按每周通勤安排估算。</p>
    <details class="advanced" :open="batchOpen" @toggle="batchOpen = ($event.target as HTMLDetailsElement).open">
      <summary>批量调整日期 <ChevronDown :size="17" /></summary>
      <form class="batch-form" @submit.prevent="applyBatch">
        <div class="fields two-columns">
          <label class="field"><span>起始日期</span><input v-model="from" type="date" required :min="startDate" :max="endDate" /></label>
          <label class="field"><span>结束日期</span><input v-model="to" type="date" required :min="from || startDate" :max="endDate" /></label>
          <label class="field"><span>安排</span><select v-model="batchStatus" @change="batchRides = batchStatus === 'auto' ? 0 : defaultRides(batchStatus)">
            <option value="auto">恢复自动安排</option><option v-for="option in dayOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select></label>
          <label v-if="batchStatus !== 'auto'" class="field"><span>每天坐几次</span><input v-model.number="batchRides" type="number" min="0" max="12" inputmode="numeric" required /></label>
        </div>
        <div class="button-row"><button type="button" class="secondary-button" @click="setMonthRange">填入本月范围</button><button type="submit" class="primary-button" :disabled="!validRange">应用调整</button></div>
      </form>
    </details>
    <AppDialog :open="!!activeDay" :title="activeDay ? `编辑 ${activeDay.date}` : '编辑日期'" heading-id="day-dialog-title" @close="selected = undefined">
      <form v-if="activeDay" class="dialog-body" @submit.prevent="saveDay({ status, rides: normalizeRides(rides) })">
        <p class="note">当前安排 · {{ activeDay.label }}{{ activeDay.holidayName ? `（${activeDay.holidayName}）` : '' }} · {{ activeDay.rides }} 次</p>
        <label class="field"><span>当天安排</span><select v-model="status" @change="rides = defaultRides(status)">
          <option v-for="option in dayOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select></label>
        <label class="field"><span>当天乘车次数</span><input v-model.number="rides" type="number" min="0" max="12" inputmode="numeric" required /></label>
        <div class="button-row"><button v-if="activeDay.isManual" type="button" class="secondary-button" @click="saveDay(null)">恢复自动安排</button><button type="submit" class="primary-button">保存当天安排</button></div>
      </form>
    </AppDialog>
  </section>
</template>
