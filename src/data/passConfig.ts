import type { MetroPass } from '../types'
// The pass is valid on the activation day and the following 30 calendar days.
export const passValidityDays = 31
export const metroPasses: MetroPass[] = [
  { id: 'pass35', name: '35 次票', rides: 35, priceCents: 19000, validityDays: passValidityDays, verification: 'verified' },
  { id: 'pass45', name: '45 次票', rides: 45, priceCents: 21000, validityDays: passValidityDays, verification: 'verified' },
  { id: 'pass60', name: '60 次票', rides: 60, priceCents: 27000, validityDays: passValidityDays, verification: 'verified' },
  { id: 'pass90', name: '90 次票', rides: 90, priceCents: 39000, validityDays: passValidityDays, verification: 'verified' },
]
// Estimates charge the purchase on the day the pass is activated and first used.
export const allowDeferredActivation = false
export const passPolicySource = { source: '上海地铁票价及优惠措施', url: 'https://cmp.whlyj.sh.gov.cn/CMP/news_view.ac?id=cfc0e0dc94c54753b93fccb733bccc5a', officialCheckedAt: '2026-12-04', configuredAt: '2026-12-04' }
