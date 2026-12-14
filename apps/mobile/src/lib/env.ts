/**
 * Public settings baked into the app at build time. Only the Supabase URL and the public
 * (publishable or anon) key belong here: never the service role key.
 * Expo inlines EXPO_PUBLIC_ variables only when they are read directly, so keep each one spelled out.
 */
export const env = {
  supabaseUrl: (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, ''),
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '',
  /** The website, for share links such as https://<domain>/p/<id>. Empty until the domain is chosen. */
  siteUrl: (process.env.EXPO_PUBLIC_SITE_URL ?? '').replace(/\/+$/, ''),
  /** staging or production; development when unset */
  stage: process.env.EXPO_PUBLIC_STAGE ?? 'development',
};

export const configured = Boolean(env.supabaseUrl && env.supabaseKey);
