create table if not exists public.myteam_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  save_slot text not null default 'main' check (char_length(save_slot) between 1 and 40),
  save_state jsonb not null check (jsonb_typeof(save_state) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, save_slot)
);

alter table public.myteam_saves enable row level security;

drop policy if exists "Users can read own MyTeam saves" on public.myteam_saves;
create policy "Users can read own MyTeam saves"
  on public.myteam_saves for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create own MyTeam saves" on public.myteam_saves;
create policy "Users can create own MyTeam saves"
  on public.myteam_saves for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own MyTeam saves" on public.myteam_saves;
create policy "Users can update own MyTeam saves"
  on public.myteam_saves for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own MyTeam saves" on public.myteam_saves;
create policy "Users can delete own MyTeam saves"
  on public.myteam_saves for delete to authenticated
  using ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.myteam_saves to authenticated;