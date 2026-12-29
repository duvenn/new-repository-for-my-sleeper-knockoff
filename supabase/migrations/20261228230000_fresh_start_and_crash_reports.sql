-- Update 0.1: everyone starts over in every mode. Nothing is deleted. Each mode simply moves to its next save slot, and
-- the old saves stay where they are, untouched.

-- ---- Online games read the lineup from the new HardwoodVault season ------------------------------------------------
-- Cards go up to 102 now, One Night cards have their own ids, and your uniform comes along.
create or replace function public.vault_lineup(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_save jsonb; v_slot text; v_card jsonb; v_out jsonb := '[]'; v_ovr integer; v_photo text; v_names text[] := '{}'; v_name text; v_kit text;
begin
  select save_state into v_save from public.myteam_saves where user_id = p_user and save_slot = 'season3';
  if v_save is null then raise exception 'Open HardwoodVault and get your first cards.'; end if;
  v_kit := case when v_save->>'kit' ~ '^[A-Z]{2,5}$' then v_save->>'kit' end;
  foreach v_slot in array array['PG','SG','SF','PF','C'] loop
    select c into v_card from jsonb_array_elements(case when jsonb_typeof(v_save->'collection') = 'array' then v_save->'collection' else '[]'::jsonb end) c
      where c->>'id' = v_save->'lineup'->>v_slot limit 1;
    if v_card is null then raise exception 'Fill all five lineup spots first.'; end if;
    v_ovr := least(102, greatest(55, coalesce(nullif(regexp_replace(coalesce(v_card->>'ovr',''), '[^0-9.].*$', ''), '')::numeric, 65)))::integer;
    v_photo := v_card->'player'->>'headshotUrl';
    v_name := left(coalesce(v_card->'player'->>'name', v_slot), 60);
    if v_name = any (v_names) then raise exception 'You can only start one version of %.', v_name; end if;
    v_names := v_names || v_name;
    v_out := v_out || jsonb_build_object(
      'name', v_name, 'slot', v_slot,
      'position', case when v_card->'player'->>'position' in ('PG','SG','SF','PF','C') then v_card->'player'->>'position' else v_slot end,
      'team', left(coalesce(v_card->'player'->>'team', ''), 4), 'ovr', v_ovr, 'kit', v_kit,
      'v', case when v_card->>'v' ~ '^[a-z0-9]{2,50}-[0-9]{4}(-night)?$' then v_card->>'v' end,
      'series', case when v_card->>'series' in ('frostbite','deeprange','rimrattler','clamps','general','glass','burner') then v_card->>'series' end,
      'photo', case when v_photo ~ '^https://(a\.espncdn\.com|cdn\.nba\.com)/[A-Za-z0-9/_.-]+$' then left(v_photo, 200) end);
    v_card := null;
  end loop;
  return v_out;
end $$;
revoke all on function public.vault_lineup(uuid) from public, anon, authenticated;

-- ---- Road to the Ring gets save slots, like the other modes ----------------------------------------------------------
alter table public.road_saves add column if not exists save_slot text not null default 'season1';
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.road_saves'::regclass and contype = 'p' and array_length(conkey, 1) = 2) then
    alter table public.road_saves drop constraint if exists road_saves_pkey;
    alter table public.road_saves add constraint road_saves_pkey primary key (user_id, save_slot);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.road_saves'::regclass and conname = 'road_saves_slot_check') then
    alter table public.road_saves add constraint road_saves_slot_check check (save_slot ~ '^[a-z0-9]{2,20}$');
  end if;
end $$;

-- ---- The update log starts over ------------------------------------------------------------------------------------------
-- Everything up to 0.18.2 is kept and marked as old. Developers can still read it in the dev menu; the app shows the new log.
alter table public.release_notes add column if not exists archived boolean not null default false;
alter table public.release_notes drop constraint if exists release_notes_version_check;
alter table public.release_notes add constraint release_notes_version_check check (version ~ '^\d+\.\d+(\.\d+)?$');
update public.release_notes set archived = true where not archived and version ~ '^0\.([3-9]|1[0-8])\.\d+$' and released_on < date '2026-12-28';
drop policy if exists "Release notes are limited to their audience" on public.release_notes;
create policy "Release notes are limited to their audience" on public.release_notes for select to authenticated using (
  (select public.is_courtside_developer())
  or (not archived and (audience = 'everyone' or (audience = 'tester' and (select auth.jwt()) -> 'app_metadata' ->> 'role' = 'tester'))));

-- ---- Crash reports ----------------------------------------------------------------------------------------------------------
-- When a screen breaks for someone, the app says so: the error, the screen, the version and the kind of device. Only
-- developers can read them, and nobody can write one except through the function.
create table if not exists public.crash_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null default 'Someone',
  message text not null check (char_length(message) between 1 and 300),
  place text not null default '' check (char_length(place) <= 200),
  version text not null default '' check (char_length(version) <= 20),
  device text not null default '' check (char_length(device) <= 60),
  fixed boolean not null default false
);
create index if not exists crash_reports_open_idx on public.crash_reports (created_at desc) where not fixed;
create index if not exists crash_reports_user_idx on public.crash_reports (user_id, created_at desc);
alter table public.crash_reports enable row level security;
revoke all on table public.crash_reports from public, anon, authenticated;
grant select on table public.crash_reports to authenticated;
grant select on table public.crash_reports to service_role;
drop policy if exists "Developers read crash reports" on public.crash_reports;
create policy "Developers read crash reports" on public.crash_reports for select to authenticated using ((select public.is_courtside_developer()));
create or replace function public.report_crash(p_message text, p_place text, p_version text, p_device text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or char_length(trim(coalesce(p_message, ''))) = 0 then return; end if;
  -- A page that breaks over and over can't fill the table.
  if (select count(*) from public.crash_reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 40 then return; end if;
  insert into public.crash_reports (user_id, name, message, place, version, device)
    values (auth.uid(), coalesce((select left(display_name, 40) from public.profiles where id = auth.uid()), 'Someone'), left(trim(p_message), 300), left(coalesce(p_place, ''), 200), left(coalesce(p_version, ''), 20), left(coalesce(p_device, ''), 60));
end $$;
create or replace function public.fix_crashes(p_ids bigint[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_courtside_developer() then raise exception 'Only developers can do that.' using errcode = '42501'; end if;
  update public.crash_reports set fixed = true where id = any (p_ids);
end $$;
revoke all on function public.report_crash(text,text,text,text), public.fix_crashes(bigint[]) from public, anon;
grant execute on function public.report_crash(text,text,text,text), public.fix_crashes(bigint[]) to authenticated;
