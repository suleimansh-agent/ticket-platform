import type { DatabaseSync } from 'node:sqlite'
import type { OrderRepository } from './OrderRepository.ts'
import type { Order } from './types.ts'

/** Stores each order as JSON; the primary key refuses a second order with the same id. */
export class SqliteOrderRepository implements OrderRepository {
  private readonly db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
  }

  async createOrder(order: Order): Promise<void> {
    try {
      this.db
        .prepare('INSERT INTO orders (id, event_id, created_at, data) VALUES (?, ?, ?, ?)')
        .run(order.id, order.event.id, order.createdAt, JSON.stringify(order))
    } catch (err) {
      if (err instanceof Error && /UNIQUE constraint failed: orders\.id/.test(err.message)) {
        throw new Error(`Order ${order.id} already exists`)
      }
      throw err
    }
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const row = this.db.prepare('SELECT data FROM orders WHERE id = ?').get(id)
    return row ? (JSON.parse(row.data as string) as Order) : undefined
  }
}
