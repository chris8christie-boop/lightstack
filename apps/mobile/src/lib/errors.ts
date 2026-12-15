/**
 * Plain messages for errors, using the prototype's strings where it has them.
 * The database raises short codes (see @lightstack/db DbErrorCode).
 */
import { postMessages } from '@lightstack/core';

type ErrorLike = { message?: string; code?: string; status?: number; name?: string } | null | undefined;

export function errorCode(e: unknown): string {
  const x = e as ErrorLike;
  const m = x?.message ?? '';
  // Postgres raise exception messages arrive as the message; unique violations as code 23505.
  if (x?.code === '23505') return /handle/.test(m) ? 'handle_taken' : 'duplicate';
  if (/^[a-z_]+$/.test(m)) return m;
  if (x?.name === 'AuthRetryableFetchError' || /network|fetch|Failed to fetch|Network request failed/i.test(m)) return 'offline';
  if (x?.status === 429 || /rate limit/i.test(m)) return 'rate_limited';
  return 'unknown';
}

const MESSAGES: Record<string, string> = {
  post_limit: postMessages.postLimit,
  slow_down: 'Slow down a little. Try again in a moment.',
  rate_limited: 'Slow down a little. Try again in a moment.',
  offline: 'Lightstack can’t connect right now. Check your internet.',
  handle_taken: 'That handle is taken. Try another.',
  invite_invalid: 'This invite link has run out. Ask for a new one.',
  age_check_needed: 'You need to be 16 or older to join.',
  not_allowed: 'You can’t do that.',
  not_found: 'This post is no longer available.',
  photos_incomplete: 'Some photos didn’t upload. Try again.',
  too_large: 'That file is too large to upload.',
};

export function errorMessage(e: unknown): string {
  return MESSAGES[errorCode(e)] ?? 'Something went wrong. Try again.';
}
