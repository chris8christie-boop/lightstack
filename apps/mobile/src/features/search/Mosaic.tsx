/**
 * The search mosaic (the prototype's .mos): three square columns with a tall tile on the right at
 * the third post of every ten and on the left at the sixth, only where enough posts follow to fill
 * around them, so the grid never has holes. Ten posts always fill four rows, so the grid is built
 * from blocks of ten that a list can recycle.
 */
import { mosaicTile } from '@lightstack/core';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { FeedPost } from '@/api/posts';
import { MultiIcon } from '@/components/icons';
import { Press } from '@/components/ui';
import { altText } from '@/features/feed/Carousel';
import { photoUrl } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';

export const BLOCK = 10;

export type Cell = { row: number; col: number; span: 1 | 2 };

/** Places up to ten tiles the way the CSS grid does with grid-auto-flow: row dense. */
export function packBlock(count: number): { cells: Cell[]; rows: number } {
  const taken = new Set<string>();
  const free = (r: number, c: number) => !taken.has(r + ':' + c);
  const cells: Cell[] = [];
  let rows = 0;
  for (let j = 0; j < count; j++) {
    const tall = mosaicTile(j, count);
    if (tall) {
      const col = tall === 'tall-right' ? 2 : 0;
      let r = 0;
      while (!(free(r, col) && free(r + 1, col))) r++;
      taken.add(r + ':' + col).add(r + 1 + ':' + col);
      cells.push({ row: r, col, span: 2 });
      rows = Math.max(rows, r + 2);
    } else {
      let r = 0;
      let c = 0;
      while (!free(r, c)) {
        c++;
        if (c === 3) {
          c = 0;
          r++;
        }
      }
      taken.add(r + ':' + c);
      cells.push({ row: r, col: c, span: 1 });
      rows = Math.max(rows, r + 1);
    }
  }
  return { cells, rows };
}

export function blocksOf<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += BLOCK) out.push(items.slice(i, i + BLOCK));
  return out;
}

/** One block of the mosaic. `width` is the grid's width; `gap` is 2 on phones and 4 from 700 pt. */
export const MosaicBlock = memo(function MosaicBlock({
  posts,
  width,
  gap,
  radius,
  onOpen,
}: {
  posts: FeedPost[];
  width: number;
  gap: number;
  radius: number;
  onOpen: (p: FeedPost) => void;
}) {
  const { cells, rows } = packBlock(posts.length);
  const cell = (width - 2 * gap) / 3;
  return (
    <View style={{ width, height: rows * cell + (rows - 1) * gap }}>
      {posts.map((p, i) => {
        const at = cells[i]!;
        return (
          <MosaicTile
            key={p.id}
            post={p}
            radius={radius}
            onOpen={onOpen}
            style={{
              left: at.col * (cell + gap),
              top: at.row * (cell + gap),
              width: cell,
              height: at.span * cell + (at.span - 1) * gap,
            }}
          />
        );
      })}
    </View>
  );
});

function MosaicTile({
  post,
  radius,
  onOpen,
  style,
}: {
  post: FeedPost;
  radius: number;
  onOpen: (p: FeedPost) => void;
  style: { left: number; top: number; width: number; height: number };
}) {
  const { c } = useTheme();
  const f = post.photos[0];
  const n = post.photos.length;
  return (
    <Press
      label={altText(post) + (n > 1 ? ', ' + n + ' photos' : '')}
      onPress={() => onOpen(post)}
      style={[styles.tile, style, { backgroundColor: c.fill2, borderRadius: radius }]}
      hoverStyle={{ opacity: 0.9 }}
    >
      {f ? (
        <Image
          source={photoUrl(f.thumb_path ?? f.display_path)}
          placeholder={f.blurhash ? { blurhash: f.blurhash } : undefined}
          contentFit="cover"
          transition={200}
          recyclingKey={post.id}
          style={StyleSheet.absoluteFill}
          accessible={false}
        />
      ) : null}
      {n > 1 ? (
        <View style={styles.multi} pointerEvents="none">
          <MultiIcon size={20} />
        </View>
      ) : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  tile: { position: 'absolute', overflow: 'hidden' },
  multi: { position: 'absolute', top: 8, right: 8 },
});
