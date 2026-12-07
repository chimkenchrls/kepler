import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createAppCheck } from './appCheck.ts';
import type { Payload } from './appCheck.ts';

const CERT = 'esPnRuRGsyn6XuGip9eekKMVACdhlQiQ_iQhQiIOAV4';
const NOW = new Date('2026-12-07T04:00:00Z');
const req = { token: 'tok', installId: 'abc', path: '/chat', body: '{"a":1}' };
const hash = (i: string, p: string, b: string) => createHash('sha256').update(`${i}\n${p}\n${b}`, 'utf8').digest('hex');
const good = (): Payload => ({
  requestDetails: { requestPackageName: 'com.chimkenchrls.kepler', requestHash: hash(req.installId, req.path, req.body), timestampMillis: String(NOW.getTime() - 1000) },
  appIntegrity: { appRecognitionVerdict: 'UNRECOGNIZED_VERSION', certificateSha256Digest: [CERT + '='] },
  deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] },
});
const run = (p: Payload | null, r = req) => {
  let calls = 0;
  return createAppCheck(async () => { calls++; return p; }, [CERT], () => NOW)(r).then((ok) => ({ ok, calls }));
};
const edit = (f: (p: any) => void) => { const p = good(); f(p); return p; };

test('a good payload passes', async () => assert.equal((await run(good())).ok, true));
test('PLAY_RECOGNIZED passes', async () => assert.equal((await run(edit((p) => { p.appIntegrity.appRecognitionVerdict = 'PLAY_RECOGNIZED'; }))).ok, true));
test('padding on either side is ignored', async () => {
  const ok = await createAppCheck(async () => edit((p) => { p.appIntegrity.certificateSha256Digest = [CERT]; }), [CERT + '='], () => NOW)(req);
  assert.equal(ok, true);
});
test('empty token is refused without asking Google', async () => {
  const r = await run(good(), { ...req, token: '' });
  assert.deepEqual(r, { ok: false, calls: 0 });
});

const refused: [string, Payload | null][] = [
  ['null', null],
  ['empty payload', {}],
  ['wrong package', edit((p) => { p.requestDetails.requestPackageName = 'com.evil'; })],
  ['hash of another body', edit((p) => { p.requestDetails.requestHash = hash('abc', '/chat', 'x'); })],
  ['hash of another path', edit((p) => { p.requestDetails.requestHash = hash('abc', '/read', req.body); })],
  ['hash of another install', edit((p) => { p.requestDetails.requestHash = hash('zzz', '/chat', req.body); })],
  ['5 minutes old', edit((p) => { p.requestDetails.timestampMillis = String(NOW.getTime() - 5 * 60_000); })],
  ['2 hours old', edit((p) => { p.requestDetails.timestampMillis = String(NOW.getTime() - 7_200_000); })],
  ['more than a minute ahead', edit((p) => { p.requestDetails.timestampMillis = String(NOW.getTime() + 61_000); })],
  ['no timestamp', edit((p) => { delete p.requestDetails.timestampMillis; })],
  ['non-numeric timestamp', edit((p) => { p.requestDetails.timestampMillis = 'soon'; })],
  ['unknown certificate', edit((p) => { p.appIntegrity.certificateSha256Digest = ['nope']; })],
  ['no certificate', edit((p) => { delete p.appIntegrity.certificateSha256Digest; })],
  ['UNEVALUATED', edit((p) => { p.appIntegrity.appRecognitionVerdict = 'UNEVALUATED'; })],
  ['no device verdict', edit((p) => { p.deviceIntegrity = {}; })],
  ['only basic integrity', edit((p) => { p.deviceIntegrity.deviceRecognitionVerdict = ['MEETS_BASIC_INTEGRITY']; })],
];
for (const [name, p] of refused) test(`refused: ${name}`, async () => assert.equal((await run(p)).ok, false));

test('a failing decode throws', async () => {
  const check = createAppCheck(async () => { throw new Error('google down'); }, [CERT], () => NOW);
  await assert.rejects(check(req), /google down/);
});

import { googleDecode } from './appCheck.ts';
const fake = (status: number, data: unknown) => {
  const calls: any[] = [];
  return { calls, decode: googleDecode(async (o) => { calls.push(o); return { status, data }; }) };
};
test('googleDecode posts integrityToken to the package URL and returns the payload', async () => {
  const f = fake(200, { tokenPayloadExternal: { requestDetails: {} } });
  assert.deepEqual(await f.decode('tok'), { requestDetails: {} });
  assert.equal(f.calls[0].url, 'https://playintegrity.googleapis.com/v1/com.chimkenchrls.kepler:decodeIntegrityToken');
  assert.deepEqual(f.calls[0].data, { integrityToken: 'tok' });
});
test('googleDecode: 400 is null, 2xx without a payload is null', async () => {
  assert.equal(await fake(400, { error: { message: 'bad' } }).decode('t'), null);
  assert.equal(await fake(200, {}).decode('t'), null);
});
test('googleDecode: other statuses throw (the real client rejects them via validateStatus)', async () => {
  const decode = googleDecode(async (o) => { assert.equal(o.validateStatus(503), false); assert.equal(o.validateStatus(400), true); throw new Error('503'); });
  await assert.rejects(decode('t'), /503/);
});
