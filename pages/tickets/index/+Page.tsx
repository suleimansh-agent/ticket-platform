import { useData } from 'vike-react/useData'
import { MyTickets } from '../../../src/components/MyTickets'
import type { Data } from './+data'

export default function Page() {
  const { email, error, orders } = useData<Data>()
  return <MyTickets email={email} error={error} orders={orders} />
}
