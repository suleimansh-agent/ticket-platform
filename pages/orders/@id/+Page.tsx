import { useData } from 'vike-react/useData'
import { OrderConfirmation } from '../../../src/components/OrderConfirmation'
import type { Data } from './+data'

export default function Page() {
  const { order } = useData<Data>()
  return <OrderConfirmation order={order} />
}
