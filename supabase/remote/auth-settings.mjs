// Applies the auth settings the app needs to a hosted Supabase project, through the Management API.
// Run by .github/workflows/staging.yml. Keep these in step with the auth section of config.jsonc.
// Needs SUPABASE_PROJECT_REF and SUPABASE_ACCESS_TOKEN. AUTH_SITE_URL and AUTH_REDIRECT_URLS
// (comma separated) are optional, for when the web app has an address.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ref = process.env.SUPABASE_PROJECT_REF;
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!ref || !token) {
  console.error('Set SUPABASE_PROJECT_REF and SUPABASE_ACCESS_TOKEN.');
  process.exit(1);
}

const template = name => fs.readFileSync(path.join(HERE, '..', 'templates', name), 'utf8');
const siteUrl = process.env.AUTH_SITE_URL || 'http://localhost:8081';
const redirects = ['http://localhost:8081/**', 'lightstack://**', 'exp://**', ...(process.env.AUTH_REDIRECT_URLS || '').split(',').map(s => s.trim()).filter(Boolean)];

const wanted = {
  // joining starts with an anonymous session (SPEC 4)
  external_anonymous_users_enabled: true,
  // Confirm email on, and codes rather than links (Keep your account, Sign in)
  mailer_autoconfirm: false,
  mailer_secure_email_change_enabled: true,
  mailer_otp_length: 6,
  mailer_otp_exp: 3600,
  mailer_subjects_magic_link: 'Your LightStack sign in code',
  mailer_templates_magic_link_content: template('magic_link.html'),
  mailer_subjects_email_change: 'Your LightStack code',
  mailer_templates_email_change_content: template('email_change.html'),
  site_url: siteUrl,
  uri_allow_list: redirects.join(','),
};

const call = async (method, body) => {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} auth config: ${res.status} ${text.slice(0, 300)}`);
  return JSON.parse(text);
};
// Templates are long, so only their length is printed. Nothing printed here is secret.
const show = (key, value) => (key.includes('templates') && typeof value === 'string' ? `${value.length} characters` : JSON.stringify(value));

const before = await call('GET');
const changes = Object.fromEntries(Object.entries(wanted).filter(([key, value]) => before[key] !== value));
const after = Object.keys(changes).length ? await call('PATCH', changes) : before;
let wrong = 0;
for (const [key, value] of Object.entries(wanted)) {
  const ok = after[key] === value;
  if (!ok) wrong++;
  console.log(`${ok ? '  ok   ' : '  FAIL '} ${key} ${show(key, after[key])}${key in changes && ok ? ' (changed)' : ''}`);
}
process.exit(wrong ? 1 : 0);
