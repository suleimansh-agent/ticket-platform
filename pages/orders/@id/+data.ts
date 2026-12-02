import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getOrderRepository } from '../../../src/data'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const order = await getOrderRepository().getOrder(pageContext.routeParams.id)
  if (!order) throw render(404, 'We could not find this order.')
  return { order }
}
