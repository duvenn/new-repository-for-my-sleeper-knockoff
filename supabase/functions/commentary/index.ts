import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { isDeveloper } from "../dev-console/access.ts";

// Makes the commentary with Fish Audio, one short clip at a time, and keeps the files in Storage. Developers only.
// The Fish key is a secret of this project (FISH_API_KEY). It is read here and never sent to a browser.
const FISH = "https://api.fish.audio";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const ROLES = new Set(["play", "color"]);
type Clip = { id: string; voice: string; text: string; mood?: string };
const isClip = (row: unknown): row is Clip => {
  const c = row as Clip;
  return Boolean(c) && ROLES.has(c.voice) && /^[a-z0-9-]{4,24}$/.test(String(c.id)) && typeof c.text === "string" && c.text.length > 0 && c.text.length <= 200;
};
const problem = (status: number, text: string) =>
  status === 401 ? "Fish Audio didn’t accept the key." :
  status === 402 ? "The Fish Audio account is out of credit." :
  status === 404 ? "That voice isn’t on Fish Audio anymore. Pick another one." :
  status === 429 ? "Fish Audio is busy. Wait a moment and keep going." :
  "Fish Audio answered " + status + (text ? ": " + text.slice(0, 140) : ".");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Commentary is not configured." }, 500);
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Sign in first." }, 401);
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: who, error: whoError } = await admin.auth.getUser(token);
    if (whoError || !who.user) return json({ error: "Session is invalid. Sign in again." }, 401);
    if (!isDeveloper(who.user)) return json({ error: "Developer access denied." }, 403);

    const body = await req.json().catch(() => ({}));
    const key = Deno.env.get("FISH_API_KEY") || "", model = Deno.env.get("FISH_MODEL") || "s3-pro";
    const { data: voices, error: voiceError } = await admin.from("commentary_voices").select("role,reference_id,name");
    if (voiceError) return json({ error: "The commentary tables are missing. Run the 0.2 database update." }, 503);

    if (body.action === "status") return json({ key: Boolean(key), model, voices });

    if (body.action === "search") {
      if (!key) return json({ error: "Add the Fish Audio key first." }, 409);
      const ask = new URLSearchParams({ page_size: "18", language: "en", title: String(body.query || "announcer").slice(0, 60) });
      const res = await fetch(FISH + "/model?" + ask, { headers: { Authorization: "Bearer " + key }, signal: AbortSignal.timeout(12000) });
      if (!res.ok) return json({ error: problem(res.status, await res.text()) }, 502);
      const found = await res.json();
      // deno-lint-ignore no-explicit-any
      const list = (found.items || []).map((row: any) => ({ id: row._id, name: row.title, about: String(row.description || "").slice(0, 120), by: row.author?.nickname || "", tags: (row.tags || []).slice(0, 5), sample: row.samples?.[0]?.audio || null }));
      return json({ list });
    }

    if (body.action === "voice") {
      if (!ROLES.has(body.role) || !/^[a-f0-9]{16,40}$/i.test(String(body.reference_id || ""))) return json({ error: "That doesn’t look like a Fish Audio voice id." }, 400);
      const { error } = await admin.from("commentary_voices").upsert({ role: body.role, reference_id: String(body.reference_id), name: String(body.name || "Voice").slice(0, 80), updated_at: new Date().toISOString() });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (body.action === "make") {
      if (!key) return json({ error: "Add the Fish Audio key first." }, 409);
      const list = (Array.isArray(body.clips) ? body.clips : []).filter(isClip).slice(0, 6) as Clip[];
      if (!list.length) return json({ error: "No clips to make." }, 400);
      const refs = new Map(voices.map((row) => [row.role, row.reference_id]));
      const made: string[] = [], failed: { id: string; error: string }[] = [];
      let stop = "";
      await Promise.all(list.map(async (clip) => {
        const reference = refs.get(clip.voice);
        if (!reference) { failed.push({ id: clip.id, error: "Pick a voice first." }); stop = "Pick a voice for both people first."; return; }
        try {
          const res = await fetch(FISH + "/v1/tts", {
            method: "POST",
            headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", model },
            body: JSON.stringify({ text: (clip.mood ? "[" + String(clip.mood).replace(/[^a-z ]/gi, "").slice(0, 30) + "] " : "") + clip.text, reference_id: reference, format: "mp3", mp3_bitrate: 64, normalize: true, latency: "normal" }),
            signal: AbortSignal.timeout(40000),
          });
          if (!res.ok) { const why = problem(res.status, await res.text()); failed.push({ id: clip.id, error: why }); if ([401, 402, 404].includes(res.status)) stop = why; return; }
          const audio = new Uint8Array(await res.arrayBuffer());
          if (audio.length < 400) { failed.push({ id: clip.id, error: "The clip came back empty." }); return; }
          const path = clip.voice + "/" + clip.id + "-" + crypto.randomUUID().slice(0, 8) + ".mp3";
          const { error: upError } = await admin.storage.from("commentary").upload(path, audio, { contentType: "audio/mpeg", cacheControl: "31536000" });
          if (upError) { failed.push({ id: clip.id, error: upError.message }); return; }
          const { data: old } = await admin.from("commentary_clips").select("path").eq("voice", clip.voice).eq("clip", clip.id).maybeSingle();
          const { error: rowError } = await admin.from("commentary_clips").upsert({ voice: clip.voice, clip: clip.id, words: clip.text, path, reference_id: reference, updated_at: new Date().toISOString() });
          if (rowError) { failed.push({ id: clip.id, error: rowError.message }); return; }
          if (old?.path && old.path !== path) await admin.storage.from("commentary").remove([old.path]);
          made.push(clip.id);
        } catch (error) {
          failed.push({ id: clip.id, error: error instanceof Error && error.name === "TimeoutError" ? "Fish Audio took too long." : "It didn’t go through." });
        }
      }));
      return json({ made, failed, stop });
    }
    return json({ error: "Unsupported action." }, 400);
  } catch (error) {
    console.error("commentary failed:", error instanceof Error ? error.message : error);
    return json({ error: "Something went wrong making the commentary." }, 500);
  }
});
