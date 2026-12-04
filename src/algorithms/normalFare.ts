import type { CommuteDay, FarePolicy, NormalFareResult, PaymentChannel } from '../types'
export function ordinaryRideCharge(fareCents: number, gross: number, policy: FarePolicy): number {
  if (gross < policy.thresholdCents) return fareCents
  const { discountBasisPoints, rounding } = policy
  const value = fareCents * discountBasisPoints / 10000
  return rounding === 'ceil' ? Math.ceil(value) : rounding === 'round' ? Math.round(value) : Math.floor(value)
}
export function simulateNormalFare(days: CommuteDay[], fareCents: number, defaultChannel: PaymentChannel, policy: FarePolicy): NormalFareResult {
  const monthlyGross = new Map<string, number>()
  const daily = days.map((day) => {
    const key = day.date.slice(0, 7) + ':' + (day.paymentChannel ?? defaultChannel); let gross = monthlyGross.get(key) ?? 0
    const rideFaresCents: number[] = []; let discountedRides = 0
    for (let ride = 0; ride < day.rides; ride += 1) {
      const discounted = gross >= policy.thresholdCents
      const charge = ordinaryRideCharge(fareCents, gross, policy)
      rideFaresCents.push(charge); if (discounted) discountedRides += 1; gross += fareCents
    }
    monthlyGross.set(key, gross)
    return { date: day.date, rides: day.rides, rideFaresCents, totalCents: rideFaresCents.reduce((sum, value) => sum + value, 0), discountedRides }
  })
  return { totalCents: daily.reduce((sum, day) => sum + day.totalCents, 0), rides: daily.reduce((sum, day) => sum + day.rides, 0), days: daily }
}
