/**
 * Edit profile (the prototype's #shProf): Cancel, "Edit profile" and Done. The photo sits at the
 * top with "Change profile photo" (tapping the photo also changes it), then rows for name, handle,
 * location, what you shoot (up to three), bio, website (https only), and the commissions switch
 * with an enquiries email.
 */
import { GENRES, isValidEmail, isValidHandle, normalizeWebsite, profileMessages } from '@lightstack/core';
import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { profileKey } from '@/api/people';
import { handleTaken, prepareAvatar, removeAvatar, saveProfile, uploadAvatar, type ProfileChange } from '@/api/profile';
import { Avatar } from '@/components/Avatar';
import { useFeedback } from '@/components/feedback';
import { Sheet } from '@/components/Sheet';
import { Chip, HeaderButton, MAX_FONT_SCALE, Press, Switch, T } from '@/components/ui';
import { errorCode, errorMessage } from '@/lib/errors';
import { meKey, useMe } from '@/lib/session';
import { useTheme } from '@/theme/theme';
import { fontFamily } from '@/theme/tokens';

import { useSheets } from '../sheets/context';

export const HANDLE_RULE = 'Use 3 to 30 lowercase letters, numbers, full stops or underscores.';
export const HANDLE_TAKEN = 'That handle is taken. Try another.';

export function EditProfileSheet({ visible }: { visible: boolean }) {
  return visible ? <EditProfile /> : null;
}

function EditProfile() {
  const { c } = useTheme();
  const qc = useQueryClient();
  const sheets = useSheets();
  const { toast } = useFeedback();
  const { uid, profile: me } = useMe();

  const [name, setName] = useState(me.name);
  const [handle, setHandle] = useState(me.handle);
  const [location, setLocation] = useState(me.location);
  const [genres, setGenres] = useState<string[]>(me.genres ?? []);
  const [bio, setBio] = useState(me.bio);
  const [website, setWebsite] = useState(me.website);
  const [commissions, setCommissions] = useState(me.commissions);
  const [mail, setMail] = useState(me.contact_email);
  const [photo, setPhoto] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => sheets.close();

  const pickPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
      const a = res.canceled ? null : res.assets[0];
      if (!a) return;
      setPhoto(await prepareAvatar(a.uri, a.width, a.height));
    } catch (e) {
      toast(errorMessage(e));
    }
  };

  const toggleGenre = (g: string) => {
    if (genres.includes(g)) {
      setGenres(genres.filter(x => x !== g));
      setErr('');
    } else if (genres.length < 3) {
      setGenres([...genres, g]);
      setErr('');
    } else setErr('Pick up to three. Remove one to choose another.');
  };

  const done = async () => {
    if (busy) return;
    const n = name.trim().slice(0, 60);
    if (!n) return setErr(profileMessages.noName);
    const h = handle.trim().replace(/^@/, '').toLowerCase();
    if (!isValidHandle(h)) return setErr(HANDLE_RULE);
    const web = normalizeWebsite(website);
    if (!web.ok) return setErr(web.error);
    const m = mail.trim().slice(0, 100);
    if (commissions && m && !isValidEmail(m)) return setErr(profileMessages.email);
    setErr('');
    setBusy(true);
    try {
      if (h !== me.handle && (await handleTaken(h, uid))) {
        setErr(HANDLE_TAKEN);
        return;
      }
      const change: ProfileChange = {
        name: n,
        handle: h,
        location: location.trim().slice(0, 60),
        genres: genres.slice(0, 3),
        bio: bio.trim().slice(0, 280),
        website: web.url,
        commissions,
        contact_email: commissions ? m : '',
      };
      const old = me.avatar_path;
      if (photo) change.avatar_path = await uploadAvatar(uid, photo);
      const saved = await saveProfile(uid, change);
      if (photo && old && old !== saved.avatar_path) void removeAvatar(old);
      qc.setQueryData(meKey(uid), (d: { profile: typeof saved; roles: string[] } | undefined) => (d ? { ...d, profile: saved } : d));
      qc.setQueryData(profileKey(saved.handle), saved);
      if (saved.handle !== me.handle) qc.removeQueries({ queryKey: profileKey(me.handle) });
      for (const k of ['photographers', 'suggestions', 'feed', 'comments', 'monographs']) void qc.invalidateQueries({ queryKey: [k] });
      close();
      toast('Profile saved');
    } catch (e) {
      setErr(errorCode(e) === '23505' ? HANDLE_TAKEN : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      onClose={close}
      title="Edit profile"
      left={<HeaderButton label="Cancel" onPress={close} />}
      right={<HeaderButton label="Done" strong onPress={() => void done()} disabled={busy} />}
    >
      <View style={styles.avrow}>
        <Press label={me.avatar_path || photo ? 'Change profile photo' : 'Add profile photo'} onPress={() => void pickPhoto()} style={{ borderRadius: 36 }}>
          <Avatar person={{ id: uid, name: name || me.name, avatar_path: photo ? null : me.avatar_path }} size={72} uri={photo ?? undefined} />
        </Press>
        <Press label={me.avatar_path || photo ? 'Change profile photo' : 'Add profile photo'} onPress={() => void pickPhoto()} hitSlop={10}>
          <T size={15} weight="600" style={{ color: c.link }}>
            {me.avatar_path || photo ? 'Change profile photo' : 'Add profile photo'}
          </T>
        </Press>
      </View>

      <Row label="Your name">
        <RowInput value={name} onChangeText={setName} maxLength={60} autoComplete="name" textContentType="name" label="Your name" />
      </Row>
      <Row label="Handle">
        <RowInput
          value={handle}
          onChangeText={t => setHandle(t.replace(/\s/g, '').toLowerCase())}
          maxLength={31}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          label="Handle"
        />
      </Row>
      <Row label="Location">
        <RowInput value={location} onChangeText={setLocation} maxLength={60} placeholder="City, country" label="Location" />
      </Row>
      <Row label="What you shoot" top>
        <View style={{ flex: 1 }}>
          <T size={13} tone="ink2" style={{ paddingTop: 10 }}>
            Pick up to three.
          </T>
          <View style={styles.chips} accessibilityRole="toolbar" accessibilityLabel="What you shoot">
            {GENRES.map(g => (
              <Chip key={g} label={g} on={genres.includes(g)} onPress={() => toggleGenre(g)} />
            ))}
          </View>
        </View>
      </Row>
      <Row label="Bio" top>
        <RowInput value={bio} onChangeText={setBio} maxLength={280} placeholder="Add a bio" multiline label="Bio" style={{ minHeight: 88 }} />
      </Row>
      <Row label="Website">
        <RowInput
          value={website}
          onChangeText={setWebsite}
          maxLength={120}
          placeholder="https://"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          inputMode="url"
          autoComplete="url"
          textContentType="URL"
          label="Website"
        />
      </Row>
      <View style={[styles.swrow, { borderBottomColor: c.sep }]}>
        <T size={16} style={{ flex: 1 }}>
          Open to commissions
        </T>
        <Switch value={commissions} onValueChange={setCommissions} label="Open to commissions" />
      </View>
      {commissions ? (
        <Row label="Email for enquiries" help="Shown on your profile to members.">
          <RowInput
            value={mail}
            onChangeText={setMail}
            maxLength={100}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            inputMode="email"
            autoComplete="email"
            textContentType="emailAddress"
            label="Email for enquiries"
          />
        </Row>
      ) : null}
      {err ? (
        <T size={14} style={{ color: c.red, marginTop: 12 }} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {err}
        </T>
      ) : null}
    </Sheet>
  );
}

/** A row of the edit form (#editSlot .fld): the label on the left, the field on the right. */
function Row({ label, help, top, children }: { label: string; help?: string; top?: boolean; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: c.sep }]}>
      <View style={[styles.rowMain, top && { alignItems: 'flex-start' }]}>
        <T size={16} style={[styles.rowLabel, top && { paddingTop: 10 }]} accessible={false}>
          {label}
        </T>
        {children}
      </View>
      {help ? (
        <T size={13} tone="ink2" style={{ marginLeft: 116, paddingTop: 2, paddingBottom: 8 }}>
          {help}
        </T>
      ) : null}
    </View>
  );
}

function RowInput({ label, style, ...rest }: TextInputProps & { label: string }) {
  const { c } = useTheme();
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={c.ink3}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...rest}
      style={[styles.input, { color: c.ink, fontFamily }, rest.multiline && { textAlignVertical: 'top' }, style]}
    />
  );
}

const styles = StyleSheet.create({
  avrow: { alignItems: 'center', gap: 10, marginTop: 22, marginBottom: 14 },
  row: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 3 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowLabel: { width: 104 },
  input: { flex: 1, minHeight: 44, paddingVertical: 10, paddingHorizontal: 0, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6, marginBottom: 10 },
  swrow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 52 },
});
