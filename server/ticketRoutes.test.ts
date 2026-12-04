// @vitest-environment node
// The form POSTs of My tickets and the check-in page, with a stand-in for Vike's rendering.
import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { InMemoryDiscountRepository } from '../src/data/InMemoryDiscountRepository.ts'
import { InMemoryEventRepository } from '../src/data/InMemoryEventRepository.ts'
import { InMemoryOrderRepository } from '../src/data/InMemoryOrderRepository.ts'
import type { OrganizerRepository } from '../src/data/OrganizerRepository.ts'
import type { Organizer } from '../src/data/types.ts'
import { seatedEvent } from '../src/test/seatedEvent.ts'
import { plainOrder } from '../src/test/orders.ts'
import { organizerRoutes, type RenderPage } from './organizer.ts'
import { ticketRoutes } from './tickets.ts'

const owner: Organizer = { id: 'org-1', name: 'Owner', email: 'owner@example.com' }
const other: Organizer = { id: 'org-2', name: 'Other', email: 'other@example.com' }

let baseUrl = ''
let close = () => {}

beforeAll(async () => {
  const events = new InMemoryEventRepository([{ ...seatedEvent(), organizerId: owner.id }])
  const orders = new InMemoryOrderRepository()
  await orders.createOrder(plainOrder({ id: 'TX-7K3P9QAB', event: { ...plainOrder().event, id: 'recital' } }))

  // Answers with what the page would have been rendered with.
  const render: RenderPage = async (req, res, _next, extra) => {
    res.json({ url: req.originalUrl, organizer: res.locals.organizer?.id ?? null, extra: extra ?? null })
  }
  const app = express()
  // Stands in for the session cookie: "x-organizer: org-1" signs in.
  app.use((req, res, next) => {
    res.locals.organizer = [owner, other].find((o) => o.id === req.get('x-organizer')) ?? null
    next()
  })
  let time = 0
  const now = () => new Date(Date.UTC(2027, 0, 1, 17, 30, time++))
  app.use(organizerRoutes({ events, organizers: {} as OrganizerRepository, orders, discounts: new InMemoryDiscountRepository(), render, now }))
  app.use(ticketRoutes({ render }))
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  close = () => server.close()
})

afterAll(() => close())

function post(path: string, form: Record<string, string>, headers: Record<string, string> = {}) {
  return fetch(baseUrl + path, { method: 'POST', body: new URLSearchParams(form), headers, redirect: 'manual' })
}

describe('POST /tickets', () => {
  it('renders My tickets with the email typed', async () => {
    const res = await post('/tickets', { email: '  ada@example.com ' })
    expect(await res.json()).toEqual({
      url: '/tickets',
      organizer: null,
      extra: { formState: { values: { email: 'ada@example.com' }, errors: {} } },
    })
  })

  it('renders the form again with the problem when the email is not valid', async () => {
    const res = await post('/tickets', { email: 'ada' })
    const { extra } = await res.json()
    expect(extra.formState).toEqual({ values: { email: 'ada' }, errors: { email: 'Enter a valid email address, like name@example.com.' } })
  })

  it('refuses posts from other sites', async () => {
    const res = await post('/tickets', { email: 'ada@example.com' }, { origin: 'https://evil.example' })
    expect(res.status).toBe(403)
  })
})

describe('POST /organizer/events/:id/check-in', () => {
  it('checks the order in for the event owner, and the second time says when it was used', async () => {
    const first = await (await post('/organizer/events/recital/check-in', { code: 'tx-7k3p9qab' }, { 'x-organizer': owner.id })).json()
    expect(first.extra.checkIn).toMatchObject({ status: 'checked-in', order: { id: 'TX-7K3P9QAB', checkedInAt: '2027-01-01T17:30:00.000Z' } })

    const second = await (await post('/organizer/events/recital/check-in', { code: 'TX-7K3P9QAB' }, { 'x-organizer': owner.id })).json()
    expect(second.extra.checkIn).toMatchObject({ status: 'already-checked-in', order: { checkedInAt: '2027-01-01T17:30:00.000Z' } })
  })

  it("does not check in at another organizer's event: it renders the page, which answers 404", async () => {
    const res = await post('/organizer/events/recital/check-in', { code: 'TX-7K3P9QAB' }, { 'x-organizer': other.id })
    expect((await res.json()).extra).toBeNull()
  })

  it('sends signed-out visitors to the sign-in page', async () => {
    const res = await post('/organizer/events/recital/check-in', { code: 'TX-7K3P9QAB' })
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organizer/login?next=%2Forganizer%2Fevents%2Frecital%2Fcheck-in')
  })

  it('refuses posts from other sites', async () => {
    const res = await post('/organizer/events/recital/check-in', { code: 'TX-7K3P9QAB' }, { 'x-organizer': owner.id, origin: 'https://evil.example' })
    expect(res.status).toBe(403)
  })
})
