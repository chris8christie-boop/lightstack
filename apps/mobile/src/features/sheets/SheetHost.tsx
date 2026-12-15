/**
 * Holds one sheet at a time for the screen inside it. On iPhone a sheet has to be gone before the next
 * one (or a system alert) can show, so switching waits for the first to close.
 */
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { CommentsSheet } from '../comments/CommentsSheet';
import { KeepAccountSheet } from '../join/KeepAccountSheet';
import { EditInfoSheet } from '../post/EditInfoSheet';
import { PostMenu } from '../post/PostMenu';
import { ReportSheet } from '../post/ReportSheet';
import { ContactSheet } from '../profile/ContactSheet';
import { EditProfileSheet } from '../profile/EditProfileSheet';

import { SheetsContext, type SheetRequest, type Sheets } from './context';

/** how long a closing sheet takes to leave, before the next thing can be shown */
const GAP = Platform.select({ ios: 420, android: 120, default: 0 });

export function SheetHost({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<SheetRequest | null>(null);
  const ref = useRef<SheetRequest | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = useCallback((s: SheetRequest | null) => {
    ref.current = s;
    setCurrent(s);
  }, []);

  const open = useCallback(
    (s: SheetRequest) => {
      if (timer.current) clearTimeout(timer.current);
      if (ref.current && GAP) {
        set(null);
        timer.current = setTimeout(() => set(s), GAP);
      } else set(s);
    },
    [set],
  );

  const close = useCallback(
    (then?: () => void) => {
      if (timer.current) clearTimeout(timer.current);
      const had = !!ref.current;
      set(null);
      if (then) {
        if (had && GAP) timer.current = setTimeout(then, GAP);
        else then();
      }
    },
    [set],
  );

  const value = useMemo<Sheets>(() => ({ open, close, current }), [open, close, current]);

  return (
    <SheetsContext.Provider value={value}>
      {children}
      <PostMenu req={current?.kind === 'menu' ? current : null} />
      <CommentsSheet postId={current?.kind === 'comments' ? current.postId : null} />
      <EditInfoSheet postId={current?.kind === 'edit' ? current.postId : null} />
      <ReportSheet req={current?.kind === 'report' ? current : null} />
      <EditProfileSheet visible={current?.kind === 'profile'} />
      <ContactSheet person={current?.kind === 'contact' ? current.person : null} />
      <KeepAccountSheet visible={current?.kind === 'keep'} />
    </SheetsContext.Provider>
  );
}
