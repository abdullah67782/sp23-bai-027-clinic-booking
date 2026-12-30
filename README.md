# Clinic Appointment Booking System

CSC337 midterm, Variant 3. Students book clinic slots, staff publish slots and manage appointments.
Built from the design report in `../docs/Clinic Appointment Design Roll 27.docx`.

- `backend/` Node.js + Express REST API under `/api/v1`, PostgreSQL, Redis cache, Socket.IO
- `frontend/` small React app (Vite)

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

## Test accounts (created by `npm run seed`)

| Role    | Email               | Password   |
|---------|---------------------|------------|
| student | ali@student.test    | student123 |
| student | ayesha@student.test | student123 |
| staff   | sara@staff.test     | staff123   |
| admin   | admin@clinic.test   | admin123   |

The seed also adds three slots for tomorrow if the slot table is empty.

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
