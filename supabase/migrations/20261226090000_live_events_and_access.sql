-- Live events ("admin abuse") and the new access rules. No saves are changed.

-- Reads the role from auth.users, so a changed role applies at once instead of
-- when the person's session token happens to refresh.
create or replace function public.is_courtside_developer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and (u.id = '915d781a-6afb-44f0-a868-0a283a8af751'::uuid or u.raw_app_meta_data->>'role' = 'developer')
  );
$$;
revoke all on function public.is_courtside_developer() from public, anon;
grant execute on function public.is_courtside_developer() to authenticated, service_role;

create table if not exists public.live_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('odds','pack','credits','message')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  stopped_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade,
  stopped_by uuid references auth.users(id) on delete set null,
  check (ends_at > starts_at)
);
create index if not exists live_events_starts_idx on public.live_events (starts_at desc);
create index if not exists live_events_created_by_idx on public.live_events (created_by);
create index if not exists live_events_stopped_by_idx on public.live_events (stopped_by);
alter table public.live_events enable row level security;
revoke all on table public.live_events from public, anon, authenticated;
grant select on table public.live_events to authenticated;
drop policy if exists "Live events reach the people they are for" on public.live_events;
create policy "Live events reach the people they are for" on public.live_events for select to authenticated
  using ((kind = 'message' and starts_at > now() - interval '2 days') or (select public.is_courtside_developer()));

create table if not exists public.live_event_claims (
  event_id uuid not null references public.live_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index if not exists live_event_claims_user_idx on public.live_event_claims (user_id);
alter table public.live_event_claims enable row level security;
revoke all on table public.live_event_claims from public, anon, authenticated;

create or replace function public.start_live_event(p_kind text, p_payload jsonb, p_minutes integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_payload jsonb; v_id uuid; v_number numeric;
begin
  if not public.is_courtside_developer() then raise exception 'Only developers can start live events.' using errcode = '42501'; end if;
  if p_minutes is null or p_minutes < 1 or p_minutes > 1440 then raise exception 'Choose a length between 1 minute and 24 hours.'; end if;
  if p_kind = 'odds' then
    v_number := (p_payload->>'multiplier')::numeric;
    if v_number is null or v_number <= 1 or v_number > 5 then raise exception 'The odds boost must be more than 1x and at most 5x.'; end if;
    v_payload := jsonb_build_object('multiplier', v_number);
    update public.live_events set stopped_at = now(), stopped_by = auth.uid() where kind = 'odds' and stopped_at is null and ends_at > now();
  elsif p_kind = 'pack' then
    v_number := (p_payload->>'quantity')::numeric;
    if coalesce(p_payload->>'pack','') !~ '^[a-z0-9]{2,30}$' then raise exception 'Choose a pack.'; end if;
    if v_number is null or v_number <> trunc(v_number) or v_number < 1 or v_number > 10 then raise exception 'Give between 1 and 10 packs.'; end if;
    v_payload := jsonb_build_object('pack', p_payload->>'pack', 'quantity', v_number::int);
  elsif p_kind = 'credits' then
    v_number := (p_payload->>'amount')::numeric;
    if v_number is null or v_number <> trunc(v_number) or v_number < 1 or v_number > 100000 then raise exception 'Give between 1 and 100,000 credits.'; end if;
    v_payload := jsonb_build_object('amount', v_number::int);
  elsif p_kind = 'message' then
    if char_length(trim(coalesce(p_payload->>'text',''))) not between 1 and 200 then raise exception 'Write a message of up to 200 characters.'; end if;
    v_payload := jsonb_build_object('text', trim(p_payload->>'text'));
  else raise exception 'Unknown event type.'; end if;
  insert into public.live_events (kind, payload, ends_at, created_by) values (p_kind, v_payload, now() + make_interval(mins => p_minutes), auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.stop_live_event(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_courtside_developer() then raise exception 'Only developers can stop live events.' using errcode = '42501'; end if;
  update public.live_events set stopped_at = now(), stopped_by = auth.uid() where id = p_id and stopped_at is null;
end $$;

-- Returns what the caller may collect. Safe to call again: the claim is stored once
-- per person, and the app ignores an event id its save already contains.
create or replace function public.claim_live_event(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_event public.live_events;
begin
  if not public.is_courtside_developer() then raise exception 'MyTeam is not open to this account.' using errcode = '42501'; end if;
  select * into v_event from public.live_events where id = p_id and kind in ('pack','credits');
  if not found then raise exception 'That drop does not exist.'; end if;
  if (v_event.stopped_at is not null or v_event.ends_at <= now())
    and not exists (select 1 from public.live_event_claims where event_id = p_id and user_id = auth.uid()) then raise exception 'That drop has ended.'; end if;
  insert into public.live_event_claims (event_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
  return jsonb_build_object('kind', v_event.kind, 'payload', v_event.payload);
end $$;
revoke all on function public.start_live_event(text,jsonb,integer) from public, anon;
revoke all on function public.stop_live_event(uuid) from public, anon;
revoke all on function public.claim_live_event(uuid) from public, anon;
grant execute on function public.start_live_event(text,jsonb,integer) to authenticated;
grant execute on function public.stop_live_event(uuid) to authenticated;
grant execute on function public.claim_live_event(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'live_events')
  then alter publication supabase_realtime add table public.live_events; end if;
end $$;

-- Community events: everyone signed in can look, only developers can make or change them.
drop policy if exists "Users can create own Courtside events" on public.courtside_events;
drop policy if exists "Creators can update own Courtside events" on public.courtside_events;
drop policy if exists "Creators can delete own Courtside events" on public.courtside_events;
drop policy if exists "Developers can create Courtside events" on public.courtside_events;
drop policy if exists "Developers can update Courtside events" on public.courtside_events;
drop policy if exists "Developers can delete Courtside events" on public.courtside_events;
create policy "Developers can create Courtside events" on public.courtside_events for insert to authenticated
  with check ((select public.is_courtside_developer()) and (select auth.uid()) = created_by);
create policy "Developers can update Courtside events" on public.courtside_events for update to authenticated
  using ((select public.is_courtside_developer())) with check ((select public.is_courtside_developer()));
create policy "Developers can delete Courtside events" on public.courtside_events for delete to authenticated
  using ((select public.is_courtside_developer()));

-- MyTeam is developer-only again. Tester saves stay in the table, untouched.
-- Clears whatever rules earlier migrations left, so no older one can still let someone in.
do $$ declare v_policy record; begin
  for v_policy in select policyname from pg_policies where schemaname = 'public' and tablename = 'myteam_saves' loop
    execute format('drop policy %I on public.myteam_saves', v_policy.policyname);
  end loop;
end $$;
create policy "Developers can read own MyTeam saves" on public.myteam_saves for select to authenticated
  using ((select auth.uid()) = user_id and (select public.is_courtside_developer()));
create policy "Developers can create own MyTeam saves" on public.myteam_saves for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.is_courtside_developer()));
create policy "Developers can update own MyTeam saves" on public.myteam_saves for update to authenticated
  using ((select auth.uid()) = user_id and (select public.is_courtside_developer()))
  with check ((select auth.uid()) = user_id and (select public.is_courtside_developer()));
create policy "Developers can delete own MyTeam saves" on public.myteam_saves for delete to authenticated
  using ((select auth.uid()) = user_id and (select public.is_courtside_developer()));
