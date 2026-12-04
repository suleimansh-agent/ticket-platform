// Organizer area: sessions, the form POSTs (sign up, sign in, sign out, create and edit events, discount codes,
// check-in) and the sales and attendees CSV downloads.
// Pages themselves are rendered by Vike; when a form has errors, the same page is rendered again
// with `formState` so it shows the submitted values and messages.
import express, { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { dummyPasswordHash, hashPassword, verifyPassword } from '../src/auth/password.ts'
import type { DiscountRepository } from '../src/data/DiscountRepository.ts'
import type { EventRepository } from '../src/data/EventRepository.ts'
import type { OrderRepository } from '../src/data/OrderRepository.ts'
import type { OrganizerRepository } from '../src/data/OrganizerRepository.ts'
import type { Organizer } from '../src/data/types.ts'
import { readLoginForm, readSignupForm } from '../src/organizer/accountForms.ts'
import { readDiscountForm, validateDiscountForm } from '../src/organizer/discountForm.ts'
import { applyEventEdit, readEventForm, validateEventForm } from '../src/organizer/eventForm.ts'
import { eventIdCandidates, field, safeNextPath, type FormErrors, type FormState } from '../src/organizer/forms.ts'
import { attendeesCsv, attendeesCsvFileName, loadEventAttendees } from '../src/organizer/attendees.ts'
import { loadEventSales, ownEvent, salesCsv, salesCsvFileName, searchOrders } from '../src/organizer/sales.ts'
import { checkInOrder, type CheckInOutcome } from '../src/orders/checkIn.ts'

export const SESSION_COOKIE = 'tixly_session'

/** How many numbered URLs (`name`, `name-2`, …) to try for a new event before giving up. */
const MAX_EVENT_ID_TRIES = 1000

/** Renders the requested URL with Vike; `extra` is added to the page context. */
export type RenderPage = (
  req: Request,
  res: Response,
  next: NextFunction,
  extra?: { formState?: FormState<unknown>; checkIn?: CheckInOutcome },
) => Promise<void>

export function currentOrganizer(res: Response): Organizer | null {
  return (res.locals.organizer as Organizer | null | undefined) ?? null
}

function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of header?.split(';') ?? []) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) {
      try {
        return decodeURIComponent(value.join('='))
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

/** Sets res.locals.organizer from the session cookie (null when signed out). */
export function sessionMiddleware(organizers: OrganizerRepository): RequestHandler {
  return async (req, res, next) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE)
    res.locals.organizer = (token && (await organizers.getOrganizerBySession(token))) || null
    next()
  }
}

/**
 * Refuses form posts from other sites. Session cookies are SameSite=Lax (not sent on cross-site POSTs);
 * this also stops another site from signing a visitor into an account it controls.
 */
export const sameOriginPosts: RequestHandler = (req, res, next) => {
  if (req.method !== 'POST') return next()
  const origin = req.get('origin')
  if (origin === undefined) return next() // not sent by some older browsers; SameSite still applies
  const host = req.get('x-forwarded-host') ?? req.get('host')
  let originHost: string | null = null
  try {
    originHost = new URL(origin).host
  } catch {}
  if (originHost !== null && originHost === host) return next()
  res.status(403).type('text').send('Forms can only be sent from this site.')
}

export interface OrganizerRoutesOptions {
  events: EventRepository
  organizers: OrganizerRepository
  orders: OrderRepository
  discounts: DiscountRepository
  render: RenderPage
  now?: () => Date
}

export function organizerRoutes({
  events,
  organizers,
  orders,
  discounts,
  render,
  now = () => new Date(),
}: OrganizerRoutesOptions): Router {
  const router = Router()
  router.use('/organizer', sameOriginPosts, express.urlencoded({ extended: false, limit: '100kb' }))

  async function startSession(req: Request, res: Response, organizerId: string) {
    const { token, expiresAt } = await organizers.createSession(organizerId)
    res.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/', expires: expiresAt })
  }

  const requireOrganizer: RequestHandler = (req, res, next) => {
    if (currentOrganizer(res)) return next()
    res.redirect(303, `/organizer/login?next=${encodeURIComponent(req.originalUrl)}`)
  }

  router.post('/organizer/signup', async (req, res, next) => {
    const { values, password, errors } = readSignupForm(req.body ?? {})
    if (Object.keys(errors).length === 0) {
      const organizer = await organizers.createOrganizer({ ...values, passwordHash: await hashPassword(password) })
      if (organizer) {
        await startSession(req, res, organizer.id)
        return res.redirect(303, safeNextPath(req.query.next))
      }
      errors.email = 'There is already an account with this email. Sign in instead.'
    }
    await render(req, res, next, { formState: { values, errors } })
  })

  router.post('/organizer/login', async (req, res, next) => {
    const { values, password, errors } = readLoginForm(req.body ?? {})
    if (Object.keys(errors).length === 0) {
      const account = await organizers.findByEmail(values.email)
      // Check a password even for unknown emails, so response times don't reveal who has an account.
      const valid = await verifyPassword(password, account?.passwordHash ?? dummyPasswordHash)
      if (account && valid) {
        await startSession(req, res, account.id)
        return res.redirect(303, safeNextPath(req.query.next))
      }
      errors.form = 'The email or password is not right.'
    }
    await render(req, res, next, { formState: { values, errors } })
  })

  router.post('/organizer/logout', async (req, res) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE)
    if (token) await organizers.deleteSession(token)
    res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' })
    res.redirect(303, '/')
  })

  router.post('/organizer/events/new', requireOrganizer, async (req, res, next) => {
    const organizer = currentOrganizer(res)!
    const values = readEventForm(req.body ?? {})
    const ids = eventIdCandidates(values.name)
    const result = validateEventForm(values, { id: ids.next().value!, organizerId: organizer.id, now: now() })
    if (!result.ok) return render(req, res, next, { formState: { values, errors: result.errors } })
    // The URL is the name's slug, numbered only when taken. Insert-if-free, so a simultaneous event of the
    // same name gets the next number instead of overwriting this one. The id never changes after this.
    let event = result.event
    for (let tries = 1; tries <= MAX_EVENT_ID_TRIES; tries++) {
      if (await events.createEvent(event)) return res.redirect(303, `/organizer?saved=${encodeURIComponent(event.id)}`)
      event = { ...event, id: ids.next().value! }
    }
    const errors = { form: 'This event could not be saved. Please try again with another name.' }
    await render(req, res, next, { formState: { values, errors } })
  })

  router.post('/organizer/events/:id/edit', requireOrganizer, async (req, res, next) => {
    const organizer = currentOrganizer(res)!
    const existing = await events.getEvent(String(req.params.id))
    // Someone else's (or no) event: render the page, which answers 404 the same way for both.
    if (!existing || existing.organizerId !== organizer.id) return render(req, res, next)
    const values = readEventForm(req.body ?? {})
    const result = validateEventForm(values, { id: existing.id, organizerId: organizer.id, existing, now: now() })
    if (!result.ok) return render(req, res, next, { formState: { values, errors: result.errors } })
    // Merge with the stored event atomically, so tickets sold meanwhile are kept.
    let editErrors: FormErrors | undefined
    const saved = await events.updateEvent(existing.id, (current) => {
      if (current.organizerId !== organizer.id) return null
      const edit = applyEventEdit(current, result.event)
      if (edit.ok) return edit.event
      editErrors = edit.errors
      return null
    })
    if (!saved) return render(req, res, next, editErrors && { formState: { values, errors: editErrors } })
    res.redirect(303, `/organizer?saved=${encodeURIComponent(saved.id)}`)
  })

  router.post('/organizer/events/:id/discounts', requireOrganizer, async (req, res, next) => {
    const event = await ownEvent(events, String(req.params.id), currentOrganizer(res)!.id)
    // Someone else's (or no) event: render the page, which answers 404 the same way for both.
    if (!event) return render(req, res, next)
    const values = readDiscountForm(req.body ?? {})
    const result = validateDiscountForm(values, { eventId: event.id, timeZone: event.timeZone, now: now() })
    if (!result.ok) return render(req, res, next, { formState: { values, errors: result.errors } })
    if (!(await discounts.createCode(result.discount))) {
      const errors = { code: `This event already has the code ${result.discount.code}. Pick another one.` }
      return render(req, res, next, { formState: { values, errors } })
    }
    const path = `/organizer/events/${encodeURIComponent(event.id)}/discounts`
    res.redirect(303, `${path}?created=${encodeURIComponent(result.discount.code)}`)
  })

  // Shows the result on the same page (no redirect), with the field empty and focused for the next ticket.
  router.post('/organizer/events/:id/check-in', requireOrganizer, async (req, res, next) => {
    const organizer = currentOrganizer(res)!
    const event = await events.getEvent(String(req.params.id))
    if (!event || event.organizerId !== organizer.id) return render(req, res, next)
    const checkIn = await checkInOrder(field(req.body ?? {}, 'code'), event.id, { orders, now })
    await render(req, res, next, { checkIn })
  })

  // The Sales page's orders table as a file: the orders matching ?q= (all without it), like the table shows them.
  router.get('/organizer/events/:id/sales.csv', requireOrganizer, async (req, res, next) => {
    const sales = await loadEventSales({ events, orders }, String(req.params.id), currentOrganizer(res)!.id)
    // Someone else's (or no) event: render the URL, which no page matches, so it answers 404 like the Sales page.
    if (!sales) return render(req, res, next)
    const query = typeof req.query.q === 'string' ? req.query.q : ''
    res
      .type('text/csv; charset=utf-8')
      .set('Cache-Control', 'private, no-store')
      .attachment(salesCsvFileName(sales.event.id))
      .send(salesCsv(searchOrders(sales.report.orders, query), sales.event))
  })

  // The Sales page's attendee list: one row per ticket of the orders matching ?q= (all without it).
  router.get('/organizer/events/:id/attendees.csv', requireOrganizer, async (req, res, next) => {
    const query = typeof req.query.q === 'string' ? req.query.q : ''
    const list = await loadEventAttendees({ events, orders }, String(req.params.id), currentOrganizer(res)!.id, query)
    // Someone else's (or no) event: answered 404 like the Sales page, as for sales.csv.
    if (!list) return render(req, res, next)
    res
      .type('text/csv; charset=utf-8')
      .set('Cache-Control', 'private, no-store')
      .attachment(attendeesCsvFileName(list.event.id))
      .send(attendeesCsv(list.attendees, { timeZone: list.event.timeZone, seated: Boolean(list.event.venue.seatMap) }))
  })

  return router
}
