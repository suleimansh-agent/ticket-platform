// @vitest-environment node
// Creating discount codes from the organizer's Discount codes page, with a stand-in for Vike's rendering.
import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { InMemoryDiscountRepository } from '../src/data/InMemoryDiscountRepository.ts'
import { InMemoryEventRepository } from '../src/data/InMemoryEventRepository.ts'
import { InMemoryOrderRepository } from '../src/data/InMemoryOrderRepository.ts'
import type { OrganizerRepository } from '../src/data/OrganizerRepository.ts'
import type { Organizer } from '../src/data/types.ts'
import { seatedEvent } from '../src/test/seatedEvent.ts'
import { organizerRoutes, type RenderPage } from './organizer.ts'

const owner: Organizer = { id: 'org-1', name: 'Owner', email: 'owner@example.com' }
const other: Organizer = { id: 'org-2', name: 'Other', email: 'other@example.com' }

let baseUrl = ''
let close = () => {}
const discounts = new InMemoryDiscountRepository()

beforeAll(async () => {
  const events = new InMemoryEventRepository([{ ...seatedEvent(), organizerId: owner.id }])
  // Answers with what the page would have been rendered with.
  const render: RenderPage = async (req, res, _next, extra) => {
    res.status(extra?.formState ? 422 : 404).json({ rendered: req.originalUrl, formState: extra?.formState })
  }
  const app = express()
  // Stands in for the session cookie: "x-organizer: org-1" signs in.
  app.use((req, res, next) => {
    res.locals.organizer = [owner, other].find((o) => o.id === req.get('x-organizer')) ?? null
    next()
  })
  app.use(
    organizerRoutes({
      events,
      organizers: {} as OrganizerRepository,
      orders: new InMemoryOrderRepository(),
      discounts,
      render,
      now: () => new Date('2026-12-04T10:00:00Z'),
    }),
  )
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  close = () => server.close()
})

afterAll(() => close())

const form = { code: 'early20', percentOff: '20', maxUses: '50', lastDay: '2027-01-31' }

function post(fields: Record<string, string>, organizer?: Organizer, eventId = 'recital') {
  return fetch(`${baseUrl}/organizer/events/${eventId}/discounts`, {
    method: 'POST',
    headers: { ...(organizer && { 'x-organizer': organizer.id }), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
    redirect: 'manual',
  })
}

describe('POST /organizer/events/:id/discounts', () => {
  it('creates the code for the event and goes back to the page', async () => {
    const res = await post(form, owner)
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organizer/events/recital/discounts?created=EARLY20')
    expect(await discounts.getCode('recital', 'EARLY20')).toEqual({
      eventId: 'recital',
      code: 'EARLY20',
      percentOff: 20,
      maxUses: 50,
      uses: 0,
      lastDay: '2027-01-31',
      // The end of Jan 31 in Vienna.
      expiresAt: '2027-01-31T23:00:00.000Z',
      createdAt: '2026-12-04T10:00:00.000Z',
    })
  })

  it('refuses a code the event already has, in any case', async () => {
    const res = await post({ ...form, code: 'Early20', percentOff: '90' }, owner)
    expect(res.status).toBe(422)
    expect((await res.json()).formState.errors).toEqual({ code: 'This event already has the code EARLY20. Pick another one.' })
    expect((await discounts.getCode('recital', 'EARLY20'))?.percentOff).toBe(20)
  })

  it('renders the form again with its errors, creating nothing', async () => {
    const res = await post({ ...form, code: 'NEXT', percentOff: '150' }, owner)
    expect(res.status).toBe(422)
    const { formState } = await res.json()
    expect(formState.values).toMatchObject({ code: 'NEXT', percentOff: '150' })
    expect(Object.keys(formState.errors)).toEqual(['percentOff'])
    expect(await discounts.getCode('recital', 'NEXT')).toBeUndefined()
  })

  it("answers another organizer's event like a missing one, creating nothing", async () => {
    const res = await post({ ...form, code: 'SNEAKY' }, other)
    expect(res.status).toBe(404)
    expect(await post({ ...form, code: 'SNEAKY' }, owner, 'no-such-event')).toHaveProperty('status', 404)
    expect(await discounts.getCode('recital', 'SNEAKY')).toBeUndefined()
  })

  it('sends signed-out visitors to the sign-in page', async () => {
    const res = await post({ ...form, code: 'SNEAKY' })
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organizer/login?next=%2Forganizer%2Fevents%2Frecital%2Fdiscounts')
  })
})
