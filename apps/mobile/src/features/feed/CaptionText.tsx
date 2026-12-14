/**
 * Caption and comment text with hashtags that open a search (the prototype's capHTML rules),
 * rendered as native text, never as HTML.
 */
import { captionTokens } from '@lightstack/core';
import { Fragment, useMemo, type ReactNode } from 'react';
import { type TextStyle } from 'react-native';

import { T } from '@/components/ui';
import { useTheme } from '@/theme/theme';

export function CaptionText({
  text,
  size = 14,
  lh,
  lines,
  onTag,
  lead,
  style,
}: {
  text: string;
  size?: number;
  lh?: number;
  lines?: number;
  onTag: (tag: string) => void;
  /** shown first, such as the photographer's name */
  lead?: ReactNode;
  style?: TextStyle;
}) {
  const { c } = useTheme();
  const tokens = useMemo(() => captionTokens(text), [text]);
  return (
    <T size={size} lh={lh} numberOfLines={lines} style={style}>
      {lead}
      {tokens.map((t, i) =>
        t.type === 'hashtag' ? (
          <T
            key={i}
            size={size}
            lh={lh}
            style={{ color: c.link }}
            accessibilityRole="link"
            accessibilityLabel={'Search ' + t.text}
            onPress={() => onTag(t.tag)}
            suppressHighlighting
          >
            {t.text}
          </T>
        ) : (
          <Fragment key={i}>{t.text}</Fragment>
        ),
      )}
    </T>
  );
}
