<script setup lang="ts">
import { CircleHelp } from 'lucide-vue-next'
import AppDialog from './AppDialog.vue'
import { farePolicy, farePolicySource } from '../data/farePolicy'
import { metroPasses, passPolicySource, passValidityDays } from '../data/passConfig'
import { holidayInfo } from '../data/holidays'
import { formatMoney } from '../utils/currency'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const roundingText = { floor: '向下取整到分', ceil: '向上取整到分', round: '四舍五入到分' }[farePolicy.rounding]
</script>

<template>
  <AppDialog :open="props.open" title="政策与数据说明" heading-id="policy-title" @close="emit('close')">
    <div class="dialog-body policy-body">
      <p class="policy-alert"><CircleHelp :size="19" /> 票种、价格和有效期已按 <a :href="passPolicySource.url" target="_blank" rel="noopener noreferrer">上海地铁公告</a> 核对。</p>
      <article><h3>普通乘车优惠</h3><p>同一自然月内使用同一支付渠道，累计满 ¥{{ formatMoney(farePolicy.thresholdCents) }} 后，后续普通乘车按 {{ farePolicy.discountBasisPoints / 1000 }} 折。跨月重新累计，计次票相关费用不参与累计。折后金额估算时{{ roundingText }}。核对日期 {{ farePolicySource.officialCheckedAt }}。</p></article>
      <article><h3>计次票套餐</h3><ul><li v-for="pass in metroPasses" :key="pass.id">{{ pass.name }} · ¥{{ formatMoney(pass.priceCents) }}</li></ul>
        <p>激活当天及之后 {{ passValidityDays - 1 }} 个自然日的运营时段内有效，共 {{ passValidityDays }} 天。完成一次独立的进出站行程扣 1 次，符合条件的虚拟换乘按同一行程填写。估算按首次使用当天购票并激活，票款全额计入当天。</p></article>
      <article><h3>适用范围</h3><p>计次票仅限上海轨道交通使用，范围不含磁浮、金山铁路、市域线（含机场联络线）和公交。</p></article>
      <article><h3>节假日安排</h3><ul><li v-for="item in holidayInfo" :key="item.year">{{ item.year }} 年 · <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.source }}</a>（{{ item.lastUpdated }}）</li></ul><p>其他年份按每周通勤安排估算。个人日历调整优先于自动安排。</p></article>
      <button type="button" class="primary-button" @click="emit('close')">知道了</button>
    </div>
  </AppDialog>
</template>
