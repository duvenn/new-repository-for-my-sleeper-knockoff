create table if not exists public.mynba_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  save_slot text not null default 'main' check (char_length(save_slot) between 1 and 40),
  franchise text not null default 'CHA',
  season integer not null default 2026 check (season >= 1900),
  day integer not null default 1 check (day between 1 and 83),
  wins jsonb not null default '{}'::jsonb,
  losses jsonb not null default '{}'::jsonb,
  games_simulated integer not null default 0 check (games_simulated >= 0),
  save_state jsonb not null check (jsonb_typeof(save_state) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, save_slot)
);

alter table public.mynba_saves enable row level security;

drop policy if exists "Users can read own MyNBA saves" on public.mynba_saves;
create policy "Users can read own MyNBA saves"
  on public.mynba_saves for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create own MyNBA saves" on public.mynba_saves;
create policy "Users can create own MyNBA saves"
  on public.mynba_saves for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own MyNBA saves" on public.mynba_saves;
create policy "Users can update own MyNBA saves"
  on public.mynba_saves for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own MyNBA saves" on public.mynba_saves;
create policy "Users can delete own MyNBA saves"
  on public.mynba_saves for delete to authenticated
  using ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.mynba_saves to authenticated;
