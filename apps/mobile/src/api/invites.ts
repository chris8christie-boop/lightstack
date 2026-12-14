/**
 * Invites for staff. The admin website sets uses and expiry; the app's Invite photographers button
 * makes a link for up to 10 people that lasts 14 days (row level security lets only staff insert).
 */
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase';

export const INVITE_USES = 10;
export const INVITE_DAYS = 14;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

function newCode(len = 12): string {
  const bytes = Crypto.getRandomBytes(len);
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return s;
}

/** The join link: the website when the domain is set, otherwise this web app or the app's own scheme. */
export function inviteLink(code: string): string {
  if (env.siteUrl) return `${env.siteUrl}/join/${code}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}/join/${code}`;
  return Linking.createURL(`/join/${code}`);
}

export async function createInvite(uid: string): Promise<string> {
  const code = newCode();
  const expires = new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString();
  const { error } = await supabase
    .from('invites')
    .insert({ code, created_by: uid, max_uses: INVITE_USES, expires_at: expires, note: 'From the app' });
  if (error) throw error;
  return inviteLink(code);
}
