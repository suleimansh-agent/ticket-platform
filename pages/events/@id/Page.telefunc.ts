// Runs on the server; the browser calls it over HTTP (see https://telefunc.com).
import { getEventRepository, getOrderRepository } from '../../../src/data'
import type { PlaceOrderRequest, PlaceOrderResult } from '../../../src/lib/checkout'
import { placeOrder } from '../../../src/orders/placeOrder'

export async function onPlaceOrder(request: PlaceOrderRequest): Promise<PlaceOrderResult> {
  return placeOrder(request, { events: getEventRepository(), orders: getOrderRepository() })
}
