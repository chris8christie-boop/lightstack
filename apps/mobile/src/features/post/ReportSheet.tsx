/**
 * Report a post, comment or profile. Reasons follow SPEC section 11; staff review them in admin.
 * New for production: the prototype had no reporting.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePostActions, type ReportReason } from '@/api/actions';
import { Icon } from '@/components/icons';
import { Sheet } from '@/components/Sheet';
import { Field, HeaderButton, Press, T } from '@/components/ui';
import { useTheme } from '@/theme/theme';

import { useSheets, type ReportTarget } from '../sheets/context';

const REASONS: { key: ReportReason; label: string }[] = [
  { key: 'spam', label: 'Spam' },
  { key: 'nudity', label: 'Nudity' },
  { key: 'harassment', label: 'Harassment' },
  { key: 'not_their_work', label: 'Not their own work' },
  { key: 'ai_generated', label: 'Fully AI generated' },
  { key: 'unlabelled_ai', label: 'Unlabelled AI edit' },
  { key: 'illegal', label: 'Illegal content' },
  { key: 'underage', label: 'Under 16' },
  { key: 'other', label: 'Something else' },
];

const WHAT: Record<ReportTarget['type'], string> = { post: 'post', comment: 'comment', profile: 'profile' };

export function ReportSheet({ req }: { req: { target: ReportTarget; name: string } | null }) {
  const sheets = useSheets();
  if (!req) return <Sheet visible={false} onClose={() => sheets.close()}>{null}</Sheet>;
  return <ReportBody key={req.target.type + req.target.id} target={req.target} name={req.name} />;
}

function ReportBody({ target, name }: { target: ReportTarget; name: string }) {
  const { c } = useTheme();
  const sheets = useSheets();
  const { report } = usePostActions();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!reason || busy) return;
    setBusy(true);
    const ok = await report(target, reason, details);
    setBusy(false);
    if (ok) sheets.close();
  };

  return (
    <Sheet
      visible
      onClose={() => sheets.close()}
      title="Report"
      left={<HeaderButton label="Cancel" onPress={() => sheets.close()} />}
      right={<HeaderButton label="Send" strong onPress={() => void send()} disabled={!reason || busy} />}
    >
      <T size={15} weight="600" style={{ marginTop: 16, marginBottom: 4 }}>
        {'Why are you reporting this ' + WHAT[target.type] + '?'}
      </T>
      <T size={13} tone="ink2" style={{ marginBottom: 10 }}>
        {(name || 'The member') + ' is not told who reported it.'}
      </T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Reason">
        {REASONS.map(r => {
          const on = reason === r.key;
          return (
            <Press
              key={r.key}
              label={r.label}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setReason(r.key)}
              style={[styles.row, { borderBottomColor: c.sep }]}
            >
              <T size={15} style={{ flex: 1 }}>
                {r.label}
              </T>
              <View style={[styles.radio, { borderColor: on ? c.tint : c.ink3, backgroundColor: on ? c.tint : 'transparent' }]}>
                {on ? <Icon name="check" size={14} color="#FFFFFF" strokeWidth={2.6} /> : null}
              </View>
            </Press>
          );
        })}
      </View>
      <Field
        label="Details"
        hideLabel
        placeholder="Add details (optional)"
        value={details}
        onChangeText={t => setDetails(t.slice(0, 500))}
        maxLength={500}
        multiline
        containerStyle={{ marginTop: 16 }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 50, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
