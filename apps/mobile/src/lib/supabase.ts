import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Database } from '@lightstack/db';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env } from './env';

export const supabase = createClient<Database>(env.supabaseUrl || 'http://127.0.0.1:54321', env.supabaseKey || 'missing-key', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

// Native apps refresh the session only while in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', state => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/**
 * Where a link in a sign in email returns to: this web app's own address, so a member who taps the
 * link lands back here signed in. Native apps use the code until universal links exist (no redirect).
 */
export function emailRedirect(): string | undefined {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  return window.location.origin + '/';
}

/** Public URL for the display and thumb sizes (bucket photos, served through the CDN). */
export function photoUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return supabase.storage.from('photos').getPublicUrl(path).data.publicUrl;
}

/** Public URL for a 400 px avatar. */
export function avatarUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}

/** A link to the 3200 px image that lasts one hour. Members only, by the storage policy. */
export async function largeUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('large').createSignedUrl(path, 3600);
  if (error || !data) throw error ?? new Error('signed_url');
  return data.signedUrl;
}
