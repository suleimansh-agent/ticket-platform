import { useData } from 'vike-react/useData'
import { EventSales } from '../../../../../src/components/EventSales'
import type { Data } from './+data'

export default function Page() {
  const { event, report, query } = useData<Data>()
  return <EventSales event={event} report={report} initialQuery={query} />
}
