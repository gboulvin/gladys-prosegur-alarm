// -----------------------------------------------------------------------------
// Device type: ALARM PANEL (one per Prosegur installation / contract).
//
// Features:
//   - armed      : switch, read/write. 1 = fully armed, 0 = disarmed;
//   - partial    : switch, read/write. 1 = partially armed, 0 = disarmed;
//   - triggered  : siren sensor, 1 while the alarm is going off;
//   - status     : text sensor, the normalized state (`armed`, `partial`...).
//
// The panel status is read by polling (the cloud has no push channel) and
// fires scene triggers when it changes.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { ALARM_STATES, PANEL_CODES, stateOfCode } from '../prosegur.js';

const DEVICE_TYPE = 'alarm';

const logger = createLogger({ name: DEVICE_TYPE });

const FEATURE = { ARMED: 'armed', PARTIAL: 'partial', TRIGGERED: 'triggered', STATUS: 'status' };

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const STATUS_CHANGED_TRIGGER = 'alarm_status_changed';
export const ALARM_TRIGGERED_TRIGGER = 'alarm_triggered';

// What a user (or a scene) can ask the panel for, and the code it sends.
export const MODES = { ARMED: 'armed', PARTIAL: 'partial', DISARMED: 'disarmed' };
const CODE_BY_MODE = {
  [MODES.ARMED]: PANEL_CODES.ARMED,
  [MODES.PARTIAL]: PANEL_CODES.PARTIAL,
  [MODES.DISARMED]: PANEL_CODES.DISARMED,
};

export const alarm = {
  key: DEVICE_TYPE,

  // Scene triggers this device type fires (checked against the manifest).
  sceneTriggers: [STATUS_CHANGED_TRIGGER, ALARM_TRIGGERED_TRIGGER],

  // The platform id is the contract id, never the label.
  deviceExternalId(gladys, installation) {
    return gladys.externalIds(DEVICE_TYPE, installation.contractId).device;
  },

  buildDevice(gladys, installation) {
    const ids = gladys.externalIds(DEVICE_TYPE, installation.contractId);
    const binary = (name, key, category, type, readOnly) => ({
      name,
      external_id: ids.feature(key),
      category,
      type,
      min: 0,
      max: 1,
      read_only: readOnly,
      has_feedback: !readOnly,
      keep_history: true,
    });
    return {
      name: `Prosegur ${installation.description}`,
      external_id: ids.device,
      // Gladys polls once a minute at most; the user's own interval is applied
      // by the poll dispatcher (createPoller in ./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        binary(
          'Armed',
          FEATURE.ARMED,
          DEVICE_FEATURE_CATEGORIES.SWITCH,
          DEVICE_FEATURE_TYPES.SWITCH.BINARY,
          false,
        ),
        binary(
          'Partially armed',
          FEATURE.PARTIAL,
          DEVICE_FEATURE_CATEGORIES.SWITCH,
          DEVICE_FEATURE_TYPES.SWITCH.BINARY,
          false,
        ),
        binary(
          'Alarm triggered',
          FEATURE.TRIGGERED,
          DEVICE_FEATURE_CATEGORIES.SIREN,
          DEVICE_FEATURE_TYPES.SIREN.BINARY,
          true,
        ),
        {
          name: 'Status',
          external_id: ids.feature(FEATURE.STATUS),
          category: DEVICE_FEATURE_CATEGORIES.TEXT,
          type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
          // No range for a text feature, but Gladys still requires 0/0.
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
      ],
    };
  },

  /**
   * Record a panel status: publish the features and, when `announce` is set,
   * fire the scene triggers if the state changed since the last read.
   *
   * A status caused by our own command is recorded with `announce: false`: a
   * scene event as a consequence of a received action could loop a scene
   * through the integration.
   */
  async applyCode(gladys, installation, code, { announce }) {
    const ids = gladys.externalIds(DEVICE_TYPE, installation.contractId);
    const previous = installation.state;
    const state = stateOfCode(code);
    installation.code = code;
    installation.state = state;

    await gladys.publishStates([
      {
        device_feature_external_id: ids.feature(FEATURE.ARMED),
        state: state === ALARM_STATES.ARMED ? 1 : 0,
      },
      {
        device_feature_external_id: ids.feature(FEATURE.PARTIAL),
        state: state === ALARM_STATES.PARTIAL ? 1 : 0,
      },
      {
        device_feature_external_id: ids.feature(FEATURE.TRIGGERED),
        state: state === ALARM_STATES.TRIGGERED ? 1 : 0,
      },
    ]);
    await gladys.publishState(ids.feature(FEATURE.STATUS), { text: state });

    if (!announce || previous === undefined || previous === state) {
      return state;
    }
    // One event per TRANSITION, never one per poll. `data` is flat and only
    // carries keys the triggers declare.
    const data = { device: ids.device, installation: installation.description, status: state };
    await gladys.publishSceneEvent(STATUS_CHANGED_TRIGGER, { ...data, previous_status: previous });
    if (state === ALARM_STATES.TRIGGERED) {
      await gladys.publishSceneEvent(ALARM_TRIGGERED_TRIGGER, {
        device: ids.device,
        installation: installation.description,
      });
    }
    return state;
  },

  async onPoll(gladys, { client, installation }) {
    logger.info(`Polling the panel status of ${installation.contractId}`);
    const code = await client.panelStatus(installation.installationId);
    await alarm.applyCode(gladys, installation, code, { announce: true });
  },

  /** Order the panel to a mode (`MODES`) and publish the expected status. */
  async setMode(gladys, { client, installation, mode }) {
    const code = CODE_BY_MODE[mode];
    if (!code) {
      throw new Error(`Unknown alarm mode: ${mode}`);
    }
    logger.info(`Ordering ${installation.contractId} to ${mode}`);
    await client.setStatus(installation.installationId, code);
    return alarm.applyCode(gladys, installation, code, { announce: false });
  },

  // A switch feature is a command: 1 = turn on that mode, 0 = disarm.
  async onSetValue(gladys, { client, installation, feature, value }) {
    const key = feature.external_id.split(':').pop();
    let mode = MODES.DISARMED;
    if (Number(value) === 1) {
      mode = key === FEATURE.PARTIAL ? MODES.PARTIAL : MODES.ARMED;
    }
    await alarm.setMode(gladys, { client, installation, mode });
  },
};
