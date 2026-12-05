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
| NFC table tag | `/r/spice-route/t/T04` | What a tap opens; sets the table cookie |
| Checkout | `/r/spice-route/checkout` | UPI (simulated) or cash |
| Order tracking | `/r/spice-route/order/<id>` | Polls every 2.5s |
| Kitchen board | `/kitchen/spice-route` | Kanban, polls every 2s |
| Owner console | `/admin/spice-route` | Menu, prices, sold-out, tags, reports |

**Staff PIN: `2468`** (both kitchen and owner). The gate sets an httpOnly cookie; staff API
routes reject requests without it.

## How the flow works

1. The NFC tag holds `https://<host>/r/spice-route/t/T04`.
2. The splash page posts to `/api/table-session`, which validates the tag and stores the table
   code in a cookie.
3. The guest browses, adds to cart (per-restaurant `localStorage`), checks out.
4. `POST /api/orders` re-prices every line server-side, checks table + availability, and writes
   the order plus a payment attempt.
5. The kitchen board moves the order `received → accepted → preparing → ready → served`
   through `PATCH /api/orders/:id`; the guest tracker polls the same order.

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

## Prototype caveats

- UPI is **simulated**: no gateway, no money moves, the UI labels it as such.
- Cart and table context live in `localStorage`/cookies, not accounts.
- Live updates use polling, not websockets.
- The store is per-process memory, so on a serverless host (Vercel) orders live only in the warm
  API function: links survive while it stays warm and are lost on a cold start. The order page
  therefore loads the order via `/api/orders/<id>` in the browser, never during server render.
- Menu photography is illustrative.
