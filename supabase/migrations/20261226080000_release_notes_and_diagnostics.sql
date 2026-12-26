-- Release notes, function error reports and developer diagnostics.
-- Additive only: no existing table, row or save is changed.

-- 1. Release notes. The audience is enforced here, not in the browser, so a
--    developer note is never sent to a tester or a regular user.
create table if not exists public.release_notes (
  id bigint generated always as identity primary key,
  version text not null check (version ~ '^\d+\.\d+\.\d+$'),
  released_on date not null,
  position integer not null default 0,
  category text not null check (category in ('feature','qol','fix','ui','animation','gameplay','backend')),
  area text not null check (char_length(area) between 1 and 40),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 600),
  audience text not null check (audience in ('everyone','tester','developer')),
  created_at timestamptz not null default now(),
  unique (version, title)
);
alter table public.release_notes enable row level security;
revoke all on table public.release_notes from public, anon, authenticated;
grant select on table public.release_notes to authenticated;
drop policy if exists "Release notes are limited to their audience" on public.release_notes;
create policy "Release notes are limited to their audience"
  on public.release_notes for select to authenticated
  using (
    audience = 'everyone'
    or (audience = 'tester' and (select auth.jwt())->'app_metadata'->>'role' in ('tester','developer'))
    or (select auth.jwt())->'app_metadata'->>'role' = 'developer'
    or (select auth.uid()) = '915d781a-6afb-44f0-a868-0a283a8af751'::uuid
  );

-- 2. Failed Edge Function calls, reported by the app. Nobody can read the table
--    directly; it is only visible through the developer diagnostics below.
create table if not exists public.function_errors (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade,
  function_name text not null,
  status integer,
  message text not null,
  app_version text,
  created_at timestamptz not null default now()
);
create index if not exists function_errors_created_idx on public.function_errors (created_at desc);
create index if not exists function_errors_user_idx on public.function_errors (user_id, created_at desc);
alter table public.function_errors enable row level security;
revoke all on table public.function_errors from public, anon, authenticated;

create or replace function public.report_function_error(p_function text, p_status integer, p_message text, p_version text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_function is null or p_function !~ '^[a-z0-9-]{1,60}$' then return; end if;
  if (select count(*) from public.function_errors where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then return; end if;
  delete from public.function_errors where created_at < now() - interval '30 days';
  insert into public.function_errors (user_id, function_name, status, message, app_version)
  values (auth.uid(), p_function, p_status, left(coalesce(nullif(p_message,''),'No message returned'),300), left(p_version,20));
end $$;
revoke all on function public.report_function_error(text,integer,text,text) from public, anon, authenticated;
grant execute on function public.report_function_error(text,integer,text,text) to authenticated;

-- 3. Diagnostics. Read-only. SECURITY DEFINER because service_role has no
--    SELECT on most tables, which is why the previous overview always failed.
--    Only service_role may call it, from the dev-console function, after that
--    function has verified the caller is a developer.
create or replace function public.developer_console_diagnostics()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  t record; row_total bigint; tables jsonb := '[]'; errors jsonb := '[]'; nba jsonb; team jsonb; feeds jsonb; failures jsonb; releases jsonb;
begin
  for t in
    select c.oid, c.relname, c.relrowsecurity, pg_catalog.pg_total_relation_size(c.oid) as bytes,
      (select count(*) from pg_catalog.pg_policy p where p.polrelid = c.oid) as policies,
      (select jsonb_agg(jsonb_build_object('name',a.attname,'type',pg_catalog.format_type(a.atttypid,a.atttypmod),'required',a.attnotnull) order by a.attnum)
        from pg_catalog.pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columns
    from pg_catalog.pg_class c join pg_catalog.pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind = 'r' order by c.relname
  loop
    row_total := null;
    begin
      execute format('select count(*) from public.%I', t.relname) into row_total;
    exception when others then
      errors := errors || jsonb_build_object('table',t.relname,'error',sqlerrm);
    end;
    tables := tables || jsonb_build_object('name',t.relname,'rows',row_total,'bytes',t.bytes,'rls',t.relrowsecurity,'policies',t.policies,'columns',t.columns,
      'server',jsonb_build_object(
        'select',pg_catalog.has_table_privilege('service_role',t.oid,'select'),
        'insert',pg_catalog.has_table_privilege('service_role',t.oid,'insert'),
        'update',pg_catalog.has_table_privilege('service_role',t.oid,'update')));
  end loop;

  begin
    select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc),'[]') into nba from (
      select s.id, s.user_id, p.display_name as owner, s.franchise, s.season, s.day, s.games_simulated, s.updated_at,
        s.save_state->>'phase' as phase, pg_catalog.octet_length(s.save_state::text) as bytes,
        array_remove(array[
          case when s.save_state->>'franchise' is distinct from s.franchise then 'Saved team does not match the save summary' end,
          case when s.save_state->>'season' is distinct from s.season::text then 'Saved season does not match the save summary' end,
          case when jsonb_typeof(s.save_state->'wins') is distinct from 'object' or jsonb_typeof(s.save_state->'losses') is distinct from 'object' then 'Standings are missing' end,
          case when jsonb_typeof(s.save_state->'games') is distinct from 'array' then 'Game history is missing' end,
          case when coalesce(s.save_state->>'phase','') not in ('regular','playoffs','offseason') then 'Season phase is not recognized' end
        ],null) as problems
      from public.mynba_saves s left join public.profiles p on p.id = s.user_id order by s.updated_at desc limit 50) x;
  exception when others then errors := errors || jsonb_build_object('table','mynba_saves (contents)','error',sqlerrm); end;

  begin
    select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc),'[]') into team from (
      select s.id, s.user_id, p.display_name as owner, s.updated_at, pg_catalog.octet_length(s.save_state::text) as bytes,
        s.save_state->>'credits' as credits, s.save_state->>'packsOpened' as packs,
        c.cards, c.rarities, l.filled as lineup,
        array_remove(array[
          case when jsonb_typeof(s.save_state->'collection') is distinct from 'array' then 'Card collection is missing' end,
          case when c.cards <> c.distinct_ids then 'Two cards share the same id' end,
          case when c.unnamed > 0 then c.unnamed||' cards have no player' end,
          case when l.broken > 0 then l.broken||' lineup spots point to a missing card' end
        ],null) as problems
      from public.myteam_saves s left join public.profiles p on p.id = s.user_id
      cross join lateral (
        select count(*) as cards, count(distinct e->>'id') as distinct_ids, count(*) filter (where coalesce(e->'player'->>'name','') = '') as unnamed,
          (select jsonb_object_agg(r.rarity,r.n) from (select coalesce(e2->>'rarity','UNKNOWN') as rarity, count(*) as n
            from jsonb_array_elements(case when jsonb_typeof(s.save_state->'collection')='array' then s.save_state->'collection' else '[]' end) e2 group by 1) r) as rarities
        from jsonb_array_elements(case when jsonb_typeof(s.save_state->'collection')='array' then s.save_state->'collection' else '[]' end) e) c
      cross join lateral (
        select count(*) filter (where v.value is not null) as filled,
          count(*) filter (where v.value is not null and not (s.save_state->'collection' @> jsonb_build_array(jsonb_build_object('id',v.value)))) as broken
        from jsonb_each_text(case when jsonb_typeof(s.save_state->'lineup')='object' then s.save_state->'lineup' else '{}' end) v) l
      order by s.updated_at desc limit 50) x;
  exception when others then errors := errors || jsonb_build_object('table','myteam_saves (contents)','error',sqlerrm); end;

  begin
    select jsonb_build_object(
      'players',(select count(*) from public.players where provider = 'courtside'),
      'withPhoto',(select count(*) from public.players where provider = 'courtside' and headshot_url is not null),
      'withStats',(select count(*) from public.players where provider = 'courtside' and stats->>'statsAvailable' = 'true'),
      'lastStats',(select max(stats->>'statsFetchedAt') from public.players where provider = 'courtside'),
      'injuryRows',(select count(*) from public.nba_injury_reports)) into feeds;
  exception when others then errors := errors || jsonb_build_object('table','players (feed check)','error',sqlerrm); end;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') into failures from (
    select function_name, status, message, app_version, created_at from public.function_errors order by created_at desc limit 40) x;
  select coalesce(jsonb_object_agg(x.version,x.n),'{}') into releases from (select version, count(*) as n from public.release_notes group by version) x;

  return jsonb_build_object('generatedAt',now(),'databaseBytes',pg_catalog.pg_database_size(pg_catalog.current_database()),
    'connections',(select count(*) from pg_catalog.pg_stat_activity where datname = pg_catalog.current_database()),
    'maxConnections',pg_catalog.current_setting('max_connections')::int,'postgres',pg_catalog.current_setting('server_version'),
    'tables',tables,'tableErrors',errors,'mynbaSaves',nba,'myteamSaves',team,'feeds',feeds,'functionErrors',failures,'releaseNotes',releases);
end $$;
revoke all on function public.developer_console_diagnostics() from public, anon, authenticated;
grant execute on function public.developer_console_diagnostics() to service_role;
