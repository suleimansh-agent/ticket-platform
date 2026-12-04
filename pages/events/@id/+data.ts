import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getDiscountRepository, getEventRepository } from '../../../src/data'
import { discountStatus } from '../../../src/lib/discounts'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const event = await getEventRepository().getEvent(pageContext.routeParams.id)
  if (!event) throw render(404, 'This event does not exist.')
  // The checkout only asks for a code when one could work.
  const now = new Date()
  const codes = await getDiscountRepository().listCodes(event.id)
  return { event, offersDiscounts: codes.some((d) => discountStatus(d, now) === 'active') }
}
