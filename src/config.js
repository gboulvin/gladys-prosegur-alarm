// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. This module provides the defaults and normalizes the object
// received from the SDK, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Countries served by the Prosegur Smart backend (same list as Home Assistant).
export const COUNTRIES = ['ES', 'PT', 'AR', 'CL', 'CO', 'PY', 'UY'];

// Must stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  country: 'ES',
  // Seconds between two reads of the alarm status. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 120,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const country = String(raw.country ?? DEFAULT_CONFIG.country).toUpperCase();
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    user: typeof raw.user === 'string' ? raw.user.trim() : '',
    password: typeof raw.password === 'string' ? raw.password : '',
    country: COUNTRIES.includes(country) ? country : DEFAULT_CONFIG.country,
    // Config may arrive as strings from a form.
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}

/** True when the credentials needed to reach the Prosegur cloud are filled in. */
export function hasCredentials(config) {
  return config.user !== '' && config.password !== '';
}
