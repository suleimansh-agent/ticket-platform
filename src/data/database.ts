// SQLite storage through Node's built-in node:sqlite (no native dependency).
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS organizers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  organizer_id TEXT NOT NULL REFERENCES organizers(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  organizer_id TEXT REFERENCES organizers(id),
  starts_at INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_by_organizer ON events (organizer_id, starts_at);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  data TEXT NOT NULL
);
-- An event's Sales page lists its orders, newest first.
CREATE INDEX IF NOT EXISTS orders_by_event ON orders (event_id, created_at);
-- "My tickets" finds a buyer's orders by email, whatever its case.
CREATE INDEX IF NOT EXISTS orders_by_buyer_email ON orders (lower(json_extract(data, '$.buyer.email')), created_at);
-- At most one row per order: an order is checked in once.
CREATE TABLE IF NOT EXISTS check_ins (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  checked_in_at TEXT NOT NULL
);
-- An event's discount codes. uses goes up when an order takes the code (never past max_uses) and back down when that
-- order could not be placed. expires_at is in milliseconds since 1970 (UTC): the end of last_day at the venue.
CREATE TABLE IF NOT EXISTS discount_codes (
  event_id TEXT NOT NULL,
  code TEXT NOT NULL,
  percent_off INTEGER NOT NULL,
  max_uses INTEGER NOT NULL,
  uses INTEGER NOT NULL DEFAULT 0,
  last_day TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (event_id, code)
);
`

/** Opens (and creates if needed) the database at `path`, or an in-memory one for ":memory:". */
export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys = ON')
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL')
  db.exec(SCHEMA)
  return db
}

/**
 * Runs `work` in a write transaction. node:sqlite is synchronous, so nothing else in this process
 * runs in between; BEGIN IMMEDIATE also keeps other processes from writing until it commits.
 */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}
