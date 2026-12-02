import { describe, expect, it } from 'vitest'
import { generateOrderId } from './orderId'

describe('generateOrderId', () => {
  it('makes readable, unambiguous, unique order numbers', () => {
    const ids = Array.from({ length: 1000 }, generateOrderId)
    for (const id of ids) expect(id).toMatch(/^TX-[A-HJKMNP-Z2-9]{8}$/)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
