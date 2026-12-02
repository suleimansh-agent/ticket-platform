import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Organizer } from './types.ts'

const SESSION_DAYS = 30
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** Organizer accounts and their sign-in sessions. */
export class OrganizerRepository {
  private readonly db: DatabaseSync
  private readonly now: () => number

  constructor(db: DatabaseSync, now: () => number = Date.now) {
    this.db = db
    this.now = now
  }

  /** Creates an account; returns null when the email is already registered. */
  async createOrganizer(input: { name: string; email: string; passwordHash: string }): Promise<Organizer | null> {
    const organizer: Organizer = { id: randomUUID(), name: input.name, email: input.email.toLowerCase() }
    try {
      this.db
        .prepare('INSERT INTO organizers (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(organizer.id, organizer.name, organizer.email, input.passwordHash, new Date(this.now()).toISOString())
    } catch (err) {
      if (err instanceof Error && /UNIQUE constraint failed: organizers\.email/.test(err.message)) return null
      throw err
    }
    return organizer
  }

  async findByEmail(email: string): Promise<(Organizer & { passwordHash: string }) | undefined> {
    const row = this.db
      .prepare('SELECT id, name, email, password_hash FROM organizers WHERE email = ?')
      .get(email.toLowerCase())
    return row && { id: row.id as string, name: row.name as string, email: row.email as string, passwordHash: row.password_hash as string }
  }

  /** Starts a session and returns its secret token (only a hash of it is stored). */
  async createSession(organizerId: string): Promise<{ token: string; expiresAt: Date }> {
    const token = randomBytes(32).toString('base64url')
    const expiresAt = this.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(this.now())
    this.db.prepare('INSERT INTO sessions (token_hash, organizer_id, expires_at) VALUES (?, ?, ?)').run(hashToken(token), organizerId, expiresAt)
    return { token, expiresAt: new Date(expiresAt) }
  }

  /** The organizer a session token belongs to, if the session exists and has not expired. */
  async getOrganizerBySession(token: string): Promise<Organizer | undefined> {
    const row = this.db
      .prepare(
        `SELECT o.id, o.name, o.email FROM sessions s JOIN organizers o ON o.id = s.organizer_id
         WHERE s.token_hash = ? AND s.expires_at > ?`,
      )
      .get(hashToken(token), this.now())
    return row && { id: row.id as string, name: row.name as string, email: row.email as string }
  }

  async deleteSession(token: string): Promise<void> {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
  }
}
