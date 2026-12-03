import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getEventRepository, getOrderRepository } from '../../../../../src/data/index.ts'
import { requireOrganizer } from '../../../../../src/organizer/requireOrganizer.ts'
import { loadEventSales } from '../../../../../src/organizer/sales.ts'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const organizer = requireOrganizer(pageContext)
  const sales = await loadEventSales(
    { events: getEventRepository(), orders: getOrderRepository() },
    pageContext.routeParams.id,
    organizer.id,
  )
  // Other organizers' events look the same as missing ones.
  if (!sales) throw render(404, 'This event does not exist.')
  const { event, report } = sales
  return {
    event: {
      id: event.id,
      name: event.name,
      startsAt: event.startsAt,
      timeZone: event.timeZone,
      venueName: event.venue.name,
      currency: event.currency,
    },
    report,
    // The search typed before a full page load (the search form also works without JavaScript).
    query: pageContext.urlParsed.search.q ?? '',
  }
}
