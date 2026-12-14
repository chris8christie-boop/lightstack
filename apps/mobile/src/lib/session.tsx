/**
 * The signed in person: their Supabase session, profile and roles.
 * A session without a profile is someone part way through joining (often an anonymous session).
 */
import type { AppRole, Profile } from '@lightstack/db';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

export type SessionStatus = 'loading' | 'guest' | 'joining' | 'member' | 'error';

type SessionValue = {
  status: SessionStatus;
  session: Session | null;
  uid: string | null;
  profile: Profile | null;
  roles: AppRole[];
  isFounder: boolean;
  /** founder or admin: can add Picks and create invites */
  canPick: boolean;
  /** founder, admin or moderator */
  isStaff: boolean;
  isAnonymous: boolean;
  email: string | null;
  refresh: () => Promise<unknown>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export const meKey = (uid: string | null) => ['me', uid] as const;

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (alive) setSession(data.session);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setRestored(true);
      });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_OUT') qc.clear();
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [qc]);

  const uid = session?.user.id ?? null;
  const me = useQuery({
    queryKey: meKey(uid),
    enabled: !!uid,
    staleTime: 60_000,
    queryFn: async () => {
      const [p, r] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid!).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', uid!),
      ]);
      if (p.error) throw p.error;
      if (r.error) throw r.error;
      return { profile: p.data, roles: r.data.map(x => x.role) };
    },
  });

  // every person's entry, so a refresh started before a sign in (joining) still reaches the new one
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ['me'] }), [qc]);
  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    qc.clear();
  }, [qc]);

  const value = useMemo<SessionValue>(() => {
    const roles = me.data?.roles ?? [];
    const profile = me.data?.profile ?? null;
    let status: SessionStatus;
    if (!restored) status = 'loading';
    else if (!uid) status = 'guest';
    else if (me.isPending) status = 'loading';
    else if (me.isError && !me.data) status = 'error';
    else status = profile && !profile.suspended_at ? 'member' : 'joining';
    return {
      status,
      session,
      uid,
      profile,
      roles,
      isFounder: roles.includes('founder'),
      canPick: roles.includes('founder') || roles.includes('admin'),
      isStaff: roles.length > 0,
      isAnonymous: session?.user.is_anonymous ?? false,
      email: session?.user.email || null,
      refresh,
      signOut,
    };
  }, [restored, uid, session, me.data, me.isPending, me.isError, refresh, signOut]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(SessionContext);
  if (!v) throw new Error('useSession needs SessionProvider');
  return v;
}

/** For screens that only members reach: the profile is there. */
export function useMe() {
  const s = useSession();
  if (!s.uid || !s.profile) throw new Error('useMe outside a member screen');
  return { ...s, uid: s.uid, profile: s.profile };
}
