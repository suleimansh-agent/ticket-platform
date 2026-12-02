import type { PageContextServer } from 'vike/types'
import { getEventRepository, toEventSummary } from '../../../src/data/index.ts'
import { ticketsSold, totalForSale } from '../../../src/organizer/eventForm.ts'
import { requireOrganizer } from '../../../src/organizer/requireOrganizer.ts'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const organizer = requireOrganizer(pageContext)
  const events = await getEventRepository().listEventsByOrganizer(organizer.id)
  const savedId = pageContext.urlParsed.search.saved
  return {
    organizerName: organizer.name,
    events: events.map((event) => ({
      ...toEventSummary(event),
      sold: event.ticketTypes.reduce((sum, t) => sum + ticketsSold(t), 0),
      forSale: event.ticketTypes.reduce((sum, t) => sum + totalForSale(t), 0),
    })),
    savedName: events.find((event) => event.id === savedId)?.name ?? null,
  }
}
