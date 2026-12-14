/**
 * The verify job (SPEC section 7, phase 2). It reads an original from the incoming bucket, checks it against
 * its RAW file or its Content Credentials, writes the photo's verification result with the service role and
 * deletes the original straight after. RAW files are too big for Edge Functions, so it runs on Node 22.
 *
 * Phase 0 only sets up the package, so it typechecks, lints and tests with the rest of the workspace.
 */

/** The results photos.verification allows, in the migration's order. Only this job writes raw or content_credentials. */
export const VERIFICATION = ['none', 'pending', 'raw', 'content_credentials', 'failed'] as const;
export type Verification = (typeof VERIFICATION)[number];

/** What the database sends when a photo's verification is pending. */
export type VerifyRequest = { photoId: string };
