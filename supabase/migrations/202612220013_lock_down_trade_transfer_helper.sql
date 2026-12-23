-- Internal transfer helper must not be callable directly by browser roles.
-- It is invoked only from SECURITY DEFINER trade response/review RPCs.
revoke all on function public.apply_trade_assets(uuid) from public, anon, authenticated;
grant execute on function public.apply_trade_assets(uuid) to service_role;
