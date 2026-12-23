-- Restrict privileged RPCs to signed-in managers and trusted server functions.
-- Internal trigger / helper functions are not public RPC endpoints.
DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS signature, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn.signature);

    IF fn.proname IN ('handle_new_user', 'apply_trade_assets') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated, service_role', fn.signature);
    ELSIF fn.proname = 'save_week_simulation' THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', fn.signature);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.signature);
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn.signature);
    END IF;
  END LOOP;
END
$$;

-- Keep the validation helper's name resolution deterministic.
ALTER FUNCTION public.myplayer_ratings_valid(jsonb)
  SET search_path = pg_catalog, public;
REVOKE ALL ON FUNCTION public.myplayer_ratings_valid(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.myplayer_ratings_valid(jsonb) TO authenticated, service_role;
