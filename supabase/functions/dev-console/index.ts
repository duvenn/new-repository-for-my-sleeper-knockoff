import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
// Developer access is granted only through trusted Supabase app_metadata.
// The account bootstrap is managed explicitly; never trust user_metadata here.
const TABLES = [
  "profiles","leagues","league_members","courtside_events","players","myplayers","roster_entries","drafts",
  "draft_picks","week_simulations","player_game_stats","injury_events","lock_ins","game_picks",
  "matchups","trades","trade_participants","trade_assets","trade_block","waiver_claims",
  "league_messages","league_activity","future_draft_picks","auction_bids","nba_injury_reports","draft_queue","mynba_saves","myteam_saves"
];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Developer service is not configured." }, 500);

    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Authentication required." }, 401);

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    const userId = authData.user?.id;
    if (authError || !userId) return json({ error: "Session is invalid. Sign in again." }, 401);
    const DEVELOPER_USER_ID = "915d781a-6afb-44f0-a868-0a283a8af751";
    if (userId !== DEVELOPER_USER_ID && authData.user?.app_metadata?.role !== "developer") return json({ error: "Developer access denied." }, 403);

    const body = await req.json().catch(() => ({}));
    if (body?.action !== "overview" && body?.action !== "reset_preview") {
      return json({ error: "Unsupported developer action." }, 400);
    }

    const results = await Promise.all(TABLES.map(async (table) => {
      const { count, error } = await admin.from(table).select("*", { count: "exact", head: true });
      if (error) {
        console.error("developer-console inventory query failed:", table, error.code, error.message);
        return { table, count: 0, error: error.message };
      }
      return { table, count: count ?? 0, error: null };
    }));
    const counts = Object.fromEntries(results.map(({table,count}) => [table,count]));
    const tableErrors = results.filter((item) => item.error).map(({table,error}) => ({table,error}));
    const { data: mynbaSaves, error: mynbaSaveError } = await admin.from("mynba_saves")
      .select("id,user_id,franchise,season,day,games_simulated,updated_at")
      .order("updated_at", { ascending: false }).limit(25);
    if (mynbaSaveError && !tableErrors.some((item) => item.table === "mynba_saves")) tableErrors.push({ table: "mynba_saves", error: mynbaSaveError.message });
    const { data: myteamSaves, error: myteamSaveError } = await admin.from("myteam_saves")
      .select("id,user_id,updated_at")
      .order("updated_at", { ascending: false }).limit(25);
    if (myteamSaveError && !tableErrors.some((item) => item.table === "myteam_saves")) tableErrors.push({ table: "myteam_saves", error: myteamSaveError.message });
    const userRows = Object.entries(counts)
      .filter(([table]) => table !== "players" && table !== "nba_injury_reports")
      .reduce((sum, [, count]) => sum + Number(count), 0);

    return json({
      ok: true,
      owner: { id: userId },
      generatedAt: new Date().toISOString(),
      counts,
      mynbaSaves: mynbaSaves || [],
      myteamSaves: myteamSaves || [],
      tableErrors,
      summary: {
        applicationRows: userRows,
        leagues: counts.leagues ?? 0,
        memberships: counts.league_members ?? 0,
        playerPool: counts.players ?? 0,
        mynbaSaves: counts.mynba_saves ?? 0,
        myteamSaves: counts.myteam_saves ?? 0,
        mynbaGamesSimulated: (mynbaSaves || []).reduce((sum, save) => sum + Number(save.games_simulated || 0), 0),
      },
      resetPlan: {
        scope: "All Fantasy League user data across the project",
        deletes: [
          "All leagues and dependent memberships, rosters, draft rooms, draft picks, waivers, trades, matchups, messages, activity, and simulation history",
          "All custom MyPlayer records",
          "Personal profile display name and avatar metadata reset to defaults",
        ],
        preserves: [
          "Supabase Auth accounts and login sessions",
          "The reference NBA player catalog and NBA injury feed",
          "Project configuration and developer access",
        ],
        enabled: false,
      },
    });
  } catch (error) {
    console.error("developer-console:", error);
    return json({ error: error instanceof Error ? error.message : "Developer request failed." }, 500);
  }
});
