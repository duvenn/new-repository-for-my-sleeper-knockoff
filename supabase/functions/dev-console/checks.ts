// Turns raw diagnostics into statuses. Nothing here may report "ok" without a
// measurement behind it; missing data is "unknown", never "ok".
export type Status = "ok" | "warn" | "fail" | "unknown";
export type Check = { id: string; label: string; status: Status; detail: string };
export type Probe = { name: string; status: Status; http: number | null; ms: number; detail: string };
type Row = Record<string, any>;

// Tables each function reads or writes with the service role (from its source).
export const SERVER_NEEDS: Record<string, Record<string, string[]>> = {
  "simulate-week": { player_game_stats: ["select"], lock_ins: ["insert"], game_picks: ["update", "insert"] },
  "manage-bot-teams": { league_members: ["select", "insert"], leagues: ["update"] },
  "sync-nba-data": { players: ["select", "insert", "update"] },
  "sync-nba-injuries": { players: ["select", "update"] },
};
const WORDS: Record<string, string> = { select: "read", insert: "add to", update: "change" };
export const FUNCTIONS = ["simulate-week", "simulate-season", "manage-bot-teams", "sync-nba-data", "sync-nba-injuries"];

export function missingAccess(tables: Row[]) {
  const byName = new Map(tables.map((t) => [t.name, t.server || {}]));
  return Object.entries(SERVER_NEEDS).map(([name, needs]) => ({
    name,
    missing: Object.entries(needs).flatMap(([table, actions]) => {
      const server = byName.get(table) as Row | undefined;
      return actions.filter((action) => !server?.[action]).map((action) => WORDS[action] + " " + table);
    }),
  })).filter((item) => item.missing.length);
}

export function buildChecks(d: Row, probes: Probe[], dbMs: number, now = Date.now()): Check[] {
  const errors: Row[] = d.tableErrors || [];
  const saveCheck = (id: string, label: string, table: string, saves: Row[] | null): Check => {
    const failed = errors.find((e) => String(e.table).startsWith(table));
    if (failed) return { id, label, status: "fail", detail: "Could not be read: " + failed.error };
    if (!Array.isArray(saves)) return { id, label, status: "unknown", detail: "No data came back for this check." };
    const bad = saves.filter((s) => s.problems?.length).length;
    if (bad) return { id, label, status: "warn", detail: bad + " of " + saves.length + " saves have a problem. See Saves." };
    return { id, label, status: "ok", detail: saves.length ? saves.length + " saves read, no problems found." : "The table is readable. Nobody has saved yet." };
  };
  const out: Check[] = [{
    id: "database", label: "Database",
    status: errors.length ? "warn" : dbMs > 4000 ? "warn" : "ok",
    detail: errors.length ? errors.length + " tables could not be read." : "Answered in " + dbMs + " ms with " + (d.tables || []).length + " tables.",
  }];
  const used = d.maxConnections ? d.connections / d.maxConnections : null;
  out.push({ id: "connections", label: "Database connections", status: used === null ? "unknown" : used > .8 ? "warn" : "ok",
    detail: used === null ? "Not reported." : d.connections + " of " + d.maxConnections + " in use." });
  out.push(saveCheck("mynba", "MyNBA saves", "mynba_saves", d.mynbaSaves));
  out.push(saveCheck("myteam", "MyTeam saves", "myteam_saves", d.myteamSaves));
  const f = d.feeds;
  if (!f) out.push({ id: "players", label: "Player data", status: "unknown", detail: "No data came back for this check." });
  else {
    const last = Date.parse(f.lastStats || ""), hours = Number.isFinite(last) ? Math.round((now - last) / 36e5) : null;
    out.push({ id: "players", label: "Player data", status: !f.players ? "fail" : hours === null || hours > 48 ? "warn" : "ok",
      detail: !f.players ? "The player pool is empty." : f.players + " players, " + f.withPhoto + " with photos, " + f.withStats + " with current stats. " + (hours === null ? "Stats have never been fetched." : hours < 1 ? "Stats fetched within the hour." : "Stats last fetched " + hours + " h ago.") });
  }
  const down = probes.filter((p) => p.status !== "ok");
  out.push({ id: "functions", label: "Edge Functions", status: down.length ? "fail" : probes.length ? "ok" : "unknown",
    detail: down.length ? down.map((p) => p.name).join(", ") + " did not answer." : probes.length + " functions started and answered. This does not run their work." });
  const blocked = missingAccess(d.tables || []);
  out.push({ id: "access", label: "Function table access", status: blocked.length ? "fail" : "ok",
    detail: blocked.length ? blocked.map((b) => b.name + " is not allowed to " + b.missing.join(", ")).join("; ") + "." : "Every function can use the tables it needs." });
  const recent = (d.functionErrors || []).filter((e: Row) => now - Date.parse(e.created_at) < 864e5).length;
  out.push({ id: "errors", label: "Function errors, last 24 h", status: recent ? "warn" : "ok",
    detail: recent ? recent + " failed calls reported by the app." : "None reported by apps on 0.11.0 or newer." });
  return out;
}
