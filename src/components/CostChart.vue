<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { formatMoney } from '../utils/currency'
echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])
const props = defineProps<{ normalCents: number; optimizedCents: number }>()
const chartEl = ref<HTMLDivElement>()
let chart: echarts.ECharts | undefined
const option = computed<echarts.EChartsCoreOption>(() => ({
  animationDuration: 500,
  grid: { left: 8, right: 8, top: 16, bottom: 8, containLabel: true },
  xAxis: { type: 'category', data: ['普通乘车', '推荐方案'], axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#718096', fontSize: 12 } },
  yAxis: { type: 'value', show: false, max: Math.max(props.normalCents, props.optimizedCents) * 1.2 || 100 },
  tooltip: { trigger: 'item', valueFormatter: (value: unknown) => '¥' + formatMoney(Number(value)) },
  series: [{ type: 'bar', barWidth: 42, data: [
    { value: props.normalCents, itemStyle: { color: '#b8c8d9', borderRadius: [10, 10, 3, 3] } },
    { value: props.optimizedCents, itemStyle: { color: '#1da998', borderRadius: [10, 10, 3, 3] } },
  ], label: { show: true, position: 'top', formatter: (p: { value: string | number }) => '¥' + formatMoney(Number(p.value)), color: '#24364b', fontWeight: 700, fontSize: 12 } }],
}))
function render() { if (chart && option.value) chart.setOption(option.value, true) }
onMounted(async () => { await nextTick(); if (chartEl.value) { chart = echarts.init(chartEl.value); render(); window.addEventListener('resize', resize) } })
function resize() { chart?.resize() }
watch(option, render, { deep: true })
onBeforeUnmount(() => { window.removeEventListener('resize', resize); chart?.dispose() })
</script>
<template><div ref="chartEl" class="cost-chart" role="img" aria-label="普通乘车和推荐方案费用对比图"></div></template>
