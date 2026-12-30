create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('student', 'staff', 'admin'))
);

-- short login name used by the final exam API contract (student1, staff1)
alter table users add column if not exists username text unique;

create table if not exists clinic_slots (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references users(id),
  doctor_name text not null,
  location text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  is_active boolean not null default true,
  check (end_time > start_time)
);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references users(id),
  slot_id uuid not null references clinic_slots(id),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- second guard against double booking: only one pending/confirmed appointment per slot
create unique index if not exists appointments_one_active_per_slot
  on appointments (slot_id) where status in ('pending', 'confirmed');

create index if not exists appointments_student_idx on appointments (student_id);

create table if not exists sessions (
  id text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
