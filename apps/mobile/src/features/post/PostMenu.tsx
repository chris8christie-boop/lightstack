/**
 * The three dots menu, headed "About this photo" (the prototype's optsHTML): who, which photo and when,
 * the verification callout, the camera card, lighting notes, the checks line and the monograph link,
 * then the rows that apply to whoever is looking.
 */
import { fullDate } from '@lightstack/core';
import { StyleSheet, View } from 'react-native';

import { usePostActions } from '@/api/actions';
import { useMonographOf } from '@/api/monographs';
import { useFollowing, useFounders } from '@/api/people';
import { usePost } from '@/api/posts';
import { Icon, type IconName } from '@/components/icons';
import { Sheet } from '@/components/Sheet';
import { Press, T } from '@/components/ui';
import { openMonograph, openPost, openProfile } from '@/lib/nav';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/theme';
import { track } from '@/theme/tokens';

import { useSheets, type SheetRequest } from '../sheets/context';

import { aiLine, CameraCard, isRawVerified, trustLine, VerifiedCallout } from './CameraCard';

type MenuRequest = Extract<SheetRequest, { kind: 'menu' }>;
type Row = { key: string; icon: IconName; label: string; danger?: boolean; run: () => void };

export function PostMenu({ req }: { req: MenuRequest | null }) {
  const { c } = useTheme();
  const sheets = useSheets();
  const { uid, canPick, isStaff, profile } = useSession();
  const { data: post } = usePost(req?.postId, uid ?? '');
  const following = useFollowing(uid).data ?? [];
  const founders = useFounders().data;
  const mono = useMonographOf(post);
  const act = usePostActions();

  const visible = !!req && !!post;
  const close = (then?: () => void) => sheets.close(then);

  let body = null;
  if (req && post) {
    const n = post.photos.length;
    const i = Math.max(0, Math.min(n - 1, req.photo));
    const f = post.photos[i];
    const mine = post.author_id === uid;
    const on = following.includes(post.author_id);
    const author = { id: post.author_id, name: post.author.name };
    const sub = [post.author.name || 'Member', n > 1 ? 'Photo ' + (i + 1) + ' of ' + n : '', fullDate(Date.parse(post.created_at))]
      .filter(Boolean)
      .join(' · ');

    const rows: Row[] = [];
    if (!req.inView) rows.push({ key: 'view', icon: 'zoom', label: 'View full size', run: () => close(() => openPost(post.id, i)) });
    if (mine) rows.push({ key: 'edit', icon: 'edit', label: 'Edit', run: () => sheets.open({ kind: 'edit', postId: post.id }) });
    if (canPick)
      rows.push({
        key: 'pick',
        icon: 'star',
        label: post.picked ? 'Remove from Picks' : 'Add to Picks',
        run: () => close(() => void act.pick(post.id)),
      });
    if (!mine)
      rows.push({
        key: 'follow',
        icon: on ? 'rmp' : 'addp',
        label: on ? 'Unfollow' : 'Follow',
        run: () => close(() => void act.follow(author)),
      });
    if (!mine)
      rows.push({
        key: 'prof',
        icon: 'person',
        label: 'View profile',
        run: () => close(() => openProfile(post.author.handle, profile?.handle)),
      });
    if (!mine)
      rows.push({
        key: 'report',
        icon: 'flag',
        label: 'Report',
        run: () => sheets.open({ kind: 'report', target: { type: 'post', id: post.id }, name: post.author.name }),
      });
    if (!mine && !founders?.has(post.author_id))
      rows.push({ key: 'block', icon: 'block', label: 'Block', run: () => close(() => void act.block(author, req.onLeave)) });
    if (mine || isStaff)
      rows.push({ key: 'del', icon: 'trash', label: 'Delete', danger: true, run: () => close(() => void act.remove(post.id, req.onLeave)) });

    body = (
      <View style={{ paddingTop: 16 }}>
        <T size={20} weight="700" style={styles.oh} accessibilityRole="header">
          About this photo
        </T>
        <T size={14} tone="ink2" style={styles.osub}>
          {sub}
        </T>
        {f ? <VerifiedCallout photo={f} /> : null}
        {f ? <CameraCard photo={f} /> : null}
        {post.lighting ? (
          <T size={14} style={styles.lit}>
            <T size={14} weight="600">
              {'Lighting '}
            </T>
            {post.lighting}
          </T>
        ) : null}
        {f ? (
          <T size={13} tone="ink2" style={styles.vchk}>
            {isRawVerified(f) ? aiLine(post) : trustLine(post, f)}
          </T>
        ) : null}
        {mono ? (
          <Press
            label={'Read the monograph ' + mono.title}
            accessibilityRole="link"
            onPress={() => close(() => openMonograph(mono.author_id, mono.series_key))}
            style={styles.lnk}
          >
            <T size={14} tone="link">
              {'Read the monograph ' + mono.title}
            </T>
            <Icon name="chev" size={11} color={c.link} />
          </Press>
        ) : null}
        <View style={styles.olist}>
          {rows.map(r => (
            <Press
              key={r.key}
              label={r.label}
              onPress={r.run}
              style={[styles.orow, { backgroundColor: c.fill }]}
              hoverStyle={{ backgroundColor: c.fillh }}
            >
              <Icon name={r.icon} size={22} color={r.danger ? c.red : c.ink} />
              <T size={16} style={{ color: r.danger ? c.red : c.ink }}>
                {r.label}
              </T>
            </Press>
          ))}
        </View>
      </View>
    );
  }

  return (
    <Sheet visible={visible} onClose={() => close()} handle maxWidth={440} a11yLabel="About this photo">
      {body}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  oh: { letterSpacing: track(20, -0.02), marginTop: 0, marginHorizontal: 2, marginBottom: 2 },
  osub: { marginHorizontal: 2, marginBottom: 14 },
  lit: { marginTop: 10, marginHorizontal: 2 },
  vchk: { marginTop: 8, marginHorizontal: 2 },
  lnk: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 10, marginHorizontal: 2, minHeight: 44, alignSelf: 'flex-start' },
  olist: { gap: 8, marginTop: 18, marginBottom: 4 },
  orow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 54, paddingHorizontal: 18, borderRadius: 16 },
});
