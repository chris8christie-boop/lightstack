/**
 * Shared database types. `database.types.ts` is generated: run `pnpm db:types` after a migration.
 */
import type { Database, Tables } from './database.types';

export type { Database, Json, Tables, TablesInsert, TablesUpdate, Enums } from './database.types';

export type Profile = Tables<'profiles'>;
export type Post = Tables<'posts'>;
export type Photo = Tables<'photos'>;
export type Comment = Tables<'comments'>;
export type MonographNote = Tables<'monograph_notes'>;
export type AccountPrivate = Tables<'account_private'>;
export type FeedPrefs = Tables<'feed_prefs'>;
export type AppRole = Database['public']['Enums']['app_role'];

export type PostStatus = 'processing' | 'screening' | 'live' | 'held' | 'removed';
export type AiLabel = 'none' | 'self' | 'file';
export type Verification = 'none' | 'pending' | 'raw' | 'content_credentials' | 'failed';
export type AgeStatus = 'unchecked' | 'declared' | 'over16' | 'under16' | 'exempt';
/** The feed tabs, in the order they show. */
export type FeedTab = 'following' | 'friends' | 'everyone';

/** Error codes raised by the database functions and triggers (`raise exception '<code>'`). */
export type DbErrorCode =
  | 'post_limit'
  | 'slow_down'
  | 'not_signed_in'
  | 'already_joined'
  | 'age_check_needed'
  | 'invite_invalid'
  | 'not_found'
  | 'already_published'
  | 'photos_incomplete'
  | 'not_allowed'
  | 'bad_status';

/** Storage buckets from the migration. */
export const BUCKETS = { photos: 'photos', large: 'large', avatars: 'avatars', incoming: 'incoming' } as const;
