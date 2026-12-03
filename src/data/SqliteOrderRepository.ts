import type { DatabaseSync } from 'node:sqlite'
import { transaction } from './database.ts'
import type { CheckInResult, OrderRepository } from './OrderRepository.ts'
import type { Order } from './types.ts'

const SELECT_ORDERS = `
  SELECT o.data, c.checked_in_at FROM orders o LEFT JOIN check_ins c ON c.order_id = o.id`

/** Stores each order as JSON; the primary key refuses a second order with the same id. Check-ins have their own table. */
export class SqliteOrderRepository implements OrderRepository {
  private readonly db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
  }

  async createOrder(order: Order): Promise<void> {
    const { checkedInAt: _, ...stored } = order
    try {
      this.db
        .prepare('INSERT INTO orders (id, event_id, created_at, data) VALUES (?, ?, ?, ?)')
        .run(order.id, order.event.id, order.createdAt, JSON.stringify(stored))
    } catch (err) {
      if (err instanceof Error && /UNIQUE constraint failed: orders\.id/.test(err.message)) {
        throw new Error(`Order ${order.id} already exists`)
      }
      throw err
    }
  }

  async getOrder(id: string): Promise<Order | undefined> {
    return this.findOrder(id)
  }

  async listOrdersByEmail(email: string): Promise<Order[]> {
    return this.db
      .prepare(
        `${SELECT_ORDERS}
         WHERE lower(json_extract(o.data, '$.buyer.email')) = lower(?)
         ORDER BY o.created_at DESC, o.rowid DESC`,
      )
      .all(email.trim())
      .map(toOrder)
  }

  async listOrdersByEvent(eventId: string): Promise<Order[]> {
    return this.db
      .prepare(`${SELECT_ORDERS} WHERE o.event_id = ? ORDER BY o.created_at DESC, o.rowid DESC`)
      .all(eventId)
      .map(toOrder)
  }

  async checkIn(orderId: string, eventId: string, at: Date): Promise<CheckInResult> {
    return transaction(this.db, () => {
      const order = this.findOrder(orderId)
      if (!order) return { status: 'not-found' }
      if (order.event.id !== eventId) return { status: 'other-event' }
      if (order.checkedInAt) return { status: 'already-checked-in', order }
      const checkedInAt = at.toISOString()
      this.db.prepare('INSERT INTO check_ins (order_id, checked_in_at) VALUES (?, ?)').run(orderId, checkedInAt)
      return { status: 'checked-in', order: { ...order, checkedInAt } }
    })
  }

  private findOrder(id: string): Order | undefined {
    const row = this.db.prepare(`${SELECT_ORDERS} WHERE o.id = ?`).get(id)
    return row && toOrder(row)
  }
}

function toOrder(row: Record<string, unknown>): Order {
  const order = JSON.parse(row.data as string) as Order
  return row.checked_in_at ? { ...order, checkedInAt: row.checked_in_at as string } : order
}
