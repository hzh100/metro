<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, CalendarCheck, ChartNoAxesColumnIncreasing, CircleHelp, LoaderCircle, Ticket, Wallet } from 'lucide-vue-next'
import type { CommuteEstimate } from '../algorithms/estimateCommute'
import { formatMoney } from '../utils/currency'

const props = defineProps<{ result?: CommuteEstimate; pending: boolean; failed: boolean; rideCount: number; preferNoWaste: boolean }>()
const emit = defineEmits<{ policy: []; retry: [] }>()
const plan = computed(() => props.result?.plan)
const firstTicket = computed(() => plan.value?.tickets[0])
const savings = computed(() => plan.value ? plan.value.normalCents - plan.value.totalCents : 0)
const average = computed(() => plan.value?.rides ? Math.round(plan.value.totalCents / plan.value.rides) : 0)
</script>

<template>
  <section id="result" class="panel result-panel" aria-labelledby="result-title" :aria-busy="pending">
    <header class="section-heading">
      <div class="section-icon"><ChartNoAxesColumnIncreasing :size="21" /></div>
      <div><h2 id="result-title">查看省钱建议</h2><p>按当前配置估算 · {{ rideCount }} 次乘车</p></div>
    </header>
    <div v-if="pending" class="result-state" role="status"><LoaderCircle :size="22" class="spinner" /> 正在更新费用…</div>
    <div v-else-if="failed" class="result-state" role="alert">计算暂时失败。<button class="secondary-button" type="button" @click="emit('retry')">重试</button></div>
    <div v-else-if="plan && !plan.rides" class="result-state" role="status"><CalendarCheck :size="22" />这段时间没有安排乘车。调整每周通勤日或日历后，费用会自动更新。</div>
    <template v-else-if="plan">
      <div class="recommendation" aria-live="polite">
        <div class="recommendation-label"><component :is="firstTicket ? Ticket : Wallet" :size="17" /> {{ firstTicket ? '推荐购票' : '推荐普通乘车' }}</div>
        <h3>{{ firstTicket ? `先买 1 张${firstTicket.name}` : '继续按次付费' }}</h3>
        <p v-if="firstTicket">{{ firstTicket.activationDate }} 首次乘车时启用，票价 ¥{{ formatMoney(firstTicket.priceCents) }}。{{ plan.tickets.length > 1 ? `整个周期预计用 ${plan.tickets.length} 张。` : '' }}</p>
        <p v-else-if="preferNoWaste">按次付费，不会留下未用的计次票额。</p>
        <p v-else>按当前通勤安排，买计次票不会降低总支出。</p>
      </div>
      <dl class="result-metrics">
        <div class="metric-main"><dt>推荐方案总支出</dt><dd>¥{{ formatMoney(plan.totalCents) }}</dd></div>
        <div><dt>预计节省</dt><dd class="savings">¥{{ formatMoney(savings) }}</dd></div>
        <div><dt>全部普通乘车</dt><dd>¥{{ formatMoney(plan.normalCents) }}</dd></div>
        <div><dt>平均每次支出</dt><dd>¥{{ formatMoney(average) }}<small> / 次</small></dd></div>
      </dl>
      <a href="#result-details" class="secondary-button compare-link">查看购票计划和费用明细 <ArrowDown :size="16" /></a>
    </template>
    <button type="button" class="text-button policy-link" @click="emit('policy')"><CircleHelp :size="16" /> 计次票和优惠规则待官方核实</button>
  </section>
</template>
