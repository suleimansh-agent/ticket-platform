import type { PageContextServer } from 'vike/types'
import { emptyEventValues, type EventFormValues } from '../../../../src/organizer/eventForm.ts'
import type { FormState } from '../../../../src/organizer/forms.ts'
import { requireOrganizer } from '../../../../src/organizer/requireOrganizer.ts'
import { timeZoneOptions } from '../../../../src/organizer/timeZones.ts'

export type Data = ReturnType<typeof data>

export function data(pageContext: PageContextServer) {
  requireOrganizer(pageContext)
  const formState = pageContext.formState as FormState<EventFormValues> | undefined
  return { values: formState?.values ?? emptyEventValues(), errors: formState?.errors ?? {}, timeZones: timeZoneOptions() }
}
