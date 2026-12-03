import { describe, expect, it } from 'vitest'
import { consumePassRide, createPassTicket, expirePass } from './passSimulation'
import type { MetroPass } from '../types'

const pass: MetroPass = { id: 'small', name: '3次票', rides: 3, priceCents: 900, validityDays: 2, verification: 'pending' }

describe('pass lifecycle', () => {
  it('counts usage and remaining rides on the activation date and last valid date', () => {
    let ticket = createPassTicket(pass, '2024-02-28')
    ticket = consumePassRide(ticket, '2024-02-28')!
    ticket = consumePassRide(ticket, '2024-02-29')!
    expect(ticket.expiryDate).toBe('2024-02-29')
    expect(ticket.ridesUsed).toBe(2)
    expect(ticket.remainingRides).toBe(1)
    expect(consumePassRide(ticket, '2024-03-01')).toBeNull()
  })

  it('moves unused rides to expired counts only after the validity period', () => {
    const ticket = createPassTicket(pass, '2026-01-01')
    expect(expirePass(ticket, '2026-01-02').expiredRides).toBe(0)
    expect(expirePass(ticket, '2026-01-03')).toMatchObject({ remainingRides: 0, expiredRides: 3 })
  })
})
