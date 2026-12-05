// -----------------------------------------------------------------------------
// Device registry and service state.
//
// The devices are not fixed: they come from the user's Prosegur account, one
// alarm panel per installation plus one device per camera. The installations
// are cached here, with the last known panel state (needed to fire a scene
// event only on a transition).
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { hasCredentials } from '../config.js';
import { ProsegurClient } from '../prosegur.js';
import { alarm } from './alarm.js';
import { camera } from './camera.js';

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = alarm.sceneTriggers;

// Cache of the installations, by contract id. Entries are kept across
// refreshes so the last known `state` survives.
const installations = new Map();

let client = null;
let clientKey = '';

// Replaced by the tests: no network there.
export const service = { fetch: globalThis.fetch };

/** The cloud client for the configured account, kept while it does not change. */
export function getClient(config) {
  const key = `${config.country}|${config.user}|${config.password}`;
  if (!client || key !== clientKey) {
    client = new ProsegurClient(config, service.fetch);
    clientKey = key;
    installations.clear();
  }
  return client;
}

/** Forget everything (tests). */
export function resetService() {
  client = null;
  clientKey = '';
  installations.clear();
}

/** Installations currently known, without any network call. */
export function knownInstallations() {
  return [...installations.values()];
}

/**
 * Read the account's installations from the cloud and update the cache.
 * Resolves `[]` while the credentials are missing.
 */
export async function refreshInstallations(config) {
  if (!hasCredentials(config)) {
    return [];
  }
  const fresh = await getClient(config).listInstallations();
  const seen = new Set();
  for (const install of fresh) {
    const known = installations.get(install.contractId);
    // `state` stays undefined for a new installation: its first read is not a
    // transition.
    installations.set(install.contractId, { ...install, state: known?.state });
    seen.add(install.contractId);
  }
  for (const contractId of installations.keys()) {
    if (!seen.has(contractId)) {
      installations.delete(contractId);
    }
  }
  return knownInstallations();
}

/**
 * Build the discovery payload for Gladys: alarm panels and cameras. A first
 * discovery also records the current panel states (no event for them).
 */
export async function buildDiscoveredDevices(gladys, config) {
  const devices = [];
  for (const installation of await refreshInstallations(config)) {
    devices.push(alarm.buildDevice(gladys, installation));
    for (const cam of installation.cameras) {
      devices.push(camera.buildDevice(gladys, cam));
    }
  }
  return devices;
}

/**
 * Find what a Gladys device stands for, from its external_id:
 * `{ type: 'alarm', installation }` or `{ type: 'camera', installation, camera }`.
 * Refreshes the cache once when the device is unknown (e.g. after a restart).
 */
export async function findTarget(gladys, device, config) {
  const lookup = () => {
    for (const installation of installations.values()) {
      if (alarm.deviceExternalId(gladys, installation) === device.external_id) {
        return { type: alarm.key, installation };
      }
      for (const cam of installation.cameras) {
        if (camera.deviceExternalId(gladys, cam) === device.external_id) {
          return { type: camera.key, installation, camera: cam };
        }
      }
    }
    return undefined;
  };
  return lookup() ?? (await refreshInstallations(config), lookup());
}

/**
 * Same as findTarget for the alarm panels only, with a clear error: used by
 * scene actions and widget buttons, which target a panel.
 */
export async function findAlarm(gladys, externalId, config) {
  const target = await findTarget(gladys, { external_id: externalId }, config);
  if (target?.type !== alarm.key) {
    throw new Error('This device is not a Prosegur alarm panel.');
  }
  return target.installation;
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 120 s interval does not slip to 180 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher: read the alarm panel at the refresh interval
 * the user chose (`poll_frequency` config, in seconds), by skipping the polls
 * Gladys sends in between. Resolves `true` when the panel was read, `false`
 * when the poll was skipped. A read that throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    if (!hasCredentials(config)) {
      return false;
    }
    const target = await findTarget(gladys, device, config);
    if (target?.type !== alarm.key) {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await alarm.onPoll(gladys, { client: getClient(config), installation: target.installation });
    lastReads.set(device.external_id, now);
    return true;
  };
}

/**
 * Handler of the `test_connection` manifest action: log in and count what the
 * account holds.
 */
export async function testConnection(config) {
  if (!hasCredentials(config)) {
    return {
      en: 'Fill in your Prosegur user and password first, then save.',
      fr: "Renseignez d'abord votre identifiant et votre mot de passe Prosegur, puis enregistrez.",
      de: 'Tragen Sie zuerst Ihren Prosegur-Benutzer und Ihr Passwort ein und speichern Sie.',
      es: 'Introduzca primero su usuario y contraseña de Prosegur y guarde.',
    };
  }
  const list = await refreshInstallations(config);
  const cameras = list.reduce((sum, installation) => sum + installation.cameras.length, 0);
  return {
    en: `Connected: ${list.length} installation(s), ${cameras} camera(s).`,
    fr: `Connecté : ${list.length} installation(s), ${cameras} caméra(s).`,
    de: `Verbunden: ${list.length} Installation(en), ${cameras} Kamera(s).`,
    es: `Conectado: ${list.length} instalación(es), ${cameras} cámara(s).`,
  };
}
