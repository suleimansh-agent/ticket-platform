import { useData } from 'vike-react/useData'
import { DiscountCodes } from '../../../../../src/components/DiscountCodes'
import type { Data } from './+data'

export default function Page() {
  return <DiscountCodes {...useData<Data>()} />
}
