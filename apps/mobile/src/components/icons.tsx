/**
 * The prototype's stroke icons (design/prototype/index.html, `I` and the nav buttons),
 * drawn with react-native-svg. Every icon is decorative: the control around it carries the label.
 */
import { memo } from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme/theme';

/** Hides a drawing from screen readers: aria-hidden on the web (where accessible is not a DOM attribute). */
export const SVG_HIDDEN = Platform.OS === 'web' ? ({ 'aria-hidden': true } as const) : ({ accessible: false } as const);

type Shape =
  | { p: string; sw?: number; fill?: boolean }
  | { c: [number, number, number]; fill?: boolean; sw?: number }
  | { r: [number, number, number, number, number]; fill?: boolean };

/** stroke width, then shapes; `fill` shapes are painted rather than stroked */
type Def = { sw: number; shapes: Shape[]; cap?: 'round' | 'butt' };

const HEART = 'M12 20.4l-1.35-1.22C5.85 14.83 2.75 12 2.75 8.55A4.62 4.62 0 0 1 7.4 3.9c1.85 0 3.5.95 4.6 2.42A5.66 5.66 0 0 1 16.6 3.9a4.62 4.62 0 0 1 4.65 4.65c0 3.45-3.1 6.28-7.9 10.64z';
const SAVE = 'M19.5 21 12 14.4 4.5 21V4.5A1.5 1.5 0 0 1 6 3h12a1.5 1.5 0 0 1 1.5 1.5z';
const BOOK = 'M12 6.2C10 4.7 7.3 4.2 3.5 4.4v13.4c3.8-.2 6.5.3 8.5 1.8 2-1.5 4.7-2 8.5-1.8V4.4c-3.8-.2-6.5.3-8.5 1.8z';
const HOME = 'M3.5 10.2L12 3.5l8.5 6.7V20a.5.5 0 0 1-.5.5h-5.25v-6h-5.5v6H4a.5.5 0 0 1-.5-.5z';
const SPARK = 'M10 2.5l1.75 4.75L16.5 9l-4.75 1.75L10 15.5l-1.75-4.75L3.5 9l4.75-1.75zM17.5 13l.95 2.55L21 16.5l-2.55.95L17.5 20l-.95-2.55L14 16.5l2.55-.95z';
const STAR = 'M12 3.6l2.5 5.1 5.6.8-4.05 3.95.95 5.6L12 16.4l-5 2.65.95-5.6L3.9 9.5l5.6-.8z';

const DEFS = {
  heart: { sw: 1.9, shapes: [{ p: HEART }] },
  heartFill: { sw: 1.9, shapes: [{ p: HEART, fill: true }] },
  comment: { sw: 1.9, shapes: [{ p: 'M20.7 16.3A9 9 0 1 0 17.5 19.7L21.5 21z' }] },
  save: { sw: 1.9, shapes: [{ p: SAVE }] },
  saveFill: { sw: 1.9, shapes: [{ p: SAVE, fill: true }] },
  info: { sw: 1.9, shapes: [{ c: [12, 12, 9] }, { p: 'M12 11v5.5' }, { p: 'M12 7.8h.01', sw: 2.6 }] },
  close: { sw: 2, shapes: [{ p: 'M7 7l10 10M17 7L7 17' }] },
  left: { sw: 2.2, shapes: [{ p: 'M14.5 5.5L8 12l6.5 6.5' }] },
  chevR: { sw: 2.2, shapes: [{ p: 'M9.5 5.5L16 12l-6.5 6.5' }] },
  chev: { sw: 2.6, shapes: [{ p: 'M9 5l7 7-7 7' }] },
  edit: { sw: 1.8, shapes: [{ p: 'M15.6 4.6l3.8 3.8L8.6 19.2 4 20l.8-4.6z' }] },
  trash: { sw: 1.8, shapes: [{ p: 'M4.5 6.5h15M9.5 6.5V4.75h5V6.5M6.5 6.5l.9 12.6a1.6 1.6 0 0 0 1.6 1.4h6a1.6 1.6 0 0 0 1.6-1.4l.9-12.6' }] },
  check: { sw: 2, shapes: [{ p: 'M5 12.5l4.5 4.5L19 7.5' }] },
  okc: { sw: 1.8, shapes: [{ c: [12, 12, 9] }, { p: 'M8 12.3l2.7 2.7L16 9.6' }] },
  dot: { sw: 1.8, shapes: [{ c: [12, 12, 3], fill: true }] },
  plus: { sw: 2, shapes: [{ p: 'M12 5v14M5 12h14' }] },
  spark: { sw: 0, shapes: [{ p: SPARK, fill: true }] },
  star: { sw: 0, shapes: [{ p: STAR, fill: true }] },
  grid: { sw: 1.7, shapes: [{ r: [3.5, 3.5, 17, 17, 2] }, { p: 'M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17' }] },
  photo: { sw: 1.6, shapes: [{ r: [3.5, 5, 17, 14, 3] }, { c: [9, 10, 1.6] }, { p: 'M4.5 17.5l4.8-4.3 3.4 3 3-2.6 4.3 3.9' }] },
  cam: { sw: 1.6, shapes: [{ p: 'M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z' }, { c: [12, 13, 3.6] }] },
  cal: { sw: 1.6, shapes: [{ r: [3.75, 5, 16.5, 15, 3] }, { p: 'M3.75 9.5h16.5M8 3v4M16 3v4' }] },
  book: { sw: 1.6, shapes: [{ p: BOOK }, { p: 'M12 6.2v13.4' }] },
  people: { sw: 1.6, shapes: [{ c: [9, 8.5, 3.2] }, { p: 'M3 19c.8-3.3 3.1-5 6-5s5.2 1.7 6 5' }, { c: [17, 9.5, 2.4] }, { p: 'M16.8 14.2c2.2.2 3.7 1.7 4.2 4' }] },
  zoom: { sw: 1.8, shapes: [{ c: [10.5, 10.5, 6.25] }, { p: 'M15.2 15.2l4.8 4.8M10.5 8v5M8 10.5h5' }] },
  addp: { sw: 1.8, shapes: [{ c: [10, 8.5, 3.6] }, { p: 'M3.5 19.5c.9-3.4 3.4-5.3 6.5-5.3 1.5 0 2.9.4 4 1.3M18 13.5v6M15 16.5h6' }] },
  rmp: { sw: 1.8, shapes: [{ c: [10, 8.5, 3.6] }, { p: 'M3.5 19.5c.9-3.4 3.4-5.3 6.5-5.3 1.5 0 2.9.4 4 1.3M15 16.5h6' }] },
  person: { sw: 1.7, shapes: [{ c: [12, 12, 9] }, { c: [12, 10, 3.2] }, { p: 'M6.3 18.3c1.3-2.2 3.3-3.4 5.7-3.4s4.4 1.2 5.7 3.4' }] },
  // navigation
  home: { sw: 1.9, shapes: [{ p: HOME }] },
  homeFill: { sw: 1.9, shapes: [{ p: HOME, fill: true }] },
  search: { sw: 2, shapes: [{ c: [10.5, 10.5, 6.75] }, { p: 'M15.5 15.5l5 5' }] },
  searchField: { sw: 2, shapes: [{ c: [10.5, 10.5, 6.25] }, { p: 'M15.2 15.2l4.8 4.8' }] },
  monographs: { sw: 1.8, shapes: [{ p: BOOK }, { p: 'M12 6.2v13.4' }] },
  monographsFill: { sw: 1.8, shapes: [{ p: BOOK, fill: true }, { p: 'M12 6.2v13.4' }] },
  create: { sw: 1.9, shapes: [{ c: [12, 12, 9.25] }, { p: 'M12 8v8M8 12h8' }] },
  createSquare: { sw: 1.9, shapes: [{ r: [3.25, 3.25, 17.5, 17.5, 5] }, { p: 'M12 8v8M8 12h8' }] },
  // the appearance toggle: a line moon in light mode, a line sun in dark mode
  moon: { sw: 1.9, shapes: [{ p: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' }] },
  sun: { sw: 1.9, shapes: [{ c: [12, 12, 4] }, { p: 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4' }] },
  more: { sw: 0, shapes: [{ c: [5.5, 12, 1.6], fill: true }, { c: [12, 12, 1.6], fill: true }, { c: [18.5, 12, 1.6], fill: true }] },
  // composer rows
  location: { sw: 1.7, shapes: [{ p: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z' }, { c: [12, 9.5, 2.5] }] },
  series: { sw: 1.7, shapes: [{ p: BOOK }, { p: 'M12 6.2v13.4' }] },
  genre: { sw: 1.7, shapes: [{ p: 'M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.4 1.4 0 0 1 0 2l-7.1 7.1a1.4 1.4 0 0 1-2 0z' }, { c: [8, 8, 1.4] }] },
  lighting: { sw: 1.7, shapes: [{ p: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z' }] },
  border: { sw: 1.7, shapes: [{ r: [3.5, 3.5, 17, 17, 2] }, { r: [7.5, 7.5, 9, 9, 1] }] },
  verify: { sw: 1.7, shapes: [{ p: 'M12 3l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.5.9 2.5-2.2 1.6-.8 2.6-2.7-.1L12 21l-2.2-1.6-2.7.1-.8-2.6L4.1 15.3l.9-2.5-.9-2.5 2.2-1.6.8-2.6 2.7.1z' }, { p: 'M8.8 12.2l2.2 2.2 4.2-4.4' }] },
  lock: { sw: 1.6, shapes: [{ r: [5, 10.5, 14, 10, 2.5] }, { p: 'M8 10.5V8a4 4 0 0 1 8 0v2.5' }] },
  clock: { sw: 1.6, shapes: [{ c: [12, 12, 9] }, { p: 'M12 7v5l3.5 2' }] },
  warning: { sw: 1.6, shapes: [{ p: 'M10.3 4.3a2 2 0 0 1 3.4 0l7.6 13.2a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3z' }, { p: 'M12 9.5v4.5M12 17.2v.1' }] },
  // new for production, drawn in the same style
  menu: { sw: 1.9, shapes: [{ p: 'M4 7h16M4 12h16M4 17h16' }] },
  flag: { sw: 1.8, shapes: [{ p: 'M5.5 21V4.5M5.5 4.5h11.5l-2.2 4.2 2.2 4.3H5.5' }] },
  block: { sw: 1.8, shapes: [{ c: [12, 12, 9] }, { p: 'M5.6 5.6l12.8 12.8' }] },
  share: { sw: 1.8, shapes: [{ p: 'M12 3.5v11M7.5 8 12 3.5 16.5 8' }, { p: 'M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5' }] },
  gear: { sw: 1.7, shapes: [{ c: [12, 12, 3.2] }, { p: 'M12 2.8l1.6 2.2 2.7-.6.6 2.7 2.4 1.4-1 2.5 1 2.5-2.4 1.4-.6 2.7-2.7-.6L12 21.2l-1.6-2.2-2.7.6-.6-2.7-2.4-1.4 1-2.5-1-2.5 2.4-1.4.6-2.7 2.7.6z' }] },
  mail: { sw: 1.7, shapes: [{ r: [3.5, 5.5, 17, 13, 2.5] }, { p: 'M4.5 7l7.5 6 7.5-6' }] },
  globe: { sw: 1.7, shapes: [{ c: [12, 12, 8.75] }, { p: 'M3.25 12h17.5M12 3.25c2.4 2.4 3.6 5.3 3.6 8.75s-1.2 6.35-3.6 8.75M12 3.25C9.6 5.65 8.4 8.55 8.4 12s1.2 6.35 3.6 8.75' }] },
} satisfies Record<string, Def>;

export type IconName = keyof typeof DEFS;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  /** overrides the icon's own stroke width */
  strokeWidth?: number;
};

export const Icon = memo(function Icon({ name, size = 24, color, strokeWidth }: Props) {
  const { c } = useTheme();
  const ink = color ?? c.ink;
  const def: Def = DEFS[name];
  const sw = strokeWidth ?? def.sw;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...SVG_HIDDEN} pointerEvents="none">
      {def.shapes.map((s, i) => {
        const paint = s.fill
          ? { fill: ink, stroke: 'sw' in s && s.sw ? ink : 'none', strokeWidth: sw }
          : { fill: 'none', stroke: ink, strokeWidth: 'sw' in s && s.sw ? s.sw : sw };
        const common = { ...paint, strokeLinecap: def.cap ?? 'round', strokeLinejoin: 'round' } as const;
        if ('p' in s) return <Path key={i} d={s.p} {...common} />;
        if ('c' in s) return <Circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.c[2]} {...common} />;
        return <Rect key={i} x={s.r[0]} y={s.r[1]} width={s.r[2]} height={s.r[3]} rx={s.r[4]} {...common} />;
      })}
    </Svg>
  );
});

const SEAL =
  'M12.00 1.65 12.66 1.89 13.25 2.48 13.77 3.10 14.29 3.45 14.92 3.41 15.67 3.13 16.48 2.91 17.17 3.04 17.63 3.58 17.84 4.38 17.98 5.18 18.26 5.74 18.82 6.02 19.62 6.16 20.42 6.37 20.96 6.82 21.09 7.52 20.87 8.33 20.59 9.08 20.55 9.71 20.90 10.23 21.52 10.75 22.11 11.34 22.35 12.00 22.11 12.66 21.52 13.25 20.90 13.77 20.55 14.29 20.59 14.92 20.87 15.67 21.09 16.48 20.96 17.17 20.42 17.63 19.62 17.84 18.82 17.98 18.26 18.26 17.98 18.82 17.84 19.62 17.63 20.42 17.17 20.96 16.48 21.09 15.67 20.87 14.92 20.59 14.29 20.55 13.77 20.90 13.25 21.52 12.66 22.11 12.00 22.35 11.34 22.11 10.75 21.52 10.23 20.90 9.71 20.55 9.08 20.59 8.33 20.87 7.52 21.09 6.83 20.96 6.37 20.42 6.16 19.62 6.02 18.82 5.74 18.26 5.18 17.98 4.38 17.84 3.58 17.63 3.04 17.18 2.91 16.48 3.13 15.67 3.41 14.92 3.45 14.29 3.10 13.77 2.48 13.25 1.89 12.66 1.65 12.00 1.89 11.34 2.48 10.75 3.10 10.23 3.45 9.71 3.41 9.08 3.13 8.33 2.91 7.52 3.04 6.82 3.58 6.37 4.38 6.16 5.18 6.02 5.74 5.74 6.02 5.18 6.16 4.38 6.37 3.58 6.82 3.04 7.52 2.91 8.33 3.13 9.08 3.41 9.71 3.45 10.23 3.10 10.75 2.48 11.34 1.89Z';

/** The orange verified seal with a white tick. */
export function Seal({ size = 15, color }: { size?: number; color?: string }) {
  const { c } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...SVG_HIDDEN} pointerEvents="none">
      <Path d={SEAL} fill={color ?? c.brand} />
      <Path d="M8.3 12.3l2.5 2.5 4.9-5.1" fill="none" stroke="#fff" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Stack icon for grid tiles of posts with more than one photo. */
export function MultiIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...SVG_HIDDEN} pointerEvents="none">
      <Path d="M8 2.5h10.5A3 3 0 0 1 21.5 5.5V16a2.5 2.5 0 0 1-2.5 2.5V5.5a.5.5 0 0 0-.5-.5H5.5A2.5 2.5 0 0 1 8 2.5z" fill="#fff" />
      <Rect x={2.5} y={6.5} width={15} height={15} rx={2.5} fill="#fff" />
    </Svg>
  );
}

const BLADES =
  'M-91.2 -268L475.7 -268A546 546 0 0 0 66.9 -541.9ZM186.5 -213L469.9 278A546 546 0 0 0 502.7 -213ZM277.7 55L-5.8 546A546 546 0 0 0 435.8 328.9ZM91.2 268L-475.7 268A546 546 0 0 0 -66.9 541.9ZM-186.5 213L-469.9 -278A546 546 0 0 0 -502.7 213ZM-277.7 -55L5.8 -546A546 546 0 0 0 -435.8 -328.9Z';

/** The aperture logo with the orange dot (#FF4A00). */
export function Logo({ size = 24, color }: { size?: number; color?: string }) {
  const { c } = useTheme();
  const ink = color ?? c.ink;
  return (
    <Svg width={size} height={size} viewBox="-690 -690 1380 1380" {...SVG_HIDDEN} pointerEvents="none">
      <Circle r={653.5} fill="none" stroke={ink} strokeWidth={51} />
      <Path d={BLADES} fill={ink} />
      <Circle r={182} fill="#FF4A00" />
    </Svg>
  );
}
