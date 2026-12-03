import { useData } from 'vike-react/useData'
import { TicketPass } from '../../../src/components/TicketPass'
import type { Data } from './+data'

export default function Page() {
  const { order, qrRows } = useData<Data>()
  return <TicketPass order={order} qrRows={qrRows} />
}
