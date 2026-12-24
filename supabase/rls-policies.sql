-- Roamly Row Level Security policies
-- Run once in Supabase Dashboard -> SQL Editor (tables must already exist).
-- Fixes: new row violates row-level security policy for table "profiles"

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.bookings enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;

-- ── profiles ────────────────────────────────────────────────────────────────
-- Anyone (incl. logged-out visitors browsing agent/traveller pages) can read.
drop policy if exists "profiles_select_public" on public.profiles;
create policy "profiles_select_public"
  on public.profiles for select
  using (true);

-- A signed-in user may only create / upsert their OWN profile row (id = auth uid).
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ── trips ───────────────────────────────────────────────────────────────────
drop policy if exists "trips_select_public" on public.trips;
create policy "trips_select_public"
  on public.trips for select
  using (true);

drop policy if exists "trips_insert_own" on public.trips;
create policy "trips_insert_own"
  on public.trips for insert
  to authenticated
  with check (auth.uid() = agent_id);

drop policy if exists "trips_update_own" on public.trips;
create policy "trips_update_own"
  on public.trips for update
  to authenticated
  using (auth.uid() = agent_id)
  with check (auth.uid() = agent_id);

drop policy if exists "trips_delete_own" on public.trips;
create policy "trips_delete_own"
  on public.trips for delete
  to authenticated
  using (auth.uid() = agent_id);

-- ── bookings ────────────────────────────────────────────────────────────────
-- Traveller sees own bookings; the agent who owns the trip sees bookings for it.
drop policy if exists "bookings_select_own_or_agent" on public.bookings;
create policy "bookings_select_own_or_agent"
  on public.bookings for select
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.trips t
      where t.id = bookings.trip_id and t.agent_id = auth.uid()
    )
  );

drop policy if exists "bookings_insert_own" on public.bookings;
create policy "bookings_insert_own"
  on public.bookings for insert
  to authenticated
  with check (auth.uid() = user_id);

-- Traveller can cancel own; agent can accept/decline bookings on their trips.
drop policy if exists "bookings_update_own_or_agent" on public.bookings;
create policy "bookings_update_own_or_agent"
  on public.bookings for update
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.trips t
      where t.id = bookings.trip_id and t.agent_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    or exists (
      select 1 from public.trips t
      where t.id = bookings.trip_id and t.agent_id = auth.uid()
    )
  );

-- ── chats & messages ────────────────────────────────────────────────────────
-- Participants are stored as uid arrays; keep this permissive for signed-in
-- users for now (tighten to participants @> array[auth.uid()] once the
-- column type is confirmed).
drop policy if exists "chats_all_authenticated" on public.chats;
create policy "chats_all_authenticated"
  on public.chats for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "messages_all_authenticated" on public.messages;
create policy "messages_all_authenticated"
  on public.messages for all
  to authenticated
  using (true)
  with check (true);
