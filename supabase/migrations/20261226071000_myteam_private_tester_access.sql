drop policy if exists "Developers can read MyTeam saves" on public.myteam_saves;
drop policy if exists "Developers can create MyTeam saves" on public.myteam_saves;
drop policy if exists "Developers can update MyTeam saves" on public.myteam_saves;
drop policy if exists "Developers can delete MyTeam saves" on public.myteam_saves;

create policy "Private beta can read own MyTeam saves"
  on public.myteam_saves for select to authenticated
  using (
    (select auth.uid()) = user_id
    and (
      (select auth.jwt())->'app_metadata'->>'role' in ('developer','tester')
      or (select auth.uid()) = '915d781a-6afb-44f0-a868-0a283a8af751'::uuid
    )
  );

create policy "Private beta can create own MyTeam saves"
  on public.myteam_saves for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      (select auth.jwt())->'app_metadata'->>'role' in ('developer','tester')
      or (select auth.uid()) = '915d781a-6afb-44f0-a868-0a283a8af751'::uuid
    )
  );

create policy "Private beta can update own MyTeam saves"
  on public.myteam_saves for update to authenticated
  using (
    (select auth.uid()) = user_id
    and (
      (select auth.jwt())->'app_metadata'->>'role' in ('developer','tester')
      or (select auth.uid()) = '915d781a-6afb-44f0-a868-0a283a8af751'::uuid
    )
  )
  with check (
    (select auth.uid()) = user_id
    and (
      (select auth.jwt())->'app_metadata'->>'role' in ('developer','tester')
      or (select auth.uid()) = '915d781a-6afb-44f0-a868-0a283a8af751'::uuid
    )
  );

create policy "Private beta can delete own MyTeam saves"
  on public.myteam_saves for delete to authenticated
  using (
    (select auth.uid()) = user_id
    and (
      (select auth.jwt())->'app_metadata'->>'role' in ('developer','tester')
      or (select auth.uid()) = '915d781a-6afb-44f0-a868-0a283a8af751'::uuid
    )
  );
