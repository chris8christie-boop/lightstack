// Camera data: formatting EXIF values for display, ported from fmtExif, vals, exParts and camLine.
import { MONTHS } from './constants';

/* camera data kept with a photo: camera, lens, focal length, aperture, exposure, ISO and date taken */
export type CameraData = { cam?: string; lens?: string; f?: string; a?: string; e?: string; iso?: string; d?: string };

/* the TIFF and EXIF tags LightStack reads */
export type TiffTags = {
  make?: string;
  model?: string;
  orient?: number;
  soft?: string;
  ptr?: number;
  exp?: number;
  fnum?: number;
  iso?: number;
  dto?: string;
  focal?: number;
  lens?: string;
  ucom?: string;
};

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

/* title case for makes written in capitals ("CANON" becomes "Canon") */
const tc = (s: string) => (s.length > 3 && s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s);

/**
 * Display values from raw tags (the prototype's fmtExif). `cam` is true when there is a camera name and at
 * least one of aperture, exposure, ISO or date: that is what "camera data found in the file" means.
 */
export function formatExif(t: TiffTags): { x: CameraData; cam: boolean } {
  const mk = tc(String(t.make || '').replace(/[,\s]+(corporation|corp\.?|co\.?,? ?ltd\.?|camera ag|imaging.*|digital solutions.*|company.*)$/i, '').trim());
  const md = String(t.model || '').trim();
  let cam = md || mk;
  /* the model often repeats the make: "Canon" and "Canon EOS 6D" give "Canon EOS 6D" */
  if (md && mk) cam = md.toLowerCase().startsWith(mk.toLowerCase()) ? mk + md.slice(mk.length) : mk + ' ' + md;
  const x: CameraData = {};
  if (cam) x.cam = cam.slice(0, 80);
  const lens = String(t.lens || '').trim();
  if (lens && !/^[\s\-0.]*$/.test(lens) && !/0\.0 ?mm f\/0\.0/i.test(lens)) x.lens = lens.slice(0, 80);
  const focal = Number(t.focal), fnum = Number(t.fnum), exp = Number(t.exp), iso = Number(t.iso);
  if (focal > 0) x.f = (Math.abs(focal - Math.round(focal)) < 0.05 ? Math.round(focal) : +focal.toFixed(1)) + 'mm';
  if (fnum > 0) x.a = 'f/' + +fnum.toFixed(1);
  if (exp > 0) x.e = exp < 0.3 ? '1/' + Math.round(1 / exp) : +exp.toFixed(1) + 's';
  if (iso > 0) x.iso = 'ISO ' + Math.round(iso);
  const d = String(t.dto || '').match(/^(\d{4}):(\d{2}):(\d{2})/);
  if (d && +d[2] >= 1 && +d[2] <= 12) x.d = +d[3] + ' ' + MONTHS[+d[2] - 1] + ' ' + d[1];
  return { x, cam: !!x.cam && !!(x.a || x.e || x.iso || x.d) };
}

/* the value row of the camera card, like the iOS Photos info panel: ["ISO 200", "28 mm", "ƒ1.7", "1/125 s"] (vals) */
export function cameraValues(x: CameraData): string[] {
  x = x || {};
  const e = str(x.e, 20);
  return [
    str(x.iso, 20),
    str(x.f, 20).replace(/mm$/, ' mm'),
    str(x.a, 20).replace(/^f\//, 'ƒ'),
    e ? (/s$/.test(e) ? e.replace(/s$/, ' s') : e + ' s') : '',
  ].filter(Boolean);
}

/* camera, lens, settings and date for the detail view (exParts) */
export function cameraParts(x: CameraData): { cam: string; lens: string; set: string; date: string } {
  x = x || {};
  return {
    cam: str(x.cam, 80),
    lens: str(x.lens, 80),
    set: [x.f, x.a, x.e, x.iso].map(v => str(v, 20)).filter(Boolean).join(' · '),
    date: str(x.d, 40),
  };
}

/* the caption under each photo in the composer strip: "Canon EOS 6D · 35mm · f/8 · 1/250 · ISO 100",
   empty when the file has no camera data (camLine) */
export function cameraLine(x: CameraData): string {
  x = x || {};
  const hasCamera = !!x.cam && !!(x.a || x.e || x.iso || x.d);
  if (!hasCamera) return '';
  return [x.cam, [x.f, x.a, x.e, x.iso].filter(Boolean).join(' · ')].filter(Boolean).join(' · ');
}
