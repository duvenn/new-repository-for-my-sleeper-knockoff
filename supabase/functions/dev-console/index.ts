import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { isDeveloper } from "./access.ts";
import { buildChecks, FUNCTIONS, missingAccess, type Probe } from "./checks.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
// Developer access is granted only through trusted Supabase app_metadata.
// The account bootstrap is managed explicitly; never trust user_metadata here.
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

// Preflight only: each function returns "ok" to OPTIONS before doing any work, so
// this proves it is deployed and starts, without simulating or syncing anything.
async function probe(base: string, name: string): Promise<Probe> {
  const started = performance.now();
  const ms = () => Math.round(performance.now() - started);
  try {
    const res = await fetch(base + "/functions/v1/" + name, { method: "OPTIONS", signal: AbortSignal.timeout(7000) });
    await res.body?.cancel();
    return { name, http: res.status, ms: ms(), status: res.ok ? "ok" : "fail", detail: res.ok ? "Started and answered." : "Answered with HTTP " + res.status + "." };
  } catch (error) {
    return { name, http: null, ms: ms(), status: "fail", detail: error instanceof Error && error.name === "TimeoutError" ? "No answer within 7 seconds." : "Could not be reached." };
  }
}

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
    if (!isDeveloper(authData.user)) return json({ error: "Developer access denied." }, 403);

    const body = await req.json().catch(() => ({}));
    if (body?.action !== "overview") return json({ error: "Unsupported developer action." }, 400);

    const startedAt = performance.now();
    const probing = Promise.all(FUNCTIONS.map((name) => probe(url, name)));
    const { data: diagnostics, error: rpcError } = await admin.rpc("developer_console_diagnostics");
    const dbMs = Math.round(performance.now() - startedAt);
    const functions = await probing;
    if (rpcError || !diagnostics) {
      console.error("developer_console_diagnostics failed:", rpcError?.message);
      return json({ error: "The database did not return diagnostics.", detail: rpcError?.message || "Empty response.", code: rpcError?.code, functions }, 503);
    }
    const checks = buildChecks(diagnostics, functions, dbMs);
    const state = (id: string) => checks.find((c) => c.id === id)?.status;
    const old = (id: string, good: string) => state(id) === "ok" || state(id) === "warn" ? good : "error";
    return json({
      ok: true,
      ...diagnostics,
      elapsedMs: dbMs,
      checks,
      functions: functions.map((f) => ({ ...f, missing: missingAccess(diagnostics.tables).find((m) => m.name === f.name)?.missing || [] })),
      // Read by app versions before 0.11.0.
      counts: Object.fromEntries((diagnostics.tables || []).map((t: { name: string; rows: number }) => [t.name, t.rows])),
      systemStatus: { database: old("database", "online"), playerCatalog: old("players", "ready"), mynbaCloud: old("mynba", "online"), myteamCloud: old("myteam", "online") },
    });
  } catch (error) {
    console.error("developer-console:", error);
    return json({ error: error instanceof Error ? error.message : "Developer request failed." }, 500);
  }
});
