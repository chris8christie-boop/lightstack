/**
 * Small helpers for Edge Functions that act as the server. They call Supabase Auth and the Data API with
 * plain fetch, so a function has no imports to download when it boots. The service role key comes from
 * the function's environment and never leaves the server.
 */

const BASE = Deno.env.get('SUPABASE_URL') ?? '';
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Service headers: a legacy JWT key also goes in Authorization, a new secret key only in apikey. */
function serviceHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return { apikey: KEY, ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}), ...extra };
}

/** The signed in caller's user id, checked with Supabase Auth, or null. */
export async function callerId(req: Request): Promise<string | null> {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt || !BASE || !KEY) return null;
  const r = await fetch(`${BASE}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${jwt}` } });
  if (!r.ok) return null;
  const user = await r.json().catch(() => null);
  return typeof user?.id === 'string' ? user.id : null;
}

/** Reads rows through the Data API as the service role. `query` is a PostgREST query string. */
export async function select<T>(table: string, query: string): Promise<T[]> {
  const r = await fetch(`${BASE}/rest/v1/${table}?${query}`, { headers: serviceHeaders() });
  if (!r.ok) throw new Error(`select ${table}: ${r.status} ${await r.text()}`);
  return (await r.json()) as T[];
}

/** Inserts or updates one row as the service role; only the columns given are written. */
export async function upsert(table: string, row: Record<string, unknown>, onConflict: string): Promise<void> {
  const r = await fetch(`${BASE}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
    method: 'POST',
    headers: serviceHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(row),
  });
  if (!r.ok) throw new Error(`upsert ${table}: ${r.status} ${await r.text()}`);
}
