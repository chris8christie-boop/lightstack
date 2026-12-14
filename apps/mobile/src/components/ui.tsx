/**
 * Building blocks matching the prototype's controls (.btn, .get, .ib, .chip, .pill, .tag, .fld, .sw, .empty, .banner).
 * Every pressable takes an accessibility label and keeps a 44 pt touch target.
 */
import { forwardRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Switch as RNSwitch,
  Text,
  TextInput,
  View,
  type PressableInstance,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { fontFamily, radius, size, track, type as typeScale, type Colors } from '@/theme/tokens';
import { shadow } from '@/theme/shadow';
import { useTheme } from '@/theme/theme';

import { Icon, type IconName } from './icons';

/** Dynamic Type grows text up to about XL, as the spec asks. */
export const MAX_FONT_SCALE = 1.3;

type Tone = keyof Colors;

export type TProps = TextProps & {
  variant?: keyof typeof typeScale;
  tone?: Tone;
  size?: number;
  weight?: TextStyle['fontWeight'];
  align?: TextStyle['textAlign'];
  /** line height: points, or a multiple of the font size when under 4 (as CSS line-height: 1.4) */
  lh?: number;
};

/** Text in the theme's ink with the system font. */
export function T({ variant = 'body', tone = 'ink', size: fs, weight, align, lh, style, ...rest }: TProps) {
  const { c } = useTheme();
  const base = typeScale[variant] as TextStyle;
  const fontSize = fs ?? base.fontSize ?? 15;
  const lineHeight = lh == null ? null : lh < 4 ? Math.round(lh * fontSize) : lh;
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...rest}
      style={[
        { fontFamily, color: c[tone] },
        base,
        fs != null && {
          fontSize: fs,
          // keep the variant's line spacing in proportion when the size changes
          lineHeight: base.lineHeight && base.fontSize ? Math.round((fs * base.lineHeight) / base.fontSize) : undefined,
        },
        lineHeight != null && { lineHeight },
        weight != null && { fontWeight: weight },
        align != null && { textAlign: align },
        style,
      ]}
    />
  );
}

type PressProps = PressableProps & {
  label: string;
  style?: StyleProp<ViewStyle>;
  hoverStyle?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/** A Pressable with a label, hover on the web and a pressed style. */
/** react-native-web adds hovered to the pressable state. */
type WebPressState = PressableStateCallbackType & { hovered?: boolean };

export const Press = forwardRef<PressableInstance, PressProps>(function Press(
  { label, style, hoverStyle, pressedStyle, children, accessibilityRole = 'button', disabled, ...rest },
  ref,
) {
  return (
    <Pressable
      ref={ref}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, ...(rest.accessibilityState ?? {}) }}
      disabled={disabled}
      {...rest}
      style={(state: WebPressState) => [
        style,
        state.hovered && !disabled && hoverStyle,
        state.pressed && !disabled && pressedStyle,
      ]}
    >
      {children}
    </Pressable>
  );
});

type ButtonKind = 'sec' | 'pri' | 'plain' | 'danger';

export function Button({
  label,
  onPress,
  kind = 'sec',
  size: sz = 'md',
  wide,
  disabled,
  busy,
  icon,
  a11yLabel,
  style,
}: {
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  size?: 'sm' | 'md' | 'lg';
  wide?: boolean;
  disabled?: boolean;
  /** shows the label as given, disabled, with no spinner (the prototype changes the label, e.g. "Saving") */
  busy?: boolean;
  icon?: IconName;
  a11yLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const h = sz === 'sm' ? size.buttonSm : sz === 'lg' ? size.buttonLg : size.button;
  const bg = kind === 'pri' ? c.tint : kind === 'plain' ? 'transparent' : c.fill;
  const hover = kind === 'pri' ? c.tinth : kind === 'plain' ? 'transparent' : c.fillh;
  const ink = kind === 'pri' ? '#FFFFFF' : kind === 'plain' ? c.tint : kind === 'danger' ? c.red : c.ink;
  const off = disabled || busy;
  return (
    <Press
      label={a11yLabel ?? label}
      onPress={onPress}
      disabled={off}
      hitSlop={h < size.touch ? (size.touch - h) / 2 : undefined}
      style={[
        styles.btn,
        {
          height: h,
          paddingHorizontal: sz === 'lg' ? 22 : sz === 'sm' ? 14 : 16,
          borderRadius: sz === 'lg' ? radius.buttonLg : radius.button,
          backgroundColor: bg,
        },
        wide && styles.wide,
        off && { opacity: 0.4 },
        style,
      ]}
      hoverStyle={{ backgroundColor: hover }}
      pressedStyle={{ transform: [{ scale: 0.97 }] }}
    >
      {icon ? <Icon name={icon} size={17} color={ink} /> : null}
      <T variant="button" size={sz === 'lg' ? 15 : 14} style={{ color: ink }} numberOfLines={1}>
        {label}
      </T>
    </Press>
  );
}

/** The blue Follow button (.get). Pressed means following. */
export function Get({
  on,
  onLabel,
  offLabel,
  onPress,
  a11yLabel,
  style,
  disabled,
}: {
  on: boolean;
  onLabel: string;
  offLabel: string;
  onPress: () => void;
  a11yLabel?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Press
      label={a11yLabel ?? (on ? onLabel : offLabel)}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={[styles.get, { backgroundColor: on ? c.fill : c.tint }, disabled && { opacity: 0.4 }, style]}
      hoverStyle={{ backgroundColor: on ? c.fillh : c.tinth }}
    >
      <T variant="button" style={{ color: on ? c.ink : '#FFFFFF' }} numberOfLines={1}>
        {on ? onLabel : offLabel}
      </T>
    </Press>
  );
}

/** Round 44 pt icon button (.ib). */
export function IconButton({
  icon,
  label,
  onPress,
  disabled,
  color,
  iconSize = 24,
  style,
  selected,
  children,
}: {
  icon?: IconName;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  color?: string;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
  children?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Press
      label={label}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={selected != null ? { selected } : undefined}
      style={[styles.ib, disabled && { opacity: 0.3 }, style]}
      hoverStyle={{ backgroundColor: c.fill2 }}
    >
      {children ?? (icon ? <Icon name={icon} size={iconSize} color={color ?? c.ink} /> : null)}
    </Press>
  );
}

/** Glass round button used over photos (.gb). */
export function GlassButton({
  icon,
  label,
  onPress,
  disabled,
  pressed,
  style,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  pressed?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <Press
      label={label}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={pressed != null ? { selected: pressed } : undefined}
      hitSlop={1}
      style={[
        styles.gb,
        {
          backgroundColor: c.glass,
          borderColor: c.glassline,
        },
        shadow({ y: 4, blur: 14, color: c.shadow2, elevation: 3 }),
        disabled && { opacity: 0.35 },
        style,
      ]}
    >
      <Icon name={icon} size={20} color={pressed ? c.tint : c.ink} />
    </Press>
  );
}

export function Chip({
  label,
  on,
  onPress,
  icon,
  a11yLabel,
}: {
  label: string;
  on?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
  a11yLabel?: string;
}) {
  const { c } = useTheme();
  return (
    <Press
      label={a11yLabel ?? label}
      accessibilityState={on != null ? { selected: on } : undefined}
      onPress={onPress}
      hitSlop={6}
      style={[styles.chip, { backgroundColor: on ? c.ink : c.fill }]}
      hoverStyle={on ? undefined : { backgroundColor: c.fillh }}
    >
      <T variant="button" style={{ color: on ? c.bg : c.ink }} numberOfLines={1}>
        {label}
      </T>
      {icon}
    </Press>
  );
}

export function Pill({ children, small }: { children: ReactNode; small?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: c.fill }, small && { height: 18, paddingHorizontal: 6 }]}>
      {typeof children === 'string' ? (
        <T size={small ? 10 : 12} weight="600">
          {children}
        </T>
      ) : (
        children
      )}
    </View>
  );
}

/** Green status tag with a dot, e.g. "Open to commissions". */
export function Tag({ label }: { label: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: c.tagBg }]}>
      <View style={[styles.tagDot, { backgroundColor: c.greent }]} />
      <T size={12} weight="600" style={{ color: c.greent }}>
        {label}
      </T>
    </View>
  );
}

export function Spinner({ label = 'Loading', style }: { label?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[styles.loading, style]} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={c.ink2} />
    </View>
  );
}

/** Empty state (.empty): an icon in a ring, a heading, a line and actions. */
export function Empty({ icon, title, body, children }: { icon: IconName; title: string; body?: string; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyRing, { borderColor: c.ink }]}>
        <Icon name={icon} size={32} />
      </View>
      <T size={22} weight="800" align="center" style={{ letterSpacing: track(22, -0.02) }} accessibilityRole="header">
        {title}
      </T>
      {body ? (
        <T size={14} tone="ink2" align="center" style={{ maxWidth: 300 }}>
          {body}
        </T>
      ) : null}
      {children ? <View style={styles.frow}>{children}</View> : null}
    </View>
  );
}

export function Banner({ text, children, style }: { text: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[styles.banner, { backgroundColor: c.bg2, borderColor: c.sep }, style]}>
      <T size={14} style={{ flexShrink: 1 }}>
        {text}
      </T>
      {children}
    </View>
  );
}

/** A labelled text field (.fld). */
export const Field = forwardRef<
  TextInputInstance,
  TextInputProps & { label: string; help?: string; hideLabel?: boolean; containerStyle?: StyleProp<ViewStyle> }
>(function Field({ label, help, hideLabel, containerStyle, style, onFocus, onBlur, ...rest }, ref) {
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={[styles.fld, containerStyle]}>
      {hideLabel ? null : (
        <T size={13} weight="600" tone="ink2" style={{ paddingLeft: 2 }}>
          {label}
        </T>
      )}
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={c.ink3}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        onFocus={e => {
          setFocus(true);
          onFocus?.(e);
        }}
        onBlur={e => {
          setFocus(false);
          onBlur?.(e);
        }}
        {...rest}
        style={[
          styles.input,
          { borderColor: focus ? c.ink2 : c.sep, backgroundColor: c.bg2, color: c.ink, fontFamily },
          rest.multiline && { textAlignVertical: 'top', minHeight: 88 },
          style,
        ]}
      />
      {help ? (
        <T size={13} tone="ink2" style={{ paddingLeft: 2 }}>
          {help}
        </T>
      ) : null}
    </View>
  );
});

type SwitchProps = {
  value: boolean;
  onValueChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
};

/** iOS style switch in the prototype's green. Phones use the system switch. */
export function Switch(props: SwitchProps) {
  const { c } = useTheme();
  if (Platform.OS === 'web') return <WebSwitch {...props} />;
  const { value, onValueChange, label, disabled } = props;
  return (
    <RNSwitch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={label}
      trackColor={{ true: c.green, false: c.switchOff }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={c.switchOff}
      style={disabled ? { opacity: 0.55 } : undefined}
    />
  );
}

/**
 * The prototype's .sw switch (51 by 31 with a 27 pt knob). The web build of the system switch is a smaller
 * Material one. Enter and Space both flip it, as they do a checkbox, and the browser draws the keyboard focus ring.
 */
function WebSwitch({ value, onValueChange, label, disabled }: SwitchProps) {
  const { c } = useTheme();
  const flip = () => onValueChange(!value);
  const keys = {
    onKeyDown: (e: { key: string; preventDefault: () => void }) => {
      if (e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault();
      if (!disabled) flip();
    },
  };
  return (
    <Pressable
      role="switch"
      aria-checked={value}
      aria-label={label}
      disabled={disabled}
      onPress={flip}
      hitSlop={7}
      {...(keys as object)}
      style={
        {
          width: 51,
          height: 31,
          borderRadius: 16,
          backgroundColor: value ? c.green : c.switchOff,
          opacity: disabled ? 0.55 : 1,
          cursor: disabled ? 'default' : 'pointer',
          transitionProperty: 'background-color',
          transitionDuration: '250ms',
        } as ViewStyle
      }
    >
      <View
        style={
          {
            position: 'absolute',
            top: 2,
            left: 2,
            width: 27,
            height: 27,
            borderRadius: 14,
            backgroundColor: '#FFFFFF',
            boxShadow: '0 3px 8px rgba(0,0,0,0.15), 0 3px 1px rgba(0,0,0,0.06)',
            transform: [{ translateX: value ? 20 : 0 }],
            transitionProperty: 'transform',
            transitionDuration: '250ms',
            transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          } as ViewStyle
        }
      />
    </Pressable>
  );
}

export function Hairline({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: c.sep }, style]} />;
}

/** Underlined tabs (.modes and .utabs). */
export function TextTabs<K extends string>({
  tabs,
  value,
  onChange,
  label,
  height = 42,
  gap = 26,
  fontSize = 14,
  style,
}: {
  tabs: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
  label: string;
  height?: number;
  gap?: number;
  fontSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={[styles.modes, { gap, borderBottomColor: c.sep }, style]}
    >
      {tabs.map(t => {
        const on = t.key === value;
        return (
          <Press
            key={t.key}
            label={t.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(t.key)}
            style={[styles.modeBtn, { height }]}
          >
            <T size={fontSize} weight="600" tone={on ? 'ink' : 'ink2'}>
              {t.label}
            </T>
            {on ? <View style={[styles.modeLine, { backgroundColor: c.ink }]} /> : null}
          </Press>
        );
      })}
    </View>
  );
}

/** Text button for sheet headers (.tbtn): Cancel on the left, Done on the right in blue. */
export function HeaderButton({
  label,
  onPress,
  strong,
  disabled,
  a11yLabel,
}: {
  label: string;
  onPress?: () => void;
  strong?: boolean;
  disabled?: boolean;
  a11yLabel?: string;
}) {
  const { c } = useTheme();
  return (
    <Press label={a11yLabel ?? label} onPress={onPress} disabled={disabled} style={styles.tbtn}>
      <T size={16} weight={strong ? '700' : '400'} style={{ color: disabled ? c.ink3 : strong ? c.tint : c.ink }}>
        {label}
      </T>
    </Press>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  wide: { alignSelf: 'stretch' },
  get: { height: 32, paddingHorizontal: 16, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  ib: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  gb: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  chip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pill: { height: 22, paddingHorizontal: 8, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 4 },
  tag: { height: 24, paddingHorizontal: 10, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  tagDot: { width: 6, height: 6, borderRadius: 3 },
  loading: { alignItems: 'center', justifyContent: 'center', paddingVertical: 160 },
  empty: { alignItems: 'center', gap: 10, paddingTop: 56, paddingBottom: 64, paddingHorizontal: 24 },
  emptyRing: { width: 62, height: 62, borderRadius: 31, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  frow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 6 },
  banner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 14,
    rowGap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  fld: { gap: 6, marginBottom: 14 },
  input: {
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.field,
    fontSize: 16,
  },
  modes: { flexDirection: 'row', justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  modeBtn: { justifyContent: 'center', paddingHorizontal: 2, minWidth: 44, alignItems: 'center' },
  modeLine: { position: 'absolute', left: 0, right: 0, bottom: -0.5, height: 1.5 },
  tbtn: { height: 44, paddingHorizontal: 10, justifyContent: 'center' },
});
