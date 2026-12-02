# Tixly

A ticketing platform: people buy tickets for events, organizers add their events.

So far: a home page listing events, and an event page where people pick tickets and buy them (with a fake payment
step), ending on an order confirmation page. Everything is server-side rendered.

## Stack

- [Vike](https://vike.dev) + [vike-react](https://vike.dev/vike-react): React 19 with server-side rendering,
  file-based routing and client-side navigation after the first load
- A small [Express](https://expressjs.com) server (`server/index.ts`) that renders every request with Vike
- [Telefunc](https://telefunc.com) for calls from the browser to server code (placing an order)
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
  events/@id/             /events/:id   event page, with ticket picking and checkout
    +data.ts              Loads the page's data on the server
    +Page.tsx             Renders it
    +title.ts             Page title
    Page.telefunc.ts      onPlaceOrder(): runs on the server, called from the page
  orders/@id/             /orders/:id   order confirmation
  _error/                 404 and error page
server/index.ts           Node server (dev + production)
src/
  components/             Presentational React components (tested in isolation)
  data/                   Data layer (server only)
  orders/                 Placing orders (server only)
  lib/checkout.ts         Checkout rules shared by browser and server (validation, totals, limits)
  lib/format.ts           Price and date formatting
  styles.css              Global styles
```

## Data layer

Pages never touch storage directly. Each page's `+data.ts` hook runs on the server and asks the data layer:

```ts
import { getEventRepository } from '../../src/data'

const events = await getEventRepository().listEvents()
```

- `src/data/EventRepository.ts`: the interface (`listEvents`, `getEvent`, `saveEvent`, `reserveTickets`,
  `releaseTickets`), all async.
- `src/data/OrderRepository.ts`: the interface for orders (`createOrder`, `getOrder`).
- `src/data/InMemoryEventRepository.ts` and `InMemoryOrderRepository.ts`: the current stores. They keep data in process
  memory, events seeded with `src/data/sampleEvents.ts`, so **data (orders, sold tickets) resets whenever the server
  restarts**.
- `src/data/index.ts`: `getEventRepository()` and `getOrderRepository()` pick the implementations.

To move to a real database, write classes implementing these interfaces (e.g. `PostgresEventRepository`) and return
them from `src/data/index.ts`. Nothing in `pages/` or `src/components/` needs to change. `reserveTickets` must stay
all-or-nothing and atomic (one transaction, e.g. `UPDATE ... SET available = available - $n WHERE available >= $n`),
so the last ticket is never sold twice.

Only import `src/data` (except its types) from `+data` hooks or other server code, never from components, so
storage code is not shipped to the browser.

## Tickets and orders

Each event has ticket types (e.g. Regular and VIP), each with a price and an `available` count; a type with
`available: 0` is shown as sold out and can't be picked. On the event page a buyer picks up to 10 tickets per type
(`MAX_TICKETS_PER_TYPE` in `src/lib/checkout.ts`), enters name and email, then confirms on a payment step. There is
**no real payment** yet: "Pay" places the order straight away.

Placing an order (`src/orders/placeOrder.ts`) checks the whole request again on the server, takes the tickets with
`reserveTickets`, and stores the order with the prices from the event, never from the browser. If someone else bought
the last tickets in the meantime, the buyer gets the current counts back and adjusts the selection. The order number
(`TX-` and 8 random letters/digits) is the confirmation page's address, `/orders/<number>`: anyone with the link can
see that order, so treat it like a receipt.

Money is stored in minor units (`priceCents`) with an ISO currency code; dates are ISO strings with an offset plus
the venue's IANA time zone, and are always shown in the venue's local time, so server and browser render the same.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests: install, type-check, test, build,
then starts the production server and checks the home page, an event page and a 404. There is no deployment yet:
`pnpm build && pnpm start` runs on any host with Node 24+.

## License

[MIT](LICENSE)
