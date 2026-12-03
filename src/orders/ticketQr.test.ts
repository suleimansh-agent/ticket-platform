import jsQR from 'jsqr'
import { describe, expect, it } from 'vitest'
import { qrModules } from './ticketQr'

/** Draws the modules as a black-on-white RGBA image with a quiet zone, the way a phone camera would see the code. */
function toImage(rows: string[], scale = 4, quiet = 4) {
  const size = (rows.length + quiet * 2) * scale
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255)
  rows.forEach((row, y) =>
    [...row].forEach((module, x) => {
      if (module !== '1') return
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const i = (((y + quiet) * scale + dy) * size + (x + quiet) * scale + dx) * 4
          pixels.fill(0, i, i + 3)
        }
      }
    }),
  )
  return { pixels, size }
}

describe('qrModules', () => {
  it('makes a square QR code that reads back as the order number', () => {
    const rows = qrModules('TX-7K3P9QAB')
    expect(rows.length).toBeGreaterThanOrEqual(21)
    for (const row of rows) expect(row).toMatch(new RegExp(`^[01]{${rows.length}}$`))

    const { pixels, size } = toImage(rows)
    expect(jsQR(pixels, size, size)?.data).toBe('TX-7K3P9QAB')
  })
})
