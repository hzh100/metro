<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { ChevronDown, ListChecks, Ticket } from 'lucide-vue-next'
import type { CommuteEstimate } from '../algorithms/estimateCommute'
import { formatMoney } from '../utils/currency'
import { summarizePlan } from '../utils/planSummary'

const CostChart = defineAsyncComponent(() => import('./CostChart.vue'))
const props = defineProps<{ result: CommuteEstimate; holidayDays: number }>()
const comparisonOpen = ref(false)
const dailyOpen = ref(false)
const dailyRows = computed(() => {
  let cumulative = 0
  return props.result.plan.dailyCosts.map((row) => ({ ...row, cumulative: cumulative += row.totalCents }))
})
function differenceText(normal: number, cost: number) {
  const difference = normal - cost
  return difference === 0 ? '支出相同' : `${difference > 0 ? '少花' : '多花'} ¥${formatMoney(Math.abs(difference))}`
}
</script>

<template>
  <section id="result-details" class="panel" aria-labelledby="details-title">
    <header class="section-heading">
      <div class="section-icon"><ListChecks :size="21" /></div>
      <div><h2 id="details-title">购票计划与费用明细</h2><p>{{ result.plan.explanation[0] }}</p></div>
    </header>
    <section v-if="result.plan.tickets.length" class="purchase-plan" aria-labelledby="purchase-title">
      <h3 id="purchase-title">什么时候买票</h3>
      <p>按计算出来的日期首次使用，整张票的价格当天计入支出。<template v-if="holidayDays">周期内含 {{ holidayDays }} 天未安排乘车的节假日，计算已计入这些停乘日期。</template></p>
      <ol class="ticket-list">
        <li v-for="(ticket, index) in result.plan.tickets" :key="`${ticket.passId}-${index}`" class="ticket-card">
          <div class="ticket-heading"><Ticket :size="19" /><div><strong>{{ ticket.name }}</strong><span>¥{{ formatMoney(ticket.priceCents) }}</span></div></div>
          <p>购买并启用 {{ ticket.activationDate }} · 有效至 {{ ticket.expiryDate }}</p>
          <p>已计划使用 {{ ticket.ridesUsed }} / {{ ticket.rides }} 次<template v-if="ticket.remainingRides"> · 周期结束时剩余 {{ ticket.remainingRides }} 次</template><template v-if="ticket.expiredRides"> · 到期作废 {{ ticket.expiredRides }} 次</template></p>
          <details class="advanced">
            <summary>查看覆盖日期 <ChevronDown :size="16" /></summary>
            <ul class="usage-dates"><li v-for="(rides, date) in ticket.usedByDate" :key="date">{{ date }} · {{ rides }} 次</li></ul>
          </details>
        </li>
      </ol>
    </section>
    <details class="advanced" @toggle="comparisonOpen = ($event.target as HTMLDetailsElement).open">
      <summary>对比普通乘车和各档计次票 <ChevronDown :size="17" /></summary>
      <div v-if="comparisonOpen" class="comparison-body">
        <p class="note">单张票方案会选一个支出最低的启用日，其他行程按次付费。推荐方案也会比较多张票接续和不同套餐组合。</p>
        <CostChart :normal-cents="result.plan.normalCents" :optimized-cents="result.plan.totalCents" />
        <ul class="comparison-list">
          <li><div><strong>全部普通乘车</strong><p>{{ result.plan.rides }} 次 · 每次约 ¥{{ formatMoney(Math.round(result.plan.normalCents / result.plan.rides)) }}</p></div><strong>¥{{ formatMoney(result.plan.normalCents) }}</strong></li>
          <li v-for="{ pass, plan } in result.scenarios" :key="pass.id">
            <div><strong>买 1 张{{ pass.name }}</strong>
              <p>{{ plan.tickets[0]?.activationDate }} 启用 · {{ pass.validityDays }} 天有效 · {{ differenceText(plan.normalCents, plan.totalCents) }}</p>
              <p class="note">{{ summarizePlan(plan) }}</p>
            </div>
            <strong>¥{{ formatMoney(plan.totalCents) }}</strong>
          </li>
          <li><div><strong>当前推荐</strong><p>{{ summarizePlan(result.plan) }}</p></div><strong>¥{{ formatMoney(result.plan.totalCents) }}</strong></li>
        </ul>
      </div>
    </details>
    <details class="advanced" @toggle="dailyOpen = ($event.target as HTMLDetailsElement).open">
      <summary>查看每天的账单 <ChevronDown :size="17" /></summary>
      <div v-if="dailyOpen" class="daily-entries">
        <details v-for="row in dailyRows" :key="row.date" class="daily-row">
          <summary><span>{{ row.date }}</span><small>{{ row.rides }} 次</small><strong>¥{{ formatMoney(row.totalCents) }}</strong><ChevronDown :size="15" /></summary>
          <p>截至当天累计 ¥{{ formatMoney(row.cumulative) }}<template v-if="row.ticketCents"> · 购票 ¥{{ formatMoney(row.ticketCents) }}</template><template v-if="row.ticketRides"> · 计次票乘车 {{ row.ticketRides }} 次</template><template v-if="row.ordinaryRides"> · 普通乘车 {{ row.ordinaryRides }} 次，¥{{ formatMoney(row.ordinaryCents) }}</template></p>
        </details>
      </div>
    </details>
  </section>
</template>
