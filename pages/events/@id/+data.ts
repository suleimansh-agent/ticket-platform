import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getEventRepository } from '../../../src/data'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const event = await getEventRepository().getEvent(pageContext.routeParams.id)
  if (!event) throw render(404, 'This event does not exist.')
  return { event }
}
