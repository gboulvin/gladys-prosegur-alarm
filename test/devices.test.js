import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  buildDiscoveredDevices,
  createPoller,
  findTarget,
  getClient,
  resetService,
  service,
  testConnection,
} from '../src/devices/index.js';
import {
  alarm,
  MODES,
  STATUS_CHANGED_TRIGGER,
  ALARM_TRIGGERED_TRIGGER,
} from '../src/devices/alarm.js';
import { camera, timing } from '../src/devices/camera.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeProsegur } from './helpers.js';

const config = normalizeConfig({ user: 'me', password: 'pw', country: 'ES' });
let backend;
let gladys;

beforeEach(() => {
  resetService();
  backend = createFakeProsegur();
  service.fetch = backend.fetch;
  gladys = createFakeGladys();
  timing.imageWaitMs = 0;
});

const alarmDevice = () => ({ external_id: gladys.externalIds('alarm', 'C-1').device });

test('without credentials nothing is discovered and nothing is requested', async () => {
  assert.deepEqual(await buildDiscoveredDevices(gladys, normalizeConfig()), []);
  assert.equal(backend.calls.length, 0);
});

test('one alarm panel per installation and one device per camera, and Gladys accepts them', async () => {
  const devices = await buildDiscoveredDevices(gladys, config);
  assert.deepEqual(
    devices.map((device) => device.external_id),
    [gladys.externalIds('alarm', 'C-1').device, gladys.externalIds('camera', 'cam1').device],
  );
  // The SDK fake checks the payload like the host API does.
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  for (const device of await buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('only the alarm panel is polled', async () => {
  const [panel, cam] = await buildDiscoveredDevices(gladys, config);
  assert.equal(panel.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(panel.should_poll, true);
  assert.equal(cam.poll_frequency, undefined);
});

test('findTarget resolves panels and cameras, refreshing once after a restart', async () => {
  const panel = await findTarget(gladys, alarmDevice(), config);
  assert.equal(panel.type, 'alarm');
  const cam = await findTarget(
    gladys,
    { external_id: gladys.externalIds('camera', 'cam1').device },
    config,
  );
  assert.equal(cam.type, 'camera');
  assert.equal(cam.camera.id, 'cam1');
  assert.equal(await findTarget(gladys, { external_id: 'nope' }, config), undefined);
});

test('a poll publishes the panel features and the status text', async () => {
  backend.code = 'AT';
  const pollDevice = createPoller();
  assert.equal(await pollDevice(gladys, alarmDevice(), config), true);
  const id = gladys.externalIds('alarm', 'C-1');
  assert.equal(gladys.fake.lastState(id.feature('armed')), 1);
  assert.equal(gladys.fake.lastState(id.feature('partial')), 0);
  assert.equal(gladys.fake.lastState(id.feature('triggered')), 0);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read is not a transition');
});

test('a status change fires alarm_status_changed once, and alarm_triggered on an intrusion', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const pollDevice = createPoller();
  const fast = normalizeConfig({ ...config, poll_frequency: 60 });
  await pollDevice(gladys, alarmDevice(), fast);

  backend.code = 'AT';
  t.mock.timers.tick(60_000);
  await pollDevice(gladys, alarmDevice(), fast);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, STATUS_CHANGED_TRIGGER);
  assert.deepEqual(gladys.fake.sceneEvents[0].data, {
    device: alarmDevice().external_id,
    installation: 'Home',
    status: 'armed',
    previous_status: 'disarmed',
  });

  // No change, no event.
  t.mock.timers.tick(60_000);
  await pollDevice(gladys, alarmDevice(), fast);
  assert.equal(gladys.fake.sceneEvents.length, 1);

  backend.code = 'LE';
  t.mock.timers.tick(60_000);
  await pollDevice(gladys, alarmDevice(), fast);
  assert.deepEqual(
    gladys.fake.sceneEvents.slice(1).map((event) => event.key),
    [STATUS_CHANGED_TRIGGER, ALARM_TRIGGERED_TRIGGER],
  );
});

test('the poller reads at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const pollDevice = createPoller();
  const everyFiveMinutes = normalizeConfig({ ...config, poll_frequency: 300 });
  assert.equal(await pollDevice(gladys, alarmDevice(), everyFiveMinutes), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pollDevice(gladys, alarmDevice(), everyFiveMinutes), false);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(gladys, alarmDevice(), everyFiveMinutes), true);
});

test('the poller retries a failed read at the next poll', async () => {
  let down = false;
  service.fetch = async (...args) => {
    if (down) {
      throw new Error('network down');
    }
    return backend.fetch(...args);
  };
  const pollDevice = createPoller();
  await findTarget(gladys, alarmDevice(), config);
  down = true;
  await assert.rejects(pollDevice(gladys, alarmDevice(), config), /network down/);
  down = false;
  assert.equal(await pollDevice(gladys, alarmDevice(), config), true, 'not delayed by the failure');
});

test('onSetValue arms, partially arms and disarms the panel without announcing it', async () => {
  const target = await findTarget(gladys, alarmDevice(), config);
  const id = gladys.externalIds('alarm', 'C-1');
  const set = (key, value) =>
    alarm.onSetValue(gladys, {
      client: getClient(config),
      installation: target.installation,
      feature: { external_id: id.feature(key) },
      value,
    });
  await set('armed', 1);
  assert.equal(backend.code, 'AT');
  assert.equal(gladys.fake.lastState(id.feature('armed')), 1);
  await set('partial', 1);
  assert.equal(backend.code, 'AP');
  await set('armed', 0);
  assert.equal(backend.code, 'DA');
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('setMode refuses an unknown mode', async () => {
  const { installation } = await findTarget(gladys, alarmDevice(), config);
  await assert.rejects(
    alarm.setMode(gladys, { client: getClient(config), installation, mode: 'party' }),
    /Unknown alarm mode/,
  );
  assert.ok(Object.values(MODES).length === 3);
});

test('onGetImage requests a picture and returns the last one as a data string', async () => {
  const target = await findTarget(
    gladys,
    { external_id: gladys.externalIds('camera', 'cam1').device },
    config,
  );
  const image = await camera.onGetImage(gladys, { client: getClient(config), ...target });
  assert.equal(image, `image/jpg;base64,${backend.image.toString('base64')}`);
  assert.ok(backend.calls.some((call) => call.path === '/installation/I-1/images'));
});

test('onGetImage refuses a picture Gladys would reject', async () => {
  const target = await findTarget(
    gladys,
    { external_id: gladys.externalIds('camera', 'cam1').device },
    config,
  );
  backend.image = Buffer.alloc(120_000, 1);
  await assert.rejects(
    camera.onGetImage(gladys, { client: getClient(config), ...target }),
    /too large/,
  );
});

test('testConnection counts the installations and cameras, and asks for credentials first', async () => {
  const ok = await testConnection(config);
  assert.match(ok.en, /1 installation\(s\), 1 camera\(s\)/);
  assert.ok(ok.fr && ok.de && ok.es);
  const missing = await testConnection(normalizeConfig());
  assert.match(missing.en, /Fill in/);
});
