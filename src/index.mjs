// SignalDesk gateway: static files, trace IDs, security headers, health and anonymous usage events.
// Customer comments never reach it. They are analysed and stored in the visitor's browser.
import APP from '../public/config.js';
import ENGINE from '../public/engine.js';
import { BUILD } from './generated/build.mjs';
import { loadConfig } from './config.mjs';
import { AppError, SECURITY_HEADERS, json, readJson, withHeaders } from './http.mjs';
import { log, requestFields, startTrace } from './trace.mjs';

const ROUTES = { 'GET /api/health': health, 'POST /api/events': events };

/* Canary: the built-in sample must still give 4, 3 and 1 mentions, all traceable. */
function health({ cfg }) {
  const result = ENGINE.analyse(APP.sample.join('\n'), ENGINE.safeConfig(APP));
  const ok = result.ok && result.checks.dropped === 0 && result.themes.map(t => t.mentions).join() === '4,3,1';
  return json({ status: ok ? 'ok' : 'down', ...BUILD, checks: { engine: ok ? 'ok' : 'failing', events: cfg.collectEvents ? 'on' : 'off' } }, ok ? 200 : 503);
}

/* Accepts only listed event names and fields, and only true/false, listed codes and numbers too small to be a phone number. Free text can't get through. */
export function cleanEvent(raw) {
  if (!raw || typeof raw !== 'object' || !APP.events.names.includes(raw.name)) return null;
  const out = { name: raw.name };
  for (const key of ['workspace', 'trace']) if (typeof raw[key] === 'string' && /^[0-9a-f]{16}$/.test(raw[key])) out[key] = raw[key];
  for (const key of APP.events.fields) {
    const value = raw[key];
    if (typeof value === 'boolean' || (typeof value === 'number' && Math.abs(value) < 1e9) || APP.events.codes.includes(value)) out[key] = value;
  }
  return out;
}

async function events({ request, env, cfg, trace }) {
  if (!cfg.collectEvents) return new Response(null, { status: 204 });
  // The address is only a counter key inside Cloudflare's limiter. It is never logged or stored. No limiter, no logging.
  const allowed = env.EVENTS_LIMIT && await env.EVENTS_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'local' });
  if (!allowed) throw new AppError(503, 'limiter_missing', 'Usage events are off right now.');
  if (!allowed.success) throw new AppError(429, 'rate_limited', 'Too many requests. Wait a minute, then try again.');
  const body = await readJson(request, cfg.maxBodyBytes);
  if (!Array.isArray(body.events) || body.events.length > cfg.maxEventsPerRequest) throw new AppError(422, 'bad_events', 'Send a short list of events.');
  for (const raw of body.events) {
    const event = cleanEvent(raw);
    if (!event) continue;
    const { name, trace: analysis, ...fields } = event;
    log('info', 'product_event', trace, { name, analysis_trace: analysis, ...fields });
  }
  return new Response(null, { status: 204 });
}

function route(ctx) {
  const { request, url } = ctx, handler = ROUTES[`${request.method === 'HEAD' ? 'GET' : request.method} ${url.pathname}`];
  if (!handler) {
    const allow = Object.keys(ROUTES).filter(r => r.endsWith(' ' + url.pathname)).map(r => r.split(' ')[0].replace('GET', 'GET, HEAD')).join(', ');
    if (allow) throw new AppError(405, 'method_not_allowed', 'That method isn’t allowed here.', { Allow: allow });
    throw new AppError(404, 'not_found', 'There’s nothing at this address.');
  }
  // Browsers always send Origin on a cross-site POST.
  const origin = request.headers.get('origin');
  if (request.method === 'POST' && origin && origin !== url.origin) throw new AppError(403, 'cross_origin', 'Requests from other sites aren’t allowed.');
  return handler(ctx);
}

export default {
  async fetch(request, env) {
    const started = Date.now(), url = new URL(request.url), trace = startTrace(request), isApi = url.pathname.startsWith('/api/');
    let response, code;
    try {
      response = isApi ? await route({ request, url, env, trace, cfg: loadConfig(env) }) : await env.ASSETS.fetch(request);
      // Stops Cloudflare adding its own scripts to the page. The security policy would block them anyway.
      if ((response.headers.get('content-type') || '').startsWith('text/html')) response = withHeaders(response, { 'Cache-Control': 'public, max-age=0, must-revalidate, no-transform' });
    } catch (error) {
      const known = error instanceof AppError;
      code = known ? error.code : 'internal';
      if (!known) log('error', 'unhandled', trace, { reason: String(error?.message).slice(0, 200) });
      response = json({ error: { code, message: known ? error.message : 'Something went wrong on our side. Please try again.', traceId: trace.traceId } }, known ? error.status : 500);
      if (known) response = withHeaders(response, error.headers);
    }
    log(response.status >= 500 ? 'error' : 'info', 'request', trace, { ...requestFields(request, url), status: response.status, duration_ms: Date.now() - started, error_code: code, version: BUILD.version });
    if (request.method === 'HEAD') response = new Response(null, response);
    return withHeaders(response, { ...SECURITY_HEADERS, 'X-Trace-Id': trace.traceId, traceparent: trace.traceparent });
  }
};
