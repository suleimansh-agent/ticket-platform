import { useData } from 'vike-react/useData'
import { EventList } from '../../src/components/EventList'
import type { Data } from './+data'

export default function Page() {
  const { events } = useData<Data>()
  return (
    <>
      <section className="hero">
        <h1>Upcoming events</h1>
        <p>Concerts, conferences, screenings and more. Pick one and grab your tickets.</p>
      </section>
      <EventList events={events} />
    </>
  )
}
