// Shared LightStack logic. Each module is ported from design/prototype/index.html and runs in browsers,
// React Native (Hermes) and Node: no DOM, canvas or Node built ins.

export {
  GENRES,
  MONTHS,
  AVATAR_COLORS,
  SIZES,
  MIN_LONG_EDGE,
  MAX_FILE_BYTES,
  MAX_RAW_BYTES,
  MAX_PHOTOS,
  RAW_PASS,
  HEAD_BYTES,
  CAPTURE_TYPES,
  AI_FULL_TYPES,
  AI_EDIT_TYPES,
  GENERATOR_NAMES,
  RAW_EXT,
  isRawName,
} from './constants';
export type { Genre } from './constants';

export { ago, agoLong, fullDate, monthYear, waitLabel, plural } from './time';

export { captionTokens, hashtags, seriesKey, initials, avatarColor } from './text';
export type { CaptionToken } from './text';
export { suggestHandle, isValidHandle, normalizeWebsite, isValidEmail, profileMessages } from './profile';

export { frameAspect, tileAspect, mosaicTile, pace } from './layout';
export type { Plate } from './layout';

export { cameraValues, cameraLine, cameraParts, formatExif } from './camera';
export type { CameraData, TiffTags } from './camera';

export { tiffTags } from './meta/tiff';
export { jpegInfo } from './meta/jpeg';
export type { JpegInfo } from './meta/jpeg';
export { pngInfo } from './meta/png';
export type { PngInfo } from './meta/png';
export { emptyMeta, readMeta } from './meta/read';
export type { Meta } from './meta/read';
export { headBytes } from './meta/head';
export type { ByteReader } from './meta/head';

export { heicLike, fileRefusal, generatedRefusal, tooSmallRefusal, unreadableRefusal, prepareFailedRefusal, checkLine, postMessages } from './files';

export { rightsSegment, withRights } from './rights';

export { decodeJpeg, jpegOrientation, orientRgba, resampleRgba, resizeRgba, sampleRgba, toGray, isMono, blurhashOf } from './pixels';
export type { Rgba, Gray, DecodeOptions } from './pixels';

export { isTiff, findAscii, walkJpeg, largestJpeg, scanRaw, normModel } from './raw/parse';
export { matchScore } from './raw/match';
export { rawCandidates, rawMessages } from './raw/pick';
