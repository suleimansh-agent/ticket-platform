import type { DiscountStatus } from '../lib/discounts'
import { formatDate, formatEventDate } from '../lib/format'
import type { DiscountFormValues } from '../organizer/discountForm.ts'
import { Field, FormAlert } from './FormField'

export interface DiscountCodeRow {
  code: string
  percentOff: number
  uses: number
  maxUses: number
  /** "YYYY-MM-DD" */
  lastDay: string
  status: DiscountStatus
}

export interface DiscountCodesProps {
  event: { id: string; name: string; startsAt: string; timeZone: string; venueName: string }
  /** Oldest first. */
  codes: DiscountCodeRow[]
  values: DiscountFormValues
  errors: Record<string, string>
  /** The code just created, to confirm it. */
  created: string | null
  /** Today at the venue, "YYYY-MM-DD": the earliest last day. */
  today: string
}

const STATUS_LABELS: Record<DiscountStatus, string> = { active: 'Active', expired: 'Expired', 'used-up': 'Used up' }

/** "Jan 31, 2027" for "2027-01-31". */
const formatDay = (day: string) => formatDate(`${day}T12:00:00Z`, 'UTC')

/** An event's discount codes for its organizer: each with how often it was used, and a form for a new one. */
export function DiscountCodes({ event, codes, values, errors, created, today }: DiscountCodesProps) {
  const eventPath = `/organizer/events/${encodeURIComponent(event.id)}`
  return (
    <section className="discounts">
      <a className="back-link" href="/organizer">
        ← Your events
      </a>
      <div className="page-heading">
        <div>
          <h1>Discount codes: {event.name}</h1>
          <p className="muted">
            <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, event.timeZone)}</time> · {event.venueName}
          </p>
        </div>
        <a className="button button--secondary" href={`${eventPath}/sales`}>
          Sales
        </a>
      </div>

      {created && (
        <p className="notice" role="status">
          Created {created}. Buyers can use it at checkout now.
        </p>
      )}

      {codes.length === 0 ? (
        <p className="empty">No discount codes yet. Create one below.</p>
      ) : (
        <div className="table-scroll" role="region" aria-label="Discount codes" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col" className="num">
                  Discount
                </th>
                <th scope="col" className="num">
                  Used
                </th>
                <th scope="col">Last day</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((d) => (
                <tr key={d.code}>
                  <th scope="row" className="discounts__code">
                    {d.code}
                  </th>
                  <td className="num">{d.percentOff}% off</td>
                  <td className="num">
                    {d.uses} of {d.maxUses}
                  </td>
                  <td>
                    <time dateTime={d.lastDay}>{formatDay(d.lastDay)}</time>
                  </td>
                  <td>
                    <span className={`discounts__status discounts__status--${d.status}`}>{STATUS_LABELS[d.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="discounts__heading">New discount code</h2>
      <form method="post" action={`${eventPath}/discounts`} className="form" noValidate>
        <FormAlert errors={errors} />
        <Field label="Code" name="code" error={errors.code} hint="Letters and digits, like EARLY20. Buyers can type it in any case.">
          {(p) => (
            <input
              {...p}
              defaultValue={values.code}
              required
              maxLength={32}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
          )}
        </Field>
        <Field label="Percent off" name="percentOff" error={errors.percentOff} hint="Taken off the whole order, 1 to 100.">
          {(p) => <input {...p} type="number" inputMode="numeric" min={1} max={100} step={1} defaultValue={values.percentOff} required />}
        </Field>
        <Field label="How many times it can be used" name="maxUses" error={errors.maxUses} hint="Each order that uses the code counts once.">
          {(p) => <input {...p} type="number" inputMode="numeric" min={1} step={1} defaultValue={values.maxUses} required />}
        </Field>
        <Field
          label="Last day"
          name="lastDay"
          error={errors.lastDay}
          hint={`The code works until the end of this day, venue time (${event.timeZone}).`}
        >
          {(p) => <input {...p} type="date" min={today} defaultValue={values.lastDay} required />}
        </Field>
        <button type="submit" className="button">
          Create code
        </button>
      </form>
    </section>
  )
}
