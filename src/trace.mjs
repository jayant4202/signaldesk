// W3C trace IDs and one structured JSON log line per event, in the same shape as the other jayantgoswami.com apps.
// Never logged: IP addresses, cookies, query strings, request bodies or full user agents.
const TRACEPARENT = /^00-(?!0{32})([0-9a-f]{32})-(?!0{16})([0-9a-f]{16})-[0-9a-f]{2}$/;
const hex = bytes => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('');

/* Continues the caller's trace if it sent a valid traceparent, otherwise starts one. */
export function startTrace(request) {
  const m = TRACEPARENT.exec((request.headers.get('traceparent') || '').trim().toLowerCase());
  const traceId = m ? m[1] : hex(16), spanId = hex(8);
  return { traceId, spanId, parentSpanId: m ? m[2] : null, traceparent: `00-${traceId}-${spanId}-01` };
}
const clientClass = ua => !ua ? 'unknown' : /bot|crawl|spider|slurp|fetch|curl|wget|python|httpclient|headless/i.test(ua) ? 'bot' : /mozilla/i.test(ua) ? 'browser' : 'other';

/* Paths come from strangers and could hold an email address, so unknown ones are logged only as "other". */
const KNOWN_PATH = /^\/(?:$|api\/[a-z]{1,20}$|(?:fonts\/)?[a-z0-9-]{1,40}\.[a-z0-9]{1,6}$)/i;
export const requestFields = (request, url) => ({
  cf_ray: (request.headers.get('cf-ray') || '').slice(0, 40) || null,
  method: request.method, path: KNOWN_PATH.test(url.pathname) ? url.pathname : 'other',
  client: clientClass(request.headers.get('user-agent')), colo: request.cf?.colo || null, country: request.cf?.country || null
});

export function log(level, event, trace, fields = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, trace_id: trace.traceId, span_id: trace.spanId, parent_span_id: trace.parentSpanId, ...fields });
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line);
}
