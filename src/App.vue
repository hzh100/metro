<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, CalendarCheck, ChevronDown, CircleHelp, Database, TrainFront } from 'lucide-vue-next'
import CalendarPanel from './components/CalendarPanel.vue'
import CommuteSettings from './components/CommuteSettings.vue'
import PolicyDialog from './components/PolicyDialog.vue'
import ResultOverview from './components/ResultOverview.vue'
import ResultDetails from './components/ResultDetails.vue'
import { holidayInfo, useCommuteSettings } from './composables/useCommuteSettings'
import { useCommuteEstimate } from './composables/useCommuteEstimate'
import { parseSettings } from './utils/storage'

const { settings, days, storageWarning, setPeriod, updateDay, updateDays, replaceSettings, restore, clear } = useCommuteSettings()
const { result, pending, failed, retry } = useCommuteEstimate(() => ({
  days: days.value, fareCents: settings.singleFareCents, channel: settings.paymentChannel, target: settings.target,
}))
const totalRides = computed(() => days.value.reduce((sum, day) => sum + day.rides, 0))
const holidayDays = computed(() => days.value.filter((day) => day.status === 'holiday' && day.rides === 0).length)
const showPolicy = ref(false)
const dataMenu = ref<HTMLDetailsElement>()
const backupInput = ref<HTMLInputElement>()
const notice = ref('')

function closeMenu() { if (dataMenu.value) dataMenu.value.open = false }
function exportBackup() {
  const data = new Blob([JSON.stringify({ version: 1, settings }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = '我的通勤计划.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  closeMenu()
}
async function importBackup(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const imported = parseSettings(await file.text())
    if (!imported) throw new Error('Invalid commute backup')
    replaceSettings(imported)
    notice.value = '已导入通勤计划。'
  } catch {
    notice.value = '无法导入。请选择本助手导出且格式完整的 JSON 备份。'
  } finally {
    input.value = ''
    closeMenu()
  }
}
function resetSettings(removeSavedData: boolean) {
  if (!window.confirm(removeSavedData ? '清除保存的通勤计划并恢复默认？' : '恢复默认参数并重置日历调整？')) return
  if (removeSavedData) clear()
  else restore()
  notice.value = removeSavedData ? (storageWarning.value ? '无法清除已保存的计划，本页已恢复默认。' : '已清除本地计划。') : '已恢复默认通勤计划。'
  closeMenu()
}
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="topbar-inner">
        <a href="#top" class="brand"><span class="brand-mark"><TrainFront :size="23" /></span><strong>上海地铁通勤省钱助手</strong></a>
        <nav aria-label="页面导航">
          <button type="button" class="top-action" aria-label="政策与数据说明" @click="showPolicy = true"><CircleHelp :size="18" /><span>政策说明</span></button>
          <details ref="dataMenu" class="data-menu" @keydown.esc.stop="closeMenu">
            <summary class="top-action" aria-label="数据管理"><Database :size="17" /><span>数据管理</span><ChevronDown :size="14" /></summary>
            <div class="data-actions">
              <button type="button" @click="exportBackup">导出通勤计划</button>
              <button type="button" @click="backupInput?.click()">导入计划备份</button>
              <button type="button" @click="resetSettings(false)">恢复默认设置</button>
              <button type="button" @click="resetSettings(true)">清除本地数据</button>
            </div>
          </details>
          <input ref="backupInput" type="file" accept="application/json,.json" hidden @change="importBackup" />
        </nav>
      </div>
    </header>
    <main id="top" class="page">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero-copy">
          <h1 id="hero-title">每天通勤，<br class="phone-break" />怎么坐最省钱？</h1>
          <p>填入票价和通勤安排，算算按次付费和买计次票哪个更省。</p>
          <div class="hero-actions"><a href="#settings" class="hero-button">开始设置 <ArrowDown :size="16" /></a><a href="#result" class="hero-link">看省钱建议</a></div>
        </div>
        <div class="hero-route" aria-hidden="true">
          <div><TrainFront :size="21" /><span>设置通勤</span></div>
          <i></i>
          <div><CalendarCheck :size="21" /><span>核对日历</span></div>
          <i></i>
          <div><Database :size="21" /><span>比较费用</span></div>
        </div>
      </section>
      <p v-if="notice" class="status-note" role="status">{{ notice }}</p>
      <p v-if="storageWarning" class="status-note" role="status">浏览器存储不可用，当前计划只在本页有效。</p>
      <div class="workspace">
        <div class="planner">
          <CommuteSettings :settings="settings" @update="Object.assign(settings, $event)" @period="setPeriod" />
          <CalendarPanel :days="days" :start-date="settings.startDate" :end-date="days[days.length - 1].date" :daily-trips="settings.dailyTrips"
            :holiday-years="holidayInfo.map(({ year }) => year)" @day="updateDay" @batch="updateDays" />
        </div>
        <ResultOverview :result="result" :pending="pending" :failed="failed" :ride-count="totalRides" :prefer-no-waste="settings.target === 'waste'" @retry="retry" @policy="showPolicy = true" />
      </div>
      <ResultDetails v-if="result?.plan.rides" :result="result" :holiday-days="holidayDays" />
      <footer class="page-footer"><span>个人通勤规划 · 按当前配置估算</span><button type="button" class="text-button" @click="showPolicy = true">政策与数据来源</button></footer>
    </main>
    <PolicyDialog :open="showPolicy" @close="showPolicy = false" />
  </div>
</template>
