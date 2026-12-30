# Clinic Appointment Booking System

Muhammad Abdullah, SP23-BAI-027. CSC337 Advanced Web Technologies, variant 3 (clinic slot / appointment, 409 when the
slot is already taken). Students book clinic slots, staff publish slots and manage appointments.

- `web/` **lab final**: Next.js App Router frontend (TypeScript, Tailwind CSS, NextAuth, TanStack Query)
- `DECISIONS.md` rendering strategy of each page, `evidence/` test and log output
- `backend/` Node.js + Express REST API under `/api/v1`, PostgreSQL, Redis cache, Socket.IO
- `frontend/` midterm React app (Vite)

## Setup

You need Node.js 20+ plus PostgreSQL and Redis.

**Option A: Docker** (from this folder)

```
docker compose up -d
```

This starts PostgreSQL on 5432 (user/password `postgres`, database `clinic`) and Redis on 6379,
which match the defaults in `backend/.env.example`.

**Option B: local installs.** Create a database called `clinic` and put its connection string
in `backend/.env`. Redis is optional: if it is not running, the API reads slots straight from
PostgreSQL.

## Run

```
cd backend
copy .env.example .env      (edit DATABASE_URL / REDIS_URL if needed)
npm install
npm run seed                creates the tables and the test users
npm start                   http://localhost:5000

cd ../frontend
npm install
npm run dev                 http://localhost:5173 (proxies /api and /socket.io to port 5000)
```

For a single-server setup, run `npm run build` in `frontend/`; the backend then serves
`frontend/dist` itself on port 5000.

## Lab final app (`web/`)

With the API running and seeded:

```
cd web
copy .env.example .env.local     (fill in NEXTAUTH_SECRET)
npm install
npm run dev                      http://localhost:3000
```

Test users: `student1` / `pass1234` and `staff1` / `pass1234`.

`npm test` runs the Jest component tests and then the Playwright tests. Playwright needs Google Chrome, a finished
`npm run build`, and the API running. It starts the app on port 3100, so set `NEXTAUTH_URL=http://localhost:3100` for it.
Each run books one free slot.

`GET /api/health` returns 200 when the API is reachable and 503 when it is not. Every request gets an
`x-correlation-id` response header, and all log lines of that request contain the same ID.

### Deploying to Vercel

Two projects from this repository:

1. Root directory `backend`, with `DATABASE_URL` pointing to a hosted PostgreSQL database. The build runs the seed.
2. Root directory `web`, with `API_BASE_URL` (`https://<backend project>/api/v1`) and `NEXTAUTH_SECRET`.

## Midterm test accounts (created by `npm run seed`)

| Role    | Email               | Password   |
|---------|---------------------|------------|
| student | ali@student.test    | student123 |
| student | ayesha@student.test | student123 |
| staff   | sara@staff.test     | staff123   |
| admin   | admin@clinic.test   | admin123   |

The seed also adds 56 slots over the next 14 days if the slot table is empty.

## Checks

With the backend running:

```
cd backend
npm run check
```

This logs in as the seeded users and checks roles (401/403), booking (201), double booking (409),
two bookings at the same time (one 201, one 409), another student's appointment (404), status
rules (422), slot edit/delete rules, and that the socket events reach the right people.
It also moves one test slot into the past directly in the database so it can test "completed".

## Notes

- Sessions are stored in a `sessions` table; the cookie `sid` is HttpOnly and SameSite=Strict.
  POST/PATCH/DELETE requests must send `X-Requested-With: fetch` (CSRF check).
- `GET /api/v1/auth/me` returns the logged-in user so the page can survive a reload.
- Slot responses have an `X-Cache: HIT|MISS` header, handy for checking the Redis cache.
