# ZAWDX — NFC restaurant ordering

Tap the table, browse the menu, order, and watch the kitchen work. A working prototype of the
NFC dine-in ordering flow for **Spice Route Kitchen, Indiranagar**.

## Run it

```bash
npm install
npm run dev
```

Open http://127.0.0.1:3000.

## The four surfaces

| Surface | URL | Notes |
| --- | --- | --- |
| Demo launchpad | `/` | Dark pitch page with links to everything |
| Guest menu | `/r/spice-route` | Search, veg/bestseller filters, cart |
| NFC table tag | `/r/spice-route/t/T04` | What a tap opens; starts or joins the table session |
| Checkout | `/r/spice-route/checkout` | Places an unpaid order into the session |
| Order tracking | `/r/spice-route/order/<id>` | Polls every 2.5s |
| Bill & receipt | `/r/spice-route/bill` | Combined bill, tip, phone consent, UPI/cash |
| Kitchen board | `/kitchen/spice-route` | Kanban, polls every 2s |
| Owner console | `/admin/spice-route` | Menu, prices, sold-out, tags, reports |

**Staff PIN: `2468`** (both kitchen and owner). The gate sets an httpOnly cookie; staff API
routes reject requests without it.

## How the flow works

1. The NFC tag holds `https://<host>/r/spice-route/t/T04`. The URL is permanent; it only
   identifies the table.
2. The splash page posts to `/api/table-session`, which validates the tag, joins the table's
   active dining session (or starts one) and returns a temporary token. The tab keeps that
   token in `sessionStorage`; the browser also gets an httpOnly cookie.
3. The guest browses, adds to cart (per-restaurant `localStorage`), checks out.
4. `POST /api/orders` validates the session token, re-prices every line server-side, checks
   availability and writes the order into that session. Nothing is charged here.
5. The kitchen board moves the order `received → accepted → preparing → ready → served`
   through `PATCH /api/orders/:id`; the guest tracker polls the same order.
6. The guest asks for the bill on `/r/spice-route/bill`. The server builds one combined bill
   from every order on the session, adds GST and an optional tip, then settles it on UPI
   (simulated) or marks it awaiting cash for staff to confirm.

## Table sessions and combined billing

Introduced in Phase 1; see `lib/sessions.ts` and `lib/billing.ts`.

- **One session per table.** `openTableSession()` checks and creates inside a single `mutate`
  callback, so concurrent requests in one process cannot open two sessions for a table.
- **Tokens.** Server-generated, handed to the tab, never trusted from a URL. A session token
  is accepted only while the session is open, unexpired and not invalidated. Closing the
  session sets `invalidatedAt`, so old tabs cannot order into the next table's session while
  the closed session (and its receipt) stays readable.
- **Idle expiry.** Sessions expire `SESSION_TTL_MS` (3 hours) after the last activity; the next
  tag tap closes the stale session as abandoned and opens a fresh one.
- **One bill per session.** `requestBill()` returns the existing bill instead of creating a
  second one, so duplicate billing is not possible. Reordering before payment refreshes the
  open bill.
- **Server-side money.** Prices, subtotal, GST, service charge, tip and total are computed on
  the server from `restaurants.taxRate` / `serviceChargeRate`; the browser only sends menu ids,
  quantities and a tip amount.
- **Locking.** Payment recomputes and locks the bill inside one mutation, records a
  `PaymentAttempt`, marks qualifying orders paid, closes the session and opens exactly one
  next session for the table. `idempotencyKey` makes a retried callback a no-op.
- **Cash.** A cash bill becomes `awaiting_cash` and stays open until staff press **Confirm cash**
  on the kitchen board. Guests cannot add orders while a bill is settling.
- **Recovery.** Staff can close a table (`Close table` on the kitchen board), which voids any
  unpaid bill, records an audit event and opens a fresh session.
- **Audit.** `auditLogs` records bill opening, cash confirmation, payment, and staff closures.

### API

| Route | Purpose |
| --- | --- |
| `POST /api/table-session` | Validate the tag, join/create the session, return its token |
| `GET /api/session` | Session state, orders and bill for the guest's token |
| `POST /api/orders` | Place an unpaid order into the session |
| `POST /api/bills` | Request (or re-open) the combined bill |
| `POST /api/bills/:id/pay` | Lock, pay (simulated UPI) or await cash; idempotent |
| `POST /api/bills/:id/confirm` | Staff confirm a cash bill |
| `POST /api/sessions/:id/close` | Staff close a table, voiding an unpaid bill |

## Tests

```bash
npm test
```

Compiles `lib/` and `tests/` with `tsconfig.test.json`, then runs `node:test` against a
throwaway store (`ZAWDX_DB_FILE`), covering simultaneous orders, multiple reorders on one bill,
payment failure, duplicate callbacks, stale-token rejection, idle expiry, cash confirmation and
staff closure.

## Data

The demo runs on a **file-backed local store**: `lib/db.ts` keeps the database in memory and
writes through to `data/zawdx.json` (gitignored), so orders survive a dev restart. Delete that
file to reseed.

### Shared store on serverless hosts

A serverless deploy (Vercel) runs several isolated instances, each with its own memory and a
read-only filesystem, so orders written by one instance are invisible to the next and links
die on a cold start. Set `KV_REST_API_URL` and `KV_REST_API_TOKEN` (Vercel → Storage → Upstash
Redis, free tier) and the demo store is read from and written to Redis instead: order links then
work across instances and restarts. Locally both variables are unset, so nothing changes.

Supabase is **not wired yet** — no credentials are configured. `supabase/schema.sql` contains
the matching reference schema (restaurants, memberships, dining_tables, categories, menu_items,
orders, order_items, payment_attempts) with RLS policies and realtime publication statements,
ready to apply when you create a project. To switch, replace `lib/db.ts` reads/writes with
`@supabase/supabase-js` calls and move the staff gate to Supabase Auth + `memberships`.

## Per-table addresses and the phone back button

- Every table already has a permanent tag URL (`/r/<slug>/t/<code>`). The app also serves a
table from its own hostname: a host whose first label is a table (`table01`, `t1`, `01`,
`table-3`) opens that table's entry page, so each table can have its own address and behave
like its own site. Point a wildcard domain at the deployment (`*.zawdx.in` → Vercel) and
`table01.zawdx.in` opens table T01. Set `ZAWDX_TABLE_SLUG` if the restaurant slug is not
`spice-route`.
  A `*.vercel.app` subdomain cannot be assigned — `vercel.app` belongs to Vercel — so
  `table01.vercel.app` is not a hostname this project can claim.
- Guest navigation uses `router.replace`, so menu → cart → checkout → order keeps a single
  history entry: on a phone the back button leaves the site instead of walking back through
  the screens already visited.

## Prototype caveats

- UPI is **simulated**: no gateway, no money moves, the UI labels it as such, and no receipt
  claims a provider confirmation.
- WhatsApp receipts are **not sent**. The number and consent are stored on the bill with
  `status: "not_configured"`; delivery needs an approved WhatsApp Business integration.
- Session atomicity is per process. Across serverless instances the shared store races, so a
  Postgres/Supabase deployment still needs a unique index enforcing one open session per table.
- Cart and table context live in `localStorage`/`sessionStorage`/cookies, not accounts.
- Live updates use polling, not websockets.
- The store is per-process memory, so on a serverless host (Vercel) orders live only in the warm
  API function: links survive while it stays warm and are lost on a cold start. The order page
  therefore loads the order via `/api/orders/<id>` in the browser, never during server render,
  and it also keeps a copy on the guest's phone. When the API no longer knows the order the
  tracker still renders that saved copy and labels it `Saved copy on this phone`. That keeps
  the link useful; it is not a substitute for the shared store above, which is what makes the
  kitchen see the same order.
- Menu photography is illustrative.
