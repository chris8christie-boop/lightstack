/** The LightStack marks, drawn as in the app (apps/mobile/src/components/icons.tsx). Decorative: hidden from screen readers. */

const BLADES =
  'M-91.2 -268L475.7 -268A546 546 0 0 0 66.9 -541.9ZM186.5 -213L469.9 278A546 546 0 0 0 502.7 -213ZM277.7 55L-5.8 546A546 546 0 0 0 435.8 328.9ZM91.2 268L-475.7 268A546 546 0 0 0 -66.9 541.9ZM-186.5 213L-469.9 -278A546 546 0 0 0 -502.7 213ZM-277.7 -55L5.8 -546A546 546 0 0 0 -435.8 -328.9Z';

const SEAL =
  'M12.00 1.65 12.66 1.89 13.25 2.48 13.77 3.10 14.29 3.45 14.92 3.41 15.67 3.13 16.48 2.91 17.17 3.04 17.63 3.58 17.84 4.38 17.98 5.18 18.26 5.74 18.82 6.02 19.62 6.16 20.42 6.37 20.96 6.82 21.09 7.52 20.87 8.33 20.59 9.08 20.55 9.71 20.90 10.23 21.52 10.75 22.11 11.34 22.35 12.00 22.11 12.66 21.52 13.25 20.90 13.77 20.55 14.29 20.59 14.92 20.87 15.67 21.09 16.48 20.96 17.17 20.42 17.63 19.62 17.84 18.82 17.98 18.26 18.26 17.98 18.82 17.84 19.62 17.63 20.42 17.17 20.96 16.48 21.09 15.67 20.87 14.92 20.59 14.29 20.55 13.77 20.90 13.25 21.52 12.66 22.11 12.00 22.35 11.34 22.11 10.75 21.52 10.23 20.90 9.71 20.55 9.08 20.59 8.33 20.87 7.52 21.09 6.83 20.96 6.37 20.42 6.16 19.62 6.02 18.82 5.74 18.26 5.18 17.98 4.38 17.84 3.58 17.63 3.04 17.18 2.91 16.48 3.13 15.67 3.41 14.92 3.45 14.29 3.10 13.77 2.48 13.25 1.89 12.66 1.65 12.00 1.89 11.34 2.48 10.75 3.10 10.23 3.45 9.71 3.41 9.08 3.13 8.33 2.91 7.52 3.04 6.82 3.58 6.37 4.38 6.16 5.18 6.02 5.74 5.74 6.02 5.18 6.16 4.38 6.37 3.58 6.82 3.04 7.52 2.91 8.33 3.13 9.08 3.41 9.71 3.45 10.23 3.10 10.75 2.48 11.34 1.89Z';

const SPARK = 'M10 2.5l1.75 4.75L16.5 9l-4.75 1.75L10 15.5l-1.75-4.75L3.5 9l4.75-1.75zM17.5 13l.95 2.55L21 16.5l-2.55.95L17.5 20l-.95-2.55L14 16.5l2.55-.95z';

/** The aperture logo with the orange dot. */
export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-690 -690 1380 1380" aria-hidden="true">
      <circle r={653.5} fill="none" stroke="currentColor" strokeWidth={51} />
      <path d={BLADES} fill="currentColor" />
      <circle r={182} fill="#FF4A00" />
    </svg>
  );
}

/** The feature list icons from the welcome screen. */
export function FeatureIcon({ name }: { name: 'cam' | 'seal' | 'spark' | 'cal' }) {
  if (name === 'seal')
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={SEAL} fill="currentColor" />
        <path d="M8.3 12.3l2.5 2.5 4.9-5.1" fill="none" stroke="#fff" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (name === 'spark')
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={SPARK} fill="currentColor" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'cam' ? (
        <>
          <path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
          <circle cx={12} cy={13} r={3.6} />
        </>
      ) : (
        <>
          <rect x={3.75} y={5} width={16.5} height={15} rx={3} />
          <path d="M3.75 9.5h16.5M8 3v4M16 3v4" />
        </>
      )}
    </svg>
  );
}
