import { useData } from 'vike-react/useData'
import { EventForm } from '../../../../../src/components/EventForm'
import type { Data } from './+data'

export default function Page() {
  const { eventId, eventName, values, errors, timeZones, sold } = useData<Data>()
  const id = encodeURIComponent(eventId)
  return (
    <section className="form-page">
      <a className="back-link" href="/organizer">
        ← Your events
      </a>
      <h1>Edit {eventName}</h1>
      <p>
        <a href={`/events/${id}`}>See the public page</a>
      </p>
      <EventForm action={`/organizer/events/${id}/edit`} values={values} errors={errors} timeZones={timeZones} sold={sold} submitLabel="Save changes" />
    </section>
  )
}
