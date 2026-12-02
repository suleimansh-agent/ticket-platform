// The seat map part of the organizer's event form. An organizer describes the map as blocks of rows:
// "Stalls, rows A-C, 12 seats each, Standard". Seats are numbered 1..n from the left; ids are
// "<section>-<row>-<number>", so they stay the same when the map is saved again unchanged.
// Shared by the server (parsing, validation) and the form component. No server-only imports.
import type { SeatMap, SeatSection, TicketType } from '../data/types.ts'
import { listSeats, seatLabel } from '../lib/seats.ts'
import { fieldList, slugify, type FormBody, type FormErrors } from './forms.ts'

export const MAX_SEAT_BLOCKS = 50
export const MAX_SEATS_PER_ROW = 100
export const MAX_ROWS_PER_BLOCK = 100
export const MAX_SEATS = 3000

export interface SeatBlockValues {
  /** Section name, e.g. "Stalls". */
  section: string
  /** Row labels, e.g. "A-C", "1-5" or "A, B, D". */
  rows: string
  /** Seats in each row, as typed. */
  seats: string
  /** The name of one of the form's ticket types. */
  ticketType: string
}

export function emptySeatBlock(): SeatBlockValues {
  return { section: '', rows: '', seats: '', ticketType: '' }
}

/** Reads the repeated seatSection / seatRows / seatCount / seatTicketType fields; blank blocks are ignored. */
export function readSeatBlocks(body: FormBody): SeatBlockValues[] {
  const sections = fieldList(body, 'seatSection')
  const rows = fieldList(body, 'seatRows')
  const seats = fieldList(body, 'seatCount')
  const types = fieldList(body, 'seatTicketType')
  const count = Math.max(sections.length, rows.length, seats.length, types.length)
  const blocks: SeatBlockValues[] = []
  for (let i = 0; i < count; i++) {
    const block = { section: sections[i] ?? '', rows: rows[i] ?? '', seats: seats[i] ?? '', ticketType: types[i] ?? '' }
    if (block.section || block.rows || block.seats || block.ticketType) blocks.push(block)
  }
  return blocks
}

const LABEL = /^[A-Za-z0-9]{1,4}$/

/**
 * "A-C" -> A, B, C; "1-3" -> 1, 2, 3; "A, B, AA" -> as listed (ranges and lists mix: "A-C, E").
 * Returns null when the text isn't understood.
 */
export function parseRowLabels(text: string): string[] | null {
  const labels: string[] = []
  for (const part of text.split(',').map((p) => p.trim())) {
    if (!part) return null
    const range = /^([A-Za-z0-9]+)\s*[-–]\s*([A-Za-z0-9]+)$/.exec(part)
    if (!range) {
      if (!LABEL.test(part)) return null
      labels.push(part)
      continue
    }
    const [, from, to] = range as unknown as [string, string, string]
    if (/^\d+$/.test(from) && /^\d+$/.test(to)) {
      const start = Number(from)
      const end = Number(to)
      if (end < start || end - start >= MAX_ROWS_PER_BLOCK || end > 9999) return null
      for (let n = start; n <= end; n++) labels.push(String(n))
    } else if ((/^[A-Z]$/.test(from) && /^[A-Z]$/.test(to)) || (/^[a-z]$/.test(from) && /^[a-z]$/.test(to))) {
      if (to < from) return null
      for (let c = from.charCodeAt(0); c <= to.charCodeAt(0); c++) labels.push(String.fromCharCode(c))
    } else {
      return null
    }
  }
  return labels.length > 0 && labels.length <= MAX_ROWS_PER_BLOCK ? labels : null
}

export type BuildSeatMapResult = { ok: true; seatMap: SeatMap } | { ok: false; errors: FormErrors }

/**
 * Builds the seat map from the blocks. `ticketTypes` are the form's types with their final ids; a block names its
 * type by name (case doesn't matter). Errors use the keys "seatBlocks" and "seatBlocks.<index>.<field>".
 */
export function buildSeatMap(
  blocks: readonly SeatBlockValues[],
  ticketTypes: readonly Pick<TicketType, 'id' | 'name'>[],
): BuildSeatMapResult {
  const errors: FormErrors = {}
  if (blocks.length === 0) errors.seatBlocks = 'Add at least one block of seats.'
  else if (blocks.length > MAX_SEAT_BLOCKS) errors.seatBlocks = `Use at most ${MAX_SEAT_BLOCKS} blocks.`

  const typeByName = new Map(ticketTypes.map((t) => [t.name.trim().toLowerCase(), t.id]))
  const sections: SeatSection[] = []
  const rowsSeen = new Set<string>()
  let total = 0

  blocks.forEach((block, i) => {
    const key = (field: string) => `seatBlocks.${i}.${field}`
    if (!block.section) errors[key('section')] = 'Enter a section, e.g. Stalls.'
    else if (block.section.length > 60) errors[key('section')] = 'Keep this under 60 characters.'

    const labels = parseRowLabels(block.rows)
    if (!labels) errors[key('rows')] = 'Enter rows like A-C, 1-5 or A, B, D.'

    const seats = /^\d{1,3}$/.test(block.seats) ? Number(block.seats) : 0
    if (seats < 1 || seats > MAX_SEATS_PER_ROW) errors[key('seats')] = `Enter 1 to ${MAX_SEATS_PER_ROW}.`

    const ticketTypeId = typeByName.get(block.ticketType.trim().toLowerCase())
    if (!block.ticketType) errors[key('ticketType')] = 'Enter one of the ticket types below.'
    else if (!ticketTypeId) errors[key('ticketType')] = `No ticket type is called “${block.ticketType}”.`

    if (!block.section || !labels || errors[key('seats')] || !ticketTypeId) return
    const sectionId = slugify(block.section, 'section')
    let section = sections.find((s) => s.id === sectionId)
    if (!section) {
      section = { id: sectionId, name: block.section, rows: [] }
      sections.push(section)
    }
    for (const label of labels) {
      const rowKey = `${sectionId}-${label.toLowerCase()}`
      if (rowsSeen.has(rowKey)) {
        errors[key('rows')] = `Row ${label} of ${section.name} is already in another block.`
        return
      }
      rowsSeen.add(rowKey)
      section.rows.push({
        label,
        seats: Array.from({ length: seats }, (_, n) => ({ id: `${sectionId}-${label}-${n + 1}`, number: String(n + 1), ticketTypeId })),
      })
      total += seats
    }
  })

  if (total > MAX_SEATS && !errors.seatBlocks) errors.seatBlocks = `A venue can have at most ${MAX_SEATS} seats; this has ${total}.`
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, seatMap: { sections } }
}

/**
 * The blocks that describe a seat map, for editing it: consecutive rows of a section with the same seat count and
 * ticket type become one block. Maps made with this form come back exactly; a row with several ticket types (only
 * possible in hand-made maps) takes its first seat's type.
 */
export function seatMapToBlocks(seatMap: SeatMap, ticketTypes: readonly Pick<TicketType, 'id' | 'name'>[]): SeatBlockValues[] {
  const names = new Map(ticketTypes.map((t) => [t.id, t.name]))
  const blocks: (SeatBlockValues & { labels: string[] })[] = []
  for (const section of seatMap.sections) {
    let last: (typeof blocks)[number] | undefined
    for (const row of section.rows) {
      const ticketType = names.get(row.seats[0]?.ticketTypeId ?? '') ?? ''
      const seats = String(row.seats.length)
      if (last && last.seats === seats && last.ticketType === ticketType && follows(last.labels.at(-1)!, row.label)) {
        last.labels.push(row.label)
      } else {
        last = { section: section.name, rows: '', seats, ticketType, labels: [row.label] }
        blocks.push(last)
      }
    }
  }
  return blocks.map(({ labels, ...block }) => ({
    ...block,
    rows: labels.length === 1 ? labels[0]! : `${labels[0]}-${labels.at(-1)}`,
  }))
}

/** Whether `next` comes right after `label` in a range ("A" then "B", "9" then "10"). */
function follows(label: string, next: string): boolean {
  if (/^\d+$/.test(label) && /^\d+$/.test(next)) return Number(next) === Number(label) + 1
  return /^[A-Za-z]$/.test(label) && next.length === 1 && next.charCodeAt(0) === label.charCodeAt(0) + 1 &&
    (label === label.toUpperCase()) === (next === next.toUpperCase())
}

/** Seats per ticket type id in the map. */
export function seatCounts(seatMap: SeatMap): Map<string, number> {
  const counts = new Map<string, number>()
  for (const { seat } of listSeats(seatMap)) counts.set(seat.ticketTypeId, (counts.get(seat.ticketTypeId) ?? 0) + 1)
  return counts
}

/** "Stalls, row A, seat 5; …" for the first few of these seats, and how many more there are. */
export function describeSeats(seatMap: SeatMap | undefined, seatIds: readonly string[], max = 5): string {
  const wanted = new Set(seatIds)
  const labels = listSeats(seatMap).filter((p) => wanted.has(p.seat.id)).map(seatLabel)
  const shown = labels.slice(0, max).join('; ')
  return labels.length > max ? `${shown} and ${labels.length - max} more` : shown
}
