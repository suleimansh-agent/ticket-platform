# Tixly

A ticketing platform: people buy tickets for events, organizers add their events.

So far: a home page listing events; an event page where people pick tickets (or, at a venue with numbered seats,
their seats on a seat map) and buy them (with a fake payment step), ending on an order confirmation page; a My tickets
page where buyers find their orders again by email, each with a ticket page showing a QR code; and an organizer area
where organizers sign up, sign in, add and edit their own events, ticket types and seat maps, make discount codes,
see each event's sales and check tickets in at the door.
Everything is server-side rendered.

## Stack

- [Vike](https://vike.dev) + [vike-react](https://vike.dev/vike-react): React 19 with server-side rendering,
  file-based routing and client-side navigation after the first load
- A small [Express](https://expressjs.com) server (`server/index.ts`) that renders every request with Vike
- [Telefunc](https://telefunc.com) for calls from the browser to server code (placing an order, checking a discount code)
- TypeScript, run directly by Node (≥ 24, no build step for the server)
- [Vitest](https://vitest.dev) + Testing Library for tests
- [pnpm](https://pnpm.io) as the package manager

## Run it locally

Install first:

- [Node.js](https://nodejs.org) **24 or newer** (`node --version` shows yours). Older versions won't work: the server
  runs TypeScript directly and uses Node's built-in SQLite.
- [pnpm](https://pnpm.io/installation), the package manager (the project uses pnpm 12).
- [Git](https://git-scm.com), to get the code.

Then:

```bash
git clone https://github.com/suleimansh/ticket-platform.git
cd ticket-platform
pnpm install
pnpm dev
```

Open **http://localhost:3000** in your browser. You'll see the sample events, and you can buy tickets (the payment is
fake) or create an organizer account at http://localhost:3000/organizer/signup. Pages reload as you edit the code.
Stop the server with `Ctrl+C`.

- The database is created and filled with sample events on first start, in `data/tixly.db`. Delete that file to
  start over.
- Port 3000 already in use? Pick another: `PORT=4000 pnpm dev`, then open http://localhost:4000.
- If `pnpm install` lists packages "awaiting approval", you can ignore it: the app runs without approving them.

Other scripts:

| Script           | What it does                                              |
| ---------------- | --------------------------------------------------------- |
| `pnpm dev`       | Dev server (Vite middleware, HMR)                         |
| `pnpm build`     | Production build into `dist/`                             |
| `pnpm start`     | Production server (run `pnpm build` first)                |
| `pnpm test`      | Run the tests once (`pnpm test:watch` to keep watching)   |
| `pnpm typecheck` | Type-check the whole project                              |

The server listens on `PORT` (default `3000`) and `HOST` (default `0.0.0.0`).

## Run the tests

After `pnpm install`:

```bash
pnpm test          # run every test once
pnpm test:watch    # keep running them as you edit
```

The tests use [Vitest](https://vitest.dev) and Testing Library and sit next to the code they check, as `*.test.ts`
or `*.test.tsx` files in `src/`, `pages/` and `server/` (setup in `vitest.config.ts` and `src/test/setup.ts`). They
don't need the dev server or the database: they use in-memory stores, and the server tests start their own server on
a free port, so they also run while `pnpm dev` is running.

- One file: `pnpm test src/orders/placeOrder.test.ts`, or part of its name: `pnpm test placeOrder`.
- One test by name: `pnpm test -t "refuses sold-out types"`.
- Type-check too with `pnpm typecheck`; CI runs both (plus a build) on every push and pull request.

## Project structure

| Folder               | What lives there                                                                       |
| -------------------- | -------------------------------------------------------------------------------------- |
| `pages/`             | The pages: one folder per URL (Vike routing), each loading its data and rendering it   |
| `server/`            | The Node/Express server, plus the form POSTs it handles (organizer area, My tickets)   |
| `src/components/`    | React components the pages are built from                                              |
| `src/data/`          | Storage: event, order, organizer and discount code repositories (SQLite, in-memory)   |
| `src/orders/`        | Placing orders, checking tickets in, QR codes                                          |
| `src/organizer/`     | Organizer forms (reading and validating them) and sales reports                        |
| `src/auth/`          | Password hashing                                                                       |
| `src/lib/`           | Small helpers used in browser and server: checkout rules, seats, formatting, time      |
| `src/test/`          | Shared test setup and fixtures (tests sit next to the code as `*.test.ts(x)`)          |
| `public/`            | Static files served as they are (favicon)                                              |
| `.github/workflows/` | CI: type-check, tests, build and a smoke test on every push and pull request           |
| `data/`              | The SQLite database, created on first start (not in git)                               |

File by file: see [Project layout](#project-layout) below.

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
    Page.telefunc.ts      onPlaceOrder(), onCheckDiscount(): run on the server, called from the page
  orders/@id/             /orders/:id   order confirmation
  tickets/index/          /tickets      My tickets: a buyer's orders, found by email
  tickets/@id/            /tickets/:id  one order's ticket, with its QR code
  organizer/              organizer area (sign-in required except login/signup)
    index/                /organizer                    the organizer's events and sales
    login/, signup/       /organizer/login, /signup     sign in, create an account
    events/new/           /organizer/events/new         add an event
    events/@id/edit/      /organizer/events/:id/edit    edit one of your events
    events/@id/check-in/  /organizer/events/:id/check-in  check tickets in at the door
    events/@id/sales/     /organizer/events/:id/sales     the event's sales and orders (CSVs at .../sales.csv, .../attendees.csv)
    events/@id/discounts/ /organizer/events/:id/discounts the event's discount codes and how often each was used
  _error/                 404 and error page
server/
  index.ts                Node server (dev + production)
  organizer.ts            Sessions, the organizer area's form POSTs (including check-in and discount codes) and the sales and attendees CSVs
  tickets.ts              The My tickets form POST
src/
  auth/password.ts        Password hashing (scrypt)
  components/             Presentational React components (tested in isolation)
  data/                   Data layer (server only)
  organizer/              Event, discount code and account forms (reading and validation) and sales reports, shared by server and pages
  orders/                 Placing orders, checking discount codes, checking orders in, their QR codes (server only)
  lib/checkout.ts         Checkout rules shared by browser and server (validation, totals, limits)
  lib/discounts.ts        Discount code rules shared by browser and server (format, amount, expired or used up)
  lib/seats.ts            Seat map helpers shared by browser and server (labels, free seats, order lines, checks)
  lib/format.ts           Price and date formatting
  lib/time.ts             Venue wall-clock time <-> ISO date with offset
  styles.css              Global styles
```

## Data layer

Pages never touch storage directly. Each page's `+data.ts` hook runs on the server and asks the data layer:

```ts
import { getEventRepository } from '../../src/data'

const events = await getEventRepository().listEvents()
```

- `src/data/EventRepository.ts`: the interface (`listEvents`, `getEvent`, `listEventsByOrganizer`, `saveEvent`,
  `createEvent`, `updateEvent`, `reserveTickets`, `releaseTickets`, `reserveSeats`, `releaseSeats`), all async.
- `src/data/OrderRepository.ts`: the interface for orders (`createOrder`, `getOrder`, `listOrdersByEmail`,
  `listOrdersByEvent`, `checkIn`).
- `src/data/DiscountRepository.ts`: the interface for discount codes (`listCodes`, `getCode`, `createCode`, `redeem`,
  `release`).
- `src/data/SqliteEventRepository.ts`, `SqliteOrderRepository.ts`, `SqliteDiscountRepository.ts` and
  `OrganizerRepository.ts` (accounts and sessions): the stores, one SQLite file through Node's built-in `node:sqlite`. It lives at `data/tixly.db`
  (git-ignored; set `DATABASE_PATH` to move it), is created on first start, and a fresh one is seeded with
  `src/data/sampleEvents.ts`. Delete the file to start over.
- `src/data/InMemoryEventRepository.ts`, `InMemoryOrderRepository.ts` and `InMemoryDiscountRepository.ts`: in-memory
  implementations, handy in tests.
- `src/data/index.ts`: `getEventRepository()`, `getOrderRepository()`, `getOrganizerRepository()` and
  `getDiscountRepository()` pick the implementations.

To move to another database, write classes implementing these interfaces (e.g. `PostgresEventRepository`) and
return them from `src/data/index.ts`. Nothing in `pages/` or `src/components/` needs to change. `reserveTickets`,
`reserveSeats`, `updateEvent`, `checkIn` and `redeem` must stay atomic (one transaction; the SQLite store uses `BEGIN IMMEDIATE`), so the
last ticket or a seat is never sold twice, an organizer's edit never loses a sale made while the form was open, a
ticket is never let in twice, and a discount code is never used more often than allowed.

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

## Seats

A venue may have a seat map (`venue.seatMap` in `src/data/types.ts`): sections (e.g. Stalls, Balcony), each with rows of
numbered seats. Every seat belongs to one of the event's ticket types (e.g. the front rows are VIP), which gives it its
price. The seats already sold for an event are its `takenSeatIds`, and for a seated event each type's `available` is
its number of free seats (`validateSeatMap` in `src/lib/seats.ts` checks this; a test runs it on every sample event).
The sample "Winter Chamber Concert" has a seat map.

For such an event the page shows the map instead of quantities: free seats in their ticket type's color, picked seats
dark with a check mark, taken seats grey with a cross (they can't be pressed), up to 10 seats per order
(`MAX_SEATS_PER_ORDER`). The order then carries `seats` instead of `tickets`; the server takes them with
`reserveSeats`, all or nothing, and the order lists each seat ("Stalls, row A, seat 5") under its ticket type. If someone
else bought one of the picked seats in the meantime, nothing is bought: the buyer is told which seat, the map shows it
taken and it leaves the selection. A seated event can't be bought by quantity, nor an event without a map by seat.
Events whose venue has no seat map work as before.

Money is stored in minor units (`priceCents`) with an ISO currency code; dates are ISO strings with an offset plus
the venue's IANA time zone, and are always shown in the venue's local time, so server and browser render the same.

## My tickets and check-in

**My tickets** (`/tickets`, linked from the header and the order confirmation): the buyer types the email they bought
with and sees every order placed with it, ignoring case, newest first: event, date, venue, ticket types, seats,
quantities, total, and whether it was checked in. The email is sent as a form POST (`server/tickets.ts`), so it stays out
of URLs and logs. There is no email verification yet: **anyone who types an email sees that email's orders**, and with
them the order numbers that get people in. Sending a link by email instead is the next step before this goes live.

**Ticket page** (`/tickets/<order number>`): the event, the tickets and seats, and a QR code holding just the order
number (`TX-…`), made on the server (`src/orders/ticketQr.ts`, with [uqr](https://github.com/unjs/uqr)) and drawn as
SVG, so the encoder isn't shipped to the browser. Like the confirmation page, anyone with the link can see it.

**Check-in** (`/organizer/events/<id>/check-in`, linked from the dashboard; only the event's organizer): door staff
type or paste an order number, or scan the QR code with a scanner that types like a keyboard, and press Enter. The
number is read leniently (any case, spaces, with or without `TX-`). The page then says, in big colors, one of:
checked in (green, with the buyer's name and tickets), already used and when (red, in the venue's time), no such order,
an order for another event, or not an order number; the field is empty and focused again for the next ticket. An order
is checked in as a whole, once: check-ins have their own table (`check_ins`, the order id as primary key), so two doors
scanning the same ticket at once let it in only once. The ticket page and My tickets show when an order was checked in.

## Sales

**Sales** (`/organizer/events/<id>/sales`, linked from the dashboard; only the event's organizer, everyone else gets
the same 404 as for a missing event): tickets sold, revenue, tickets left and how many orders were checked in, in total
and per ticket type, then every order, newest first: buyer name and email, order number, ticket types, quantity,
total, when it was bought and whether (and when) it was checked in, in the venue's time.

- **Sold and revenue** come from the orders (at the price each was bought for); **left** is each ticket type's
  `available`. A ticket type no longer on the event still counts in the totals.
- **Search** filters the orders by part of the buyer's name or email, ignoring case, as you type. Without JavaScript,
  Enter loads the page with `?q=`.
- **Download orders (CSV)** (`/organizer/events/<id>/sales.csv`, `?q=` for the search) gives the orders the table
  shows, one row per order: comma-separated, UTF-8 with a byte order mark (so Excel reads accents), amounts in major units,
  times as `YYYY-MM-DD HH:mm` in the venue's time zone. Cells starting with `=`, `+`, `-`, `@` get a leading `'` so
  spreadsheet apps don't run a buyer's name as a formula. It is sent with `Cache-Control: private, no-store`.
- **Download attendees (CSV)** (`/organizer/events/<id>/attendees.csv`, `?q=` for the search) gives one row per
  ticket of those orders: buyer name, email, ticket type, seat (only for an event with a seat map), order date,
  checked in (Yes/No; an order is checked in as a whole, so all its tickets say the same) and order number. Same
  file format, `Cache-Control` and access rule (only the event's organizer) as the orders CSV; built in
  `src/organizer/attendees.ts`.
- The numbers are worked out in `src/organizer/sales.ts` (`salesReport`, `searchOrders`, `salesCsv`), from the
  event's orders (`OrderRepository.listOrdersByEvent`). The page loads every order of the event at once, which is
  fine for thousands of orders; much bigger events would need paging and counting in SQL.

## Discount codes

**Discount codes** (`/organizer/events/<id>/discounts`, linked from the dashboard ("Discounts") and the Sales page;
only the event's organizer): every code of the event with its percent off, how many times it was used out of how many
("12 of 50"), its last day and whether it is Active, Expired or Used up; below, a form for a new code:

- **Code**: 3 to 32 letters, digits, `-` or `_` (e.g. `EARLY20`), stored in upper case; buyers type it in any case.
  Unique per event.
- **Percent off**: a whole number from 1 to 100, taken off the whole order (rounded to the cent).
- **How many times it can be used**: each order using the code counts once.
- **Last day**: the code works until the end of that day in the event's time zone (stored as `expiresAt` when the code
  is made, so moving the event to another time zone later doesn't move it).

At checkout, an event with at least one working code shows a **Discount code** field. "Apply" (or Enter) asks the
server (`onCheckDiscount`, without using the code up) and shows the subtotal, the discount and the new total; a code
typed but not applied is applied when the buyer continues, so the payment step always shows what will be paid. When
the order is placed, `placeOrder` takes one use of the code atomically (`DiscountRepository.redeem`) before taking the
tickets, and gives it back if the tickets or the order fail. If the code ran out or expired in between, nothing is
bought and the buyer is sent back with the total without it.

The order keeps the code, its percent and the amount taken off (`order.discount`); `totalCents` is what was paid. The
confirmation, ticket page and My tickets show the discount line. On the Sales page, ticket types count revenue at their
prices, a "Discount codes" row takes off what codes took, and the total revenue is what buyers paid; the orders table
and the orders CSV ("Discount code" column) name the code each order used.

Not built yet: editing, pausing or deleting a code, codes for some ticket types only, fixed-amount discounts, and
rate limiting of code checks (anyone can try codes at checkout, as with sign-in).

## Organizer area

Anyone can create an organizer account at `/organizer/signup` (name, email, password of 8+ characters) and then
add events and edit their own. An organizer only sees and edits events they created; the sample events have no
organizer, so nobody can edit them.

- **Sign-in**: email and password. Passwords are hashed with scrypt; a session is a random token in an HttpOnly,
  SameSite=Lax cookie (`tixly_session`, 30 days, `Secure` over HTTPS), and only its SHA-256 is stored.
  `server/organizer.ts` reads it on every request and passes the organizer to Vike as `pageContext.organizer`.
- **Forms** are plain HTML forms posted to the page's own URL and handled in `server/organizer.ts`: on success it
  redirects (303), otherwise it renders the same page again with `pageContext.formState` (the submitted values and
  error messages) and status 422. Validation lives in `src/organizer/` and is unit-tested.
- **Protected pages** call `requireOrganizer(pageContext)` in their `+data` hook, which redirects to the sign-in page
  and back afterwards.
- Form posts from other sites are refused (Origin check).
- An event's start time is entered as the venue's local time plus its time zone, and stored as an ISO date with
  that zone's offset.
- **Ticket types**: name, price and how many are for sale in total. That total is stored as the type's `capacity`;
  `available` (what checkout takes from) is `capacity` minus what was sold. Changing the total on an event with
  sales keeps what was sold: the new `available` is computed from the stored counts inside the same transaction
  (`applyEventEdit` in `EventRepository.updateEvent`). The total can't go below what was sold, and a ticket type
  with sales can't be removed (set its total to what was sold to stop selling it). The dashboard shows tickets
  sold per event.

- **Seat maps**: ticking "This venue has numbered seats" turns on the seat map part of the form. The map is
  described as blocks of rows: a section ("Stalls"), rows (`A-C`, `1-5` or `A, B, D`), seats per row (numbered from
  1) and a ticket type by name ("VIP"). Each ticket type's total for sale is then its number of seats, and every
  ticket type needs at least one seat (`src/organizer/seatMapForm.ts`, at most 3000 seats). Seat ids are
  `<section>-<row>-<number>`, so saving the form again keeps them. Once seats are sold they can't be removed from the
  map and the event keeps its map; an event that already sold tickets without seats can't get one.

Not built yet: password reset, email verification, rate limiting of sign-in attempts, deleting events, drafts.

## Modules the server loads

`server/*.ts` runs directly in Node (type stripping, no build step), so the `src/` modules it imports
(`src/data`, `src/auth`, `src/organizer`, `src/lib/time.ts`) use `.ts` extensions in relative imports and only
erasable TypeScript syntax (no enums or constructor parameter properties; `tsc` checks this).

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests: install, type-check, test, build,
then starts the production server and checks the home page, an event page and a 404. There is no deployment yet:
`pnpm build && pnpm start` runs on any host with Node 24+.

## License

[MIT](LICENSE)
