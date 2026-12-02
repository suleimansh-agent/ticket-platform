import { useData } from 'vike-react/useData'
import { EventDetails } from '../../../src/components/EventDetails'
import type { Data } from './+data'

export default function Page() {
  const { event } = useData<Data>()
  return <EventDetails event={event} />
}
