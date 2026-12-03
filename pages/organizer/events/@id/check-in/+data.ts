import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getEventRepository } from '../../../../../src/data/index.ts'
import { requireOrganizer } from '../../../../../src/organizer/requireOrganizer.ts'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const organizer = requireOrganizer(pageContext)
  const event = await getEventRepository().getEvent(pageContext.routeParams.id)
  // Other organizers' events look the same as missing ones.
  if (!event || event.organizerId !== organizer.id) throw render(404, 'This event does not exist.')
  return {
    event: { id: event.id, name: event.name, startsAt: event.startsAt, timeZone: event.timeZone, venueName: event.venue.name },
    // Set by the server after a code was sent (server/organizer.ts).
    outcome: pageContext.checkIn ?? null,
  }
}
