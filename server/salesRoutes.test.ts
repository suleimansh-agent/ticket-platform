// @vitest-environment node
// The Sales page's CSV downloads (orders and attendees), with a stand-in for Vike's rendering.
import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { InMemoryDiscountRepository } from '../src/data/InMemoryDiscountRepository.ts'
import { InMemoryEventRepository } from '../src/data/InMemoryEventRepository.ts'
import { InMemoryOrderRepository } from '../src/data/InMemoryOrderRepository.ts'
import type { OrganizerRepository } from '../src/data/OrganizerRepository.ts'
import type { Organizer } from '../src/data/types.ts'
import { plainOrder, seatedOrder } from '../src/test/orders.ts'
import { seatedEvent } from '../src/test/seatedEvent.ts'
import { organizerRoutes, type RenderPage } from './organizer.ts'

const owner: Organizer = { id: 'org-1', name: 'Owner', email: 'owner@example.com' }
const other: Organizer = { id: 'org-2', name: 'Other', email: 'other@example.com' }

let baseUrl = ''
let close = () => {}

beforeAll(async () => {
  const events = new InMemoryEventRepository([{ ...seatedEvent(), organizerId: owner.id }])
  const orders = new InMemoryOrderRepository()
  const recital = { ...plainOrder().event, id: 'recital', currency: 'EUR', timeZone: 'Europe/Vienna' }
  await orders.createOrder(plainOrder({ id: 'TX-AAAA2222', event: recital }))
  await orders.createOrder(
    plainOrder({ id: 'TX-BBBB2222', event: recital, buyer: { name: 'Alan Turing', email: 'alan@example.com' }, createdAt: '2026-12-03T08:00:00.000Z' }),
  )
  await orders.createOrder(plainOrder({ id: 'TX-CCCC2222' })) // another event's
  await orders.createOrder(seatedOrder({ id: 'TX-DDDD2222' })) // another event's
  await orders.checkIn('TX-AAAA2222', 'recital', new Date('2027-01-01T17:42:00.000Z'))

  // Answers with what the page would have been rendered with.
  const render: RenderPage = async (req, res) => {
    res.status(404).json({ rendered: req.originalUrl })
  }
  const app = express()
  // Stands in for the session cookie: "x-organizer: org-1" signs in.
  app.use((req, res, next) => {
    res.locals.organizer = [owner, other].find((o) => o.id === req.get('x-organizer')) ?? null
    next()
  })
  app.use(organizerRoutes({ events, organizers: {} as OrganizerRepository, orders, discounts: new InMemoryDiscountRepository(), render }))
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  close = () => server.close()
})

afterAll(() => close())

function get(path: string, organizer?: Organizer) {
  return fetch(baseUrl + path, { headers: organizer ? { 'x-organizer': organizer.id } : {}, redirect: 'manual' })
}

describe('GET /organizer/events/:id/sales.csv', () => {
  it("downloads the event's orders for its organizer, newest first", async () => {
    const res = await get('/organizer/events/recital/sales.csv', owner)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(res.headers.get('content-disposition')).toBe('attachment; filename=recital-orders.csv')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    // fetch's text() drops the byte order mark.
    expect((await res.text()).split('\r\n')).toEqual([
      'Order number,Buyer name,Email,Ticket types,Quantity,Total (EUR),Discount code,Bought at (Europe/Vienna),Checked in,Checked in at (Europe/Vienna)',
      'TX-BBBB2222,Alan Turing,alan@example.com,"2 × Regular, 1 × VIP",3,747.00,,2026-12-03 09:00,No,',
      'TX-AAAA2222,Ada Lovelace,ada@example.com,"2 × Regular, 1 × VIP",3,747.00,,2026-12-02 13:00,Yes,2027-01-01 18:42',
      '',
    ])
  })

  it('downloads only the orders matching the search', async () => {
    const text = await (await get('/organizer/events/recital/sales.csv?q=TURING', owner)).text()
    expect(text.split('\r\n').slice(1, -1).map((line) => line.split(',')[0])).toEqual(['TX-BBBB2222'])
  })

  it("answers another organizer's event and a missing one like a missing page", async () => {
    for (const path of ['/organizer/events/recital/sales.csv', '/organizer/events/nope/sales.csv']) {
      const res = await get(path, path.includes('nope') ? owner : other)
      expect(res.status).toBe(404)
      expect(await res.json()).toEqual({ rendered: path })
    }
  })

  it('sends signed-out visitors to the sign-in page', async () => {
    const res = await get('/organizer/events/recital/sales.csv')
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organizer/login?next=%2Forganizer%2Fevents%2Frecital%2Fsales.csv')
  })
})

describe('GET /organizer/events/:id/attendees.csv', () => {
  it("downloads one row per ticket of the event's orders for its organizer, with seats for a seated event", async () => {
    const res = await get('/organizer/events/recital/attendees.csv', owner)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(res.headers.get('content-disposition')).toBe('attachment; filename=recital-attendees.csv')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect((await res.text()).split('\r\n')).toEqual([
      'Buyer name,Email,Ticket type,Seat,Order date (Europe/Vienna),Checked in,Order number',
      'Alan Turing,alan@example.com,Regular,,2026-12-03 09:00,No,TX-BBBB2222',
      'Alan Turing,alan@example.com,Regular,,2026-12-03 09:00,No,TX-BBBB2222',
      'Alan Turing,alan@example.com,VIP,,2026-12-03 09:00,No,TX-BBBB2222',
      'Ada Lovelace,ada@example.com,Regular,,2026-12-02 13:00,Yes,TX-AAAA2222',
      'Ada Lovelace,ada@example.com,Regular,,2026-12-02 13:00,Yes,TX-AAAA2222',
      'Ada Lovelace,ada@example.com,VIP,,2026-12-02 13:00,Yes,TX-AAAA2222',
      '',
    ])
  })

  it('downloads only the tickets of orders matching the search', async () => {
    const text = await (await get('/organizer/events/recital/attendees.csv?q=ada%40', owner)).text()
    expect(text.split('\r\n').slice(1, -1).map((line) => line.split(',').at(-1))).toEqual(['TX-AAAA2222', 'TX-AAAA2222', 'TX-AAAA2222'])
  })

  it("answers another organizer's event and a missing one like a missing page", async () => {
    for (const path of ['/organizer/events/recital/attendees.csv', '/organizer/events/nope/attendees.csv']) {
      const res = await get(path, path.includes('nope') ? owner : other)
      expect(res.status).toBe(404)
      expect(await res.json()).toEqual({ rendered: path })
    }
  })

  it('sends signed-out visitors to the sign-in page', async () => {
    const res = await get('/organizer/events/recital/attendees.csv')
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organizer/login?next=%2Forganizer%2Fevents%2Frecital%2Fattendees.csv')
  })
})
