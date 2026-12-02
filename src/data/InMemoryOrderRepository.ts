import type { OrderRepository } from './OrderRepository.ts'
import type { Order } from './types.ts'

/** Keeps orders in process memory. Data resets when the server restarts. */
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>()

  async createOrder(order: Order): Promise<void> {
    if (this.orders.has(order.id)) throw new Error(`Order ${order.id} already exists`)
    this.orders.set(order.id, structuredClone(order))
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const order = this.orders.get(id)
    return order && structuredClone(order)
  }
}
