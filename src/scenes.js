// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+): operations a scene author places in
// a scene. Each one is declared in the manifest `scene_actions` field and
// handled here, keyed by that same `key`; index.js registers every entry with
// `gladys.onSceneAction(key, ...)`.
//
// Rules that matter:
//   - `fields` arrive RESOLVED; a `"source": "devices"` field is the chosen
//     device external_id;
//   - resolve an object of the declared `outputs` (scalars only);
//   - throwing fails THIS action only (the scene logs it and continues);
//   - never fire a scene event as a consequence of a received action: the
//     panel states recorded here are not announced (see alarm.applyCode).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { alarm, MODES } from './devices/alarm.js';
import { findAlarm, getClient } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

async function order(gladys, { fields, config }, mode) {
  logger.info(`Scene action ${mode} <- ${fields.device}`);
  const installation = await findAlarm(gladys, fields.device, config);
  const status = await alarm.setMode(gladys, { client: getClient(config), installation, mode });
  return { status };
}

export const SCENE_ACTIONS = {
  arm_alarm(gladys, { fields, config }) {
    const mode = fields.mode === MODES.PARTIAL ? MODES.PARTIAL : MODES.ARMED;
    return order(gladys, { fields, config }, mode);
  },

  disarm_alarm(gladys, { fields, config }) {
    return order(gladys, { fields, config }, MODES.DISARMED);
  },

  async refresh_alarm(gladys, { fields, config }) {
    logger.info(`Scene action refresh_alarm <- ${fields.device}`);
    const installation = await findAlarm(gladys, fields.device, config);
    const client = getClient(config);
    const code = await client.panelStatus(installation.installationId);
    const status = await alarm.applyCode(gladys, installation, code, { announce: false });
    return { status };
  },
};
