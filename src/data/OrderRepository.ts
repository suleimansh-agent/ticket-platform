import type { Order } from './types'

/** Storage-agnostic access to orders, like `EventRepository` for events. */
export interface OrderRepository {
  /** Stores a new order. Throws if an order with the same id exists. */
  createOrder(order: Order): Promise<void>
  getOrder(id: string): Promise<Order | undefined>
}
