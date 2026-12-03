import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getOrderRepository } from '../../../src/data'
import { qrModules } from '../../../src/orders/ticketQr'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const order = await getOrderRepository().getOrder(pageContext.routeParams.id)
  if (!order) throw render(404, 'We could not find this ticket.')
  // The QR code holds just the order number, which the organizer's check-in page reads.
  return { order, qrRows: qrModules(order.id) }
}
