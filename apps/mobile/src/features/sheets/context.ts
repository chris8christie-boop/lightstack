/**
 * The sheets a screen can open: About this photo, comments, Edit info, Report, Edit profile, Contact
 * and Keep your account.
 * Each screen that opens them sits inside a SheetHost, so the sheet shows above that screen.
 */
import { createContext, useContext } from 'react';

export type ReportTarget = { type: 'post' | 'comment' | 'profile'; id: string };

/** What the Contact sheet shows: the website and, when open to commissions, the enquiries email. */
export type ContactPerson = { name: string; website: string; commissions: boolean; contact_email: string };

export type SheetRequest =
  | { kind: 'menu'; postId: string; photo: number; inView?: boolean; onLeave?: () => void }
  | { kind: 'comments'; postId: string }
  | { kind: 'edit'; postId: string }
  | { kind: 'report'; target: ReportTarget; name: string }
  | { kind: 'profile' }
  | { kind: 'contact'; person: ContactPerson }
  | { kind: 'keep' };

export type Sheets = {
  open: (s: SheetRequest) => void;
  /** close the open sheet; `then` runs once it has gone */
  close: (then?: () => void) => void;
  current: SheetRequest | null;
};

export const SheetsContext = createContext<Sheets | null>(null);

export function useSheets(): Sheets {
  const v = useContext(SheetsContext);
  if (!v) throw new Error('useSheets needs a SheetHost');
  return v;
}
