/* Synthesis engine. Pure functions: no DOM, network, storage or randomness.
   analyse() orchestrates three steps: maker (groups comments), checker (verifies every claim
   against the source text without trusting the maker), then recommender. Contract: docs/ARCHITECTURE.md. */
(function (root) {
  const STOP = new Set(('about above after again also always another anyone anything back because been before being below between both cannot ' +
    'come could does doing done down each even ever every everything feel from gets getting give goes going good have having here into ' +
    'just keep know lets like long look lots made make makes many maybe more most much must need needs never next nice only other over ' +
    'please product really same should since some something still such sure take takes than that their them then there these they thing ' +
    'things think this those through time times took tool until used user users using very want wants were what when where which while ' +
    'will wish with without work works would your yours customer customers team currently whenever anymore email phone card').split(' '));

  const clamp = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  /* Same length as the input, so match positions stay valid in the original text. */
  const normal = text => text.replace(/[‘’]/g, "'");

  const compiled = new Map();
  function pattern(term) {
    if (!compiled.has(term)) {
      const body = term.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '\\w*').replace(/ /g, '\\s+');
      compiled.set(term, new RegExp('\\b' + body + '\\b', 'gi'));
    }
    const re = compiled.get(term);
    re.lastIndex = 0;
    return re;
  }
  const has = (text, terms) => terms.some(term => pattern(term).test(normal(text)));

  function luhn(digits) {
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      let d = +digits[digits.length - 1 - i];
      if (i % 2) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
    }
    return sum % 10 === 0;
  }

  /* Masks emails, UPI IDs, PANs, card numbers and long numbers such as phones and Aadhaar. It can't recognise names. */
  function mask(text) {
    let masked = 0;
    const hit = label => { masked++; return label; };
    const out = String(text)
      .replace(/[^\s@<>()"“”,;:]{1,64}@[^\s@<>()"“”,;:]{1,190}\.[a-z]{2,24}/gi, () => hit('[email]'))
      .replace(/[a-z0-9._-]{2,64}@[a-z]{2,32}\b/gi, () => hit('[upi]'))
      .replace(/\b[a-z]{5}\d{4}[a-z]\b/gi, () => hit('[pan]'))
      .replace(/\+?\(?\d[\d ().-]{7,28}\d/g, found => {
        const digits = found.replace(/\D/g, '');
        if (digits.length >= 13 && digits.length <= 19 && luhn(digits)) return hit('[card]');
        if (digits.length >= 10 || /^\d{3}-\d{2}-\d{4}$/.test(found)) return hit('[number]');
        return found;
      });
    return { text: out, masked };
  }

  const rawLines = text => String(text).split(/\r\n|\r|\n/);
  const tidy = line => line.trim().replace(/^(?:[-•*–]\s+|\d{1,3}[.)]\s+)/, '').replace(/^["“'‘]([\s\S]*)["”'’]$/, '$1').trim();
  const splitLines = text => rawLines(text).map(tidy).filter(Boolean);
  const sameKey = line => line.toLowerCase().replace(/\s+/g, ' ');
  const count = text => splitLines(text).length;

  /* What will be analysed, line by line, so a person can check it and take lines out before running. */
  function preview(text, limits) {
    const seen = new Set(), items = [];
    rawLines(text).forEach((raw, line) => {
      const value = tidy(raw);
      if (!value) return;
      const key = sameKey(value), problem = value.length > limits.commentChars ? 'long' : seen.has(key) ? 'repeat' : null;
      seen.add(key);
      items.push({ line, text: mask(value).text, problem });
    });
    return items;
  }
  const removeLine = (text, line) => rawLines(text).filter((_, i) => i !== line).join('\n');

  /* One comment per line. Returns comments with stable IDs, or one error that says what to change. */
  function parse(text, limits) {
    const lines = splitLines(text);
    if (!lines.length) return { error: { code: 'empty' } };
    if (String(text).length > limits.totalChars) return { error: { code: 'total', max: limits.totalChars } };
    const long = lines.findIndex(line => line.length > limits.commentChars);
    if (long >= 0) return { error: { code: 'long', line: long + 1, max: limits.commentChars } };
    const seen = new Set(), comments = [];
    let duplicates = 0, masked = 0;
    for (const line of lines) {
      const key = sameKey(line);
      if (seen.has(key)) { duplicates++; continue; }
      seen.add(key);
      const safe = mask(line);
      masked += safe.masked;
      comments.push({ id: 'C' + (comments.length + 1), text: safe.text });
    }
    if (comments.length < limits.minComments) return { error: { code: 'few', count: comments.length, duplicates, min: limits.minComments } };
    if (comments.length > limits.maxComments) return { error: { code: 'many', count: comments.length, max: limits.maxComments } };
    return { comments, duplicates, masked };
  }

  function findTerms(text, terms) {
    const source = normal(text), hits = [];
    let score = 0;
    for (const [term, weight] of terms) {
      const re = pattern(term);
      let m, found = false;
      while ((m = re.exec(source))) { hits.push({ start: m.index, end: m.index + m[0].length, text: text.slice(m.index, m.index + m[0].length) }); found = true; }
      if (found) score += weight;
    }
    return { score, hits };
  }

  const stem = word => word.replace(/(?:ings?|ed|es|s)$/, '');
  function words(text) {
    const out = [], re = /[a-z][a-z'-]{3,}/gi, source = normal(text);
    let m;
    while ((m = re.exec(source))) {
      const word = m[0].toLowerCase();
      if (!STOP.has(word) && !word.includes("'")) out.push({ word, stem: stem(word), start: m.index, end: m.index + m[0].length, text: m[0] });
    }
    return out;
  }

  /* Maker: proposes themes. Each comment goes to one theme at most, so mentions add up. */
  function make(comments, cfg) {
    const s = cfg.synthesis, groups = new Map(), aside = [], left = [];
    for (const c of comments) {
      if (has(c.text, cfg.praise) && !has(c.text, cfg.needs)) { aside.push({ id: c.id, why: 'praise' }); continue; }
      let best = null;
      for (const theme of cfg.themes) {
        const found = findTerms(c.text, theme.terms);
        if (found.score >= s.minScore && (!best || found.score > best.score)) best = { theme, ...found };
      }
      if (!best) { left.push(c); continue; }
      if (!groups.has(best.theme.id)) groups.set(best.theme.id, { ...pick(best.theme), basis: 'dictionary', strength: 0, evidence: [] });
      const group = groups.get(best.theme.id);
      group.evidence.push({ id: c.id, hits: best.hits, score: best.score });
      group.strength += best.score;
    }

    let rest = left.map(c => ({ id: c.id, words: words(c.text) }));
    while (rest.length) {
      const freq = new Map();
      for (const c of rest) for (const key of new Set(c.words.map(w => w.stem))) freq.set(key, (freq.get(key) || 0) + 1);
      const top = [...freq].filter(([, n]) => n >= s.recurringAt).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || (a[0] < b[0] ? -1 : 1))[0];
      if (!top) break;
      const members = rest.filter(c => c.words.some(w => w.stem === top[0]));
      const evidence = members.map(c => ({ id: c.id, score: 1, hits: c.words.filter(w => w.stem === top[0]).map(({ start, end, text }) => ({ start, end, text })) }));
      groups.set('word-' + top[0], { id: 'word-' + top[0], label: 'Mentions of “' + evidence[0].hits[0].text.toLowerCase() + '”', ...cfg.fallbackTheme, basis: 'word', strength: evidence.length, evidence });
      rest = rest.filter(c => !members.includes(c));
    }
    rest.forEach(c => aside.push({ id: c.id, why: 'unmatched' }));

    const themes = order([...groups.values()]);
    themes.splice(s.maxThemes).forEach(theme => theme.evidence.forEach(e => aside.push({ id: e.id, why: 'overflow' })));
    return { themes, aside };
  }
  const pick = ({ id, label, outcome, questions }) => ({ id, label, outcome, questions });
  const order = themes => themes.sort((a, b) => b.evidence.length - a.evidence.length || b.strength - a.strength || (a.id < b.id ? -1 : 1));

  /* Checker: trusts nothing from the maker. Drops evidence that isn't in the source, rejects themes
     left without evidence, counts mentions itself and accounts for every comment. The draft may come from
     any provider, so a malformed one loses its bad parts instead of breaking the page. */
  function check(comments, draft, cfg) {
    const source = new Map(comments.map(c => [c.id, c.text])), placed = new Set(), themes = [];
    let claims = 0, dropped = 0, rejected = 0;
    for (const theme of Array.isArray(draft?.themes) ? draft.themes : []) {
      const evidence = (Array.isArray(theme?.evidence) ? theme.evidence : []).filter(e => {
        claims++;
        const text = source.get(e?.id);
        const ok = text !== undefined && !placed.has(e.id) && (e.moved === true ||
          (Array.isArray(e.hits) && e.hits.length > 0 && e.hits.every(h => h && h.end > h.start && text.slice(h.start, h.end) === h.text)));
        if (ok) placed.add(e.id); else dropped++;
        return ok;
      });
      if (!evidence.length || typeof theme.id !== 'string' || typeof theme.label !== 'string') { rejected++; evidence.forEach(e => placed.delete(e.id)); continue; }
      themes.push({ ...cfg.fallbackTheme, ...theme, evidence, mentions: evidence.length, level: evidence.length >= cfg.synthesis.recurringAt ? 'recurring' : 'single' });
    }
    const aside = (Array.isArray(draft?.aside) ? draft.aside : []).filter(a => source.has(a.id) && !placed.has(a.id) && placed.add(a.id));
    for (const c of comments) if (!placed.has(c.id)) aside.push({ id: c.id, why: 'unmatched' });
    order(themes);
    return { themes, aside, checks: { claims, dropped, rejected } };
  }

  /* Suggests what to look into first. Frequency only: it never claims business impact. */
  function recommend(themes) {
    const recurring = themes.filter(t => t.level === 'recurring' && !t.dismissed);
    if (!recurring.length) return { kind: 'none', ids: [] };
    const tied = recurring.filter(t => t.mentions === recurring[0].mentions);
    return { kind: tied.length > 1 ? 'tie' : 'one', ids: tied.map(t => t.id) };
  }

  function finish(comments, draft, cfg, meta) {
    const checked = check(comments, draft, cfg);
    const placed = comments.length - checked.aside.length, active = checked.themes.filter(t => !t.dismissed);
    return { ...meta, comments, ...checked, next: recommend(checked.themes),
      thin: active.filter(t => t.level === 'recurring').length === 0 || active.length < cfg.synthesis.minThemes || placed * 2 < comments.length };
  }

  function analyse(text, cfg) {
    const input = parse(text, cfg.limits);
    if (input.error) return { ok: false, error: input.error };
    const { comments, duplicates, masked } = input;
    return finish(comments, make(comments, cfg), cfg, { ok: true, duplicates, masked });
  }

  /* A person moves a comment. target: a theme id, 'aside' or 'new'. The checker runs again. */
  function move(result, commentId, target, cfg) {
    if (!result.comments.some(c => c.id === commentId)) return result;
    const themes = result.themes.map(t => ({ ...t, evidence: t.evidence.filter(e => e.id !== commentId) }));
    const aside = result.aside.filter(a => a.id !== commentId);
    const entry = { id: commentId, hits: [], score: 0, moved: true };
    if (target === 'new') {
      themes.push({ id: 'own-' + commentId, label: 'New theme', ...cfg.fallbackTheme, basis: 'person', strength: 0, evidence: [entry] });
    } else {
      const theme = themes.find(t => t.id === target);
      if (theme) theme.evidence.push(entry); else aside.push({ id: commentId, why: 'moved' });
    }
    const { ok, duplicates, masked } = result;
    return finish(result.comments, { themes, aside }, cfg, { ok, duplicates, masked });
  }

  /* Hides a theme from the count and the suggestion, or brings it back. Its comments stay traceable. */
  function dismiss(result, themeId, dismissed, cfg) {
    const { ok, duplicates, masked } = result;
    return finish(result.comments, { themes: result.themes.map(t => t.id === themeId ? { ...t, dismissed } : t), aside: result.aside }, cfg, { ok, duplicates, masked });
  }

  /* Clamps numbers so a bad edit to config.js can't switch a limit off. */
  function safeConfig(cfg) {
    const l = cfg.limits, s = cfg.synthesis, i = (v, a, b, d) => Math.round(clamp(v, a, b, d));
    const minComments = i(l.minComments, 1, 20, 5);
    return { ...cfg,
      plans: cfg.plans.map(p => ({ ...p, price: clamp(p.price, 0, 1e7, 0), analyses: p.analyses === null ? null : i(p.analyses, 1, 1000, 3), history: i(p.history, 1, 365, 7), maxSaved: i(p.maxSaved, 1, 200, 3) })),
      limits: { minComments, maxComments: i(l.maxComments, minComments, 500, 100), commentChars: i(l.commentChars, 50, 2000, 600),
        totalChars: i(l.totalChars, 1000, 200000, 30000),
        nameChars: i(l.nameChars, 10, 120, 60), reasonChars: i(l.reasonChars, 50, 1000, 280) },
      synthesis: { minScore: i(s.minScore, 1, 10, 2), minThemes: i(s.minThemes, 1, 5, 3), maxThemes: i(s.maxThemes, 3, 10, 5),
        recurringAt: i(s.recurringAt, 2, 10, 2), quotesShown: i(s.quotesShown, 1, 5, 2) } };
  }

  /* Exports. Cells that a spreadsheet could run as a formula are made plain text. */
  const cell = value => { let v = String(value ?? ''); if (/^\s*[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  function toCsv(result, decisions) {
    const text = new Map(result.comments.map(c => [c.id, c.text]));
    const rows = [['Theme', 'Mentions', 'Decision', 'Reason', 'Comment ID', 'Comment']];
    for (const t of result.themes) for (const e of t.evidence) rows.push([t.label, t.mentions, t.dismissed ? 'dismissed' : decisions[t.id]?.status || '', decisions[t.id]?.reason || '', e.id, text.get(e.id)]);
    for (const a of result.aside) rows.push(['(set aside)', '', '', '', a.id, text.get(a.id)]);
    return '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n');
  }
  function toBrief(result, decisions, labels, date) {
    const text = new Map(result.comments.map(c => [c.id, c.text])), total = result.comments.length;
    const out = ['# Decision brief', '', date + '. Based on ' + total + ' customer comments.', '',
      'Mentions show how often something came up in this sample. They do not show business impact.', ''];
    const dismissed = result.themes.filter(t => t.dismissed);
    for (const t of result.themes) {
      if (t.dismissed) continue;
      const d = decisions[t.id];
      out.push('## ' + t.label, '', '- Mentions: ' + t.mentions + ' of ' + total + (t.level === 'single' ? ' (one comment, not a pattern)' : ''), '- Possible outcome (a guess to test): ' + t.outcome);
      out.push('- Decision: ' + (d ? labels.status[d.status] : 'Not decided'));
      if (d?.reason) out.push('- Reason: ' + d.reason);
      if (d) out.push('- Checked first: ' + (d.checked.map(k => labels.checks[k]).join(', ') || 'nothing yet'));
      out.push('', 'Evidence:', '', ...t.evidence.map(e => '> ' + e.id + ': ' + text.get(e.id) + '\n>'), '', 'Questions to ask:', '', ...t.questions.map(q => '- ' + q), '');
    }
    if (dismissed.length) out.push('## Dismissed themes', '', ...dismissed.map(t => '- ' + t.label + ': ' + t.evidence.map(e => e.id + ' ' + text.get(e.id)).join(' / ')), '');
    if (result.aside.length) out.push('## Set aside', '', ...result.aside.map(a => '- ' + a.id + ': ' + text.get(a.id)), '');
    return out.join('\n');
  }

  const api = { count, mask, preview, removeLine, parse, make, check, finish, recommend, analyse, move, dismiss, safeConfig, toCsv, toBrief };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SD_ENGINE = api;
})(typeof self !== 'undefined' ? self : this);
