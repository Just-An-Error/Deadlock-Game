export const environment = {
  production: true,
  /**
   * DEPLOYMENT: set this to your API base URL when building for production,
   * e.g. 'https://soulspire-api.onrender.com'. Same-origin deployments ('')
   * are also supported (API served under /api on the same host).
   */
  apiBaseUrl: '',
  storage: {
    consent: 'soulspire.consent.v1',
    progress: 'soulspire.progress.v1',
    history: 'soulspire.history.v1',
    lang: 'soulspire.lang.v1',
  },
};
