/**
 * Edit info (the prototype's #shEdit): Cancel, "Edit info" and Done, with the composer's rows.
 * The AI label can't be turned off when it came from the files; the server keeps it on either way.
 */
import { hashtags } from '@lightstack/core';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useMySeries } from '@/api/people';
import { patchPost, usePost, type FeedPost } from '@/api/posts';
import { useFeedback } from '@/components/feedback';
import { Sheet } from '@/components/Sheet';
import { HeaderButton, MAX_FONT_SCALE } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { photoUrl, supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';
import { fontFamily } from '@/theme/tokens';

import { AI_HINT, PostFields, type PostInfo } from '../compose/PostFields';
import { useSheets } from '../sheets/context';

export const CAPTION_MAX = 2200;

export function EditInfoSheet({ postId }: { postId: string | null }) {
  const { uid } = useSession();
  const { data: post } = usePost(postId ?? undefined, uid ?? '');
  const visible = !!postId && !!post && post.author_id === uid;
  return visible ? <EditInfo key={post.id} post={post} /> : null;
}

function EditInfo({ post }: { post: FeedPost }) {
  const { c } = useTheme();
  const qc = useQueryClient();
  const sheets = useSheets();
  const { toast } = useFeedback();
  const { uid } = useSession();
  const series = useMySeries(uid ?? '').data ?? [];
  const fromFile = post.ai_label === 'file';
  const [caption, setCaption] = useState(post.caption);
  const [info, setInfo] = useState<PostInfo>({
    location: post.location,
    series: post.series,
    genre: post.genre,
    lighting: post.lighting,
    white_border: post.white_border,
    ai: post.ai_label !== 'none',
  });
  const [busy, setBusy] = useState(false);
  const first = post.photos[0];

  const done = async () => {
    if (busy) return;
    setBusy(true);
    const change = {
      caption: caption.trim().slice(0, CAPTION_MAX),
      location: info.location.trim().slice(0, 60),
      series: info.series.trim().slice(0, 50),
      genre: info.genre,
      lighting: info.lighting.trim().slice(0, 300),
      white_border: info.white_border,
      ai_label: fromFile ? 'file' : info.ai ? 'self' : 'none',
    };
    const { error } = await supabase.from('posts').update(change).eq('id', post.id);
    setBusy(false);
    if (error) {
      toast(errorMessage(error));
      return;
    }
    patchPost(qc, post.id, { ...change, tags: hashtags(change.caption) });
    for (const k of ['monographs', 'series', 'search', 'mySeries']) void qc.invalidateQueries({ queryKey: [k] });
    sheets.close();
    toast('Post updated');
  };

  return (
    <Sheet
      visible
      onClose={() => sheets.close()}
      title="Edit info"
      left={<HeaderButton label="Cancel" onPress={() => sheets.close()} />}
      right={<HeaderButton label="Done" strong onPress={() => void done()} disabled={busy} />}
    >
      <View style={[styles.capw, { borderBottomColor: c.sep }]}>
        {first ? (
          <Image
            source={{ uri: photoUrl(first.thumb_path ?? first.display_path) }}
            style={[styles.eth, { backgroundColor: c.fill2 }]}
            contentFit="cover"
            accessible={false}
          />
        ) : null}
        <TextInput
          value={caption}
          onChangeText={t => setCaption(t.slice(0, CAPTION_MAX))}
          multiline
          maxLength={CAPTION_MAX}
          placeholder="Write a caption"
          placeholderTextColor={c.ink3}
          accessibilityLabel="Caption"
          autoFocus
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[styles.caption, { color: c.ink, fontFamily }]}
        />
      </View>
      <PostFields
        value={info}
        onChange={setInfo}
        series={series}
        aiLocked={fromFile}
        aiNote={fromFile ? 'These photos show signs of AI editing, so the label has to stay on.' : AI_HINT}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  capw: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingTop: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  eth: { width: 52, height: 52, borderRadius: 4 },
  caption: { flex: 1, minHeight: 76, paddingVertical: 6, fontSize: 16, textAlignVertical: 'top' },
});
