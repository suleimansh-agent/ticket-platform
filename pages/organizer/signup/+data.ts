import { redirect } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import type { SignupValues } from '../../../src/organizer/accountForms.ts'
import { safeNextPath, type FormState } from '../../../src/organizer/forms.ts'

export type Data = ReturnType<typeof data>

export function data(pageContext: PageContextServer) {
  const next = safeNextPath(pageContext.urlParsed.search.next)
  if (pageContext.organizer) throw redirect(next)
  const formState = pageContext.formState as FormState<SignupValues> | undefined
  return { values: formState?.values ?? { name: '', email: '' }, errors: formState?.errors ?? {}, next }
}
