import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../../public/engine.js'), raw = require('../../public/config.js'), C = E.safeConfig(raw);
const sample = C.sample.join('\n');
const run = lines => E.analyse(Array.isArray(lines) ? lines.join('\n') : lines, C);

test('U01 counts comments by line, not by the letter n (original showed 34 for 8)', () => {
  assert.equal(E.count(sample), 8);
  assert.equal(E.count('one\ntwo\nthree'), 3);
  assert.equal(E.count('a\r\nb\rc\n\n  \n'), 3);
});
test('U02 sample gives the 4, 3 and 1 split in the product document', () => {
  const r = run(sample);
  assert.deepEqual(r.themes.map(t => [t.id, t.mentions]), [['export', 4], ['reporting', 3], ['access', 1]]);
  assert.deepEqual(r.next, { kind: 'one', ids: ['export'] });
  assert.equal(r.themes[2].level, 'single');
});
test('U03 different feedback gives different themes (original always showed the sample result)', () => {
  const r = run(['The app crashes on launch', 'Constant crashes since the update', 'Search is useless', 'Login fails daily', 'My password reset never arrives']);
  assert.equal(r.themes.some(t => t.id === 'export'), false);
  assert.equal(r.themes.find(t => t.id === 'reliability').mentions, 2);
});
test('U04 quotes are the whole source comment, never shortened', () => {
  const r = run(sample);
  assert.match(r.comments[2].text, /I still use spreadsheets\.$/);
});
test('U05 input rules: empty, too few, repeats, too many, too long, too big', () => {
  const lines = n => Array.from({ length: n }, (_, i) => 'export number ' + i);
  assert.equal(run('  \n ').error.code, 'empty');
  assert.equal(run(lines(4)).error.code, 'few');
  assert.deepEqual(run(['a', 'A', 'a ', 'b', 'c', 'd']).error, { code: 'few', count: 4, duplicates: 2, min: 5 });
  assert.equal(run(lines(5)).ok, true);
  assert.equal(run(lines(100)).ok, true);
  assert.equal(run(lines(101)).error.code, 'many');
  assert.deepEqual(run([...lines(5), 'x'.repeat(601)]).error, { code: 'long', line: 6, max: 600 });
  assert.equal(run(Array.from({ length: 80 }, (_, i) => i + 'y'.repeat(500))).error.code, 'total');
});
test('U06 bullets, numbering and wrapping quotes are removed, real numbers stay', () => {
  const r = run(['- “export a”', '2) export b', '* export c', '3 people asked for export', "1. can't export"]);
  assert.deepEqual(r.comments.map(c => c.text), ['export a', 'export b', 'export c', '3 people asked for export', "can't export"]);
});
test('U07 masks emails, cards and phones, keeps dates and amounts', () => {
  assert.equal(E.mask('mail jo.b+x@acme.co.uk now').text, 'mail [email] now');
  assert.equal(E.mask('card 4242 4242 4242 4242').text, 'card [card]');
  assert.equal(E.mask('ring +1 (415) 555-0134').text, 'ring [number]');
  assert.equal(E.mask('id 123-45-6789').text, 'id [number]');
  assert.equal(E.mask('pay asha.k@okhdfcbank please').text, 'pay [upi] please');
  assert.equal(E.mask('PAN ABCDE1234F here').text, 'PAN [pan] here');
  assert.equal(E.mask('aadhaar 1234 5678 9012').text, 'aadhaar [number]');
  for (const s of ['on 2026-12-24', 'paid $1,250.00 for 12 seats', 'version 10.2.1']) assert.equal(E.mask(s).text, s);
});
test('U08 checker drops invented, altered and double-counted evidence', () => {
  const comments = [{ id: 'C1', text: 'need export' }, { id: 'C2', text: 'slow page' }];
  const theme = (id, evidence) => ({ id, label: id, outcome: '', questions: [], strength: 1, evidence });
  const good = { id: 'C1', hits: [{ start: 5, end: 11, text: 'export' }] };
  const r = E.check(comments, { aside: [], themes: [
    theme('real', [good, { id: 'C9', hits: good.hits }]),
    theme('altered', [{ id: 'C2', hits: [{ start: 0, end: 4, text: 'fast' }] }]),
    theme('unsupported', [{ id: 'C2', hits: [] }]),
    theme('double', [good])
  ] }, C);
  assert.deepEqual(r.themes.map(t => [t.id, t.mentions]), [['real', 1]]);
  assert.deepEqual(r.checks, { claims: 5, dropped: 4, rejected: 3 });
  assert.deepEqual(r.aside, [{ id: 'C2', why: 'unmatched' }]);
});
test('U09 praise is set aside, complaints with praise are not', () => {
  const r = run([...C.sample, 'Love it, great product', 'Great, but export is broken']);
  assert.equal(r.aside.find(a => a.id === 'C9').why, 'praise');
  assert.equal(r.aside.some(a => a.id === 'C10'), false);
});
test('U10 no pattern gives no recommendation, a tie names every tied theme', () => {
  assert.equal(run(['alpha', 'bravo', 'charlie', 'delta', 'foxtrot']).next.kind, 'none');
  const tie = run(['export a', 'export b', 'app crashes', 'more crashes', 'zebra']);
  assert.equal(tie.next.kind, 'tie');
  assert.equal(tie.next.ids.length, 2);
});
test('U11 comments outside the dictionary group by a shared word', () => {
  const r = run(['Add dark mode', 'Dark theme at night', 'Export csv', 'Export pdf', 'zebra']);
  const t = r.themes.find(x => x.basis === 'word');
  assert.equal(t.mentions, 2);
  assert.match(t.label, /dark/);
});
test('U12 moving a comment recounts everything and empties themes cleanly', () => {
  let r = E.move(run(sample), 'C5', 'export', C);
  assert.deepEqual(r.themes.map(t => t.mentions), [5, 3]);
  r = E.move(r, 'C5', 'new', C);
  assert.equal(r.themes.find(t => t.label === 'New theme').mentions, 1);
  r = E.move(r, 'C5', 'aside', C);
  assert.deepEqual(r.aside, [{ id: 'C5', why: 'moved' }]);
  assert.equal(E.move(r, 'C99', 'export', C), r);
});
test('U13 CSV cells cannot run as formulas, quotes are escaped', () => {
  const r = run(['=HYPERLINK("http://x") export', '+export', '@export', 'say "export"', 'export, please']);
  const csv = E.toCsv(r, { export: { status: 'reject', reason: '=1+1' } });
  assert.doesNotMatch(csv, /(^|,)"[=+@]/m);
  assert.match(csv, /"say ""export"""/);
});
test('U14 brief carries every comment, decision and the frequency warning', () => {
  const r = run(sample), labels = { status: { validate: 'Validate next' }, checks: Object.fromEntries(C.checks) };
  const md = E.toBrief(r, { export: { status: 'validate', reason: 'Big accounts', checked: ['value'] } }, labels, 'today');
  for (const c of r.comments) assert.ok(md.includes(c.id + ': ' + c.text));
  assert.match(md, /Validate next[\s\S]*Big accounts[\s\S]*Value of the accounts/);
  assert.match(md, /do not show business impact/);
});
test('U15 bad config values fall back or clamp', () => {
  const c = E.safeConfig({ ...raw, limits: { maxComments: 1e9 }, synthesis: { maxThemes: -4 }, plans: [{ ...raw.plans[0], analyses: NaN, price: 'x', history: 1e9 }, raw.plans[3]] });
  assert.equal(c.limits.maxComments, 500);
  assert.deepEqual([c.plans[0].analyses, c.plans[0].price, c.plans[0].history, c.plans[1].analyses], [3, 0, 365, null]);
  assert.equal(c.synthesis.maxThemes, 3);
});
test('U16 dictionary is well formed', () => {
  assert.equal(new Set(C.themes.map(t => t.id)).size, C.themes.length);
  for (const t of C.themes) { assert.ok(t.label.length <= C.limits.nameChars && t.outcome && t.questions.length === 3, t.id); assert.ok(t.terms.every(([w, n]) => w && n > 0), t.id); }
});
test('U17 3,000 random inputs: every comment once, every highlight exact, counts add up', () => {
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  const bits = [...C.themes.flatMap(t => t.terms.map(([w]) => w.replaceAll('*', 'ing'))), 'love', 'but', '’', '<b>', '日本', '🙂', 'jo@x.io', '=1', 'zebra', 'walnut', '4242424242424242'];
  for (let i = 0; i < 3000; i++) {
    const r = run(Array.from({ length: 5 + rnd(20) }, (_, k) => k + ' ' + Array.from({ length: 1 + rnd(8) }, () => bits[rnd(bits.length)]).join(' ')));
    assert.ok(r.ok);
    const ids = [...r.themes.flatMap(t => t.evidence.map(e => e.id)), ...r.aside.map(a => a.id)];
    assert.deepEqual([...ids].sort(), r.comments.map(c => c.id).sort());
    assert.ok(r.themes.length <= C.synthesis.maxThemes);
    assert.equal(r.checks.dropped, 0);
    for (const t of r.themes) { assert.equal(t.mentions, t.evidence.length); for (const e of t.evidence) for (const h of e.hits) assert.equal(r.comments.find(c => c.id === e.id).text.slice(h.start, h.end), h.text); }
  }
});
test('U18 the largest allowed input finishes in under a second', () => {
  const t0 = performance.now();
  run(Array.from({ length: 100 }, (_, i) => i + ' ' + 'a@'.repeat(70) + '1 '.repeat(70)));
  run('('.repeat(29999));
  assert.ok(performance.now() - t0 < 1000);
});
test('U19 a malformed draft from any provider is handled safely', () => {
  const { comments } = E.parse(sample, C.limits), meta = { ok: true, duplicates: 0, masked: 0 };
  for (const draft of [null, undefined, 'text', {}, { themes: 'x', aside: 5 }, { themes: [null, 7, { id: 'a' }, { id: 'a', label: 'A', evidence: [null, {}, { id: 'C1' }, { id: 'C1', hits: 'x' }, { id: 'C2', hits: [null] }] }] }]) {
    const r = E.finish(comments, draft, C, meta);
    assert.deepEqual(r.themes, []);
    assert.equal(r.aside.length, 8);
    assert.equal(r.next.kind, 'none');
  }
  const nameless = E.finish(comments, { themes: [{ id: 'x', evidence: [{ id: 'C1', hits: [{ start: 0, end: 1, text: 'I' }] }] }] }, C, meta);
  assert.equal(nameless.aside.length, 8);
});
test('U20 dismissing a theme changes the suggestion, keeps the evidence and can be undone', () => {
  const before = run(sample), r = E.dismiss(before, 'export', true, C);
  assert.deepEqual(r.next, { kind: 'one', ids: ['reporting'] });
  assert.equal(r.themes.find(t => t.id === 'export').mentions, 4);
  assert.match(E.toCsv(r, { export: { status: 'accept', reason: '' } }), /"dismissed"/);
  const md = E.toBrief(r, {}, { status: {}, checks: {} }, 'today');
  assert.match(md, /## Dismissed themes[\s\S]*C1/);
  assert.doesNotMatch(md, /## Bulk export/);
  assert.equal(E.move(r, 'C5', 'reporting', C).themes.find(t => t.id === 'export').dismissed, true);
  assert.deepEqual(E.dismiss(r, 'export', false, C).next, before.next);
});
test('U21 preview flags repeats and long lines, masks, and removes the right line', () => {
  const text = 'one\n\n- “two a@b.io”\r\nONE\n' + 'x'.repeat(601), items = E.preview(text, C.limits);
  assert.deepEqual(items.map(i => [i.line, i.problem]), [[0, null], [2, null], [3, 'repeat'], [4, 'long']]);
  assert.equal(items[1].text, 'two [email]');
  assert.deepEqual(E.preview(E.removeLine(text, 2), C.limits).map(i => i.text.slice(0, 3)), ['one', 'ONE', 'xxx']);
});
test('U22 plans match the product document v2', () => {
  assert.deepEqual(raw.plans.map(p => [p.id, p.price, p.seats, p.analyses]), [['free', 0, 1, 3], ['individual', 799, 1, 10], ['multi', 1999, 3, 50], ['team', 5999, 10, null], ['enterprise', 25000, null, null]]);
  assert.deepEqual(raw.plans.slice(0, 3).map(p => p.history), [7, 30, 90]);
  assert.deepEqual(raw.decisions.map(d => d.id), ['validate', 'accept', 'defer', 'reject']);
  assert.equal(raw.version, require('../../package.json').version);
});

/* ---------- 0.3.0 ---------- */
test('U23 masking survives odd spaces, invisible characters and other digits, and leaves dates alone', () => {
  for (const [given, want] of [['98765\u00a043210', '[number]'], ['98765\u200b43210', '[number]'], ['९८७६५४३२१०', '[number]'], ['４２４２４２４２４２４２４２４２', '[card]'], ['jo＠acme.com', '[email]'], ['27ABCDE1234F1Z5', '[pan]'],
    ['2026-12-24 10:30', '2026-12-24 10:30'], ['2024 2025 2026', '2024 2025 2026']]) assert.equal(E.mask(given).text, want);
});
test('U24 invisible and direction-changing characters are removed from comments', () => {
  assert.equal(run(['ex\u200bport csv', 'slow \u202eevil', 'a1', 'b1', 'c1']).comments.slice(0, 2).map(c => c.text).join('|'), 'export csv|slow evil');
});
test('U25 a denied complaint is not a complaint, but a "but" is kept for a person to read', () => {
  const r = run(['The app never crashes', 'Not slow at all', 'It crashes daily', 'It never crashes but the menu is odd', 'zz']);
  assert.deepEqual(r.themes.map(t => [t.id, t.mentions]), [['reliability', 1]]);
  assert.deepEqual(r.aside.map(a => a.why), ['praise', 'praise', 'unmatched', 'unmatched']);
});
test('U26 repeats ignore end punctuation and case', () => {
  assert.equal(run(['Export it', 'export it.', 'Export it!', 'a', 'b', 'c', 'd']).duplicates, 2);
});
test('U27 moves and merges never lose or double a comment', () => {
  let r = run(sample);
  r = E.move(r, 'C1', 'new', C); r = E.move(r, 'C2', 'own-C1', C); r = E.move(r, 'C1', 'new', C);
  assert.equal(new Set(r.themes.map(t => t.id)).size, r.themes.length);
  r = E.alsoCount(r, 'C2', 'reporting', C);
  assert.equal(r.themes.filter(t => t.evidence.some(e => e.id === 'C2')).length, 2);
  r = E.merge(r, 'own-C1', 'reporting', C);
  const main = r.themes.flatMap(t => t.evidence.filter(e => !e.also).map(e => e.id)).concat(r.aside.map(a => a.id)).sort();
  assert.deepEqual(main, r.comments.map(c => c.id).sort());
  assert.equal(E.merge(r, 'export', 'export', C), r);
});
test('U28 decisions, names, moves and dismissals carry over when feedback is edited', () => {
  let before = E.move(run(sample), 'C8', 'new', C);
  before = E.dismiss(before, 'access', true, C);
  before.themes.find(t => t.id === 'export').label = 'Exports'; before.themes.find(t => t.id === 'export').renamed = true;
  const decisions = { export: { status: 'accept' }, 'own-C8': { status: 'defer' }, access: { status: 'reject' } };
  const same = E.carry(before, decisions, run('A new first line\n' + sample), C);
  assert.equal(same.lost, 0);
  assert.deepEqual(same.decisions, decisions);
  assert.equal(same.result.themes.find(t => t.id === 'export').label, 'Exports');
  assert.equal(same.result.themes.find(t => t.id === 'access').dismissed, true);
  assert.deepEqual(same.result.themes.find(t => t.id === 'own-C8').evidence.map(e => e.id), ['C9']);
  const other = E.carry(before, decisions, run(['Login fails', 'It crashes', 'Too expensive', 'Search is bad', 'So slow']), C);
  assert.equal(other.lost, 3);
  assert.deepEqual(other.decisions, {});
});
test('U29 only a person may place a comment without matching words', () => {
  const comments = run(sample).comments, bad = { id: 'x', label: 'X', evidence: [{ id: 'C1', hits: [], moved: true }, { id: 'C2', hits: [], also: true }] };
  const r = E.finish(comments, { themes: [bad], aside: [null, { id: 'C99' }] }, C, {});
  assert.equal(r.themes.length, 0);
  assert.equal(r.aside.length, comments.length);
});
test('U30 a comment cannot add HTML or links to the brief', () => {
  const md = E.toBrief(run(['export <script>x</script>', 'export \\<img src=x>', 'export [x](javascript:x)', 'slow a', 'slow b']), {}, { status: {}, checks: {} }, 'today');
  assert.doesNotMatch(md, /(?<!\\)(?:\\\\)*<[a-z/]/i);
  assert.doesNotMatch(md, /\]\(/);
});
test('U31 random input never breaks a rule: every comment is in one main place, every quote is real', () => {
  let seed = 42;
  const next = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const bits = ['export', 'slow', 'never', 'crash', '=1+1', '<b>', '\u202e', '\u00a0', '98765 43210', 'jo@x.io', '日本', '🙂', '__proto__', 'constructor', '"', '- ', '* ', '\\', '\t', 'login', 'but', '.', '9'.repeat(30), 'x'.repeat(90)];
  for (let i = 0; i < 400; i++) {
    const text = Array.from({ length: 1 + next(30) }, () => Array.from({ length: next(9) }, () => bits[next(bits.length)]).join(next(4) ? ' ' : '')).join(['\n', '\r\n', '\u2028'][next(3)]);
    let r = run(text);
    if (!r.ok) continue;
    for (let j = 0; j < 4; j++) {
      const id = r.comments[next(r.comments.length)].id, t = r.themes[next(r.themes.length || 1)]?.id;
      r = [() => E.move(r, id, 'new', C), () => E.move(r, id, t || 'aside', C), () => t ? E.alsoCount(r, id, t, C) : r, () => t ? E.merge(r, r.themes[0].id, t, C) : r][next(4)]();
    }
    const main = r.themes.flatMap(t => t.evidence.filter(e => !e.also).map(e => e.id)).concat(r.aside.map(a => a.id)).sort();
    assert.deepEqual(main, r.comments.map(c => c.id).sort(), JSON.stringify(text));
    assert.doesNotMatch(JSON.stringify(r), /98765 43210|jo@x\.io/);
    E.toCsv(r, {}); E.toBrief(r, {}, { status: {}, checks: {} }, 'd');
  }
});
test('U32 the two light themes in the stylesheet are identical', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../../public/styles.css', import.meta.url), 'utf8');
  const [light, system, print] = [/^:root\[data-theme=light\]\{([^}]+)\}/m, /:root\[data-theme=system\]\{([^}]+)\}/, /:root:root:root\{([^}]+)\}/].map(re => css.match(re)[1]);
  assert.equal(system, light);
  assert.equal(print, light);
});
