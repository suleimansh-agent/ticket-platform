/** Time zones to offer in the event form, read on the server so server and browser render the same list. */
export function timeZoneOptions(): string[] {
  const zones = Intl.supportedValuesOf('timeZone')
  return zones.includes('UTC') ? zones : [...zones, 'UTC']
}
