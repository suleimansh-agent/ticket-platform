import { redirect } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import type { Organizer } from '../data/types.ts'

/** For organizer pages' +data hooks: the signed-in organizer, or a redirect to the sign-in page. */
export function requireOrganizer(pageContext: PageContextServer): Organizer {
  if (!pageContext.organizer) {
    // The page's own URL (urlOriginal is a .pageContext.json URL during client-side navigation).
    const { pathname, searchOriginal } = pageContext.urlParsed
    throw redirect(`/organizer/login?next=${encodeURIComponent(pathname + (searchOriginal ?? ''))}`)
  }
  return pageContext.organizer
}
