import { describe, expect, it } from 'vitest'
import { generateOrderId, parseOrderCode } from './orderId'

describe('parseOrderCode', () => {
  it('reads order numbers as typed, pasted or scanned', () => {
    expect(parseOrderCode('TX-7K3P9QAB')).toBe('TX-7K3P9QAB')
    expect(parseOrderCode('  tx-7k3p9qab\n')).toBe('TX-7K3P9QAB')
    expect(parseOrderCode('TX 7K3P 9QAB')).toBe('TX-7K3P9QAB')
    expect(parseOrderCode('7K3P9QAB')).toBe('TX-7K3P9QAB')
    expect(parseOrderCode('TX7K3P9QAB')).toBe('TX-7K3P9QAB')
    // The random part may itself start with "TX".
    expect(parseOrderCode('TXABCDEF')).toBe('TX-TXABCDEF')
  })

  it('reads every generated order number back unchanged', () => {
    for (let i = 0; i < 100; i++) {
      const id = generateOrderId()
      expect(parseOrderCode(id)).toBe(id)
    }
  })

  it('refuses what cannot be an order number', () => {
    for (const input of ['', '   ', 'TX-', 'TX-7K3P9QA', 'TX-7K3P9QABC', 'TX-7K3P9QA!', 'https://example.com/TX-7K3P9QAB']) {
      expect(parseOrderCode(input)).toBeNull()
    }
  })
})
