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
  // Confirm email on, and six digit codes rather than links (Keep your account, Sign in)
  mailer_autoconfirm: false,
  mailer_secure_email_change_enabled: true,
  mailer_otp_length: 6,
  mailer_otp_exp: 3600,
  site_url: siteUrl,
  uri_allow_list: redirects.join(','),
};
// Supabase refuses template changes while a project sends through its default email provider,
// so these wait until the project has its own SMTP sender.
const emails = {
  mailer_subjects_magic_link: 'Your Lightstack sign in code',
  mailer_templates_magic_link_content: template('magic_link.html'),
  mailer_subjects_email_change: 'Your Lightstack code',
  mailer_templates_email_change_content: template('email_change.html'),
};

const call = async (method, body) => {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`${method} auth config: ${res.status} ${text.slice(0, 300)}`), { status: res.status, text });
  return JSON.parse(text);
};
// Templates are long, so only their length is printed. Nothing printed here is secret.
const show = (key, value) => (key.includes('templates') && typeof value === 'string' ? `${value.length} characters` : JSON.stringify(value));
const differences = (want, have) => Object.fromEntries(Object.entries(want).filter(([key, value]) => have[key] !== value));

let config = await call('GET');
let wrong = 0;
const apply = async want => {
  const changes = differences(want, config);
  if (Object.keys(changes).length) config = await call('PATCH', changes);
  for (const [key, value] of Object.entries(want)) {
    const ok = config[key] === value;
    if (!ok) wrong++;
    console.log(`${ok ? '  ok   ' : '  FAIL '} ${key} ${show(key, config[key])}${key in changes && ok ? ' (changed)' : ''}`);
  }
};

await apply(wanted);
try {
  await apply(emails);
} catch (e) {
  if (e.status !== 400 || !/SMTP/i.test(e.text)) throw e;
  console.log('::warning::The code emails are not set: Supabase allows template changes only once the project has its own SMTP sender (Authentication, Emails, SMTP settings). Until then sign in codes do not arrive.');
}
process.exit(wrong ? 1 : 0);
