import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { cleanEvent } from '../../src/index.mjs';

const lines = [];
for (const level of ['log', 'warn', 'error']) console[level] = line => lines.push(line);
const ASSETS = { fetch: async r => new URL(r.url).pathname === '/' ? new Response('home') : new Response('missing', { status: 404 }) };
const allow = { limit: async () => ({ success: true }) };
const call = (path, init = {}, env = {}) => { lines.length = 0; return worker.fetch(new Request('https://signaldesk.test' + path, init), { ASSETS, EVENTS_LIMIT: allow, ...env }); };
const post = (body, headers = {}, env) => call('/api/events', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }, env);
const logged = () => lines.map(l => JSON.parse(l));
const id = 'ab'.repeat(8);

test('W01 every response has security headers and a trace ID, and is logged once', async () => {
  for (const [path, status] of [['/', 200], ['/nope', 404], ['/api/health', 200], ['/api/nope', 404]]) {
    const r = await call(path);
    assert.equal(r.status, status);
    assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.match(r.headers.get('strict-transport-security'), /max-age=63072000/);
    assert.match(r.headers.get('x-trace-id'), /^[0-9a-f]{32}$/);
    assert.equal(logged().filter(l => l.event === 'request' && l.trace_id === r.headers.get('x-trace-id')).length, 1);
  }
});
test('W02 health reports version, commit and the engine canary', async () => {
  const body = await (await call('/api/health')).json();
  assert.equal(body.status, 'ok');
  assert.match(body.version, /^\d+\.\d+\.\d+$/);
  assert.ok(body.commit);
  assert.equal(body.checks.engine, 'ok');
});
test('W03 a valid traceparent is continued, a bad one replaced', async () => {
  const t = 'a1'.repeat(16);
  assert.equal((await call('/', { headers: { traceparent: '00-' + t + '-' + id + '-01' } })).headers.get('x-trace-id'), t);
  assert.notEqual((await call('/', { headers: { traceparent: '00-' + '0'.repeat(32) + '-' + id + '-01' } })).headers.get('x-trace-id'), '0'.repeat(32));
});
test('W04 only listed event names, fields and codes are logged, never free text', async () => {
  const r = await post({ events: [
    { name: 'decision_saved', workspace: id, trace: id, status: 'validate', evidence: 4, reason: 'SECRET', how: 'SECRET', plan: 'free', simulated: true },
    { name: 'SECRET' }, null, 'SECRET', { name: 'theme_opened', workspace: 'SECRET', mentions: 'SECRET' }] });
  assert.equal(r.status, 204);
  assert.doesNotMatch(lines.join(), /SECRET/);
  const found = logged().filter(l => l.event === 'product_event');
  assert.equal(found.length, 2);
  assert.deepEqual([found[0].status, found[0].evidence, found[0].workspace, found[0].simulated], ['validate', 4, id, true]);
  assert.equal(cleanEvent({ name: 'landing_view', seats: Infinity }).seats, undefined);
});
test('W05 refuses wrong methods, origins, types, sizes and shapes', async () => {
  assert.equal((await call('/api/events')).status, 405);
  assert.equal((await post({ events: [] }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post({ events: [] }, { origin: 'https://signaldesk.test' })).status, 204);
  assert.equal((await post('x', { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await post('{"events":[]}', { 'content-type': 'application/jsonx' })).status, 415);
  assert.equal((await post('{')).status, 400);
  assert.equal((await post('[]')).status, 400);
  assert.equal((await post({ events: 'x' })).status, 422);
  assert.equal((await post({ events: Array(26).fill({ name: 'landing_view' }) })).status, 422);
  assert.equal((await post({ pad: 'x'.repeat(17000), events: [] })).status, 413);
});
test('W06 rate limit fails closed, and the kill switch drops everything', async () => {
  const body = { events: [{ name: 'landing_view' }] }, none = () => assert.equal(logged().some(l => l.event === 'product_event'), false);
  assert.equal((await post(body, {}, { EVENTS_LIMIT: { limit: async () => ({ success: false }) } })).status, 429); none();
  assert.equal((await post(body, {}, { EVENTS_LIMIT: undefined })).status, 503); none();
  assert.equal((await post(body, {}, { EVENTS_LIMIT: { limit: async () => { throw new Error('down'); } } })).status, 500); none();
  assert.equal((await post(body, {}, { COLLECT_EVENTS: 'false' })).status, 204); none();
});
test('W07 logs never hold addresses, query strings, user agents or odd paths', async () => {
  await call('/jo@acme.com?token=SECRET', { headers: { 'cf-connecting-ip': '203.0.113.9', 'user-agent': 'Mozilla/5.0 UNIQUE', cookie: 'a=SECRET' } });
  assert.doesNotMatch(lines.join(), /SECRET|203\.0|UNIQUE|acme/);
  assert.equal(logged()[0].path, 'other');
});
test('W08 pages forbid Cloudflare from adding scripts, other files keep their caching', async () => {
  const file = type => ({ ASSETS: { fetch: async () => new Response('x', { headers: { 'content-type': type, 'cache-control': 'public' } }) } });
  assert.match((await call('/', {}, file('text/html; charset=utf-8'))).headers.get('cache-control'), /no-transform/);
  assert.equal((await call('/app.js', {}, file('text/javascript'))).headers.get('cache-control'), 'public');
});
test('W09 HEAD works like GET without a body, and 405 says what is allowed', async () => {
  const head = await call('/api/health', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const wrong = await call('/api/events');
  assert.equal(wrong.status, 405);
  assert.equal(wrong.headers.get('allow'), 'POST');
});
test('W10 an event number can not carry a phone or card number, and odd IDs are dropped', () => {
  assert.equal(cleanEvent({ name: 'landing_view', evidence: 9876543210 }).evidence, undefined);
  assert.equal(cleanEvent({ name: 'landing_view', evidence: 7 }).evidence, 7);
  assert.equal(cleanEvent({ name: 'landing_view', workspace: ['ab'.repeat(8)] }).workspace, undefined);
});
