import { useData } from 'vike-react/useData'
import { EventForm } from '../../../../src/components/EventForm'
import type { Data } from './+data'

export default function Page() {
  const { values, errors, timeZones } = useData<Data>()
  return (
    <section className="form-page">
      <a className="back-link" href="/organizer">
        ← Your events
      </a>
      <h1>New event</h1>
      <EventForm action="/organizer/events/new" values={values} errors={errors} timeZones={timeZones} submitLabel="Create event" />
    </section>
  )
}
