export type PolicyVerification = 'verified' | 'pending' | 'user_configured'
export type DayStatus = 'workday' | 'rest' | 'holiday' | 'makeup' | 'leave' | 'travel' | 'custom'
export type PaymentChannel = 'alipay' | 'wechat' | 'transit-card'
export interface HolidayRecord { date: string; type: 'holiday' | 'workday' | 'special'; name?: string; source?: string }
export interface DayOverride { status: DayStatus; rides: number }
export interface CommuteDay { date: string; rides: number; status: DayStatus; label: string; isManual: boolean; holidayName?: string; paymentChannel?: PaymentChannel }
export interface FarePolicy { thresholdCents: number; discountBasisPoints: number; rounding: 'floor' | 'round' | 'ceil'; verification: PolicyVerification }
export interface MetroPass { id: string; name: string; rides: number; priceCents: number; validityDays: number; verification: PolicyVerification }
export interface DailyFare { date: string; rides: number; rideFaresCents: number[]; totalCents: number; discountedRides: number }
export interface NormalFareResult { totalCents: number; rides: number; days: DailyFare[] }
export interface TicketPlan { passId: string; name: string; priceCents: number; rides: number; activationDate: string; expiryDate: string; ridesUsed: number; remainingRides: number; expiredRides: number; usedByDate: Record<string, number> }
export interface DailyCost { date: string; rides: number; ticketRides: number; ordinaryRides: number; totalCents: number; ticketCents: number; ordinaryCents: number; rideFaresCents: number[] }
export interface OptimizedPlan extends NormalFareResult { totalCents: number; normalCents: number; ticketSpendCents: number; ticketRidesUsed: number; ordinaryRides: number; expiredRides: number; remainingRides: number; tickets: TicketPlan[]; dailyCosts: DailyCost[]; explanation: string[]; approximate: false }
export interface AppSettings { singleFareCents: number; dailyTrips: number; startDate: string; endDate?: string; periodMode?: 'preset' | 'custom'; calculationDays: number; commuteWeekdays: number[]; paymentChannel: PaymentChannel; overrides: Record<string, DayOverride>; target: 'cost' | 'average' | 'waste' }
