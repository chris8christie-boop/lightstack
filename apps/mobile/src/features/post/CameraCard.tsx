/**
 * Camera details the way the iOS Photos info panel shows them (the prototype's camCard),
 * and the trust lines that go with a photo.
 */
import { cameraParts, cameraValues, checkLine } from '@lightstack/core';
import { StyleSheet, View } from 'react-native';

import type { FeedPhoto, FeedPost } from '@/api/posts';
import { Seal } from '@/components/icons';
import { T } from '@/components/ui';
import { useTheme } from '@/theme/theme';

export const isRawVerified = (f: FeedPhoto | undefined) => f?.verification === 'raw';
export const hasCredentials = (f: FeedPhoto | undefined) => f?.verification === 'content_credentials';

/** The seal in the header: any photo matched to its RAW file, or carrying Content Credentials. */
export function postSeal(p: FeedPost): 'raw' | 'cr' | null {
  if (p.photos.some(isRawVerified)) return 'raw';
  if (p.photos.some(hasCredentials)) return 'cr';
  return null;
}

/** "Camera data found in the file. No AI markers found." */
export function trustLine(p: FeedPost, f: FeedPhoto): string {
  const x = f.camera ?? {};
  return checkLine({
    raw: isRawVerified(f),
    rawScore: f.raw_score ?? 0,
    cr: hasCredentials(f),
    hasCamera: !!x.cam,
    ai: p.ai_label !== 'none',
    aiFromFile: p.ai_label === 'file',
  });
}

/** The AI part on its own, for when the RAW callout already explains the verification. */
export function aiLine(p: FeedPost): string {
  return p.ai_label === 'file'
    ? 'AI edit markers found in the files.'
    : p.ai_label === 'self'
      ? 'AI edits declared by the photographer.'
      : 'No AI markers found.';
}

/** Who signed the Content Credentials, when the server recorded it. */
export function signer(f: FeedPhoto): string {
  const c = f.credentials as { signer?: unknown; issuer?: unknown } | null;
  const s = c && (typeof c.signer === 'string' ? c.signer : typeof c.issuer === 'string' ? c.issuer : '');
  return s ? String(s).slice(0, 80) : '';
}

/** The orange callout for a verified photo. */
export function VerifiedCallout({ photo }: { photo: FeedPhoto }) {
  const { c } = useTheme();
  if (isRawVerified(photo)) {
    return (
      <View style={[styles.ovf, { backgroundColor: c.brandSoft }]}>
        <Seal size={22} />
        <T size={13} tone="ink2" lh={18} style={{ flex: 1 }}>
          <T size={13} weight="600">
            {'Verified with RAW\n'}
          </T>
          {'Matched to its RAW file on the photographer’s device at ' + (photo.raw_score ?? 0).toFixed(2) + '. The RAW file was never uploaded.'}
        </T>
      </View>
    );
  }
  if (hasCredentials(photo)) {
    const who = signer(photo);
    return (
      <View style={[styles.ovf, { backgroundColor: c.brandSoft }]}>
        <Seal size={22} />
        <T size={13} tone="ink2" lh={18} style={{ flex: 1 }}>
          <T size={13} weight="600">
            {'Content Credentials\n'}
          </T>
          {who ? 'Signed by ' + who + '.' : 'Content Credentials found in the file.'}
        </T>
      </View>
    );
  }
  return null;
}

export function CameraCard({ photo }: { photo: FeedPhoto }) {
  const { c } = useTheme();
  const x = photo.camera ?? {};
  const e = cameraParts(x);
  const v = cameraValues(x);
  const raw = isRawVerified(photo);
  const badge = (
    <View style={[styles.fmt, { backgroundColor: raw ? c.brand : c.fill }]}>
      <T size={10} weight="700" style={{ color: raw ? '#FFFFFF' : c.ink2, letterSpacing: 0.4 }}>
        {raw ? 'RAW' : 'JPEG'}
      </T>
    </View>
  );
  const box = [styles.cam, { backgroundColor: c.bg2, borderColor: c.sep }];
  if (!e.cam && !v.length) {
    return (
      <View style={box}>
        <View style={styles.camH}>
          <T size={14} weight="500" tone="ink2">
            No camera data
          </T>
          {badge}
        </View>
      </View>
    );
  }
  return (
    <View style={box} accessible accessibilityLabel={[e.cam || 'Camera', raw ? 'RAW' : 'JPEG', e.lens, e.date, ...v].filter(Boolean).join(', ')}>
      <View style={styles.camH}>
        <T size={14} weight="600" style={{ flexShrink: 1 }}>
          {e.cam || 'Camera'}
        </T>
        {badge}
      </View>
      {e.lens || e.date ? (
        <View style={styles.camB}>
          {e.lens ? (
            <T size={13} tone="ink2" lh={19}>
              {e.lens}
            </T>
          ) : null}
          {e.date ? (
            <T size={13} tone="ink2" lh={19}>
              {e.date}
            </T>
          ) : null}
        </View>
      ) : null}
      {v.length ? (
        <View style={[styles.camV, { borderTopColor: c.sep }]}>
          {v.map((t, i) => (
            <View key={t + i} style={[styles.camVi, i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.sep }]}>
              <T size={12} tone="ink2" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                {t}
              </T>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ovf: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 12, marginBottom: 12 },
  cam: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  camH: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 11,
    paddingHorizontal: 13,
    paddingBottom: 9,
  },
  camB: { paddingHorizontal: 13, paddingBottom: 11, marginTop: -3 },
  camV: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  camVi: { flex: 1, paddingVertical: 9, paddingHorizontal: 4, alignItems: 'center' },
  fmt: { height: 19, paddingHorizontal: 6, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
});
