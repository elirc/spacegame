# ⚔️ Warband

A server-authoritative, Tribal Wars-style multiplayer strategy game. Expo (React
Native) client · Node 22 + Fastify API · PostgreSQL via Prisma · BullMQ + Redis
for every game timer · Socket.io realtime · shared config/formulas/Zod package.

The game rules come from five design docs in a master spec (cited in code
comments as "Doc 01 §10.5" and so on). Those docs are **not in this repository**,
so treat the code and tests as the readable source of truth here. Static game
config (unit stats, building costs, coin cost) lives **only** in
`packages/shared/src/config`, never in the DB.

## Layout

```
apps/
  mobile/   Expo app (Expo Router, Zustand, TanStack Query, socket.io-client)
  server/   Fastify API + BullMQ workers (one process, two roles)
packages/
  shared/   config tables · formulas · combat engine · Zod schemas — imported by BOTH apps
```

Where to look first:

| Concern | File |
| --- | --- |
| Process boot order | `apps/server/src/index.ts` |
| Resource settlement, spending, population | `apps/server/src/services/economy.ts` |
| Build queue and cancel/reshuffle | `apps/server/src/services/construction.ts` |
| Every timer handler (build/train/arrive/return/trade) | `apps/server/src/workers/handlers.ts` |
| Queue + deterministic job ids | `apps/server/src/lib/queues.ts` |
| Crash recovery and the 60 s safety sweep | `apps/server/src/reconcile.ts` |
| Formulas used by client previews *and* server | `packages/shared/src/formulas.ts` |
| Battle maths | `packages/shared/src/combat.ts` |
| Client countdowns | `apps/mobile/src/components/Countdown.tsx` |

## Prerequisites

- Node 22, pnpm 9 (`packageManager: pnpm@9.12.3` in the root `package.json`)
- Docker (for Postgres 16 + Redis 7, see `docker-compose.yml`) — or any reachable Postgres/Redis

## Quick start

```sh
pnpm i                          # install everything
docker compose up -d            # Postgres :5432 + Redis :6379
cp .env.example apps/server/.env
pnpm --filter @warband/server db:migrate   # prisma migrate dev
pnpm dev                        # turbo: API+workers (:3000) and Expo bundler
```

Or individually:

```sh
pnpm --filter @warband/server dev    # API + workers + reconciliation on :3000
pnpm --filter @warband/mobile dev    # Expo dev server (scan QR with Expo Go)
```

Point the app at your machine: set `EXPO_PUBLIC_API_URL=http://<your-lan-ip>:3000`
(in `.env` or the shell) so a phone on the same network can reach the API.
`.env.example` also carries `JWT_SECRET` / `JWT_REFRESH_SECRET` (change them
outside local dev) and the first world's `WORLD_NAME`, `WORLD_SPEED`, `WORLD_SIZE`.

## Tests

```sh
pnpm test          # everything (turbo)
pnpm --filter @warband/shared test   # formula snapshots (levels 1–25) + combat engine
pnpm --filter @warband/server test   # conquest edge cases + integration suites
```

The server integration suites (`tests/integration.test.ts`,
`tests/community.integration.test.ts`) need Postgres + Redis. They probe both in
`beforeAll` (`SELECT 1` + `PING`). If either is unreachable, every test calls
`ctx.skip()` from a `beforeEach`, so the suite reports as skipped instead of
failing. Note that the integration tests call the handlers directly (for example
`forceArrive()` sets `arrivesAt` into the past and then calls
`handleCommandArrive`). They test the game logic, not BullMQ delivery.

## Engineering rules (Doc 01 §10), and where the code enforces them

1. **Every resource mutation goes through `settleResources()` / `spendResources()`
   inside a row-locked transaction.** `settleResources` (`services/economy.ts:60-127`)
   starts with `SELECT … FROM "Village" WHERE id = … FOR UPDATE` (L68-70). It then
   lazily credits production since `resourcesUpdatedAt`, capped at warehouse
   capacity (L80-85), and writes the result back. `spendResources` (L133-147) settles
   first and checks affordability *under that lock*. That is why the
   `PARALLEL-SPEND RACE` test (`tests/integration.test.ts:145`) can fire 8 concurrent
   300-wood spends at a 1000-wood village and expect at most 3 to succeed.
2. **Workers are idempotent.** Each handler re-reads the DB before acting.
   `handleBuildComplete` returns early if the queue row is gone or its
   `completesAt` moved later (`workers/handlers.ts:61-63`). Command arrival uses an
   atomic claim, `updateMany({ where: { id, status: "MARCHING" }, data: { status: "RESOLVED" } })`,
   and bails when `count === 0` (L156-160).
3. **Client time is cosmetic.** One shared 1 s interval drives every countdown
   (`apps/mobile/src/components/Countdown.tsx:5-28`) and renders against server
   timestamps. Nothing the client computes is trusted by the server.
4. **Everything is UTC; `worldSpeed` is applied when durations are computed.** See
   `buildTimeSec(…, speed)` and `travelTimeMs(…, speed)` in
   `packages/shared/src/formulas.ts:22-28`. Production speed is applied at
   settle time (`productionPerHour(level, worldSpeed)`, L8-9).
5. **Same-tick battles resolve in `(arrivesAt, departedAt, id)` order.**
   `handleCommandArrive` does not just resolve its own command. It first resolves
   *every* due non-return command on the same target, in that order
   (`workers/handlers.ts:130-150`). The single `Worker` runs with `concurrency: 1`
   (`workers/index.ts:45`).
6. **On boot, `reconcile()` resolves overdue timers and re-schedules future jobs.**
   See `reconcile.ts:92-136`. Deterministic job ids
   (`jobIdFor = name + "_" + entityId`, `lib/queues.ts:36-37`) make re-adds
   no-ops. A 60 s sweep (`startReconcileSweep`, `reconcile.ts:80-86`) covers the
   *commit-then-schedule gap*: routes commit the transaction and only then call
   `scheduleGameJob` (e.g. `routes/villages.ts:141-151`), so a crash in between
   leaves a row with no job. Redis schedules; Postgres is the truth.

## Walkthrough: one building upgrade, end to end

1. `POST /villages/:id/build` (`routes/villages.ts:138-155`) opens `gameTx`
   (`lib/prisma.ts:9-10`, an interactive transaction with 10 s `maxWait` / 30 s `timeout`).
2. `queueBuild` (`services/construction.ts:18-77`) locks and settles the village,
   checks ownership (`FORBIDDEN`, L28-30), checks queue slots (2 for free players
   via `getQueueSlots`), and computes `targetLevel = current + already-queued + 1`
   (L40-42). It checks requirements, spends the cost, then starts the item when the
   previous one finishes (L57-61).
3. The row is created, and its `jobId` is set to the deterministic id (L63-74).
4. **After commit**, the route schedules `build.complete` with the computed delay.
5. When the job fires, `handleBuildComplete` deletes the queue row, upserts the
   building level, recomputes points, and collects socket emits and push
   notifications into an `Effects` bag. These are applied only after the
   transaction commits (`applyEffects`, `workers/handlers.ts:35-43`).

**Goal:** be able to explain why step 4 comes after the commit, not inside the transaction.
**Check:** you can name what goes wrong in each order. If the job is scheduled
inside the transaction and the transaction rolls back, a job fires for a row that
never existed; the handler's `findUnique` returns null, so the cost is only a
wasted job. If it is scheduled after the commit and the process crashes in between,
the row has no job until the sweep picks it up within about 70 s (60 s interval + 10 s grace).

## Exercises

1. **Lazy settlement.** Read `settleResources` L87-104. **Goal:** explain why the
   loyalty anchor moves forward only by the whole points actually credited.
   **Check:** you can describe the bug the comment at L88-91 prevents (a village
   read more than once an hour would never regenerate), and you can find the test
   that pins it (`loyalty regen survives frequent settles`, `tests/integration.test.ts:243`).
2. **Cancel and reshuffle.** Read `cancelBuild` (`services/construction.ts:80-140`).
   **Goal:** trace a cancel of the 1st of 2 queued upgrades of the same building.
   **Check:** you can say which refunds are 90% and which are 100%, and why the
   in-progress item keeps its `startsAt` (L120-122).
3. **Population accounting.** `usedPopulation` (`services/economy.ts:169-208`)
   counts garrison, own support stationed elsewhere, marching commands, and the
   training queue. **Goal:** explain why a RETURN command counts against its
   *target* village. **Check:** point at the `kind: "RETURN"` branch (L186-189).
4. **Same-tick ordering.** **Goal:** predict the outcome when two noble trains
   land in the same second on a loyalty-10 village. **Check:** compare your answer
   with `tests/conquest.test.ts:83` ("first past 0 wins, second hits a fresh
   25-loyalty village").

## Senior review notes (static reading, not reproduced)

- **"Concurrency 1" is not the whole story.** The comment at
  `workers/handlers.ts:125-129` says arrival is race-free because the worker runs
  with concurrency 1. But `startReconcileSweep` calls `handleCommandArrive` and the
  other handlers *directly*, outside the worker (`reconcile.ts:35-42`, every 60 s
  with a 10 s grace). Correctness when both paths overlap actually rests on the
  atomic `MARCHING → RESOLVED` claim and on the `FOR UPDATE` lock taken in
  `settleResources`. Running two server processes (API and worker are one process,
  `index.ts:16-17`) would also give two workers. Keep the claims; do not weaken them
  on the assumption that ordering is guaranteed elsewhere.
- **Retries reorder work.** `defaultJobOptions` gives every job `attempts: 3` with
  exponential backoff (`lib/queues.ts:23-28`). A job that fails once is retried
  about 2 s later, after newer jobs may already have run. Same-target arrivals are
  still resolved in order by the "resolve everything due first" loop. Other
  pairs, such as a build completing versus an attack landing on the same village,
  are ordered only by when their jobs happen to run.
- **Removing a running job can fail silently.** `removeGameJob` swallows errors
  (`lib/queues.ts:49-52`). If a reschedule after `cancelBuild` tries to remove a
  job that is currently active, the follow-up `scheduleGameJob` with the *same*
  deterministic id may be a no-op, and that item then waits for the sweep. This is
  bounded (about 70 s late) but worth a test if cancel latency matters. Verify the
  BullMQ behaviour before changing anything.
- **Level-0 production ignores world speed.** `productionPerHour` returns a flat
  `5` at level 0 but multiplies by `worldSpeed` at every other level
  (`packages/shared/src/formulas.ts:8-9`). On a 2× world, a level-0 pit is the only
  production not doubled. This may be intended by the spec. Check it against Doc 01 §9.
- **Client clock skew is not corrected.** `Countdown` compares server timestamps
  with the device's `Date.now()` and applies no offset, so a phone whose clock is
  30 s fast shows every timer 30 s short. The server is unaffected (rule 3), but
  players will notice. A `/time` handshake or a socket ping would let the client
  correct for the offset.

## Admin

Set `role = 'ADMIN'` on a `User` row, then use the endpoints in
`apps/server/src/routes/admin.ts`:

- `POST /admin/ban`
- `POST /admin/rename`
- `GET /admin/villages/:id`
- `POST /admin/adjust-resources` (writes an audit log)
- `POST /admin/broadcast`
- custom worlds: `POST /admin/worlds`, `PATCH /admin/worlds/:id` and `POST /admin/worlds/:id/events`

Premium hooks exist (`User.premiumUntil`, `getQueueSlots`, `requirePremium`), but
nothing sells premium in v1.

## Full loop (definition of done)

register → build → train → scout → raid barbarian → read report → mint coin →
conquer barbarian → create alliance → send support. Each step has a named test
in `apps/server/tests/integration.test.ts`. Trading, public events, custom worlds
and chat are covered in `tests/community.integration.test.ts`. Both need live
Postgres + Redis (see **Tests**).
