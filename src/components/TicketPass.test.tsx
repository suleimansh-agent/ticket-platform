import { render, screen } from '@testing-library/react'
import jsQR from 'jsqr'
import { describe, expect, it } from 'vitest'
import { qrModules } from '../orders/ticketQr'
import { plainOrder, seatedOrder } from '../test/orders'
import { TicketPass } from './TicketPass'

/** Paints the SVG path's rectangles ("M x y h w v1 h-w z") into an RGBA image, as a camera would see the code. */
function readQr(svg: SVGElement): string | undefined {
  const extent = Number(svg.getAttribute('viewBox')!.split(' ')[2])
  const scale = 4
  const size = extent * scale
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255)
  const d = svg.querySelector('path')!.getAttribute('d')!
  for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let py = Number(y) * scale; py < (Number(y) + 1) * scale; py++) {
      const start = (py * size + Number(x) * scale) * 4
      for (let i = start; i < start + Number(w) * scale * 4; i += 4) pixels.fill(0, i, i + 3)
    }
  }
  return jsQR(pixels, size, size)?.data
}

describe('TicketPass', () => {
  it('shows a QR code holding the order number, and what the ticket is for', () => {
    const order = seatedOrder()
    render(<TicketPass order={order} qrRows={qrModules(order.id)} />)

    const qr = screen.getByRole('img', { name: 'QR code of order TX-SEAT2222' })
    expect(readQr(qr as unknown as SVGElement)).toBe('TX-SEAT2222')
    expect(screen.getByText('TX-SEAT2222')).toBeInTheDocument()
    expect(screen.getByText('Show this code at the entrance.')).toBeInTheDocument()

    expect(screen.getByRole('heading', { level: 1, name: 'Winter Chamber Concert' })).toBeInTheDocument()
    expect(screen.getByText('Sat, Jan 23, 2027, 7:30 PM')).toBeInTheDocument()
    expect(screen.getByText(/Lindenhof Theatre, Vienna\s*Lindengasse 21/)).toBeInTheDocument()
    expect(screen.getByText('2 × VIP')).toBeInTheDocument()
    expect(screen.getByText('Stalls, row A, seat 1; Stalls, row A, seat 2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← My tickets' })).toHaveAttribute('href', '/tickets')
  })

  it('says when the ticket was checked in, in the venue time', () => {
    const order = plainOrder({ checkedInAt: '2027-03-18T08:40:00.000Z' })
    render(<TicketPass order={order} qrRows={qrModules(order.id)} />)
    expect(screen.getByText(/Checked in on/)).toHaveTextContent('Checked in on Thu, Mar 18, 2027, 8:40 AM')
    expect(screen.queryByText('Show this code at the entrance.')).not.toBeInTheDocument()
  })
})
