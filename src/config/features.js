/**
 * Central feature flag for Store (Pooja Samagri) and Gemstones (Rashi Ratna).
 * Set to `true` after GST / gemstone merchant verification is active to restore
 * Shop & Gemstones across navigation, homepage, policies, and routes without data loss.
 */
export const STORE_AND_GEMSTONES_ENABLED = false;

export const STORE_RELATED_SERVICE_IDS = new Set([
  'ratna-analysis',
  'yagyopaveet',
  'herbal-kumkum',
]);
