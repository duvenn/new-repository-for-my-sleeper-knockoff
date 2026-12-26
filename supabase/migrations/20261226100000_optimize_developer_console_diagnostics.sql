-- Developer Tools performance hotfix.
-- Exact COUNT(*) on every public table forced a full scan during diagnostics and
-- could time out when the PostgREST pool was already busy. Use PostgreSQL's
-- planner row estimates for display-only table counts instead.
CREATE OR REPLACE FUNCTION public.developer_console_diagnostics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  t record;
  tables jsonb := '[]';
  errors jsonb := '[]';
  nba jsonb;
  team jsonb;
  feeds jsonb;
  failures jsonb;
  releases jsonb;
BEGIN
  FOR t IN
    SELECT c.oid, c.relname, c.relrowsecurity,
      pg_catalog.pg_total_relation_size(c.oid) AS bytes,
      GREATEST(COALESCE(ROUND(c.reltuples), 0), 0)::bigint AS estimated_rows,
      (SELECT count(*) FROM pg_catalog.pg_policy p WHERE p.polrelid = c.oid) AS policies,
      (SELECT jsonb_agg(jsonb_build_object(
        'name', a.attname,
        'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
        'required', a.attnotnull
      ) ORDER BY a.attnum)
       FROM pg_catalog.pg_attribute a
       WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped) AS columns
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace s ON s.oid = c.relnamespace
    WHERE s.nspname = 'public' AND c.relkind = 'r'
    ORDER BY c.relname
  LOOP
    tables := tables || jsonb_build_object(
      'name', t.relname,
      'rows', t.estimated_rows,
      'estimatedRows', true,
      'bytes', t.bytes,
      'rls', t.relrowsecurity,
      'policies', t.policies,
      'columns', t.columns,
      'server', jsonb_build_object(
        'select', pg_catalog.has_table_privilege('service_role', t.oid, 'select'),
        'insert', pg_catalog.has_table_privilege('service_role', t.oid, 'insert'),
        'update', pg_catalog.has_table_privilege('service_role', t.oid, 'update')
      )
    );
  END LOOP;

  BEGIN
    SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.updated_at DESC), '[]')
    INTO nba
    FROM (
      SELECT s.id, s.user_id, p.display_name AS owner, s.franchise, s.season,
        s.day, s.games_simulated, s.updated_at,
        s.save_state->>'phase' AS phase,
        pg_catalog.octet_length(s.save_state::text) AS bytes,
        s.save_state->>'credits' AS credits,
        ARRAY_REMOVE(ARRAY[
          CASE WHEN s.save_state->>'franchise' IS DISTINCT FROM s.franchise THEN 'Saved team does not match the save summary' END,
          CASE WHEN s.save_state->>'season' IS DISTINCT FROM s.season::text THEN 'Saved season does not match the save summary' END,
          CASE WHEN jsonb_typeof(s.save_state->'wins') IS DISTINCT FROM 'object' OR jsonb_typeof(s.save_state->'losses') IS DISTINCT FROM 'object' THEN 'Standings are missing' END,
          CASE WHEN jsonb_typeof(s.save_state->'games') IS DISTINCT FROM 'array' THEN 'Game history is missing' END,
          CASE WHEN COALESCE(s.save_state->>'phase', '') NOT IN ('regular', 'playoffs', 'offseason') THEN 'Season phase is not recognized' END
        ], NULL) AS problems
      FROM public.mynba_saves s
      LEFT JOIN public.profiles p ON p.id = s.user_id
      ORDER BY s.updated_at DESC
      LIMIT 50
    ) x;
  EXCEPTION WHEN OTHERS THEN
    errors := errors || jsonb_build_object('table', 'mynba_saves (contents)', 'error', SQLERRM);
  END;

  BEGIN
    SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.updated_at DESC), '[]')
    INTO team
    FROM (
      SELECT s.id, s.user_id, p.display_name AS owner, s.updated_at,
        pg_catalog.octet_length(s.save_state::text) AS bytes,
        s.save_state->>'credits' AS credits,
        s.save_state->>'packsOpened' AS packs,
        c.cards, c.rarities, l.filled AS lineup,
        ARRAY_REMOVE(ARRAY[
          CASE WHEN jsonb_typeof(s.save_state->'collection') IS DISTINCT FROM 'array' THEN 'Card collection is missing' END,
          CASE WHEN c.cards <> c.distinct_ids THEN 'Two cards share the same id' END,
          CASE WHEN c.unnamed > 0 THEN c.unnamed || ' cards have no player' END,
          CASE WHEN l.broken > 0 THEN l.broken || ' lineup spots point to a missing card' END
        ], NULL) AS problems
      FROM public.myteam_saves s
      LEFT JOIN public.profiles p ON p.id = s.user_id
      CROSS JOIN LATERAL (
        SELECT count(*) AS cards,
          count(DISTINCT e->>'id') AS distinct_ids,
          count(*) FILTER (WHERE COALESCE(e->'player'->>'name', '') = '') AS unnamed,
          (SELECT jsonb_object_agg(r.rarity, r.n)
           FROM (
             SELECT COALESCE(e2->>'rarity', 'UNKNOWN') AS rarity, count(*) AS n
             FROM jsonb_array_elements(
               CASE WHEN jsonb_typeof(s.save_state->'collection') = 'array'
                 THEN s.save_state->'collection' ELSE '[]'::jsonb END
             ) e2
             GROUP BY 1
           ) r) AS rarities
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(s.save_state->'collection') = 'array'
            THEN s.save_state->'collection' ELSE '[]'::jsonb END
        ) e
      ) c
      CROSS JOIN LATERAL (
        SELECT count(*) FILTER (WHERE v.value IS NOT NULL) AS filled,
          count(*) FILTER (
            WHERE v.value IS NOT NULL
              AND NOT (s.save_state->'collection' @> jsonb_build_array(jsonb_build_object('id', v.value)))
          ) AS broken
        FROM jsonb_each_text(
          CASE WHEN jsonb_typeof(s.save_state->'lineup') = 'object'
            THEN s.save_state->'lineup' ELSE '{}'::jsonb END
        ) v
      ) l
      ORDER BY s.updated_at DESC
      LIMIT 50
    ) x;
  EXCEPTION WHEN OTHERS THEN
    errors := errors || jsonb_build_object('table', 'myteam_saves (contents)', 'error', SQLERRM);
  END;

  BEGIN
    SELECT jsonb_build_object(
      'players', (SELECT count(*) FROM public.players WHERE provider = 'courtside'),
      'withPhoto', (SELECT count(*) FROM public.players WHERE provider = 'courtside' AND headshot_url IS NOT NULL),
      'withStats', (SELECT count(*) FROM public.players WHERE provider = 'courtside' AND stats->>'statsAvailable' = 'true'),
      'lastStats', (SELECT max(stats->>'statsFetchedAt') FROM public.players WHERE provider = 'courtside'),
      'injuryRows', (SELECT count(*) FROM public.nba_injury_reports)
    ) INTO feeds;
  EXCEPTION WHEN OTHERS THEN
    errors := errors || jsonb_build_object('table', 'players (feed check)', 'error', SQLERRM);
  END;

  SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]')
  INTO failures
  FROM (
    SELECT function_name, status, message, app_version, created_at
    FROM public.function_errors
    ORDER BY created_at DESC
    LIMIT 40
  ) x;

  SELECT COALESCE(jsonb_object_agg(x.version, x.n), '{}')
  INTO releases
  FROM (
    SELECT version, count(*) AS n
    FROM public.release_notes
    GROUP BY version
  ) x;

  RETURN jsonb_build_object(
    'generatedAt', now(),
    'databaseBytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'connections', (SELECT count(*) FROM pg_catalog.pg_stat_activity WHERE datname = pg_catalog.current_database()),
    'maxConnections', pg_catalog.current_setting('max_connections')::int,
    'postgres', pg_catalog.current_setting('server_version'),
    'tables', tables,
    'tableErrors', errors,
    'mynbaSaves', nba,
    'myteamSaves', team,
    'feeds', feeds,
    'functionErrors', failures,
    'releaseNotes', releases
  );
END
$function$;
