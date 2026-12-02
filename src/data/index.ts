// Server-only entry point of the data layer. Import it from +data hooks
// (which run on the server), never from components.
import type { EventRepository } from './EventRepository'
import { InMemoryEventRepository } from './InMemoryEventRepository'
import { sampleEvents } from './sampleEvents'

export type { EventRepository } from './EventRepository'
export type { Event, EventSummary, TicketType, Venue } from './types'
export { toEventSummary } from './summary'

let repository: EventRepository | undefined

/** The repository the app uses. Swap the implementation here to change storage. */
export function getEventRepository(): EventRepository {
  repository ??= new InMemoryEventRepository(sampleEvents)
  return repository
}
