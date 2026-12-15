// Pairing RAW files with the photos of a post (the prototype's pickRaws): candidates by capture time and
// camera, then the structure match decides, with a pass mark of RAW_PASS.
import { RAW_PASS } from '../constants';
import { normModel } from './parse';

/**
 * Indices of the frames a RAW may match. Frames already verified are skipped. When the RAW has a capture
 * time and some photos do too, only photos taken at that second stay (or, if none is, only photos without
 * a time). A photo whose camera model differs from the RAW's is left out.
 */
export function rawCandidates(raw: { dto: string; model: string }, frames: Array<{ dto: string; model: string; verified: boolean }>): number[] {
  const dto = String(raw.dto || '').slice(0, 19), model = normModel(raw.model);
  let cand = frames.map((f, i) => ({ f, i })).filter(c => !c.f.verified);
  if (dto && cand.some(c => c.f.dto)) {
    const timed = cand.filter(c => c.f.dto && String(c.f.dto).slice(0, 19) === dto);
    cand = timed.length ? timed : cand.filter(c => !c.f.dto);
  }
  cand = cand.filter(c => !(c.f.model && model && normModel(c.f.model) !== model));
  return cand.map(c => c.i);
}

const rawName = (name: string) => String(name || '') || 'RAW file';
const fileName = (name: string) => String(name || '') || 'This file';

/* the RAW check's messages, as the prototype words them */
export const rawMessages = {
  notRaw: (name: string) => fileName(name) + ' isn’t a RAW file we can read.',
  noPreview: (name: string) => fileName(name) + ' has no preview inside it to compare with.',
  previewUnreadable: (name: string) => 'We couldn’t read the preview inside ' + fileName(name) + '.',
  readFailed: (name: string) => 'We couldn’t read ' + rawName(name) + '.',
  tooLarge: (name: string) => rawName(name) + ' is too big to read here (over 300 MB).',
  alreadyMatched: (name: string) => rawName(name) + ' is already matched to a photo.',
  noCandidate: (name: string) => rawName(name) + ' wasn’t taken with the same camera at the same time as any photo in this post.',
  tooLow: (name: string, best: number) =>
    rawName(name) + ' doesn’t match any photo here closely enough (best ' + best.toFixed(2) + ', needs ' + RAW_PASS.toFixed(2) + '). Big crops and photos made from several shots don’t pass.',
  /* cam and date are the RAW's own camera data (formatExif(t).x.cam and .d), photoNumber counts from 1 */
  verified: (name: string, photoNumber: number, cam: string, date: string, score: number) =>
    rawName(name) + ' matches photo ' + photoNumber + ' (' + [cam, date, score.toFixed(2) + ' match'].filter(Boolean).join(', ') + ').',
  summary: (n: number, total: number) => n + ' of ' + total + ' photos verified. Your RAW files weren’t uploaded.',
  reading: (k: number, total: number) => 'Reading RAW ' + k + ' of ' + total + ' on this device',
};
