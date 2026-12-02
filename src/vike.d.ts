import type { Organizer } from './data/types.ts'
import type { FormState } from './organizer/forms.ts'

declare global {
  namespace Vike {
    interface PageContext {
      /** The signed-in organizer, or null. Set by the server on every request and passed to the client. */
      organizer?: Organizer | null
      /** After a form POST fails validation: what was submitted and what was wrong (server only). */
      formState?: FormState<unknown>
    }
  }
}

export {}
