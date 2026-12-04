// Server-only entry point of the data layer. Import it from +data hooks,
// telefunctions and other server code (all run on the server), never from components.
import type { DatabaseSync } from 'node:sqlite'
import { openDatabase } from './database.ts'
import type { DiscountRepository } from './DiscountRepository.ts'
import type { EventRepository } from './EventRepository.ts'
import { OrganizerRepository } from './OrganizerRepository.ts'
import type { OrderRepository } from './OrderRepository.ts'
import { sampleEvents } from './sampleEvents.ts'
import { SqliteDiscountRepository } from './SqliteDiscountRepository.ts'
import { SqliteEventRepository } from './SqliteEventRepository.ts'
import { SqliteOrderRepository } from './SqliteOrderRepository.ts'

export type { EventRepository, ReserveSeatsResult, ReserveTicketsResult, TicketQuantity } from './EventRepository.ts'
export type { CheckInResult, OrderRepository } from './OrderRepository.ts'
export type { DiscountRepository, RedeemDiscountResult } from './DiscountRepository.ts'
export type { OrganizerRepository } from './OrganizerRepository.ts'
export type {
  Buyer,
  DiscountCode,
  Event,
  EventSummary,
  Order,
  OrderDiscount,
  OrderLine,
  OrderSeat,
  Organizer,
  Seat,
  SeatMap,
  SeatRow,
  SeatSection,
  TicketType,
  Venue,
  VenueInfo,
} from './types.ts'
export { toEventSummary, venueInfo } from './summary.ts'

/** Where the SQLite file lives; set DATABASE_PATH to move it. */
export const databasePath = process.env.DATABASE_PATH || 'data/tixly.db'

interface DataLayer {
  db: DatabaseSync
  events: SqliteEventRepository
  orders: SqliteOrderRepository
  organizers: OrganizerRepository
  discounts: SqliteDiscountRepository
}

// The Express server (plain Node) and the +data hooks and telefunctions (loaded through Vite) each
// get their own copy of this module, so the connection lives on globalThis to keep one per process.
const store = globalThis as typeof globalThis & { __tixlyData?: DataLayer }

function dataLayer(): DataLayer {
  if (!store.__tixlyData) {
    const db = openDatabase(databasePath)
    const events = new SqliteEventRepository(db)
    // A fresh database starts with the sample events so the site isn't empty.
    events.seedIfEmpty(sampleEvents)
    store.__tixlyData = {
      db,
      events,
      orders: new SqliteOrderRepository(db),
      organizers: new OrganizerRepository(db),
      discounts: new SqliteDiscountRepository(db),
    }
  }
  return store.__tixlyData
}

/** The repositories the app uses. Swap the implementations here to change storage. */
export function getEventRepository(): EventRepository {
  return dataLayer().events
}

export function getOrderRepository(): OrderRepository {
  return dataLayer().orders
}

export function getOrganizerRepository(): OrganizerRepository {
  return dataLayer().organizers
}

export function getDiscountRepository(): DiscountRepository {
  return dataLayer().discounts
}
