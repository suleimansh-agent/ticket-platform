// @vitest-environment node
// Creating an event: its URL is the name's slug, numbered only when taken. With a stand-in for Vike's rendering.
import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { InMemoryDiscountRepository } from '../src/data/InMemoryDiscountRepository.ts'
import { InMemoryEventRepository } from '../src/data/InMemoryEventRepository.ts'
import { InMemoryOrderRepository } from '../src/data/InMemoryOrderRepository.ts'
import type { OrganizerRepository } from '../src/data/OrganizerRepository.ts'
import { sampleEvents } from '../src/data/sampleEvents.ts'
import type { Organizer } from '../src/data/types.ts'
import { organizerRoutes, type RenderPage } from './organizer.ts'

const owner: Organizer = { id: 'org-1', name: 'Owner', email: 'owner@example.com' }

const form = {
  description: 'Films under the stars.',
  startsAt: '2027-06-20T21:30',
  timeZone: 'Europe/Berlin',
  venueName: 'Skyline Terrace',
  venueCity: 'Berlin',
  venueAddress: 'Alexanderplatz 1',
  currency: 'EUR',
  ticketId: '',
  ticketName: 'Standard',
  ticketPrice: '12',
  ticketQuantity: '200',
}

let baseUrl = ''
let close = () => {}
const events = new InMemoryEventRepository(sampleEvents)

beforeAll(async () => {
  // Answers with the form state the page would have been rendered with.
  const render: RenderPage = async (req, res, _next, extra) => {
    res.status(422).json({ rendered: req.originalUrl, formState: extra?.formState })
  }
  const app = express()
  // Stands in for the session cookie: "x-organizer: org-1" signs in.
  app.use((req, res, next) => {
    res.locals.organizer = req.get('x-organizer') === owner.id ? owner : null
    next()
  })
  app.use(
    organizerRoutes({
      events,
      organizers: {} as OrganizerRepository,
      orders: new InMemoryOrderRepository(),
      discounts: new InMemoryDiscountRepository(),
      render,
      now: () => new Date('2026-12-01T12:00:00Z'),
    }),
  )
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  close = () => server.close()
})

afterAll(() => close())

function create(name: string) {
  return fetch(`${baseUrl}/organizer/events/new`, {
    method: 'POST',
    headers: { 'x-organizer': owner.id, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...form, name }),
    redirect: 'manual',
  })
}

describe('POST /organizer/events/new', () => {
  it("gives the event its name's slug as its id, without a random code", async () => {
    const res = await create('Test Rooftop Party')
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organizer?saved=test-rooftop-party')
    expect(await events.getEvent('test-rooftop-party')).toMatchObject({ name: 'Test Rooftop Party', organizerId: owner.id })
  })

  it('numbers the id when the name is taken, keeping the first event as it was', async () => {
    const first = await events.getEvent('test-rooftop-party')
    expect((await create('Test Rooftop Party')).headers.get('location')).toBe('/organizer?saved=test-rooftop-party-2')
    expect((await create('Test rooftop party!')).headers.get('location')).toBe('/organizer?saved=test-rooftop-party-3')
    expect(await events.getEvent('test-rooftop-party')).toEqual(first)
    expect(await events.getEvent('test-rooftop-party-2')).toMatchObject({ name: 'Test Rooftop Party' })
    expect(await events.getEvent('test-rooftop-party-3')).toMatchObject({ name: 'Test rooftop party!' })
  })

  it("doesn't take a seeded event's id", async () => {
    const seeded = await events.getEvent('frontend-summit-2027')
    expect((await create('Frontend Summit 2027')).headers.get('location')).toBe('/organizer?saved=frontend-summit-2027-2')
    expect(await events.getEvent('frontend-summit-2027')).toEqual(seeded)
  })

  it('gives two events of the same name sent at once different ids', async () => {
    const locations = await Promise.all([create('Jazz Night'), create('Jazz Night')].map(async (res) => (await res).headers.get('location')))
    expect(locations.sort()).toEqual(['/organizer?saved=jazz-night', '/organizer?saved=jazz-night-2'])
  })

  it('renders the form again with its errors, saving nothing', async () => {
    const before = (await events.listEvents()).length
    const res = await create('')
    expect(res.status).toBe(422)
    expect((await res.json()).formState.errors).toHaveProperty('name')
    expect((await events.listEvents()).length).toBe(before)
  })
})
