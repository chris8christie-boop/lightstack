/**
 * "What do you want to see?": one row of genre chips (the prototype's .chips.one), used on the join
 * screen and in Settings under Your feed. Choosing none means All.
 */
import { GENRES } from '@lightstack/core';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip, T } from '@/components/ui';

export const SEE_LABEL = 'What do you want to see?';
export const SEE_HELP = 'Optional. The Everyone tab shows these. Only you see what you pick.';

export function GenreChips({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const toggle = (g: string) => onChange(value.includes(g) ? value.filter(x => x !== g) : [...value, g]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} role="group" aria-label={SEE_LABEL}>
      {GENRES.map(g => (
        <Chip key={g} label={g} on={value.includes(g)} onPress={() => toggle(g)} />
      ))}
    </ScrollView>
  );
}

/** The labelled field (.fld): the question, the help line, then the chips. */
export function SeeField({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  return (
    <View style={styles.fld}>
      <T size={13} weight="600" tone="ink2" style={{ paddingLeft: 2 }}>
        {SEE_LABEL}
      </T>
      <T size={13} tone="ink2" style={{ paddingLeft: 2 }}>
        {SEE_HELP}
      </T>
      <GenreChips value={value} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingBottom: 2, paddingTop: 2 },
  fld: { gap: 6, marginBottom: 14 },
});
