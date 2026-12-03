// Shared by the server (parsing, validation) and the form components. No server-only imports.

/** Field name -> message. Ticket rows use "ticketTypes.<index>.<field>". */
export type FormErrors = Record<string, string>

/** What a form shows after a failed submission: the submitted values and what was wrong. */
export interface FormState<Values> {
  values: Values
  errors: FormErrors
}

export type FormBody = Record<string, unknown>

/** The first value of a form field, trimmed ("" when missing). */
export function field(body: FormBody, name: string): string {
  const value = body[name]
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' ? first.trim() : ''
}

/** All values of a repeated form field, in order. */
export function fieldList(body: FormBody, name: string): string[] {
  const value = body[name]
  const list = Array.isArray(value) ? value : value === undefined ? [] : [value]
  return list.map((v) => (typeof v === 'string' ? v.trim() : ''))
}

export function slugify(text: string, fallback: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')
  return slug || fallback
}

/** IDs for a new event, in order of preference: its name's slug, then `slug-2`, `slug-3`, … */
export function* eventIdCandidates(name: string): Generator<string> {
  const slug = slugify(name, 'event')
  yield slug
  for (let n = 2; ; n++) yield `${slug}-${n}`
}

/** Where to go after signing in: a local path from ?next=, else the organizer dashboard (no open redirects). */
export function safeNextPath(next: unknown): string {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : '/organizer'
}
