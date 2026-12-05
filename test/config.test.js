import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, hasCredentials, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig fills the defaults and empty credentials', () => {
  const config = normalizeConfig();
  assert.equal(config.country, DEFAULT_CONFIG.country);
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.equal(hasCredentials(config), false);
});

test('normalizeConfig keeps the user values and coerces the interval', () => {
  const config = normalizeConfig({
    user: ' me@example.com ',
    password: 'pw',
    country: 'pt',
    poll_frequency: '300',
  });
  assert.equal(config.user, 'me@example.com');
  assert.equal(config.country, 'PT');
  assert.equal(config.poll_frequency, 300);
  assert.equal(hasCredentials(config), true);
});

test('normalizeConfig falls back to the default for an unknown country', () => {
  assert.equal(normalizeConfig({ country: 'XX' }).country, DEFAULT_CONFIG.country);
});
