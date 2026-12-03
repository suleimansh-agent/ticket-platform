import type { PageContextServer } from 'vike/types'
import { getOrderRepository } from '../../../src/data'
import type { FormState } from '../../../src/organizer/forms'

export type Data = Awaited<ReturnType<typeof data>>

/**
 * The email arrives as a form POST (server/tickets.ts), so it stays out of URLs and logs; the server renders this
 * page with it as `formState`. A plain visit shows the empty form.
 */
export async function data(pageContext: PageContextServer) {
  const formState = pageContext.formState as FormState<{ email: string }> | undefined
  const email = formState?.values.email ?? ''
  const error = formState?.errors.email
  const orders = formState && !error ? await getOrderRepository().listOrdersByEmail(email) : null
  return { email, error, orders }
}
