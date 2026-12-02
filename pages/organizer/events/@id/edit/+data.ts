import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getEventRepository } from '../../../../../src/data/index.ts'
import { eventToFormValues, ticketsSold, type EventFormValues } from '../../../../../src/organizer/eventForm.ts'
import type { FormState } from '../../../../../src/organizer/forms.ts'
import { requireOrganizer } from '../../../../../src/organizer/requireOrganizer.ts'
import { timeZoneOptions } from '../../../../../src/organizer/timeZones.ts'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const organizer = requireOrganizer(pageContext)
  const event = await getEventRepository().getEvent(pageContext.routeParams.id)
  // Other organizers' events look the same as missing ones.
  if (!event || event.organizerId !== organizer.id) throw render(404, 'This event does not exist.')
  const formState = pageContext.formState as FormState<EventFormValues> | undefined
  return {
    eventId: event.id,
    eventName: event.name,
    values: formState?.values ?? eventToFormValues(event),
    errors: formState?.errors ?? {},
    timeZones: timeZoneOptions(),
    sold: Object.fromEntries(event.ticketTypes.map((t) => [t.id, ticketsSold(t)])),
  }
}
