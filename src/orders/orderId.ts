// Letters and digits that are hard to confuse when read aloud or typed (no 0/O, 1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const LENGTH = 8

/** A random order number like "TX-7K3P9QAB" (31^8, about 850 billion possibilities). */
export function generateOrderId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH * 2))
  let id = ''
  // Rejection sampling keeps every character equally likely.
  for (const byte of bytes) {
    if (id.length === LENGTH) break
    if (byte < 256 - (256 % ALPHABET.length)) id += ALPHABET[byte % ALPHABET.length]
  }
  return id.length === LENGTH ? `TX-${id}` : generateOrderId()
}

/**
 * Reads an order number as it was typed, pasted or scanned ("tx-7k3p 9qab", "7K3P9QAB"): "TX-7K3P9QAB", or null when
 * it can't be one.
 */
export function parseOrderCode(input: string): string | null {
  const compact = input.toUpperCase().replace(/[\s-]/g, '')
  const match = /^(?:TX)?([A-Z0-9]{8})$/.exec(compact)
  return match ? `TX-${match[1]}` : null
}
