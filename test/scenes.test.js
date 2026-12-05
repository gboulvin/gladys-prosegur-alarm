import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { resetService, service } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeProsegur } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ user: 'me', password: 'pw', country: 'ES' });
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

let backend;
let gladys;
let device;

beforeEach(() => {
  resetService();
  backend = createFakeProsegur();
  service.fetch = backend.fetch;
  gladys = createFakeGladys();
  device = gladys.externalIds('alarm', 'C-1').device;
});

function assertDeclaredOutputs(key, outputs) {
  const declared = keysOf(manifest.scene_actions.find((action) => action.key === key).outputs);
  for (const output of Object.keys(outputs)) {
    assert.ok(
      declared.includes(output),
      `output "${output}" is not declared, the core would drop it`,
    );
  }
}

test('arm_alarm arms totally by default and partially on request', async () => {
  const total = await SCENE_ACTIONS.arm_alarm(gladys, { fields: { device }, config });
  assert.deepEqual(total, { status: 'armed' });
  assert.equal(backend.code, 'AT');
  assertDeclaredOutputs('arm_alarm', total);

  const partial = await SCENE_ACTIONS.arm_alarm(gladys, {
    fields: { device, mode: 'partial' },
    config,
  });
  assert.deepEqual(partial, { status: 'partial' });
  assert.equal(backend.code, 'AP');
});

test('disarm_alarm disarms the panel', async () => {
  backend.code = 'AT';
  const outputs = await SCENE_ACTIONS.disarm_alarm(gladys, { fields: { device }, config });
  assert.deepEqual(outputs, { status: 'disarmed' });
  assert.equal(backend.code, 'DA');
  assertDeclaredOutputs('disarm_alarm', outputs);
});

test('refresh_alarm reads the status without announcing it', async () => {
  backend.code = 'LE';
  const outputs = await SCENE_ACTIONS.refresh_alarm(gladys, { fields: { device }, config });
  assert.deepEqual(outputs, { status: 'triggered' });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no event as a consequence of an action');
  assertDeclaredOutputs('refresh_alarm', outputs);
});

test('an action aimed at something else than a panel fails', async () => {
  const camera = gladys.externalIds('camera', 'cam1').device;
  await assert.rejects(
    SCENE_ACTIONS.disarm_alarm(gladys, { fields: { device: camera }, config }),
    /not a Prosegur alarm panel/,
  );
});
