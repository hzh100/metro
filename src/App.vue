<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Activity, ArrowDownRight, ArrowRight, BadgeCheck, CalendarClock, Check, ChevronDown, CircleHelp, Clock3, CreditCard, Download, FileUp, Gauge, Info, MapPin, Menu, RotateCcw, Settings2, ShieldCheck, Sparkles, TrainFront, TrendingDown, Wallet, X } from 'lucide-vue-next'
import CalendarPanel from './components/CalendarPanel.vue'
import CostChart from './components/CostChart.vue'
import { optimizeCommute } from './algorithms/optimizer'
import { simulateNormalFare } from './algorithms/normalFare'
import { farePolicy, farePolicySource, defaultFareCents } from './data/farePolicy'
import { metroPasses, passPolicySource } from './data/passConfig'
import holiday2026 from './data/holidays/2026.json'
import holiday2027 from './data/holidays/2027.json'
import { formatMoney } from './utils/currency'
import { summarizePlan } from './utils/planSummary'
import { addLocalDays, dayDistance, localDateString, parseLocalDate, resolveCommuteDays } from './utils/date'
import { clearSettings, loadSettings, saveSettings } from './utils/storage'
import type { AppSettings, CommuteDay, DayOverride, DayStatus, HolidayRecord, PaymentChannel } from './types'

const defaultSettings = (): AppSettings => ({ singleFareCents: defaultFareCents, dailyTrips: 2, startDate: localDateString(), endDate: addLocalDays(localDateString(), 29), calculationDays: 30, commuteWeekdays: [1, 2, 3, 4, 5], paymentChannel: 'alipay', overrides: {}, target: 'cost' })
const settings = reactive<AppSettings>(loadSettings() ?? defaultSettings())
const showPolicy = ref(false)
const showMenu = ref(false)
const storageWarning = ref(false)
const suppressNextSave = ref(false)
const importInput = ref<HTMLInputElement>()
const calculationMode = ref<'30' | '60' | '90' | 'custom'>([30, 60, 90].includes(settings.calculationDays) ? String(settings.calculationDays) as '30' | '60' | '90' : 'custom')
if (!settings.endDate) settings.endDate = addLocalDays(settings.startDate, settings.calculationDays - 1)
const holidayRecords = [...holiday2026.records, ...holiday2027.records] as HolidayRecord[]
const yearMetadata = [holiday2026, holiday2027].map((item) => ({ year: item.year, source: item.source, lastUpdated: item.lastUpdated }))
const periodDays = computed(() => calculationMode.value === 'custom' && settings.endDate ? Math.max(1, Math.min(366, dayDistance(settings.startDate, settings.endDate) + 1)) : settings.calculationDays)
const days = computed(() => resolveCommuteDays(settings.startDate, periodDays.value, settings.commuteWeekdays, holidayRecords, settings.overrides, settings.dailyTrips))
const totalRides = computed(() => days.value.reduce((sum, day) => sum + day.rides, 0))
const normal = computed(() => simulateNormalFare(days.value, settings.singleFareCents, settings.paymentChannel, farePolicy))
const optimized = computed(() => optimizeCommute(days.value, settings.singleFareCents, settings.paymentChannel, farePolicy, metroPasses, settings.target))
const passScenarios = computed(() => metroPasses.map((pass) => ({ pass, plan: optimizeCommute(days.value, settings.singleFareCents, settings.paymentChannel, farePolicy, [pass]) })))
const spendDifference = computed(() => normal.value.totalCents - optimized.value.totalCents)
const savings = computed(() => Math.abs(spendDifference.value))
const averageCents = computed(() => totalRides.value ? Math.round(optimized.value.totalCents / totalRides.value) : 0)
const dayName = (date: string) => new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(parseLocalDate(date))
const statusOptions: Array<{ id: DayStatus; label: string; rides: number }> = [
  { id: 'workday', label: '通勤工作日', rides: settings.dailyTrips }, { id: 'rest', label: '休息', rides: 0 }, { id: 'holiday', label: '节假日', rides: 0 }, { id: 'makeup', label: '调休补班', rides: settings.dailyTrips }, { id: 'leave', label: '个人请假', rides: 0 }, { id: 'travel', label: '出差', rides: 0 }, { id: 'custom', label: '自定义通勤', rides: 1 },
]
watch(settings, (value) => { if (suppressNextSave.value) { suppressNextSave.value = false; return }; storageWarning.value = !saveSettings(value) }, { deep: true })
watch(() => settings.startDate, (startDate) => {
  if (calculationMode.value === 'custom') {
    if (!settings.endDate || settings.endDate < startDate) settings.endDate = startDate
    settings.calculationDays = Math.max(1, dayDistance(startDate, settings.endDate) + 1)
  } else settings.endDate = addLocalDays(startDate, settings.calculationDays - 1)
})
function setPeriod(value: string) {
  if (value === 'custom') { calculationMode.value = 'custom'; return }
  calculationMode.value = value as '30' | '60' | '90'; settings.calculationDays = Number(value); settings.endDate = addLocalDays(settings.startDate, settings.calculationDays - 1)
}
function setCustomEndDate(value: string) {
  if (value < settings.startDate) { settings.endDate = settings.startDate; settings.calculationDays = 1; return }
  const count = dayDistance(settings.startDate, value) + 1
  if (count > 366) { settings.endDate = addLocalDays(settings.startDate, 365); settings.calculationDays = 366; return }
  settings.endDate = value; settings.calculationDays = count
}
function updateFareFromInput(event: Event) { settings.singleFareCents = Math.max(1, Math.round(Number((event.target as HTMLInputElement).value) * 100) || 1) }
function toggleWeekday(day: number) {
  settings.commuteWeekdays = settings.commuteWeekdays.includes(day) ? settings.commuteWeekdays.filter((value) => value !== day) : [...settings.commuteWeekdays, day].sort()
}
function setDay(date: string, status: DayStatus, rides: number) { settings.overrides[date] = { status, rides: Math.max(0, Math.min(12, Math.floor(rides))) } }
function resetDay(date: string) { delete settings.overrides[date] }
function batchDays(from: string, to: string, status: DayStatus, rides: number) {
  let start = from, end = to
  if (start > end) [start, end] = [end, start]
  for (let cursor = start, guard = 0; cursor <= end && guard < 367; cursor = addLocalDays(cursor, 1), guard += 1) {
    settings.overrides[cursor] = { status, rides: Math.max(0, Math.min(12, Math.floor(rides))) }
  }
}
function restoreDefaults() { Object.assign(settings, defaultSettings()); calculationMode.value = '30' }
function exportSettings() {
  const file = new Blob([JSON.stringify({ version: 1, settings }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(file); const anchor = document.createElement('a'); anchor.href = url; anchor.download = '我的通勤计划.json'; anchor.click(); URL.revokeObjectURL(url); showMenu.value = false
}
function importSettings(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]; if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result)) as { version?: number; settings?: AppSettings }
      if (parsed.version !== 1 || !parsed.settings || !Array.isArray(parsed.settings.commuteWeekdays) || typeof parsed.settings.startDate !== 'string' || parsed.settings.calculationDays < 1 || parsed.settings.calculationDays > 366) throw new Error('格式错误')
      Object.assign(settings, parsed.settings)
      if (!settings.endDate) settings.endDate = addLocalDays(settings.startDate, settings.calculationDays - 1)
      calculationMode.value = [30, 60, 90].includes(settings.calculationDays) ? String(settings.calculationDays) as '30' | '60' | '90' : 'custom'
      showMenu.value = false
    } catch { window.alert('文件格式不正确，请选择由本助手导出的 JSON 备份。') }
    if (importInput.value) importInput.value.value = ''
  }
  reader.readAsText(file)
}
function clearLocalData() {
  if (!window.confirm('清除保存的通勤设置，并恢复默认参数？')) return
  clearSettings(); suppressNextSave.value = true; restoreDefaults(); storageWarning.value = false; showMenu.value = false
}
function changeStatus(date: string, status: DayStatus) {
  const defaultRides = statusOptions.find((option) => option.id === status)?.rides ?? 0
  setDay(date, status, defaultRides)
}
function targetLabel() { return settings.target === 'waste' ? '尽量减少未使用的计次票额' : settings.target === 'average' ? '最低平均单次现金成本' : '最低总现金支出' }
function jumpToday() { settings.startDate = localDateString() }
function scrollToSettings() { document.getElementById('settings')?.scrollIntoView({ behavior: 'smooth' }) }
onMounted(() => { document.title = '上海地铁通勤省钱助手 · Metro Pass Optimizer' })
</script>

<template>
  <div class="app-shell" @keydown.esc="showPolicy = false; showMenu = false">
    <header class="topbar"><a class="brand" href="#top" aria-label="回到首页"><span class="brand-icon"><TrainFront :size="19"/></span><span class="brand-name">Metro<span>Wise</span><small>上海地铁通勤省钱助手</small></span></a><nav class="desktop-nav"><a href="#settings">通勤设置</a><a href="#calendar">日历计划</a><a href="#compare">费用对比</a><button @click="showPolicy = true">政策说明</button></nav><div class="top-actions"><span class="local-badge"><i/> 本地计算</span><div class="menu-wrap"><button class="menu-button" aria-label="数据管理" :aria-expanded="showMenu" aria-controls="data-menu" @click="showMenu = !showMenu"><Menu :size="18"/><span>数据管理</span><ChevronDown :size="14"/></button><div v-if="showMenu" id="data-menu" class="menu-popover"><button @click="exportSettings"><Download :size="16"/>导出通勤备份</button><button @click="importInput?.click()"><FileUp :size="16"/>导入通勤备份</button><button @click="clearLocalData"><RotateCcw :size="16"/>恢复默认并清空保存</button><input ref="importInput" class="visually-hidden" type="file" accept="application/json,.json" @change="importSettings"/></div></div><button class="mobile-policy" aria-label="政策说明" @click="showPolicy = true"><CircleHelp :size="19"/></button></div></header>

    <main id="top" class="page-wrap">
      <section class="hero"><div class="hero-copy"><div class="hero-kicker"><span class="pulse-dot"/> PERSONAL COMMUTE OPTIMIZER <span class="hero-kicker-line"/></div><h1>每天通勤，<br/><em>怎么坐最省钱？</em></h1><p>把你的通勤节奏、节假日和乘车优惠放在一起算。<br class="desktop-only"/>找到真正适合你的地铁出行方案。</p><a href="#settings" class="hero-link">开始规划 <ArrowRight :size="17"/></a></div><div class="hero-art" aria-hidden="true"><div class="orbit orbit-one"/><div class="orbit orbit-two"/><div class="hero-route"><span class="route-node n1"/><span class="route-node n2"/><span class="route-node n3"/><span class="route-node n4"/><span class="route-node n5"/><span class="route-line line-a"/><span class="route-line line-b"/><span class="route-line line-c"/><span class="route-tag tag-a">人民广场</span><span class="route-tag tag-b">世纪大道</span><span class="route-tag tag-c">静安寺</span><span class="hero-center"><TrainFront :size="30"/><small>SHANGHAI<br/>METRO</small></span></div><div class="hero-float float-cost"><span><TrendingDown :size="14"/> {{ spendDifference >= 0 ? '本期预计可省' : '少浪费方案多支出' }}</span><b>¥{{ formatMoney(savings) }}</b></div><div class="hero-float float-trip"><span class="float-icon"><Activity :size="15"/></span><div><b>{{ totalRides }}</b><small>次计划乘车</small></div></div><div class="hero-glow"/></div><div class="hero-foot"><span><ShieldCheck :size="14"/> 本地计算 · 数据只保存在当前设备</span><span>基于你的日历动态估算</span></div></section>

      <section id="settings" class="settings-section">
        <div class="section-heading settings-heading">
          <div>
            <span class="eyebrow">YOUR COMMUTE PROFILE</span>
            <h2>先告诉我你的通勤习惯</h2>
            <p class="section-sub">调整任一参数，下面的方案会立即更新</p>
          </div>
          <button type="button" class="text-button" @click="restoreDefaults"><RotateCcw :size="16"/> 恢复默认</button>
        </div>

        <div class="settings-grid">
          <article class="setting-card">
            <span class="setting-icon fare-icon" aria-hidden="true"><CreditCard :size="19"/></span>
            <label class="setting-label" for="single-fare">单程票价</label>
            <span class="setting-control money-control"><b aria-hidden="true">¥</b><input id="single-fare" :value="(settings.singleFareCents / 100).toFixed(2)" type="number" min="0.01" max="999" step="0.1" aria-label="单程票价（元）" @input="updateFareFromInput"/><small>元 / 次</small></span>
            <span class="setting-hint">按个人实际区间票价填写</span>
          </article>

          <article class="setting-card">
            <span class="setting-icon trips-icon" aria-hidden="true"><Activity :size="19"/></span>
            <label class="setting-label" for="daily-trips">工作日每天</label>
            <span class="setting-control number-control"><input id="daily-trips" v-model.number="settings.dailyTrips" type="number" min="0" max="12" step="1" aria-label="每天乘车次数"/><small>次乘车</small></span>
            <span class="setting-hint">仅影响未手动调整的日期</span>
          </article>

          <article class="setting-card">
            <span class="setting-icon date-icon" aria-hidden="true"><CalendarClock :size="19"/></span>
            <label class="setting-label" for="start-date">计算开始日期</label>
            <span class="setting-control date-control"><input id="start-date" v-model="settings.startDate" type="date" aria-label="计算开始日期"/><button type="button" aria-label="从今天开始" @click="jumpToday">今天</button></span>
            <span class="setting-hint">按本地日期，不做时区换算</span>
          </article>

          <article class="setting-card period-card">
            <span class="setting-icon period-icon" aria-hidden="true"><Clock3 :size="19"/></span>
            <span class="setting-label">计算周期</span>
            <div class="period-pills">
              <button v-for="item in [['30','30天'],['60','60天'],['90','90天'],['custom','自定义']]" :key="item[0]" type="button" :class="{ active: calculationMode === item[0] }" :aria-pressed="calculationMode === item[0]" @click="setPeriod(item[0])">{{ item[1] }}</button>
            </div>
            <span v-if="calculationMode === 'custom'" class="custom-days"><input :value="settings.endDate" type="date" :min="settings.startDate" :max="addLocalDays(settings.startDate, 365)" aria-label="自定义结束日期" @change="setCustomEndDate(($event.target as HTMLInputElement).value)"/><small>结束日期</small></span>
            <span v-else class="setting-hint">覆盖 {{ settings.calculationDays }} 个自然日</span>
          </article>
        </div>

        <div class="weekdays-row">
          <div><b>每周通勤日</b><small>节假日及个人调整会覆盖此默认</small></div>
          <div class="weekday-pills">
            <button v-for="(name, i) in ['一','二','三','四','五','六','日']" :key="i" type="button" :class="{ selected: settings.commuteWeekdays.includes(i + 1) }" :aria-pressed="settings.commuteWeekdays.includes(i + 1)" @click="toggleWeekday(i + 1)">{{ name }}</button>
          </div>
          <label class="channel-select">
            <Wallet :size="19" aria-hidden="true"/>
            <select v-model="settings.paymentChannel" aria-label="普通乘车支付渠道"><option value="alipay">支付宝</option><option value="wechat">微信支付</option><option value="transit-card">交通卡</option></select>
            <ChevronDown :size="16" aria-hidden="true"/>
          </label>
        </div>
      </section>

      <CalendarPanel :days="days" :start-date="settings.startDate" :daily-trips="settings.dailyTrips" :overrides="settings.overrides" :holiday-info="yearMetadata" @set-day="setDay" @reset-day="resetDay" @batch="batchDays"/>

      <section class="overview-section"><div class="section-heading"><div><span class="eyebrow">YOUR SAVING SNAPSHOT</span><h2>这段通勤，花多少更划算？</h2><p class="section-sub">按 {{ days[0]?.date }} 至 {{ days[days.length - 1]?.date }}，共 {{ totalRides }} 次乘车估算</p></div><button type="button" class="policy-chip" aria-label="查看政策参数核实说明" @click="showPolicy = true"><Info :size="17"/> 政策参数待核实</button></div><div class="overview-grid"><article class="metric-card baseline-card"><div class="metric-top"><span>普通乘车预计</span><span class="metric-icon"><Wallet :size="17"/></span></div><strong>¥{{ formatMoney(normal.totalCents) }}</strong><small>逐次计算月度优惠</small><div class="metric-bottom"><span>{{ totalRides }} 次乘车</span><span class="baseline-line"/></div></article><article class="metric-card saving-card"><div class="metric-top"><span>{{ spendDifference >= 0 ? '预计可省' : '多支出' }}</span><span class="metric-icon"><TrendingDown :size="17"/></span></div><strong>¥{{ formatMoney(savings) }}</strong><small>{{ spendDifference >= 0 ? '相较全部普通乘车' : '相较全部普通乘车的额外支出' }}</small><div class="metric-bottom"><span>{{ normal.totalCents ? (savings / normal.totalCents * 100).toFixed(1) : '0.0' }}% 费用{{ spendDifference >= 0 ? '节省' : '增加' }}</span><span class="save-line"/></div></article><article class="metric-card average-card"><div class="metric-top"><span>平均单次成本</span><span class="metric-icon"><Gauge :size="17"/></span></div><strong>¥{{ formatMoney(averageCents) }}</strong><small>按方案现金支出 ÷ 实际乘车</small><div class="metric-bottom"><span>{{ optimized.ticketRidesUsed }} 次由计次票覆盖</span></div></article><article class="metric-card pass-count-card"><div class="metric-top"><span>计次票计划</span><span class="metric-icon"><BadgeCheck :size="17"/></span></div><strong>{{ optimized.tickets.length }}<small class="inline-unit"> 张</small></strong><small>{{ optimized.expiredRides }} 次票额预计作废</small><div class="metric-bottom"><span>{{ optimized.ordinaryRides }} 次普通乘车补充</span></div></article></div></section>

      <section id="compare" class="panel compare-panel"><div class="section-heading"><div><span class="eyebrow">COST COMPARISON</span><h2>不同买法，放在一起看</h2><p class="section-sub">总支出包含所有已购票款；未用完的票额也不会从账单里消失</p></div><select class="target-select" v-model="settings.target" aria-label="推荐目标"><option value="cost">目标：最低总支出</option><option value="average">目标：最低平均成本</option><option value="waste">目标：尽量少浪费</option></select></div><div class="compare-content"><div class="scenario-list"><article class="scenario-row normal-row"><span class="scenario-symbol"><Wallet :size="18"/></span><div class="scenario-name"><b>全部普通乘车</b><small>按当前优惠逐笔估算</small><span class="scenario-metrics">计次票 ¥0.00 · 普通乘车 ¥{{ formatMoney(normal.totalCents) }} · {{ totalRides }} 次（计次票 0 / 普通 {{ totalRides }}）· 浪费 0 · 期末余次 0 · 均次 ¥{{ formatMoney(totalRides ? Math.round(normal.totalCents / totalRides) : 0) }} · 基准方案</span></div><strong>¥{{ formatMoney(normal.totalCents) }}</strong><span class="scenario-tag neutral-tag">基准方案</span></article><article v-for="item in passScenarios" :key="item.pass.id" class="scenario-row" :class="{ 'scenario-best': item.plan.totalCents === optimized.totalCents && optimized.tickets.some((ticket) => ticket.passId === item.pass.id) }"><span class="scenario-symbol pass-symbol"><CreditCard :size="18"/></span><div class="scenario-name"><b>{{ item.pass.name }}</b><small>¥{{ formatMoney(item.pass.priceCents) }} / {{ item.pass.rides }} 次 · {{ item.pass.validityDays }} 天有效</small><span class="scenario-metrics">{{ summarizePlan(item.plan) }}</span></div><strong>¥{{ formatMoney(item.plan.totalCents) }}</strong><span v-if="item.plan.totalCents < normal.totalCents" class="scenario-tag save-tag">省 ¥{{ formatMoney(normal.totalCents - item.plan.totalCents) }}</span><span v-else class="scenario-tag neutral-tag">{{ item.plan.tickets.length ? '含余次票额' : '按普通票价补充' }}</span></article><article class="scenario-row mixed-row"><span class="scenario-symbol mixed-symbol"><Sparkles :size="18"/></span><div class="scenario-name"><b>计次票 + 普通乘车组合</b><small>跨套餐、逐日激活、按需补充</small><span class="scenario-metrics">{{ summarizePlan(optimized) }}</span></div><strong>¥{{ formatMoney(optimized.totalCents) }}</strong><span class="scenario-tag recommended-tag"><Check :size="12"/> 当前推荐</span></article></div><div class="chart-card"><div class="chart-title"><b>总支出对比</b><small>单位：人民币元</small></div><CostChart :normal-cents="normal.totalCents" :optimized-cents="optimized.totalCents"/><div class="chart-legend"><span><i class="chart-dot normal-dot"/>普通乘车</span><span><i class="chart-dot best-dot"/>推荐方案</span></div></div></div></section>

      <section class="recommendation-section"><div class="section-heading"><div><span class="eyebrow">TAILORED FOR YOU</span><h2>这份推荐，为什么适合你</h2><p class="section-sub">排序目标：{{ targetLabel() }}{{ settings.target === 'average' ? '（实际乘车次数固定，因此与最低总支出排序一致）' : '' }}</p></div><div class="live-status"><span class="live-dot"/> 已根据你的日历计算</div></div><div class="recommendation-grid"><article class="recommendation-card"><div class="recommend-card-top"><span class="recommend-badge"><Sparkles :size="14"/> SMART PICK</span><span class="rec-cost-label">本期总现金支出</span></div><div class="rec-total">¥{{ formatMoney(optimized.totalCents) }}</div><p class="rec-subline">{{ spendDifference >= 0 ? '比全部普通乘车少花' : '比全部普通乘车多花' }} <b>¥{{ formatMoney(savings) }}</b></p><div class="rec-divider"/><div class="rec-facts"><div><span>实际乘车</span><b>{{ totalRides }} <small>次</small></b></div><div><span>计次票覆盖</span><b>{{ optimized.ticketRidesUsed }} <small>次</small></b></div><div><span>普通票补充</span><b>{{ optimized.ordinaryRides }} <small>次</small></b></div><div><span>浪费 / 期末余次</span><b>{{ optimized.expiredRides }} / {{ optimized.remainingRides }} <small>次</small></b></div></div><div class="rec-why"><div class="why-title"><span class="why-check"><Check :size="13"/></span> 计算得出的方案说明</div><p v-for="reason in optimized.explanation" :key="reason">{{ reason }}</p></div><div v-if="!optimized.tickets.length" class="no-pass-note"><Info :size="16"/> 按当前目标和参数，本期不建议购买计次票。</div></article><aside class="timeline-card"><div class="timeline-head"><div><span class="eyebrow">ACTIVATION PLAN</span><h3>购票与激活时间线</h3></div><span class="timeline-icon"><CalendarClock :size="18"/></span></div><div v-if="optimized.tickets.length" class="timeline-list"><article v-for="(ticket, index) in optimized.tickets" :key="ticket.activationDate + ticket.passId + index" class="ticket-timeline-item"><div class="timeline-marker"><span>{{ String(index + 1).padStart(2,'0') }}</span><i/></div><div class="timeline-item-content"><div class="ticket-line-title"><b>{{ ticket.name }}</b><span>¥{{ formatMoney(ticket.priceCents) }}</span></div><div class="ticket-activation"><MapPin :size="13"/> {{ dayName(ticket.activationDate) }} 激活</div><div class="ticket-validity"><span></span>有效至 {{ dayName(ticket.expiryDate) }}</div><div class="ticket-usage"><span>覆盖 {{ ticket.ridesUsed }} 次</span><span>剩余 {{ ticket.remainingRides }} 次</span><span>作废 {{ ticket.expiredRides }} 次</span></div></div></article></div><div v-else class="empty-timeline"><span class="empty-icon"><Wallet :size="21"/></span><b>本期不建议买计次票</b><p>按当前目标和参数，直接普通乘车方案更合适。</p><button @click="scrollToSettings">调整通勤参数 <ArrowRight :size="14"/></button></div><div class="timeline-foot"><Info :size="14"/> 默认按“首次使用时购买并激活”估算，未假设可提前囤票。</div></aside></div></section>

      <section class="panel detail-panel"><div class="section-heading"><div><span class="eyebrow">DAILY BREAKDOWN</span><h2>逐日费用明细</h2><p class="section-sub">每笔普通乘车与计次票使用均可追溯</p></div><span class="detail-total">合计 <b>¥{{ formatMoney(optimized.totalCents) }}</b></span></div><div class="daily-list"><div class="daily-header"><span>日期 / 安排</span><span>乘车构成</span><span>当日现金支出</span><span>累计支出</span></div><details v-for="(row, index) in optimized.dailyCosts" :key="row.date" class="daily-row"><summary><span class="daily-date"><b>{{ dayName(row.date) }}</b><small>{{ days[index]?.label }}</small></span><span class="daily-mix"><span v-if="row.ticketRides" class="mix-pass">计次票 × {{ row.ticketRides }}</span><span v-if="row.ordinaryRides" class="mix-normal">普通 × {{ row.ordinaryRides }}</span><span v-if="!row.rides" class="mix-none">休息日</span></span><b class="daily-spend">¥{{ formatMoney(row.totalCents) }}</b><span class="daily-cumulative">¥{{ formatMoney(optimized.dailyCosts.slice(0,index + 1).reduce((sum, item) => sum + item.totalCents, 0)) }}</span><ChevronDown class="row-chevron" :size="15"/></summary><div class="daily-detail"><span>当天计划 {{ row.rides }} 次乘车</span><span v-if="row.ticketCents">今日计次票购票 ¥{{ formatMoney(row.ticketCents) }}</span><span v-if="row.ticketRides">计次票使用 {{ row.ticketRides }} 次（票款已在激活日计入）</span><span v-if="row.ordinaryRides">普通乘车 {{ row.ordinaryRides }} 次 · ¥{{ formatMoney(row.ordinaryCents) }}</span><span v-if="!row.rides">当天无计划乘车</span></div></details></div></section>

      <section class="policy-strip"><div class="policy-strip-icon"><ShieldCheck :size="19"/></div><div><b>结果透明，规则可查</b><p>候选票价和优惠规则集中配置。尚未确认的内容会标记待核实，结果仅作通勤规划参考。</p></div><button @click="showPolicy = true">查看政策说明 <ArrowRight :size="15"/></button></section>
      <footer class="footer"><span class="brand-mini"><TrainFront :size="15"/> MetroWise</span><span>根据个人出行计划估算 · 实际扣费以官方渠道为准</span><button @click="showPolicy = true">政策与数据来源</button><span>© 2026</span></footer>
    </main>

    <div v-if="showPolicy" class="modal-backdrop" @click.self="showPolicy = false"><section class="policy-modal" role="dialog" aria-modal="true" aria-labelledby="policy-title"><header><div><span class="eyebrow">POLICY & DATA</span><h2 id="policy-title">政策依据与估算说明</h2></div><button class="icon-button" aria-label="关闭政策说明" @click="showPolicy = false"><X :size="20"/></button></header><div class="policy-body"><div class="policy-alert"><Info :size="18"/><div><b>以下计次票和优惠参数仍待官方核实</b><p>上线实际使用前，请核对上海地铁最新公告及支付渠道规则。本页面不会把候选配置标记为官方已确认。</p></div></div><article><h3><CreditCard :size="16"/> 计次票套餐</h3><p>35 次票 ¥190、45 次票 ¥210、60 次票 ¥270、90 次票 ¥390，候选值来自本项目需求文档，尚未核验。次数、售价、适用范围、有效期和购买激活规则均标记为“待核实”。</p><p>当前算法按首次使用当天购买并激活，有效期按配置的自然日计算，激活日计为第 1 天；不假设可延迟激活或提前囤票。套餐可在 <code>src/data/passConfig.ts</code> 修改。配置记录：{{ passPolicySource.configuredAt }}。</p></article><article><h3><Wallet :size="16"/> 普通乘车优惠</h3><p>候选规则为同一自然月、同一支付渠道满 ¥90 后，后续乘车按 9 折；门槛以前的乘车按原票价计费，门槛跨月重置。折后按配置向下取整到分。</p><p>门槛、折扣比例和取整方式集中在 <code>src/data/farePolicy.ts</code>。上述优惠规则目前待官方核实，结果显示“按当前配置估算”。配置记录：{{ farePolicySource.configuredAt }}。</p></article><article><h3><TrainFront :size="16"/> 适用范围</h3><p>仅估算普通上海地铁通勤。机场联络线、市域铁路、磁浮、公交及其他采用独立票制或优惠规则的交通方式不纳入此模型；具体线路与产品适用范围待核实。</p></article><article><h3><CalendarClock :size="16"/> 节假日日历</h3><p>2026 与 2027 年国务院办公厅年度安排，分别录入在 <code>src/data/holidays/2026.json</code> 和 <code>src/data/holidays/2027.json</code>。每条含节假日或调休补班日期；其他年份回退为普通星期规则。</p><p>数据来源：国务院办公厅节假日安排通知，数据文件内记录文号与更新时间。</p></article><article><h3><Activity :size="16"/> 算法口径</h3><p>所有金额以分为单位。优化器按乘车逐次选择普通乘车或使用计次票，以动态规划合并未来状态相同的路径；优化目标默认是整个周期实际现金支出最低。计次票全额票款计入购买日，剩余有效票额不会从支出中扣除。</p><p>平均单次成本为现金支出除以固定的计划乘车次数，因此与最低总支出排序一致。选择“尽量少浪费”时先最小化周期结束时已过期或剩余未用次数，再比较现金支出。</p></article><div class="policy-disclaimer">规则可能调整；所有结果仅供个人通勤规划参考，实际价格、折扣、资格和扣费以官方渠道为准。</div></div><footer><button class="primary-button" @click="showPolicy = false">我知道了</button></footer></section></div>
    <div v-if="storageWarning" class="toast-warning"><Info :size="15"/> 浏览器存储不可用，设置仅在当前页面有效。</div>
  </div>
</template>


