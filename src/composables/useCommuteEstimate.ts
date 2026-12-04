import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { CommuteEstimate, EstimateInput } from '../algorithms/estimateCommute'

export function useCommuteEstimate(input: () => EstimateInput) {
  const result = shallowRef<CommuteEstimate>()
  const pending = ref(true)
  const failed = ref(false)
  const attempt = ref(0)
  let worker: Worker | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let revision = 0

  function cancel() {
    revision += 1
    clearTimeout(timer)
    worker?.terminate()
    worker = undefined
  }
  watch([input, attempt], ([snapshot]) => {
    cancel()
    const current = revision
    result.value = undefined
    pending.value = true
    failed.value = false
    const finish = (estimate?: CommuteEstimate) => {
      if (current !== revision) return
      worker?.terminate()
      worker = undefined
      result.value = estimate
      pending.value = false
      failed.value = !estimate
    }
    timer = setTimeout(async () => {
      try {
        if (typeof Worker === 'undefined') {
          const { estimateCommute } = await import('../algorithms/estimateCommute')
          if (current === revision) finish(estimateCommute(snapshot))
          return
        }
        worker = new Worker(new URL('../algorithms/estimate.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = ({ data }: MessageEvent<CommuteEstimate>) => finish(data)
        worker.onerror = () => finish()
        worker.onmessageerror = () => finish()
        worker.postMessage(snapshot)
      } catch { finish() }
    }, 120)
  }, { immediate: true })
  onScopeDispose(cancel)
  return { result, pending, failed, retry: () => { attempt.value += 1 } }
}
