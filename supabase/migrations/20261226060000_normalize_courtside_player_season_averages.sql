with normalized as (
  select
    id,
    position,
    stats,
    greatest(1, coalesce(nullif(stats->>'gamesPlayed','')::numeric, 1)) as gp,
    case when coalesce((stats->>'ppg')::numeric,0) > 100 then (stats->>'ppg')::numeric / greatest(1,(stats->>'gamesPlayed')::numeric) else coalesce((stats->>'ppg')::numeric,0) end as ppg,
    case when coalesce((stats->>'rpg')::numeric,0) > 30 then (stats->>'rpg')::numeric / greatest(1,(stats->>'gamesPlayed')::numeric) else coalesce((stats->>'rpg')::numeric,0) end as rpg,
    case when coalesce((stats->>'apg')::numeric,0) > 30 then (stats->>'apg')::numeric / greatest(1,(stats->>'gamesPlayed')::numeric) else coalesce((stats->>'apg')::numeric,0) end as apg,
    case when coalesce((stats->>'spg')::numeric,0) > 10 then (stats->>'spg')::numeric / greatest(1,(stats->>'gamesPlayed')::numeric) else coalesce((stats->>'spg')::numeric,0) end as spg,
    case when coalesce((stats->>'bpg')::numeric,0) > 10 then (stats->>'bpg')::numeric / greatest(1,(stats->>'gamesPlayed')::numeric) else coalesce((stats->>'bpg')::numeric,0) end as bpg,
    case when coalesce((stats->>'topg')::numeric,0) > 15 then (stats->>'topg')::numeric / greatest(1,(stats->>'gamesPlayed')::numeric) else coalesce((stats->>'topg')::numeric,0) end as topg,
    case when coalesce((stats->>'fppg')::numeric,0) > 100 then (stats->>'fppg')::numeric / greatest(1,(stats->>'gamesPlayed')::numeric) else coalesce((stats->>'fppg')::numeric,0) end as fppg
  from public.players
  where provider='courtside' and stats->>'statsAvailable'='true'
    and coalesce(nullif(stats->>'gamesPlayed','')::numeric,0)>0
),
rated as (
  select *,
    60 + ppg*0.48
      + rpg*(case when upper(position) in ('C','PF','F') then 0.63 else 0.48 end)
      + apg*(case when upper(position) in ('C','PF','F') then 0.40 else 0.53 end)
      + spg*2.0 + bpg*2.0 - topg*0.65
      + greatest(0,coalesce((stats->>'minutes')::numeric,28)-18)*0.18
      + (coalesce((stats->>'fgPct')::numeric,0.44)-0.44)*20
      + (coalesce((stats->>'threePct')::numeric,0.34)-0.34)*12
      + (coalesce((stats->>'ftPct')::numeric,0.75)-0.75)*5 as calculated_overall
  from normalized
)
update public.players p
set
  stats = p.stats || jsonb_build_object(
    'ppg', round(r.ppg,2),
    'rpg', round(r.rpg,2),
    'apg', round(r.apg,2),
    'spg', round(r.spg,2),
    'bpg', round(r.bpg,2),
    'topg', round(r.topg,2),
    'fppg', round(r.fppg,2),
    'averagesNormalized', true,
    'statsNormalizationVersion', 2
  ),
  overall = greatest(55,least(99,round(r.calculated_overall)::integer)),
  source_updated_at = now()
from rated r
where p.id=r.id;