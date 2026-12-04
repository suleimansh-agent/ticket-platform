// Runs on the server; the browser calls it over HTTP (see https://telefunc.com).
import { getDiscountRepository, getEventRepository, getOrderRepository } from '../../../src/data'
import type { PlaceOrderRequest, PlaceOrderResult } from '../../../src/lib/checkout'
import type { DiscountCheckResult } from '../../../src/lib/discounts'
import { checkDiscountCode } from '../../../src/orders/checkDiscount'
import { placeOrder } from '../../../src/orders/placeOrder'

export async function onPlaceOrder(request: PlaceOrderRequest): Promise<PlaceOrderResult> {
  return placeOrder(request, { events: getEventRepository(), orders: getOrderRepository(), discounts: getDiscountRepository() })
}

/** Whether a discount code works for the event right now, to show the new total before paying. Doesn't use it up. */
export async function onCheckDiscount(eventId: string, code: string): Promise<DiscountCheckResult> {
  return checkDiscountCode(eventId, code, { discounts: getDiscountRepository() })
}
