/**
 * Runtime configuration. Single source: edit here only.
 * API base: empty string in dev (Angular dev proxy handles /api),
 * or absolute URL in production builds (set in production.ts).
 */
export const environment = {
  production: false,
  /** e.g. 'https://soulspire-api.onrender.com' or '' for same-origin */
  apiBaseUrl: '',
  /** Consent/localStorage keys, versioned for future migrations. */
  storage: {
    consent: 'soulspire.consent.v1',
    progress: 'soulspire.progress.v1',
    history: 'soulspire.history.v1',
    lang: 'soulspire.lang.v1',
  },
};
