import type { CheckInResult, OrderRepository } from './OrderRepository.ts'
import type { Order } from './types.ts'

/** Keeps orders in process memory. Data resets when the server restarts. */
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>()

  async createOrder(order: Order): Promise<void> {
    if (this.orders.has(order.id)) throw new Error(`Order ${order.id} already exists`)
    const { checkedInAt: _, ...stored } = order
    this.orders.set(order.id, structuredClone(stored))
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const order = this.orders.get(id)
    return order && structuredClone(order)
  }

  async listOrdersByEmail(email: string): Promise<Order[]> {
    const wanted = email.trim().toLowerCase()
    return this.newestFirst((order) => order.buyer.email.toLowerCase() === wanted)
  }

  async listOrdersByEvent(eventId: string): Promise<Order[]> {
    return this.newestFirst((order) => order.event.id === eventId)
  }

  async checkIn(orderId: string, eventId: string, at: Date): Promise<CheckInResult> {
    const order = this.orders.get(orderId)
    if (!order) return { status: 'not-found' }
    if (order.event.id !== eventId) return { status: 'other-event' }
    if (order.checkedInAt) return { status: 'already-checked-in', order: structuredClone(order) }
    order.checkedInAt = at.toISOString()
    return { status: 'checked-in', order: structuredClone(order) }
  }

  private newestFirst(keep: (order: Order) => boolean): Order[] {
    // Map keeps insertion order, so reversing puts orders placed in the same instant newest first too.
    return [...this.orders.values()]
      .reverse()
      .filter(keep)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
      .map((order) => structuredClone(order))
  }
}
