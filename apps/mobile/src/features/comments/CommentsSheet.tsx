/**
 * Comments (the prototype's #shCom): the caption at the top, then the comments, each with the avatar,
 * name and short time on one line and the text below, then Delete or Report. The input sits at the bottom.
 */
import { ago } from '@lightstack/core';
import { useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputKeyPressEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COMMENT_MAX, useCommentActions, useComments, type CommentRow } from '@/api/comments';
import { usePost, type Author } from '@/api/posts';
import { Avatar } from '@/components/Avatar';
import { useFeedback } from '@/components/feedback';
import { Sheet } from '@/components/Sheet';
import { IconButton, MAX_FONT_SCALE, Press, Spinner, T } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { openProfile, searchTag } from '@/lib/nav';
import { useSession } from '@/lib/session';
import { useLayout, useTheme } from '@/theme/theme';
import { fontFamily, MEDIUM, track } from '@/theme/tokens';

import { CaptionText } from '../feed/CaptionText';
import { useSheets } from '../sheets/context';

export function CommentsSheet({ postId }: { postId: string | null }) {
  const sheets = useSheets();
  return (
    <Sheet visible={!!postId} onClose={() => sheets.close()} bare handle height={0.8} a11yLabel="Comments">
      {postId ? <CommentsBody postId={postId} /> : null}
    </Sheet>
  );
}

function CommentsBody({ postId }: { postId: string }) {
  const { c } = useTheme();
  const { width } = useLayout();
  const insets = useSafeAreaInsets();
  const sheets = useSheets();
  const { toast } = useFeedback();
  const { uid, profile, isStaff } = useSession();
  const { data: post } = usePost(postId, uid ?? '');
  const list = useComments(postId);
  const me: Author = { id: uid ?? '', handle: profile?.handle ?? '', name: profile?.name ?? '', avatar_path: profile?.avatar_path ?? null };
  const { add, remove } = useCommentActions(postId, me);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [inputH, setInputH] = useState(40);
  const field = useRef<TextInputInstance>(null);
  const listRef = useRef<FlatList<CommentRow>>(null);

  const postMine = post?.author_id === uid;
  const go = (then: () => void) => sheets.close(then);
  const tag = (t: string) => go(() => searchTag(t));
  const prof = (handle: string) => go(() => openProfile(handle, profile?.handle));

  const submit = async () => {
    const body = text.trim();
    if (!body) {
      field.current?.focus();
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      setText('');
      setInputH(40);
      await add(body);
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    } catch (e) {
      setText(body);
      toast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // Enter posts on keyboards; Shift and Enter adds a new line
  const onKey = (e: TextInputKeyPressEvent) => {
    if (Platform.OS !== 'web') return;
    const ev = e.nativeEvent as TextInputKeyPressEvent['nativeEvent'] & { shiftKey?: boolean; isComposing?: boolean };
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
      (e as unknown as { preventDefault?: () => void }).preventDefault?.();
      void submit();
    }
  };

  const del = async (cm: CommentRow) => {
    try {
      await remove(cm, postMine);
    } catch (e) {
      toast(errorMessage(e));
    }
  };

  const header = post?.caption ? (
    <View style={[styles.cm, styles.cap0, { borderBottomColor: c.sep }]}>
      <Avatar person={post.author} size={32} />
      <View style={styles.cmBody}>
        <Head author={post.author} at={post.created_at} onName={() => prof(post.author.handle)} />
        <CaptionText text={post.caption} size={15} lh={21} onTag={tag} style={{ marginTop: 1 }} />
      </View>
    </View>
  ) : undefined;

  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.ch, { borderBottomColor: c.sep }]}>
        <View style={{ width: 44 }} />
        <T size={15} weight="700" align="center" style={{ flex: 1 }} accessibilityRole="header">
          Comments
        </T>
        <IconButton icon="close" label="Close comments" onPress={() => sheets.close()} iconSize={22} />
      </View>
      {list.isPending ? (
        <Spinner style={{ flex: 1, paddingVertical: 60 }} />
      ) : (
        <FlatList
          ref={listRef}
          data={list.data ?? []}
          keyExtractor={x => x.id}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: 6, paddingHorizontal: 16, paddingBottom: 10 }}
          ListEmptyComponent={
            <View style={styles.cempty}>
              <T size={22} weight="800" style={{ letterSpacing: track(22, -0.02) }}>
                No comments yet
              </T>
              <T size={14} tone="ink2">
                Start the conversation.
              </T>
            </View>
          }
          renderItem={({ item }) => (
            <CommentItem
              item={item}
              canDelete={item.author_id === uid || isStaff || postMine}
              mine={item.author_id === uid}
              onTag={tag}
              onName={() => prof(item.author.handle)}
              onDelete={() => void del(item)}
              onReport={() => sheets.open({ kind: 'report', target: { type: 'comment', id: item.id }, name: item.author.name })}
            />
          )}
        />
      )}
      <View
        style={[
          styles.cform,
          { borderTopColor: c.sep, backgroundColor: c.elev, paddingBottom: 10 + (width >= MEDIUM ? 0 : insets.bottom) },
        ]}
      >
        <Avatar person={me} size={32} style={{ marginBottom: 4 }} />
        <TextInput
          ref={field}
          value={text}
          onChangeText={t => setText(t.slice(0, COMMENT_MAX))}
          multiline
          maxLength={COMMENT_MAX}
          placeholder={postMine ? 'Add a comment' : 'Add a comment for ' + (post?.author.name || 'this post')}
          placeholderTextColor={c.ink3}
          accessibilityLabel="Add a comment"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          onKeyPress={onKey}
          // on the web the measured height already includes the padding (adding it again grows the box forever)
          onContentSizeChange={e =>
            setInputH(Math.min(120, Math.max(40, Math.ceil(e.nativeEvent.contentSize.height) + (Platform.OS === 'web' ? 0 : 18))))
          }
          style={[
            styles.input,
            { height: inputH, borderColor: c.sep, backgroundColor: c.bg2, color: c.ink, fontFamily },
          ]}
        />
        <Press label="Post" onPress={() => void submit()} disabled={!text.trim() || busy} style={styles.cpost}>
          <T size={15} weight="700" tone="tint" style={{ opacity: !text.trim() || busy ? 0.4 : 1 }}>
            Post
          </T>
        </Press>
      </View>
    </View>
  );
}

/** One comment: avatar, name and short time, the text, then Delete or Report. */
export function CommentItem({
  item,
  canDelete,
  mine,
  onTag,
  onName,
  onDelete,
  onReport,
}: {
  item: CommentRow;
  canDelete: boolean;
  mine: boolean;
  onTag: (tag: string) => void;
  onName: () => void;
  onDelete: () => void;
  onReport: () => void;
}) {
  return (
    <View style={[styles.cm, item.pending && { opacity: 0.6 }]}>
      <Avatar person={item.author} size={32} />
      <View style={styles.cmBody}>
        <Head author={item.author} at={item.created_at} onName={onName} />
        <CaptionText text={item.body} size={15} lh={21} onTag={onTag} style={{ marginTop: 1 }} />
        {!item.pending ? (
          <View style={styles.cacts}>
            {canDelete ? (
              <Press label="Delete" onPress={onDelete} hitSlop={12} style={styles.cdel}>
                <T size={12} weight="600" tone="ink2">
                  Delete
                </T>
              </Press>
            ) : null}
            {!mine ? (
              <Press label="Report" onPress={onReport} hitSlop={12} style={styles.cdel}>
                <T size={12} weight="600" tone="ink2">
                  Report
                </T>
              </Press>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function Head({ author, at, onName }: { author: Author; at: string; onName: () => void }) {
  return (
    <View style={styles.ch1}>
      <Press label={author.name || 'Member'} accessibilityRole="link" onPress={onName} hitSlop={8}>
        <T size={13} weight="600">
          {author.name || 'Member'}
        </T>
      </Press>
      <T size={13} tone="ink2">
        {ago(Date.parse(at))}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  ch: { height: 44, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  cm: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 9 },
  cmBody: { flex: 1, minWidth: 0 },
  cap0: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 14, marginBottom: 4 },
  ch1: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  cacts: { flexDirection: 'row', gap: 16, marginTop: 5 },
  cdel: { minHeight: 20, justifyContent: 'center' },
  cempty: { alignItems: 'center', gap: 4, paddingVertical: 56 },
  cform: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingTop: 10,
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 9,
    paddingBottom: 9,
    paddingHorizontal: 14,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  cpost: { height: 40, paddingHorizontal: 4, justifyContent: 'center', minWidth: 44, alignItems: 'center' },
});
