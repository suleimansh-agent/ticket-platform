// Server-only entry point of the data layer. Import it from +data hooks,
// telefunctions and other server code (all run on the server), never from components.
import type { EventRepository } from './EventRepository'
import { InMemoryEventRepository } from './InMemoryEventRepository'
import { InMemoryOrderRepository } from './InMemoryOrderRepository'
import type { OrderRepository } from './OrderRepository'
import { sampleEvents } from './sampleEvents'

export type { EventRepository, ReserveTicketsResult, TicketQuantity } from './EventRepository'
export type { OrderRepository } from './OrderRepository'
export type { Buyer, Event, EventSummary, Order, OrderLine, TicketType, Venue } from './types'
export { toEventSummary } from './summary'

let eventRepository: EventRepository | undefined
let orderRepository: OrderRepository | undefined

/** The repository the app uses. Swap the implementation here to change storage. */
export function getEventRepository(): EventRepository {
  eventRepository ??= new InMemoryEventRepository(sampleEvents)
  return eventRepository
}

export function getOrderRepository(): OrderRepository {
  orderRepository ??= new InMemoryOrderRepository()
  return orderRepository
}
