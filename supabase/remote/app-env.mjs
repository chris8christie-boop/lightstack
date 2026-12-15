// Prints the public settings a web or app build needs for the project in SUPABASE_PROJECT_REF: its URL
// and its publishable key, read through the Management API with SUPABASE_ACCESS_TOKEN.
// Only public values are printed. The secret and service role keys are never printed.
// Usage: node supabase/remote/app-env.mjs
import { fileURLToPath } from 'url';

/** The project's URL and publishable key (the legacy anon key when there is no publishable key). */
export async function publicSettings() {
  // a local stack: the values `supabase status` prints
  if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) return { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_KEY };
  const ref = process.env.SUPABASE_PROJECT_REF;
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!ref || !token) throw new Error('Set SUPABASE_PROJECT_REF and SUPABASE_ACCESS_TOKEN.');
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=false`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`api keys: ${res.status}`);
  const keys = await res.json();
  const pub = keys.find(k => k.type === 'publishable') ?? keys.find(k => k.name === 'anon');
  if (!pub?.api_key) throw new Error('no publishable key found');
  return { url: `https://${ref}.supabase.co`, key: pub.api_key };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url, key } = await publicSettings();
  console.log(`EXPO_PUBLIC_SUPABASE_URL=${url}`);
  console.log(`EXPO_PUBLIC_SUPABASE_KEY=${key}`);
}
