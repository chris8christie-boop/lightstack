/**
 * Saving your profile and profile photo. The photo is cropped square, made 400 px and saved as
 * JPEG on the device, then stored in avatars/<your id>/ (row level security allows only that folder).
 */
import type { Profile } from '@lightstack/db';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { supabase } from '@/lib/supabase';

export const AVATAR_PX = 400;

export type ProfileChange = Partial<
  Pick<Profile, 'name' | 'handle' | 'bio' | 'location' | 'website' | 'genres' | 'commissions' | 'contact_email' | 'avatar_path' | 'public_page'>
>;

export async function saveProfile(uid: string, change: ProfileChange): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').update(change).eq('id', uid).select('*').single();
  if (error) throw error;
  return data;
}

/** True when another member already has this handle. */
export async function handleTaken(handle: string, uid: string | null): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('id').eq('handle', handle).maybeSingle();
  if (error) throw error;
  return !!data && data.id !== uid;
}

/** Square crop from the centre, 400 px, JPEG. Returns a local file the app can show and upload. */
export async function prepareAvatar(uri: string, w: number, h: number): Promise<string> {
  const side = Math.min(w, h);
  const ctx = ImageManipulator.manipulate(uri)
    .crop({ originX: Math.round((w - side) / 2), originY: Math.round((h - side) / 2), width: side, height: side })
    .resize({ width: AVATAR_PX, height: AVATAR_PX });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.86 });
  return out.uri;
}

export async function uploadAvatar(uid: string, localUri: string): Promise<string> {
  const body = await (await fetch(localUri)).arrayBuffer();
  const path = `${uid}/${Date.now().toString(36)}.jpg`;
  const { error } = await supabase.storage.from('avatars').upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

export async function removeAvatar(path: string | null | undefined) {
  if (!path) return;
  await supabase.storage.from('avatars').remove([path]);
}
