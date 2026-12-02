# Tixly

A ticketing platform: people buy tickets for events, organizers add their events.

This is the first skeleton: a home page listing events and an event page, server-side rendered.

## Stack

- [Vike](https://vike.dev) + [vike-react](https://vike.dev/vike-react): React 19 with server-side rendering,
  file-based routing and client-side navigation after the first load
- A small [Express](https://expressjs.com) server (`server/index.ts`) that renders every request with Vike
- TypeScript, run directly by Node (≥ 24, no build step for the server)
- [Vitest](https://vitest.dev) + Testing Library for tests
- [pnpm](https://pnpm.io) as the package manager

## Getting started

```bash
pnpm install
pnpm dev          # http://localhost:3000 with hot reload
```

| Script           | What it does                                              |
| ---------------- | --------------------------------------------------------- |
| `pnpm dev`       | Dev server (Vite middleware, HMR)                         |
| `pnpm build`     | Production build into `dist/`                             |
| `pnpm start`     | Production server (run `pnpm build` first)                |
| `pnpm test`      | Run the tests once (`pnpm test:watch` to keep watching)   |
| `pnpm typecheck` | Type-check the whole project                              |

The server listens on `PORT` (default `3000`) and `HOST` (default `0.0.0.0`).

## Project layout

```
pages/                    Vike file-based routes
  +config.ts              Global config (extends vike-react, default title)
  +Layout.tsx             Header / footer around every page
  index/                  /             home page: list of events
  events/@id/             /events/:id   event page
    +data.ts              Loads the page's data on the server
    +Page.tsx             Renders it
    +title.ts             Page title
  _error/                 404 and error page
server/index.ts           Node server (dev + production)
src/
  components/             Presentational React components (tested in isolation)
  data/                   Data layer (server only)
  lib/format.ts           Price and date formatting
  styles.css              Global styles
```

## Data layer

Pages never touch storage directly. Each page's `+data.ts` hook runs on the server and asks the data layer:

```ts
import { getEventRepository } from '../../src/data'

const events = await getEventRepository().listEvents()
```

- `src/data/EventRepository.ts`: the interface (`listEvents`, `getEvent`, `saveEvent`), all async.
- `src/data/InMemoryEventRepository.ts`: the current store. It keeps events in process memory, seeded with
  `src/data/sampleEvents.ts`, so **data resets whenever the server restarts**.
- `src/data/index.ts`: `getEventRepository()` picks the implementation.

To move to a real database, write another class implementing `EventRepository` (e.g. `PostgresEventRepository`)
and return it from `getEventRepository()`. Nothing in `pages/` or `src/components/` needs to change.

Only import `src/data` (except its types) from `+data` hooks or other server code, never from components, so
storage code is not shipped to the browser.

Money is stored in minor units (`priceCents`) with an ISO currency code; dates are ISO strings with an offset plus
the venue's IANA time zone, and are always shown in the venue's local time, so server and browser render the same.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests: install, type-check, test, build,
then starts the production server and checks the home page, an event page and a 404. There is no deployment yet:
`pnpm build && pnpm start` runs on any host with Node 24+.

## License

[MIT](LICENSE)
