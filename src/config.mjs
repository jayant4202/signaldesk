// Server settings: Worker variables (wrangler.jsonc or the dashboard), clamped to safe ranges. See docs/engineering/SETUP.md.
const int = (v, fallback, min, max) => { const n = Number.parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };
const flag = (v, fallback) => (v === undefined || v === '' ? fallback : /^(1|true|on|yes)$/i.test(String(v)));

export const loadConfig = (env = {}) => ({
  collectEvents: flag(env.COLLECT_EVENTS, true),
  maxBodyBytes: int(env.MAX_BODY_BYTES, 16384, 1024, 65536),
  maxEventsPerRequest: int(env.MAX_EVENTS_PER_REQUEST, 25, 1, 100)
});
