# Order Spike

Take festive bakery pre-orders only for pickup slots that can actually be made: every order is chained backwards through packing, icing set, decorating, cooling, baking, and dough resting against each day's remaining capacity, with a FIFO waitlist, a 3-day cut-off, and a 30% deposit window.

![Screenshot](apps/order-spike/docs/screenshot.png)


## This repository

```text
apps/order-spike/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem and standard

Artisan and home bakeries routinely over-promise holiday pickups when taking orders by message, forgetting that royal icing needs 8 hours to set, dough needs an overnight rest, and there are two ovens and one pair of hands. Order Spike applies **capable-to-promise (CTP) backward scheduling** with a **6-hour minimum lead time**, a **3-day pre-order cut-off**, a **30% deposit** due within **24 hours** (releasing unpaid capacity automatically from the clock), and **FIFO waitlist promotion**.

## What it looks like

**The order spike** renders a warm brass-and-steel bakery pass-through counter in bespoke SVG with ten brass ticket spikes—one per pickup day. Confirmed orders appear as paper chits impaled in due-time order whose height equals their stage work in minutes; unpaid deposits expired past 24 hours appear as pale released stubs. Switch between five lenses (*Oven load*, *Decorating load*, *Packing load*, *Status*, *Value*), two perspectives (*Baker* and *Customer*), and an accessible **List** table view. Four tools complete the workflow: **Ordering Window**, **Bake Plan**, **Waitlist**, and **Pickup Shelf**.

## Prerequisites

- Microsoft Fabric Apps workload enabled in a workspace on a capacity
- Edit permission on the target workspace
- Node.js 20+

## Run locally

```bash
# From the repository root
npm install

# Demo mode (in-memory seeded data + persona switcher on port 5270)
npm run dev --workspace=@x10/order-spike

# Connected to Microsoft Fabric
npm run dev:fabric --workspace=@x10/order-spike
```

## Deploy

```bash
cd apps/order-spike
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
cd apps/order-spike
npm run seed:fabric -- --admin-email you@org.com
```

To promote another baker, update their `Person.isAdmin` flag in the workspace database.

## How it works

### Entities

| Entity | Purpose | Row security |
| --- | --- | --- |
| `MenuItem` | Recipe batch size, bake/cool/decor/pack minutes, rest & icing set hours | Authenticated read; baker writes enforced in domain |
| `DayCapacity` | Daily oven, decorating, packing minutes, hourly pickup cap, open flag | Authenticated read; baker writes enforced in domain |
| `Preorder` | Customer order, pickup slot, status, 30% deposit due/paid, total | Create `customerSub`; read/update `customerSub` or `bakerSub` |
| `PreorderLine` | Dozens per menu item linked to a preorder | Create `customerSub`; read/update `customerSub` or `bakerSub` |

### Rules (`src/domain/config.ts` & `src/domain/rules.ts`)

1. **Work content (`workContent`)**: oven minutes = `ceil(dozens ÷ batchDozens) × bakeMin`; decorating and packing scale per dozen; rest, cool, and set hours use zero capacity.
2. **Capable-to-promise (`earliestPickup`, `slotAvailability`)**: backward chains every stage and verifies open days, stage capacities, hourly pickup caps, and `MIN_LEAD_H` (6 h).
3. **Cut-off (`checkSlot`)**: closes orders `CUTOFF_DAYS` (3) before pickup unless the baker overrides.
4. **Waitlist (`findPromotableWaitlistOrder`)**: FIFO promotion of the first waitlisted order that fits after a cancellation.
5. **Deposit release (`isDepositReleased`)**: unpaid confirmed orders older than `DEPOSIT_DUE_H` (24 h) release capacity directly from the clock.

## Known limits

- Rayfin's policy DSL scopes `Preorder` and `PreorderLine` to `customerSub` or `bakerSub`; customer-only cancellation while `requested` and baker-only status transitions are enforced in `src/domain/store.ts`.
- Capacity is checked per pickup day rather than splitting a single order's bake and decorate stages across separate days.

## Later

- Payment link webhook to mark deposits paid automatically.
- Printable kitchen batch sheets grouped by dough type.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 4.8 – Order Spike

**Blurb:** Order Spike brings capable-to-promise scheduling to festive bakery pre-orders on Microsoft Fabric Apps for AI at Work. Ten brass ticket spikes on a warm pass-through counter show each day's oven, decorating, and packing load as impaled paper chits. Customers only see pickup slots that can genuinely be rested, baked, iced, and packed in time, while unpaid 24-hour deposits automatically release capacity and cancellations promote the next waitlisted order that fits.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
