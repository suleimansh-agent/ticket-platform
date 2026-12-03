import { describe, expect, it } from 'vitest'
import { eventIdCandidates } from './forms'

const first = (name: string, count: number) => {
  const ids = eventIdCandidates(name)
  return Array.from({ length: count }, () => ids.next().value)
}

describe('eventIdCandidates', () => {
  it("starts with the name's slug, then numbers it from 2", () => {
    expect(first('Test Rooftop Party', 3)).toEqual(['test-rooftop-party', 'test-rooftop-party-2', 'test-rooftop-party-3'])
  })

  it('keeps a year in the name as it is', () => {
    expect(first('Frontend Summit 2027', 2)).toEqual(['frontend-summit-2027', 'frontend-summit-2027-2'])
  })

  it('falls back to "event" for a name without Latin letters or digits', () => {
    expect(first('コンサート', 2)).toEqual(['event', 'event-2'])
  })
})
