import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createPoller, resetService, service } from '../src/devices/index.js';
import { ALARM_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeProsegur } from './helpers.js';

const widget = WIDGETS[ALARM_STATUS_WIDGET];
const config = normalizeConfig({ user: 'me', password: 'pw', country: 'ES' });

let backend;
let gladys;

beforeEach(() => {
  resetService();
  backend = createFakeProsegur();
  service.fetch = backend.fetch;
  gladys = createFakeGladys();
});

const getContent = (cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

test('the content is rendered exactly as sent', async () => {
  // [] = nothing the core would drop, truncate or trim to the content budget.
  assert.deepEqual(validateWidgetContent(await getContent()), []);
});

test('the content shows the panel state and three mode buttons', async () => {
  backend.code = 'AT';
  const panel = { external_id: gladys.externalIds('alarm', 'C-1').device };
  // The state is learnt by polling the panel.
  await createPoller()(gladys, panel, config);
  const content = await getContent();
  const status = content.components.find((component) => component.type === 'status');
  assert.equal(status.items.length, 1);
  assert.equal(status.items[0].label, 'Home');
  assert.equal(status.items[0].value.en, 'Armed');
  assert.equal(status.items[0].color, 'success');
  assert.equal(content.components.filter((component) => component.type === 'button').length, 3);
});

test('without an account the widget explains what to do, and stays valid', async () => {
  const content = await getContent(normalizeConfig());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('every button action is handled and answers a short toast', async () => {
  const buttons = (await getContent()).components.filter((c) => c.type === 'button');
  assert.ok(buttons.length > 0);
  const codes = [];
  for (const { action } of buttons) {
    const message = await widget.action(gladys, {
      actionKey: action.key,
      params: action.params,
      settings: {},
      config,
    });
    codes.push(backend.code);
    assert.ok(message.en && message.fr && message.de && message.es);
    assert.ok(message.en.length <= 200, 'toasts are capped at 200 characters');
  }
  assert.deepEqual(codes, ['AT', 'AP', 'DA']);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
