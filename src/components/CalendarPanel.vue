<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import AppDialog from './AppDialog.vue'
import { holidayInfo, holidayRecords } from '../data/holidays'
import type { CommuteDay, DayOverride, DayStatus, HolidayRecord } from '../types'
import { addLocalDays, isLocalDate, localDateString, monthGrid, parseLocalDate } from '../utils/date'

const props = defineProps<{
  days: CommuteDay[]; startDate: string; endDate: string; dailyTrips: number
}>()
const emit = defineEmits<{ day: [date: string, override: DayOverride | null]; batch: [from: string, to: string, override: DayOverride | null] }>()
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const dayOptions: { value: DayStatus; label: string }[] = [
  { value: 'workday', label: '正常通勤' }, { value: 'rest', label: '休息' }, { value: 'leave', label: '请假' },
  { value: 'travel', label: '出差' }, { value: 'custom', label: '自定义' },
  { value: 'holiday', label: '节假日' }, { value: 'makeup', label: '调休补班' },
]
const dayMark: Partial<Record<DayStatus, string>> = { rest: '休', holiday: '假', makeup: '补', leave: '请', travel: '差' }
const today = localDateString()
const currentYear = Number(today.slice(0, 4))
const shown = ref(props.startDate.slice(0, 7))
const periodYears = computed(() => [...new Set(props.days.map((day) => Number(day.date.slice(0, 4))))])
const calendarYears = computed(() => [...new Set([currentYear, currentYear + 1, ...periodYears.value])].sort((a, b) => a - b))
const shownYear = computed({
  get: () => Number(shown.value.slice(0, 4)),
  set: (year: number) => showMonth(year, shownMonth.value),
})
const shownMonth = computed({
  get: () => Number(shown.value.slice(5)),
  set: (month: number) => showMonth(shownYear.value, month),
})
const firstMonth = computed(() => shownYear.value === calendarYears.value[0] && shownMonth.value === 1)
const lastMonth = computed(() => shownYear.value === calendarYears.value[calendarYears.value.length - 1] && shownMonth.value === 12)
const byDate = computed(() => new Map(props.days.map((day) => [day.date, day])))
const monthDays = computed(() => props.days.filter((day) => day.date.startsWith(shown.value)))
const holidayByDate = new Map(holidayRecords.map((record) => [record.date, record]))
const cells = computed(() => monthGrid(shownYear.value, shownMonth.value - 1, 1).map((date) => ({
  date, day: date ? byDate.value.get(date) : undefined, record: date ? holidayByDate.get(date) : undefined,
})))
const monthNotices = computed(() => {
  const notices: { from: string; to: string; type: HolidayRecord['type']; name?: string }[] = []
  for (const { record } of cells.value) {
    if (!record) continue
    const previous = notices[notices.length - 1]
    if (previous?.type === record.type && previous.name === record.name && addLocalDays(previous.to, 1) === record.date) {
      previous.to = record.date
    } else {
      notices.push({ from: record.date, to: record.date, type: record.type, name: record.name })
    }
  }
  return notices
})
const rideCount = computed(() => props.days.reduce((sum, day) => sum + day.rides, 0))
const rideDays = computed(() => props.days.filter((day) => day.rides > 0).length)
const knownYears = new Set(holidayInfo.map(({ year }) => year))
const missingYears = computed(() => [...new Set([shownYear.value, ...periodYears.value])].filter((year) => !knownYears.has(year)))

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
  if (!calendarYears.value.includes(shownYear.value)) shown.value = props.startDate.slice(0, 7)
  if (from.value > end) from.value = end
  if (to.value > end) to.value = end
  if (selected.value && selected.value > end) selected.value = undefined
})
function showMonth(year: number, month: number) {
  shown.value = `${year}-${String(month).padStart(2, '0')}`
}
function moveMonth(offset: -1 | 1) {
  const month = shownMonth.value + offset
  if (month >= 1 && month <= 12) {
    showMonth(shownYear.value, month)
    return
  }
  const year = calendarYears.value[calendarYears.value.indexOf(shownYear.value) + offset]
  if (year !== undefined) showMonth(year, offset > 0 ? 1 : 12)
}
function setMonthRange() {
  const [first] = monthDays.value
  if (!first) return
  from.value = first.date
  to.value = monthDays.value[monthDays.value.length - 1].date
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
      <div><h2 id="calendar-title">核对日历</h2><p>可查看全年假期与补班。估算周期内的日期可点击调整。</p></div>
    </header>
    <div class="calendar-toolbar">
      <div class="month-control">
        <button type="button" class="icon-button" aria-label="上个月" :disabled="firstMonth" @click="moveMonth(-1)"><ChevronLeft :size="20" /></button>
        <select v-model="shownYear" aria-label="日历年份">
          <option v-for="year in calendarYears" :key="year" :value="year">{{ year }} 年</option>
        </select>
        <select v-model="shownMonth" aria-label="日历月份">
          <option v-for="month in 12" :key="month" :value="month">{{ month }} 月</option>
        </select>
        <button type="button" class="icon-button" aria-label="下个月" :disabled="lastMonth" @click="moveMonth(1)"><ChevronRight :size="20" /></button>
      </div>
      <span class="calendar-count">估算周期 · {{ rideDays }} 天出行 · {{ rideCount }} 次</span>
    </div>
    <div class="calendar-grid">
      <span v-for="name in weekdays" :key="name" class="weekday-label">{{ name }}</span>
      <div v-for="({ date, day, record }, index) in cells" :key="date ?? index" class="calendar-cell">
        <button v-if="day" type="button" class="calendar-day" :class="[`day-${day.status}`, { 'manual-day': day.isManual, 'today': date === today }]"
          :aria-current="date === today ? 'date' : undefined" :aria-label="`${date} ${day.label}${record?.name ? `（${record.name}）` : ''} ${day.rides} 次${day.isManual ? '，已调整' : ''}`" @click="openDay(day)">
          <span class="day-date">{{ Number(date?.slice(8)) }}<i v-if="day.isManual" /></span>
          <span class="day-tag">{{ dayMark[day.status] ?? (day.rides ? `${day.rides}次` : '—') }}</span>
        </button>
        <span v-else-if="date" class="outside-date" :class="{ 'day-holiday': record?.type === 'holiday', 'day-makeup': record?.type === 'workday' }"
          :title="record?.name">
          <span class="day-date">{{ Number(date.slice(8)) }}</span>
          <span v-if="record?.type === 'holiday'" class="day-tag">假</span>
          <span v-else-if="record?.type === 'workday'" class="day-tag">补</span>
        </span>
      </div>
    </div>
    <div class="calendar-legend">
      <span><i class="legend-work" />通勤</span><span><i class="legend-rest" />休息</span>
      <span><i class="legend-holiday" />节假日</span><span><i class="legend-makeup" />补班</span>
      <span><i class="legend-manual" />已调整</span>
    </div>
    <ul v-if="monthNotices.length" class="month-notices" aria-label="本月节假日和调休">
      <li v-for="notice in monthNotices" :key="notice.from">
        <span class="notice-type" :class="notice.type === 'workday' ? 'day-makeup' : 'day-holiday'">{{ notice.type === 'workday' ? '补班' : notice.type === 'holiday' ? '放假' : '特别安排' }}</span>
        <span>{{ notice.name }} · {{ shownMonth }} 月 {{ Number(notice.from.slice(8)) }}<template v-if="notice.from !== notice.to">–{{ Number(notice.to.slice(8)) }}</template> 日</span>
      </li>
    </ul>
    <p v-if="!monthDays.length" class="note calendar-outside-note">本月不在估算周期内，日历仅供查看。</p>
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
        <div class="button-row"><button type="button" class="secondary-button" :disabled="!monthDays.length" @click="setMonthRange">填入本月范围</button><button type="submit" class="primary-button" :disabled="!validRange">应用调整</button></div>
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
