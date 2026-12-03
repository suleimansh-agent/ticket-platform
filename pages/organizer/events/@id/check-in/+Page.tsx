import { useData } from 'vike-react/useData'
import { CheckInDesk } from '../../../../../src/components/CheckInDesk'
import type { Data } from './+data'

export default function Page() {
  const { event, outcome } = useData<Data>()
  return <CheckInDesk event={event} outcome={outcome} />
}
