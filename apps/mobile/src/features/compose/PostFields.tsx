/**
 * The rows shared by Create and Edit info (the prototype's .rows): Location, Series (with your existing
 * series suggested), Genre, Lighting, White border and the AI label, which stays on when the files say so.
 */
import { GENRES } from '@lightstack/core';
import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Chip, MAX_FONT_SCALE, Press, Switch, T } from '@/components/ui';
import { useTheme } from '@/theme/theme';
import { fontFamily } from '@/theme/tokens';

export type PostInfo = {
  location: string;
  series: string;
  genre: string | null;
  lighting: string;
  white_border: boolean;
  ai: boolean;
};

export const AI_HINT = 'Turn this on if you used AI to change the photo, like swapping the sky.';

export function PostFields({
  value,
  onChange,
  series,
  aiLocked,
  aiNote,
}: {
  value: PostInfo;
  onChange: (v: PostInfo) => void;
  /** your earlier series, suggested while typing */
  series: string[];
  aiLocked: boolean;
  /** the line under the rows; defaults to the AI hint */
  aiNote?: string;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState<'genre' | 'series' | null>(null);
  const set = (k: keyof PostInfo, v: PostInfo[keyof PostInfo]) => onChange({ ...value, [k]: v });
  const q = value.series.trim().toLowerCase();
  const sugg = series.filter(s => s.toLowerCase() !== q && (!q || s.toLowerCase().includes(q))).slice(0, 8);

  const input = (k: 'location' | 'series' | 'lighting', label: string, placeholder: string, max: number) => (
    <TextInput
      value={value[k]}
      onChangeText={t => set(k, t.slice(0, max))}
      maxLength={max}
      placeholder={placeholder}
      placeholderTextColor={c.ink3}
      accessibilityLabel={label}
      autoComplete="off"
      autoCorrect={k !== 'series'}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      onFocus={() => setOpen(k === 'series' ? 'series' : null)}
      onBlur={() => setTimeout(() => setOpen(o => (o === 'series' && k === 'series' ? null : o)), 150)}
      style={[styles.input, { color: c.ink2, fontFamily }]}
    />
  );

  return (
    <View>
      <Row icon="location" label="Location">
        {input('location', 'Location', 'Add location', 60)}
      </Row>
      <Row icon="series" label="Series">
        {input('series', 'Series', 'None', 50)}
      </Row>
      {open === 'series' && sugg.length ? (
        <View style={[styles.opts, { borderBottomColor: c.sep }]}>
          {sugg.map(s => (
            <Chip key={s} label={s} onPress={() => onChange({ ...value, series: s })} />
          ))}
        </View>
      ) : null}
      <Press
        label={'Genre, ' + (value.genre ?? 'None')}
        accessibilityState={{ expanded: open === 'genre' }}
        onPress={() => setOpen(o => (o === 'genre' ? null : 'genre'))}
        style={[styles.row, { borderBottomColor: c.sep }]}
      >
        <Icon name="genre" size={22} />
        <T size={15}>Genre</T>
        <T size={15} tone="ink2" align="right" style={{ flex: 1 }} numberOfLines={1}>
          {value.genre ?? 'None'}
        </T>
        <Icon name="chev" size={14} color={c.ink3} />
      </Press>
      {open === 'genre' ? (
        <View style={[styles.opts, { borderBottomColor: c.sep }]} accessibilityRole="radiogroup" accessibilityLabel="Genre">
          {['None', ...GENRES].map(g => {
            const on = (value.genre ?? 'None') === g;
            return (
              <Chip
                key={g}
                label={g}
                on={on}
                onPress={() => {
                  onChange({ ...value, genre: g === 'None' ? null : g });
                  setOpen(null);
                }}
              />
            );
          })}
        </View>
      ) : null}
      <Row icon="lighting" label="Lighting">
        {input('lighting', 'Lighting', 'Add notes', 300)}
      </Row>
      <Row icon="border" label="White border">
        <View style={{ flex: 1 }} />
        <Switch value={value.white_border} onValueChange={v => set('white_border', v)} label="White border" />
      </Row>
      <Row icon="spark" label="AI label">
        <View style={{ flex: 1 }} />
        <Switch value={value.ai || aiLocked} onValueChange={v => set('ai', v)} label="AI label" disabled={aiLocked} />
      </Row>
      <T size={12} tone="ink2" lh={17} style={styles.gf}>
        {aiNote ?? AI_HINT}
      </T>
    </View>
  );
}

function Row({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: c.sep }]}>
      <Icon name={icon} size={22} />
      <T size={15} accessibilityElementsHidden importantForAccessibility="no">
        {label}
      </T>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // iPhone Safari zooms the page into any text box under 16 pt
  input: { flex: 1, minHeight: 44, fontSize: Platform.OS === 'web' ? 16 : 15, textAlign: 'right', paddingVertical: 0 },
  opts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  gf: { marginTop: 8, marginHorizontal: 2 },
});
