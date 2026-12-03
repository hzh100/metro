import type { MetroPass, TicketPlan } from '../types'
import { addLocalDays } from '../utils/date'

export function createPassTicket(pass: MetroPass, activationDate: string): TicketPlan {
  return { passId: pass.id, name: pass.name, priceCents: pass.priceCents, rides: pass.rides, activationDate, expiryDate: addLocalDays(activationDate, pass.validityDays - 1), ridesUsed: 0, remainingRides: pass.rides, expiredRides: 0, usedByDate: {} }
}

export function consumePassRide(ticket: TicketPlan, date: string): TicketPlan | null {
  if (date < ticket.activationDate || date > ticket.expiryDate || ticket.remainingRides <= 0) return null
  return { ...ticket, ridesUsed: ticket.ridesUsed + 1, remainingRides: ticket.remainingRides - 1, usedByDate: { ...ticket.usedByDate, [date]: (ticket.usedByDate[date] ?? 0) + 1 } }
}

export function expirePass(ticket: TicketPlan, asOfDate: string): TicketPlan {
  if (asOfDate <= ticket.expiryDate || ticket.remainingRides === 0) return ticket
  return { ...ticket, expiredRides: ticket.expiredRides + ticket.remainingRides, remainingRides: 0 }
}
