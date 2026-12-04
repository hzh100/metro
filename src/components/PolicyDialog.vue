<script setup lang="ts">
import { CircleHelp } from 'lucide-vue-next'
import AppDialog from './AppDialog.vue'
import { farePolicy, farePolicySource } from '../data/farePolicy'
import { metroPasses, passPolicySource } from '../data/passConfig'
import { holidayInfo } from '../composables/useCommuteSettings'
import { formatMoney } from '../utils/currency'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const roundingText = { floor: '向下取整到分', ceil: '向上取整到分', round: '四舍五入到分' }[farePolicy.rounding]
</script>

<template>
  <AppDialog :open="props.open" title="政策与数据说明" heading-id="policy-title" @close="emit('close')">
    <div class="dialog-body policy-body">
      <p class="policy-alert"><CircleHelp :size="19" /> 优惠和计次票参数来自项目候选配置，仍待官方核实。实际扣费以官方渠道为准。</p>
      <article><h3>普通乘车优惠</h3><p>当前按同一自然月、同一支付方式累计原价满 ¥{{ formatMoney(farePolicy.thresholdCents) }} 后，后续普通乘车按 {{ farePolicy.discountBasisPoints / 1000 }} 折估算，折后{{ roundingText }}。计次票乘车不参与累计，跨月重新累计。配置记录 {{ farePolicySource.configuredAt }}。</p></article>
      <article><h3>计次票套餐</h3><ul><li v-for="pass in metroPasses" :key="pass.id">{{ pass.name }} · ¥{{ formatMoney(pass.priceCents) }} · {{ pass.validityDays }} 个自然日</li></ul>
        <p>按首次使用当天购买并激活，当天算第 1 天。用完或到期后可接续购买，购买价全额计入当前周期。配置记录 {{ passPolicySource.configuredAt }}。</p></article>
      <article><h3>适用范围</h3><p>普通上海地铁通勤。机场联络线、市域铁路、磁浮和公交采用其他票制。</p></article>
      <article><h3>节假日安排</h3><ul><li v-for="item in holidayInfo" :key="item.year">{{ item.year }} 年 · {{ item.source }}（{{ item.lastUpdated }}）</li></ul><p>其他年份按每周通勤安排估算。个人日历调整优先于自动安排。</p></article>
      <button type="button" class="primary-button" @click="emit('close')">知道了</button>
    </div>
  </AppDialog>
</template>
