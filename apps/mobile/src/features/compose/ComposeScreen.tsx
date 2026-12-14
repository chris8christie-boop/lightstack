/**
 * Create (the prototype's #shPost): the system photo picker opens first, for up to 10 photos in the
 * order chosen. Each is prepared on the device; files that can't be used are left out with a plain
 * reason. Then the strip of previews with remove buttons and an add tile, the caption with your
 * avatar, the rows, the fine print, and Share, which uploads with progress and publishes.
 */
import { cameraLine, MAX_PHOTOS, postMessages, prepareFailedRefusal } from '@lightstack/core';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useMySeries } from '@/api/people';
import { Avatar } from '@/components/Avatar';
import { useFeedback } from '@/components/feedback';
import { Icon, Seal } from '@/components/icons';
import { Button, Empty, HeaderButton, MAX_FONT_SCALE, Press, Spinner, T } from '@/components/ui';
import { errorCode, errorMessage } from '@/lib/errors';
import { goBack } from '@/lib/nav';
import { useMe } from '@/lib/session';
import { useLayout, useTheme } from '@/theme/theme';
import { fontFamily } from '@/theme/tokens';

import { CAPTION_MAX } from '../post/EditInfoSheet';

import { prepareFrame, type Frame, type Picked } from './pipeline';
import { AI_HINT, PostFields, type PostInfo } from './PostFields';
import { showFeedTop } from '../feed/FeedScreen';
import { offerAfterPost } from '../join/keep';

import { cleanupDrafts, deleteDraft, paceLeft, publishPost, type Draft } from './publish';

type Note = { text: string; kind: 'mutd' | 'err' | 'flag' } | null;
type Stage = 'checking' | 'pace' | 'block' | 'work';

const FINE =
  'Sharing confirms these are your own photographs. Location and serial data are removed from the files, and your name and copyright are written into them.';

function guessType(name: string): string {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  return (
    { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif', gif: 'image/gif' }[ext] ??
    ''
  );
}

function toPicked(a: ImagePicker.ImagePickerAsset, i: number): Picked {
  const web = (a as ImagePicker.ImagePickerAsset & { file?: { name: string; type: string; size: number } }).file;
  const name = a.fileName ?? web?.name ?? `Photo ${i + 1}`;
  const type =
    a.type === 'video' || a.type === 'pairedVideo' ? 'video/mp4' : (a.mimeType ?? web?.type ?? guessType(name)) || 'image/jpeg';
  return { uri: a.uri, name, type, size: a.fileSize ?? web?.size ?? 0, width: a.width, height: a.height };
}

async function pick(room: number): Promise<Picked[] | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: true,
    selectionLimit: room,
    orderedSelection: true,
    quality: 1,
    exif: false,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  if (res.canceled) return null;
  return res.assets.map(toPicked);
}

export function ComposeScreen() {
  const { c } = useTheme();
  const { width, height, medium } = useLayout();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { toast } = useFeedback();
  const { uid, profile, isFounder, isAnonymous, email } = useMe();
  const series = useMySeries(uid).data ?? [];

  // the web opens the file chooser straight away (see below), so it starts on the work view
  const [stage, setStage] = useState<Stage>(Platform.OS === 'web' ? 'work' : 'checking');
  const [wait, setWait] = useState(0);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [block, setBlock] = useState('');
  const [caption, setCaption] = useState('');
  const [info, setInfo] = useState<PostInfo>({
    location: '',
    series: '',
    genre: profile.genres?.[0] ?? null,
    lighting: '',
    white_border: false,
    ai: false,
  });
  const draft = useRef<Draft>({ postId: null, rowsDone: false });
  /** the daily limit applies: whatever the picker returns is not used */
  const paced = useRef(false);
  const alive = useRef(true);
  const started = useRef(false);

  const aiLocked = frames.some(f => f.meta.edit);

  /** opens the picker: null when it fails */
  const choose = async (room: number) => {
    try {
      return await pick(room);
    } catch (e) {
      toast(errorMessage(e));
      return null;
    }
  };

  const addPhotos = async (first: boolean) => {
    if (busy || sharing) return;
    const room = MAX_PHOTOS - frames.length;
    if (room <= 0) {
      setNote({ text: postMessages.tooMany(0, 0), kind: 'err' });
      return;
    }
    await addChosen(await choose(room), room, first);
  };

  const addChosen = async (chosen: Picked[] | null, room: number, first: boolean) => {
    if (!alive.current || paced.current) return;
    if (!chosen || !chosen.length) {
      if (first) goBack();
      return;
    }
    setStage('work');
    setBusy(true);
    const skipped: string[] = [];
    if (chosen.length > room) skipped.push(postMessages.tooMany(chosen.length, room));
    const list = chosen.slice(0, room);
    const got: Frame[] = [];
    for (let k = 0; k < list.length; k++) {
      setNote({ text: postMessages.preparing(k + 1, list.length), kind: 'mutd' });
      let r: Awaited<ReturnType<typeof prepareFrame>>;
      try {
        r = await prepareFrame(list[k]!);
      } catch {
        r = { err: prepareFailedRefusal(list[k]!.name) };
      }
      if (!alive.current || paced.current) return;
      if ('err' in r) skipped.push(r.err);
      else {
        got.push(r.frame);
        setFrames(fs => [...fs, r.frame]);
      }
    }
    setBusy(false);
    const all = [...frames, ...got];
    if (!all.length) {
      setBlock(skipped[0] ?? postMessages.noneAdded);
      setStage('block');
      setNote(null);
      return;
    }
    const forced = all.some(f => f.meta.edit);
    if (skipped.length) setNote({ text: skipped.join(' '), kind: 'err' });
    else setNote(forced ? { text: postMessages.aiFound, kind: 'flag' } : null);
  };

  // First tidy any unfinished post and check the daily limit, then open the picker. Browsers open a file
  // chooser only straight after a tap, so on the web the picker opens at once and the check runs alongside.
  useEffect(() => {
    alive.current = true;
    if (started.current) return;
    started.current = true;
    const check = (async () => {
      try {
        await cleanupDrafts(uid);
        return await paceLeft(uid, isFounder);
      } catch {
        return 0; // the server checks again when sharing
      }
    })();
    const pace = (left: number) => {
      if (!alive.current || left <= 0) return false;
      paced.current = true;
      setWait(left);
      setStage('pace');
      setFrames([]);
      setNote(null);
      return true;
    };
    if (Platform.OS === 'web') {
      void choose(MAX_PHOTOS).then(chosen => addChosen(chosen, MAX_PHOTOS, true));
      void check.then(pace);
    } else {
      void check.then(left => {
        if (!alive.current || pace(left)) return;
        setStage('work');
        void addPhotos(true);
      });
    }
    return () => {
      alive.current = false;
    };
    // runs once when Create opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remove = (key: string) => {
    if (busy || sharing) return;
    const rest = frames.filter(f => f.key !== key);
    setFrames(rest);
    if (!rest.length) {
      setBlock(postMessages.allRemoved);
      setStage('block');
      setNote(null);
      return;
    }
    if (!rest.some(f => f.meta.edit) && note?.kind === 'flag') setNote(null);
  };

  const cancel = () => {
    const id = draft.current.postId;
    if (id && !sharing) void deleteDraft(uid, id);
    goBack();
  };

  const share = async () => {
    if (!frames.length || busy || sharing) return;
    setSharing(true);
    setNote(null);
    try {
      const { status } = await publishPost({ uid, name: profile.name, frames, caption, info, draft: draft.current, onProgress: setProgress });
      for (const k of ['feed', 'memberPosts', 'counts', 'search', 'monographs', 'mySeries', 'series', 'photographers']) void qc.invalidateQueries({ queryKey: [k] });
      draft.current = { postId: null, rowsDone: false };
      goBack();
      router.navigate('/');
      showFeedTop();
      toast(status === 'screening' ? 'Posted. It appears once the automatic check finishes.' : 'Posted');
      if (isAnonymous && !email) void offerAfterPost();
    } catch (e) {
      setProgress(null);
      if (errorCode(e) === 'one_post_a_day') {
        const left = await paceLeft(uid, isFounder).catch(() => 0);
        setNote({ text: postMessages.oneADay(left || 3_600_000), kind: 'err' });
      } else setNote({ text: errorMessage(e), kind: 'err' });
    } finally {
      if (alive.current) setSharing(false);
    }
  };

  const panel = (
    <View
      style={[
        styles.panel,
        { backgroundColor: c.bg, paddingBottom: insets.bottom },
        medium ? { maxWidth: 640, width: '100%', maxHeight: height * 0.92, borderRadius: 14, overflow: 'hidden' } : { flex: 1, paddingTop: insets.top },
      ]}
      accessibilityViewIsModal
    >
      <View style={[styles.sh, { borderBottomColor: c.sep }]}>
        <View style={styles.side}>
          <HeaderButton label="Cancel" onPress={cancel} />
        </View>
        <T size={16} weight="700" align="center" accessibilityRole="header">
          New post
        </T>
        <View style={[styles.side, { alignItems: 'flex-end' }]}>
          <HeaderButton
            label={sharing ? 'Sharing' : 'Share'}
            strong
            disabled={stage !== 'work' || !frames.length || busy || sharing}
            onPress={() => void share()}
          />
        </View>
      </View>
      {progress != null ? (
        <View style={{ height: 2, backgroundColor: c.fill }}>
          <View style={{ height: 2, width: `${Math.round(progress * 100)}%`, backgroundColor: c.tint }} />
        </View>
      ) : null}

      {stage === 'checking' ? (
        <Spinner style={{ paddingVertical: 80 }} />
      ) : stage === 'pace' ? (
        <Empty icon="clock" title="One post a day" body={postMessages.paceWait(wait)} />
      ) : stage === 'block' ? (
        <Empty icon="warning" title="Nothing to post" body={block}>
          <Button label="Choose photos" kind="pri" size="lg" onPress={() => void addPhotos(false)} />
        </Empty>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
          <Strip frames={frames} busy={busy || sharing} mat={info.white_border} width={medium ? 640 : width} height={height} onRemove={remove} onAdd={() => void addPhotos(false)} />
          {frames.length ? (
            <T size={12} tone="ink2" align="center" style={{ marginTop: 6 }}>
              {postMessages.count(frames.length, frames.filter(f => f.raw).length)}
            </T>
          ) : null}
          {note ? (
            <View style={styles.cnote} accessibilityLiveRegion="polite">
              {note.kind === 'flag' ? <Icon name="flag" size={15} color={c.ink} /> : null}
              <T size={13} align="center" style={{ color: note.kind === 'err' ? c.red : note.kind === 'mutd' ? c.ink2 : c.ink, flexShrink: 1 }}>
                {note.text}
              </T>
            </View>
          ) : null}
          <View style={[styles.capw, { borderBottomColor: c.sep }]}>
            <Avatar person={profile} size={30} />
            <TextInput
              value={caption}
              onChangeText={t => setCaption(t.slice(0, CAPTION_MAX))}
              multiline
              maxLength={CAPTION_MAX}
              placeholder="Write a caption"
              placeholderTextColor={c.ink3}
              accessibilityLabel="Caption"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[styles.caption, { color: c.ink, fontFamily }]}
            />
          </View>
          <PostFields
            value={info}
            onChange={setInfo}
            series={series}
            aiLocked={aiLocked}
            aiNote={aiLocked ? postMessages.aiLocked : AI_HINT}
          />
          <T size={12} tone="ink2" lh={17} style={{ marginTop: 14, marginHorizontal: 2 }}>
            {FINE}
          </T>
        </ScrollView>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, medium ? { backgroundColor: 'rgba(0,0,0,0.42)', alignItems: 'center', justifyContent: 'center', padding: 24 } : { backgroundColor: c.bg }]}
    >
      {panel}
    </KeyboardAvoidingView>
  );
}

function Strip({
  frames,
  busy,
  mat,
  width,
  height,
  onRemove,
  onAdd,
}: {
  frames: Frame[];
  busy: boolean;
  mat: boolean;
  width: number;
  height: number;
  onRemove: (key: string) => void;
  onAdd: () => void;
}) {
  const { c } = useTheme();
  const H = Math.min(height * 0.46, 380);
  const maxW = width * 0.82;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel="Selected photos"
      style={{ marginHorizontal: -16, marginTop: 12 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 4 }}
    >
      {frames.map((f, i) => {
        const ar = f.display.w / f.display.h;
        const pad = mat ? 12 : 0;
        const w = Math.min((H - 2 * pad) * ar, maxW) + 2 * pad;
        const line = f.meta.cam ? cameraLine(f.meta.x) : '';
        return (
          <View
            key={f.key}
            style={[
              styles.st,
              { width: w, height: H, backgroundColor: mat ? '#FFFFFF' : c.fill2, padding: pad },
              mat && { borderWidth: StyleSheet.hairlineWidth, borderColor: c.sep },
            ]}
          >
            <Image source={f.display.uri} contentFit="contain" style={{ flex: 1 }} accessibilityLabel={'Photo ' + (i + 1)} />
            <Press label={'Remove photo ' + (i + 1)} onPress={() => onRemove(f.key)} disabled={busy} style={styles.rmHit} hitSlop={8}>
              <View style={styles.rm}>
                <Icon name="close" size={14} color="#FFFFFF" />
              </View>
            </Press>
            {f.raw ? (
              <View style={[styles.badge, { left: 8, top: 8 }]} accessibilityLabel="Verified with RAW">
                <Seal size={18} />
              </View>
            ) : null}
            {f.meta.edit ? (
              <View style={[styles.badge, { right: 8, bottom: 30 }]} accessibilityLabel="AI edit markers">
                <Icon name="spark" size={18} color="#000000" />
              </View>
            ) : null}
            {line ? (
              <View style={styles.figcap} pointerEvents="none">
                <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
                  <Defs>
                    <LinearGradient id={'fc' + f.key} x1="0" y1="1" x2="0" y2="0">
                      <Stop offset="0" stopColor="#000" stopOpacity={0.6} />
                      <Stop offset="1" stopColor="#000" stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100%" height="100%" fill={`url(#fc${f.key})`} />
                </Svg>
                <T size={11} weight="500" numberOfLines={1} style={{ color: '#FFFFFF' }}>
                  {line}
                </T>
              </View>
            ) : null}
          </View>
        );
      })}
      {frames.length < MAX_PHOTOS ? (
        <Press label={busy ? 'Adding' : 'Add'} onPress={onAdd} disabled={busy} style={[styles.addt, { height: H, borderColor: c.sep }]}>
          <Icon name="plus" size={28} color={c.ink2} />
          <T size={14} weight="600" tone="ink2">
            {busy ? 'Adding' : 'Add'}
          </T>
        </Press>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  panel: {},
  sh: { flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  side: { flex: 1 },
  st: { borderRadius: 6, overflow: 'hidden' },
  rmHit: { position: 'absolute', top: 2, right: 2, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rm: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  figcap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingBottom: 7, paddingHorizontal: 10 },
  addt: { width: 120, alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 6 },
  cnote: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', justifyContent: 'center', marginTop: 8 },
  capw: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingTop: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  caption: { flex: 1, minHeight: 76, paddingVertical: 4, fontSize: 16, textAlignVertical: 'top' },
});
