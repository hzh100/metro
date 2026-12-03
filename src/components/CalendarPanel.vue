<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, RotateCcw, X } from 'lucide-vue-next'
import { localDateString, monthGrid, parseLocalDate } from '../utils/date'
import type { CommuteDay, DayStatus } from '../types'
const props = defineProps<{ days: CommuteDay[]; startDate: string; dailyTrips: number; overrides: Record<string, { status: DayStatus; rides: number }>; holidayInfo: Array<{ year: number; source: string; lastUpdated: string }> }>()
const emit = defineEmits<{ (event: 'set-day', date: string, status: DayStatus, rides: number): void; (event: 'reset-day', date: string): void; (event: 'batch', start: string, end: string, status: DayStatus, rides: number): void }>()
const shown = ref(parseLocalDate(props.startDate))
const selected = ref<string | null>(null)
const batchOpen = ref(false)
const rangeStart = ref(props.startDate)
const rangeEnd = ref(props.startDate)
const batchStatus = ref<DayStatus>('workday')
const batchRides = ref(props.dailyTrips)
const calendarCells = computed(() => monthGrid(shown.value.getFullYear(), shown.value.getMonth()))
const activeDay = computed(() => props.days.find((day) => day.date === selected.value))
const monthText = computed(() => new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long' }).format(shown.value))
const today = localDateString()
const currentHolidayInfo = computed(() => props.holidayInfo.find((record) => record.year === shown.value.getFullYear()))
const totals = computed(() => ({ rides: props.days.reduce((sum, day) => sum + day.rides, 0), work: props.days.filter((day) => day.status === 'workday').length, rest: props.days.filter((day) => day.status === 'rest').length, holiday: props.days.filter((day) => day.status === 'holiday').length, makeup: props.days.filter((day) => day.status === 'makeup').length }))
const statusLabel: Record<DayStatus, string> = { workday: '通勤工作日', rest: '休息', holiday: '法定节假日', makeup: '调休补班', leave: '个人请假', travel: '出差', custom: '自定义通勤' }
function moveMonth(amount: number) { shown.value = new Date(shown.value.getFullYear(), shown.value.getMonth() + amount, 1) }
function dayFor(date: string) { return props.days.find((day) => day.date === date) }
function applyDay(status: DayStatus, rides: number) { if (selected.value) emit('set-day', selected.value, status, rides) }
function applyBatch() { emit('batch', rangeStart.value, rangeEnd.value, batchStatus.value, batchRides.value); batchOpen.value = false }
function quickRange(kind: 'weekdays' | 'weekend' | 'month') {
  if (kind === 'month') {
    rangeStart.value = [shown.value.getFullYear(), String(shown.value.getMonth() + 1).padStart(2, '0'), '01'].join('-')
    rangeEnd.value = [shown.value.getFullYear(), String(shown.value.getMonth() + 1).padStart(2, '0'), String(new Date(shown.value.getFullYear(), shown.value.getMonth() + 1, 0).getDate()).padStart(2, '0')].join('-')
    return
  }
  const today = localDateString(); const weekday = parseLocalDate(today).getDay() || 7
  const monday = addLocalDate(today, -(weekday - 1))
  rangeStart.value = kind === 'weekdays' ? monday : addLocalDate(monday, 5)
  rangeEnd.value = kind === 'weekdays' ? addLocalDate(monday, 4) : addLocalDate(monday, 6)
  batchStatus.value = kind === 'weekdays' ? 'workday' : 'rest'
  batchRides.value = kind === 'weekdays' ? props.dailyTrips : 0
}
function addLocalDate(date: string, amount: number) {
  const value = parseLocalDate(date); value.setDate(value.getDate() + amount)
  return localDateString(value)
}
function statusClass(status: DayStatus) { return 'day-' + status }
</script>
<template>
  <section id="calendar" class="panel calendar-panel" @keydown.esc="selected = null; batchOpen = false">
    <div class="section-heading"><div><span class="eyebrow">YOUR RHYTHM</span><h2>把通勤日历，排得更聪明</h2><p class="section-sub">每一天的计划都会即时影响费用推荐</p></div><button type="button" class="soft-button batch-trigger" :aria-expanded="batchOpen" aria-controls="batch-settings" @click="batchOpen = !batchOpen"><CalendarDays :size="16"/> 批量设置 <ChevronDown :size="15"/></button></div>
    <div v-if="batchOpen" id="batch-settings" class="batch-box" role="region" aria-label="批量调整日期"><div class="batch-title">批量调整日期</div><div class="batch-quick-buttons"><button @click="quickRange('weekdays')">本周工作日</button><button @click="quickRange('weekend')">本周周末</button><button @click="quickRange('month')">整月</button></div><div class="batch-fields"><label>从<input v-model="rangeStart" type="date" /></label><label>到<input v-model="rangeEnd" type="date" /></label><label>状态<select v-model="batchStatus"><option value="workday">通勤工作日</option><option value="rest">休息</option><option value="leave">请假</option><option value="travel">出差</option><option value="custom">自定义通勤</option></select></label><label>乘车次数<input v-model.number="batchRides" type="number" min="0" max="12" /></label><button class="primary-button" @click="applyBatch">应用到日期</button></div></div>
    <div class="calendar-layout">
      <div class="calendar-main">
        <div class="calendar-toolbar"><div class="month-control"><button class="icon-button" aria-label="上个月" @click="moveMonth(-1)"><ArrowLeft :size="17"/></button><strong>{{ monthText }}</strong><button class="icon-button" aria-label="下个月" @click="moveMonth(1)"><ArrowRight :size="17"/></button></div><button class="today-button" @click="shown = new Date()"><RotateCcw :size="14"/> 回到本月</button></div>
        <div class="calendar-grid"><span v-for="name in ['日','一','二','三','四','五','六']" :key="name" class="weekday-name">{{ name }}</span><template v-for="(date, index) in calendarCells" :key="date || 'blank-'+index"><span v-if="!date" class="calendar-blank"/><button v-else class="calendar-day" :class="[dayFor(date) ? statusClass(dayFor(date)!.status) : 'day-outside', { 'day-selected': date === selected, 'day-manual': overrides[date], 'day-today': date === today }]" :disabled="!dayFor(date)" :aria-label="date + ' ' + (dayFor(date)?.label ?? '不在计算周期')" @click="selected = date"><span class="day-number">{{ Number(date.slice(-2)) }}</span><span v-if="dayFor(date)" class="day-mark">{{ overrides[date] ? '已调整' : dayFor(date)!.label }}</span><span v-if="dayFor(date) && dayFor(date)!.rides" class="ride-dots">{{ dayFor(date)!.rides }} 次</span></button></template></div>
        <div class="calendar-legend"><span><i class="legend-dot work"/>工作日</span><span><i class="legend-dot rest"/>休息日</span><span><i class="legend-dot holiday"/>节假日</span><span><i class="legend-dot makeup"/>补班</span><span><i class="legend-dot manual"/>个人调整</span></div>
        <div v-if="!currentHolidayInfo" class="data-note"><span>ⓘ</span> {{ shown.getFullYear() }} 年官方节假日安排尚未录入，当前按星期规则估算。</div>
      </div>
      <aside class="calendar-side"><div class="side-card"><span class="mini-label">THIS PERIOD</span><div class="period-rides">{{ totals.rides }}<small>次</small></div><span class="muted">预计乘车次数</span><div class="side-divider"/><div class="day-stats"><div><i class="legend-dot work"/><span>通勤工作日</span><b>{{ totals.work }}</b></div><div><i class="legend-dot rest"/><span>休息日</span><b>{{ totals.rest }}</b></div><div><i class="legend-dot holiday"/><span>法定节假日</span><b>{{ totals.holiday }}</b></div><div><i class="legend-dot makeup"/><span>调休补班</span><b>{{ totals.makeup }}</b></div></div><div v-if="currentHolidayInfo" class="source-caption">{{ currentHolidayInfo.year }} 年国务院安排 · 更新于 {{ currentHolidayInfo.lastUpdated }}</div></div></aside>
    </div>
    <div v-if="activeDay" class="day-editor-backdrop" @click.self="selected = null"><div class="day-editor" role="dialog" aria-modal="true" aria-labelledby="day-editor-title" @keydown.esc.stop="selected = null"><div class="editor-head"><div><span class="eyebrow">EDIT YOUR DAY</span><h3 id="day-editor-title">{{ activeDay.date }} <small>{{ activeDay.label }}</small></h3></div><button class="icon-button" aria-label="关闭" @click="selected = null"><X :size="19"/></button></div><label class="editor-label">当天安排</label><div class="status-options"><button v-for="item in ([['workday','通勤'],['rest','休息'],['holiday','节假日'],['makeup','补班'],['leave','请假'],['travel','出差'],['custom','自定义']] as [DayStatus,string][])" :key="item[0]" type="button" :class="{ chosen: activeDay.status === item[0] }" :aria-pressed="activeDay.status === item[0]" @click="applyDay(item[0], item[0] === 'workday' || item[0] === 'makeup' ? props.dailyTrips : item[0] === 'custom' ? Math.max(activeDay.rides,1) : 0)">{{ item[1] }}</button></div><label class="editor-label ride-label">乘车次数<small>可输入 0 至 12 次</small></label><div class="ride-stepper"><button @click="applyDay(activeDay.status, Math.max(0, activeDay.rides - 1))">−</button><input :value="activeDay.rides" type="number" min="0" max="12" @change="applyDay(activeDay.status, Math.min(12, Math.max(0, Number(($event.target as HTMLInputElement).value) || 0)))"/><button @click="applyDay(activeDay.status, Math.min(12, activeDay.rides + 1))">+</button></div><div class="editor-actions"><button class="soft-button" @click="emit('reset-day', activeDay.date); selected = null">恢复自动安排</button><button class="primary-button" @click="selected = null">完成</button></div><div class="auto-caption">自动安排：{{ statusLabel[activeDay.status] }}{{ activeDay.isManual ? ' · 已手动覆盖' : '' }}</div></div></div>
  </section>
</template>

