import { getEventRepository, toEventSummary } from '../../src/data'

export type Data = Awaited<ReturnType<typeof data>>

export async function data() {
  const events = await getEventRepository().listEvents()
  return { events: events.map(toEventSummary) }
}
