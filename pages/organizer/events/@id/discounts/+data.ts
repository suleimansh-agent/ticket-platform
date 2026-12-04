import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getDiscountRepository, getEventRepository } from '../../../../../src/data/index.ts'
import { discountStatus } from '../../../../../src/lib/discounts.ts'
import { emptyDiscountValues, todayIn, type DiscountFormValues } from '../../../../../src/organizer/discountForm.ts'
import type { FormState } from '../../../../../src/organizer/forms.ts'
import { requireOrganizer } from '../../../../../src/organizer/requireOrganizer.ts'
import { ownEvent } from '../../../../../src/organizer/sales.ts'

export type Data = Awaited<ReturnType<typeof data>>

export async function data(pageContext: PageContextServer) {
  const organizer = requireOrganizer(pageContext)
  const event = await ownEvent(getEventRepository(), pageContext.routeParams.id, organizer.id)
  // Other organizers' events look the same as missing ones.
  if (!event) throw render(404, 'This event does not exist.')
  const now = new Date()
  const codes = await getDiscountRepository().listCodes(event.id)
  const formState = pageContext.formState as FormState<DiscountFormValues> | undefined
  const createdCode = pageContext.urlParsed.search.created
  return {
    event: { id: event.id, name: event.name, startsAt: event.startsAt, timeZone: event.timeZone, venueName: event.venue.name },
    codes: codes.map((d) => ({
      code: d.code,
      percentOff: d.percentOff,
      uses: d.uses,
      maxUses: d.maxUses,
      lastDay: d.lastDay,
      status: discountStatus(d, now),
    })),
    values: formState?.values ?? emptyDiscountValues(),
    errors: formState?.errors ?? {},
    created: codes.find((d) => d.code === createdCode)?.code ?? null,
    today: todayIn(event.timeZone, now),
  }
}
