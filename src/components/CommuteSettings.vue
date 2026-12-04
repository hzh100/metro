<script setup lang="ts">
import { CalendarRange, ChevronDown, Settings2, Ticket } from 'lucide-vue-next'
import type { AppSettings, HolidayRecord } from '../types'
import { addLocalDays, isLocalDate, localDateString } from '../utils/date'
import { presets } from '../composables/useCommuteSettings'

const props = defineProps<{ settings: AppSettings; upcomingHoliday?: HolidayRecord }>()
const emit = defineEmits<{ update: [changes: Partial<AppSettings>]; period: [changes: Partial<AppSettings>] }>()
const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

function onNumber(event: Event, key: 'singleFareCents' | 'dailyTrips') {
  const input = event.target as HTMLInputElement
  const isFare = key === 'singleFareCents'
  const scale = isFare ? 100 : 1
  const value = Math.round(input.valueAsNumber * scale)
  const limit = isFare ? Math.floor(Number.MAX_SAFE_INTEGER / (366 * 12)) : 12
  const next = Number.isFinite(value) ? Math.min(limit, Math.max(1, value)) : props.settings[key]
  input.value = String(next / scale)
  emit('update', { [key]: next })
}
function onDate(event: Event, key: 'startDate' | 'endDate') {
  const input = event.target as HTMLInputElement
  if (!isLocalDate(input.value)) {
    input.value = props.settings[key] ?? ''
    return
  }
  emit('period', { [key]: input.value })
}
function toggleWeekday(day: number) {
  const existing = props.settings.commuteWeekdays
  emit('update', { commuteWeekdays: existing.includes(day) ? existing.filter((item) => item !== day) : [...existing, day].sort() })
}
</script>

<template>
  <section id="settings" class="panel" aria-labelledby="settings-title">
    <header class="section-heading">
      <div class="section-icon"><Settings2 :size="21" /></div>
      <div><h2 id="settings-title">设置通勤</h2><p>填入你的单程票价和每周通勤安排。</p></div>
    </header>
    <div class="fields two-columns">
      <label class="field">
        <span>单程票价</span>
        <span class="input-wrap"><Ticket :size="17" /><input type="number" min="0.01" step="0.01" inputmode="decimal"
          :value="settings.singleFareCents / 100" @change="onNumber($event, 'singleFareCents')" /><span>元</span></span>
        <small>填写平时这段路线的原价。</small>
      </label>
      <label class="field">
        <span>每天坐几次</span>
        <span class="input-wrap"><input type="number" min="1" max="12" step="1" inputmode="numeric"
          :value="settings.dailyTrips" @change="onNumber($event, 'dailyTrips')" /><span>次</span></span>
        <small>上班、下班各坐一次，就填 2。</small>
      </label>
    </div>
    <fieldset>
      <legend>每周哪几天通勤</legend>
      <div class="weekdays">
        <button v-for="(day, index) in weekdays" :key="day" type="button" class="choice"
          :aria-pressed="settings.commuteWeekdays.includes(index + 1)" @click="toggleWeekday(index + 1)">{{ day }}</button>
      </div>
    </fieldset>
    <div class="fields date-fields">
      <label class="field"><span>从哪天开始</span><input type="date" :value="settings.startDate" @change="onDate($event, 'startDate')" /></label>
      <fieldset>
        <legend>估算多少天</legend>
        <div class="period-choices">
          <button v-for="period in presets" :key="period" type="button" class="choice"
            :aria-pressed="settings.periodMode === 'preset' && settings.calculationDays === period"
            @click="emit('period', { periodMode: 'preset', calculationDays: period })">{{ period }} 天</button>
          <button type="button" class="choice" :aria-pressed="settings.periodMode === 'custom'"
            @click="emit('period', { periodMode: 'custom' })">自定义</button>
        </div>
      </fieldset>
    </div>
    <div v-if="settings.periodMode === 'custom'" class="fields date-fields">
      <label class="field"><span>到哪天结束</span>
        <input type="date" :min="settings.startDate" :max="addLocalDays(settings.startDate, 365)"
          :value="settings.endDate" @change="onDate($event, 'endDate')" />
        <small>最多估算 366 天。</small>
      </label>
    </div>
    <p class="period-note"><CalendarRange :size="16" /> {{ settings.startDate }} 至 {{ settings.endDate }} · {{ settings.calculationDays }} 天
      <button v-if="settings.startDate !== localDateString()" type="button" class="text-button" @click="emit('period', { startDate: localDateString() })">从今天开始</button>
    </p>
    <p v-if="upcomingHoliday" class="upcoming-holiday">
      当前周期结束后，{{ upcomingHoliday.date }} 还有{{ upcomingHoliday.name }}假期。
      <button v-if="settings.calculationDays <= 30 && upcomingHoliday.date <= addLocalDays(settings.startDate, 59)"
        type="button" class="text-button" @click="emit('period', { periodMode: 'preset', calculationDays: 60 })">改算 60 天，比较节后支出</button>
    </p>
    <details class="advanced">
      <summary>支付方式与计算偏好 <ChevronDown :size="17" /></summary>
      <div class="fields two-columns">
        <label class="field"><span>支付方式</span>
          <select :value="settings.paymentChannel" @change="emit('update', { paymentChannel: ($event.target as HTMLSelectElement).value as AppSettings['paymentChannel'] })">
            <option value="alipay">支付宝</option><option value="wechat">微信</option><option value="transit-card">交通卡</option>
          </select>
          <small>普通乘车优惠按同一支付方式累计。</small>
        </label>
        <label class="field"><span>优先考虑</span>
          <select :value="settings.target" @change="emit('update', { target: ($event.target as HTMLSelectElement).value as AppSettings['target'] })">
            <option value="cost">支出最低</option><option value="average">平均每次支出最低</option><option value="waste">尽量用完计次票</option>
          </select>
          <small>选“用完计次票”时，优先选无未用票额的方案。</small>
        </label>
      </div>
    </details>
  </section>
</template>
