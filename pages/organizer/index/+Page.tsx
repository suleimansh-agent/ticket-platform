import { useData } from 'vike-react/useData'
import { OrganizerEventList } from '../../../src/components/OrganizerEventList'
import type { Data } from './+data'

export default function Page() {
  const { organizerName, events, savedName } = useData<Data>()
  return (
    <>
      <section className="page-heading">
        <div>
          <h1>Your events</h1>
          <p className="muted">Signed in as {organizerName}.</p>
        </div>
        <a className="button" href="/organizer/events/new">
          New event
        </a>
      </section>
      {savedName && (
        <p className="notice" role="status">
          Saved “{savedName}”.
        </p>
      )}
      <OrganizerEventList events={events} />
    </>
  )
}
