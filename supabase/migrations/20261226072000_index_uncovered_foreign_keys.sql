do $$
declare
  fk record;
  column_list text;
  index_name text;
begin
  for fk in
    select c.conname, c.conrelid, c.conkey, ns.nspname, tbl.relname
    from pg_constraint c
    join pg_class tbl on tbl.oid=c.conrelid
    join pg_namespace ns on ns.oid=tbl.relnamespace
    where c.contype='f' and ns.nspname='public'
  loop
    if not exists (
      select 1
      from pg_index ix
      where ix.indrelid=fk.conrelid
        and ix.indisvalid
        and ix.indisready
        and ix.indnkeyatts >= cardinality(fk.conkey)
        and not exists (
          select 1
          from generate_subscripts(fk.conkey,1) as s(pos)
          where ix.indkey[s.pos-1] <> fk.conkey[s.pos]
        )
    ) then
      select string_agg(format('%I', a.attname), ', ' order by k.ordinality)
        into column_list
      from unnest(fk.conkey) with ordinality as k(attnum, ordinality)
      join pg_attribute a on a.attrelid=fk.conrelid and a.attnum=k.attnum;

      index_name := left(fk.relname || '_' || fk.conname || '_idx', 63);
      execute format('create index if not exists %I on %I.%I (%s)',
        index_name, fk.nspname, fk.relname, column_list);
    end if;
  end loop;
end $$;
