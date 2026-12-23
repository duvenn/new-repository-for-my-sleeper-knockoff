-- Per-manager player nicknames and team avatar URL support.
alter table public.roster_entries add column if not exists nickname text check(nickname is null or length(nickname)<=36);
revoke update on public.roster_entries from authenticated;
grant update(slot,nickname) on public.roster_entries to authenticated;
