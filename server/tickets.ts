// "My tickets": the buyer's email is sent as a form POST, so it stays out of URLs, browser history and logs.
import express, { Router } from 'express'
import { validateEmail } from '../src/lib/checkout.ts'
import { field } from '../src/organizer/forms.ts'
import { sameOriginPosts, type RenderPage } from './organizer.ts'

export function ticketRoutes({ render }: { render: RenderPage }): Router {
  const router = Router()
  router.post('/tickets', sameOriginPosts, express.urlencoded({ extended: false, limit: '10kb' }), async (req, res, next) => {
    const email = field(req.body ?? {}, 'email')
    const error = validateEmail(email)
    // The page (+data) looks the orders up when the email has no error.
    await render(req, res, next, { formState: { values: { email }, errors: error ? { email: error } : {} } })
  })
  return router
}
