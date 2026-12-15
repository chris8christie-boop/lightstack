/**
 * Contact (the prototype's openContact), from Contact on another photographer's profile: the website,
 * and the enquiries email with a copy button when they are open to commissions. There is no messaging.
 */
import * as Clipboard from 'expo-clipboard';
import { Linking, StyleSheet, View } from 'react-native';

import { useFeedback } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Sheet } from '@/components/Sheet';
import { Press, T } from '@/components/ui';
import { useTheme } from '@/theme/theme';
import { track } from '@/theme/tokens';

import { useSheets, type ContactPerson } from '../sheets/context';

/** The website when it is a safe https address, and the email only for photographers open to commissions. */
export function contactInfo(m: ContactPerson): { web: string; mail: string } {
  const web = /^https:\/\/[^\s"'<>]+$/i.test(m.website) ? m.website : '';
  return { web, mail: m.commissions ? m.contact_email.trim().slice(0, 100) : '' };
}

export const shortWeb = (web: string) => web.replace(/^https:\/\/(www\.)?/i, '').replace(/\/$/, '');

export function ContactSheet({ person }: { person: ContactPerson | null }) {
  const { c } = useTheme();
  const sheets = useSheets();
  const { toast } = useFeedback();
  const info = person ? contactInfo(person) : null;

  const copy = async (mail: string) => {
    try {
      await Clipboard.setStringAsync(mail);
      toast('Email copied');
    } catch {
      toast('Couldn’t copy here. Select the address and copy it yourself.');
    }
  };

  return (
    <Sheet visible={!!person && !!info && !!(info.web || info.mail)} onClose={() => sheets.close()} handle maxWidth={440} a11yLabel="Contact">
      {person && info ? (
        <View style={{ paddingTop: 16 }}>
          <T size={20} weight="700" style={styles.oh} accessibilityRole="header">
            Contact
          </T>
          <T size={14} tone="ink2" style={styles.osub}>
            {(person.name || 'Member') + (person.commissions ? ' · Open to commissions' : '')}
          </T>
          <View style={styles.olist}>
            {info.web ? (
              <Press
                label={shortWeb(info.web) + ', website'}
                accessibilityRole="link"
                onPress={() => void Linking.openURL(info.web)}
                style={[styles.orow, { backgroundColor: c.fill }]}
                hoverStyle={{ backgroundColor: c.fillh }}
              >
                <Icon name="globe" size={22} />
                <View style={{ flex: 1 }}>
                  <T size={16} numberOfLines={1}>
                    {shortWeb(info.web)}
                  </T>
                  <T size={13} tone="ink2" style={{ marginTop: 2 }}>
                    Website
                  </T>
                </View>
              </Press>
            ) : null}
            {info.mail ? (
              <Press
                label={'Copy email, ' + info.mail}
                onPress={() => void copy(info.mail)}
                style={[styles.orow, { backgroundColor: c.fill }]}
                hoverStyle={{ backgroundColor: c.fillh }}
              >
                <Icon name="mail" size={22} />
                <View style={{ flex: 1 }}>
                  <T size={16}>Copy email</T>
                  <T size={13} tone="ink2" numberOfLines={1} style={{ marginTop: 2 }}>
                    {info.mail}
                  </T>
                </View>
              </Press>
            ) : null}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  oh: { letterSpacing: track(20, -0.02), marginTop: 0, marginHorizontal: 2, marginBottom: 2 },
  osub: { marginHorizontal: 2, marginBottom: 14 },
  olist: { gap: 8, marginTop: 4, marginBottom: 4 },
  orow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 54, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 16 },
});
