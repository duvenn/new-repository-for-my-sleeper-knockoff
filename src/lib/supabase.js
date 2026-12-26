import { createClient } from '@supabase/supabase-js';
import { APP_VERSION } from './release.js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

// Failed Edge Function calls are recorded so developers can see real errors in
// Developer Tools. Reporting can never affect the call itself.
let client = null;
const report = (name, status, message) => {
  Promise.resolve(client?.rpc('report_function_error', { p_function: name, p_status: status, p_message: message, p_version: APP_VERSION })).catch(() => {});
};
const watchedFetch = async (input, init) => {
  const name = /\/functions\/v1\/([a-z0-9-]+)/.exec(typeof input === 'string' ? input : input?.url || String(input))?.[1];
  if (!name) return fetch(input, init);
  try {
    const response = await fetch(input, init);
    if (!response.ok) {
      response.clone().text().then((text) => {
        let message = text;
        try { const body = JSON.parse(text); message = [body.error || body.message, body.detail].filter(Boolean).join(' · '); } catch {}
        report(name, response.status, String(message || '').slice(0, 300));
      }).catch(() => report(name, response.status, ''));
    }
    return response;
  } catch (error) {
    if (error?.name !== 'AbortError') report(name, null, String(error?.message || error).slice(0, 300));
    throw error;
  }
};

export const isSupabaseConfigured = Boolean(url && key);
export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
      global: { fetch: watchedFetch },
      realtime: { params: { eventsPerSecond: 10 } },
    })
  : null;
client = supabase;

export function requireSupabase() {
  if (!supabase) throw new Error('Online leagues are not configured yet. Add the Supabase URL and publishable key to the deployment environment.');
  return supabase;
}