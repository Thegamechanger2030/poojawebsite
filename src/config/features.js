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

/**
 * Feature flag for donation / charity services (e.g., Gau Seva & Daan).
 * Kept disabled unless required charity / 12A / 80G documentation is enabled
 * for payment-gateway compliance; flip to `true` to restore cleanly.
 */
export const DONATION_SERVICES_ENABLED = false;

export const DONATION_SERVICE_IDS = new Set([
  'gau-seva',
]);
