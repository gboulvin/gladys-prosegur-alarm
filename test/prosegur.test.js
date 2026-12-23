import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProsegurClient, ProsegurError, stateOfCode } from '../src/prosegur.js';
import { createFakeProsegur } from './helpers.js';

const credentials = { user: 'me', password: 'pw', country: 'ES' };

test('stateOfCode maps the panel codes, error variants included', () => {
  assert.equal(stateOfCode('AT'), 'armed');
  assert.equal(stateOfCode('EAT-COM'), 'armed');
  assert.equal(stateOfCode('AP'), 'partial');
  assert.equal(stateOfCode('DA'), 'disarmed');
  assert.equal(stateOfCode('LE'), 'triggered');
  assert.equal(stateOfCode('nope'), 'unknown');
});

test('the client logs in once and sends the token', async () => {
  const backend = createFakeProsegur();
  const client = new ProsegurClient(credentials, backend.fetch);
  const [install] = await client.listInstallations();
  assert.equal(install.contractId, 'C-1');
  assert.deepEqual(install.cameras, [{ id: 'cam1', description: 'Hall' }]);
  await client.panelStatus('I-1');
  assert.equal(backend.loginCount, 1);
});

test('the client logs in again when the token expired, once', async () => {
  const backend = createFakeProsegur();
  const client = new ProsegurClient(credentials, backend.fetch);
  await client.listInstallations();
  backend.rejectNextCall = true;
  assert.equal(await client.panelStatus('I-1'), 'DA');
  assert.equal(backend.loginCount, 2);
});

test('a refused login is an error', async () => {
  const backend = createFakeProsegur();
  const client = new ProsegurClient({ ...credentials, password: 'wrong' }, backend.fetch);
  await assert.rejects(client.listInstallations(), ProsegurError);
});

test('setStatus and requestImage send what the API expects', async () => {
  const backend = createFakeProsegur();
  const client = new ProsegurClient(credentials, backend.fetch);
  await client.setStatus('I-1', 'AT');
  await client.requestImage('I-1', 'cam1');
  assert.deepEqual(
    backend.calls
      .filter((call) => call.path !== '/access/login')
      .map((call) => [call.method, call.path, call.body]),
    [
      ['PUT', '/installation/I-1/status', { statusCode: 'AT' }],
      ['POST', '/installation/I-1/images', ['cam1']],
    ],
  );
});

test('every Prosegur request carries a deadline', async () => {
  const backend = createFakeProsegur();
  const client = new ProsegurClient(credentials, backend.fetch);
  await client.listInstallations();
  await client.setStatus('I-1', 'AT');
  assert.equal(backend.calls.length, 3);
  for (const call of backend.calls) assert.ok(call.signal instanceof AbortSignal, call.path);
});
