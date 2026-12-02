import type { MetroPass } from '../types'
// Candidate packages from the product brief. All remain explicitly unverified.
export const metroPasses: MetroPass[] = [
  { id: 'pass35', name: '35 次票', rides: 35, priceCents: 19000, validityDays: 30, verification: 'pending' },
  { id: 'pass45', name: '45 次票', rides: 45, priceCents: 21000, validityDays: 30, verification: 'pending' },
  { id: 'pass60', name: '60 次票', rides: 60, priceCents: 27000, validityDays: 30, verification: 'pending' },
  { id: 'pass90', name: '90 次票', rides: 90, priceCents: 39000, validityDays: 30, verification: 'pending' },
]
// Pending purchase and activation rules: tickets are bought and activated on their first use.
export const allowDeferredActivation = false
export const passPolicySource = { source: '项目需求文档候选套餐', officialCheckedAt: null, configuredAt: '2026-12-02' }
