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
