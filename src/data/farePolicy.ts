import type { FarePolicy } from '../types'
// Candidate values from the product brief; confirm against current official terms before real-world use.
export const farePolicy: FarePolicy = { thresholdCents: 9000, discountBasisPoints: 9000, rounding: 'floor', verification: 'pending' }
export const defaultFareCents = 700
export const farePolicySource = { source: '项目需求文档候选规则', officialCheckedAt: null, configuredAt: '2026-12-02' }
