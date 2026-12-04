import type { FarePolicy } from '../types'
// The official notice confirms the threshold and discount. Rounding remains an estimate.
export const farePolicy: FarePolicy = { thresholdCents: 9000, discountBasisPoints: 9000, rounding: 'floor', verification: 'pending' }
export const defaultFareCents = 700
export const farePolicySource = { source: '上海地铁票价及优惠措施', officialCheckedAt: '2026-12-04', configuredAt: '2026-12-02' }
