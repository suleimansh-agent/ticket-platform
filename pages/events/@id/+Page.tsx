import { navigate } from 'vike/client/router'
import { useData } from 'vike-react/useData'
import { EventDetails } from '../../../src/components/EventDetails'
import type { Data } from './+data'
import { onCheckDiscount, onPlaceOrder } from './Page.telefunc'

export default function Page() {
  const { event, offersDiscounts } = useData<Data>()
  return (
    <EventDetails
      event={event}
      placeOrder={onPlaceOrder}
      checkDiscount={offersDiscounts ? onCheckDiscount : undefined}
      onOrderPlaced={(orderId) => navigate(`/orders/${encodeURIComponent(orderId)}`)}
    />
  )
}
