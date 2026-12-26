/* Synthesis engine. Pure functions: no DOM, network, storage or randomness.
   analyse() orchestrates three steps: maker (groups comments), checker (verifies every claim
   against the source text without trusting the maker), then recommender. Contract: docs/engineering/ARCHITECTURE.md. */
(function (root) {
  const STOP = new Set(('about above after again also always another anyone anything back because been before being below between both cannot ' +
    'come could does doing done down each even ever every everything feel from gets getting give goes going good have having here into ' +
    'just keep know lets like long look lots made make makes many maybe more most much must need needs never next nice only other over ' +
    'please product really same should since some something still such sure take takes than that their them then there these they thing ' +
    'things think this those through time times took tool until used user users using very want wants were what when where which while ' +
    'will wish with without work works would your yours customer customers team currently whenever anymore email phone card').split(' '));

  const clamp = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  /* Same length as the input, so match positions stay valid in the original text. */
  const normal = text => text.replace(/[‘’´`ʼ]/g, "'");
  /* Text copied from Word or a web page brings odd spaces and invisible characters. They would hide phone
     numbers from masking, split words, or reverse how a comment reads. */
  const clean = text => String(text).replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u0084\u0086-\u009f\u00ad\u200b\u2060\ufeff\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, ' ');
  /* Full-width characters and digits of other scripts as plain ones, for matching only. Same length. */
  const isDigit = code => /\p{Nd}/u.test(String.fromCharCode(code));
  function plain(text) {
    return text.replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/(?![0-9])\p{Nd}/gu, c => {
      if (c.length > 1) return c;
      let value = 0;
      while (value < 9 && isDigit(c.charCodeAt(0) - value - 1)) value++;
      return String(value);
    });
  }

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

  /* Dates and years, alone or in a list, are long runs of digits but not personal. */
  const DATES = /^(?:(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[-.]\d{1,2}[-.]\d{4})(?: \d{1,2})?|(?:19|20)\d{2})(?:(?: - | |-)(?:(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[-.]\d{1,2}[-.]\d{4})(?: \d{1,2})?|(?:19|20)\d{2}))*$/;
  const PRIVATE = [
    [/[^\s@<>()"“”,;:]{1,64}@[^\s@<>()"“”,;:]{1,190}\.[a-z]{2,24}/gi, () => '[email]'],
    [/[a-z0-9._-]{2,64}@[a-z]{2,32}\b/gi, () => '[upi]'],
    [/\b(?:\d{2}[a-z]{5}\d{4}[a-z][a-z\d]{3}|[a-z]{5}\d{4}[a-z])\b/gi, () => '[pan]'], // the first form is a GSTIN, which contains a PAN
    [/\+?\(?\d[\d ().-]{7,28}\d/g, found => {
      const digits = found.replace(/\D/g, '');
      if (DATES.test(found)) return null;
      if (digits.length >= 13 && digits.length <= 19 && luhn(digits)) return '[card]';
      return digits.length >= 10 || /^\d{3}-\d{2}-\d{4}$/.test(found) ? '[number]' : null;
    }]
  ];
  /* Masks emails, UPI IDs, PANs, card numbers and long numbers such as phones and Aadhaar. It can't recognise names. */
  function mask(text) {
    let masked = 0, out = clean(text);
    for (const [re, label] of PRIVATE) {
      const parts = [];
      let at = 0;
      for (const m of plain(out).matchAll(re)) {
        const name = label(m[0]);
        if (!name) continue;
        parts.push(out.slice(at, m.index), name);
        at = m.index + m[0].length;
        masked++;
      }
      out = parts.join('') + out.slice(at);
    }
    return { text: out, masked };
  }

  const rawLines = text => String(text).split(/\r\n|[\n\r\v\f\u0085\u2028\u2029]/);
  const tidy = line => clean(line).trim().replace(/^(?:[-•*–]\s+|\d{1,3}[.)]\s+)/, '').replace(/^["“'‘]([\s\S]*)["”'’]$/, '$1').trim();
  const splitLines = text => rawLines(text).map(tidy).filter(Boolean);
  const sameKey = line => line.toLowerCase().replace(/\s+/g, ' ').replace(/[.!?…,;]{1,20}$/, '') || line;
  const count = text => splitLines(text).length;

  /* What will be analysed, line by line, so a person can check it and take lines out before running. */
  function preview(text, limits) {
    const seen = new Set(), items = [];
    rawLines(text).forEach((raw, line) => {
      const value = tidy(raw);
      if (!value) return;
      const long = value.length > limits.commentChars, key = long ? value : sameKey(value), problem = long ? 'long' : seen.has(key) ? 'repeat' : null;
      seen.add(key);
      items.push({ line, text: items.length < limits.maxComments ? mask(value).text : '', problem });
    });
    return items;
  }
  const removeLine = (text, line) => rawLines(text).filter((_, i) => i !== line).join('\n');
  /* Joins a line to the comment above it, for a comment that wrapped when it was copied. */
  function joinLine(text, line) {
    const lines = rawLines(text);
    let above = line - 1;
    while (above >= 0 && !tidy(lines[above])) above--;
    if (above < 0) return text;
    lines[above] = lines[above].trimEnd() + ' ' + lines[line].trim();
    return lines.filter((_, i) => i !== line).join('\n');
  }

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

  /* "Never crashes" isn't a crash. Only for themes marked negatable, where the word itself is the complaint. */
  const denied = (source, at, cfg) => {
    const before = source.slice(Math.max(0, at - 40), at).toLowerCase().trimEnd().split(/\s+/);
    if (cfg.negationGaps.includes(before.at(-1))) before.pop();
    return cfg.negators.includes(before.at(-1));
  };
  function findTerms(text, terms, cfg) {
    const source = normal(text), hits = [];
    let score = 0, negated = false;
    for (const [term, weight] of terms) {
      const re = pattern(term);
      let m, found = false;
      while ((m = re.exec(source))) {
        if (cfg && denied(source, m.index, cfg)) { negated = true; continue; }
        hits.push({ start: m.index, end: m.index + m[0].length, text: text.slice(m.index, m.index + m[0].length) }); found = true;
      }
      if (found) score += weight;
    }
    return { score, hits, negated };
  }

  /* invoice, invoices and invoicing share a stem; class keeps its double s. */
  const stem = word => (word.endsWith('ss') ? word : word.replace(/(?:ings?|ed|es|s)$/, '')).replace(/e$/, '');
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
      let best = null, negated = false;
      for (const theme of cfg.themes) {
        const found = findTerms(c.text, theme.terms, theme.negatable && cfg);
        negated ||= found.negated;
        if (found.score >= s.minScore && (!best || found.score > best.score)) best = { theme, ...found };
      }
      if (!best && negated && !has(c.text, ['but', 'however', 'except'])) { aside.push({ id: c.id, why: 'praise' }); continue; }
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
     any provider, so a malformed one loses its bad parts instead of breaking the page. Only a person
     (person = true) may place a comment without matching words, or count one comment in a second theme. */
  function check(comments, draft, cfg, person) {
    const source = new Map(comments.map(c => [c.id, c.text])), placed = new Set(), first = new Set(), ids = new Set(), themes = [];
    let claims = 0, dropped = 0, rejected = 0;
    for (const theme of Array.isArray(draft?.themes) ? draft.themes : []) {
      const here = new Set();
      const evidence = (Array.isArray(theme?.evidence) ? theme.evidence : []).filter(e => {
        claims++;
        const text = source.get(e?.id);
        const also = person && e?.also === true;
        const ok = text !== undefined && !here.has(e.id) && (also || !first.has(e.id)) && ((person && e.moved === true) ||
          (Array.isArray(e.hits) && e.hits.length > 0 && e.hits.every(h => h && h.end > h.start && text.slice(h.start, h.end) === h.text)));
        if (ok) { here.add(e.id); if (!also) first.add(e.id); } else dropped++;
        return ok;
      });
      if (!evidence.length || typeof theme.id !== 'string' || typeof theme.label !== 'string' || ids.has(theme.id)) { rejected++; evidence.forEach(e => { if (!e.also) first.delete(e.id); }); continue; }
      ids.add(theme.id);
      here.forEach(id => placed.add(id));
      const questions = Array.isArray(theme.questions) ? theme.questions.filter(q => typeof q === 'string') : [];
      themes.push({ ...theme, outcome: typeof theme.outcome === 'string' ? theme.outcome : cfg.fallbackTheme.outcome, questions: questions.length ? questions : cfg.fallbackTheme.questions, evidence, mentions: evidence.length, level: evidence.length >= cfg.synthesis.recurringAt ? 'recurring' : 'single' });
    }
    const aside = (Array.isArray(draft?.aside) ? draft.aside : []).filter(a => source.has(a?.id) && !placed.has(a.id) && placed.add(a.id));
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

  function finish(comments, draft, cfg, meta, person = false) {
    const checked = check(comments, draft, cfg, person);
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

  /* ---------- changes made by a person. Each one goes back through the checker. ---------- */
  const redo = (result, themes, aside, cfg) => {
    const { ok, duplicates, masked } = result;
    return finish(result.comments, { themes, aside }, cfg, { ok, duplicates, masked }, true);
  };
  const holds = (theme, id) => theme.evidence.some(e => e.id === id);
  const placedByHand = (id, also) => ({ id, hits: [], score: 0, moved: true, ...(also && { also }) });

  /* Moves a comment. target: a theme id, 'aside' or 'new'. from: the theme it leaves, or every theme if missing. */
  function move(result, commentId, target, cfg, from) {
    if (!result.comments.some(c => c.id === commentId)) return result;
    const also = result.themes.find(t => t.id === from)?.evidence.find(e => e.id === commentId)?.also;
    const themes = result.themes.map(t => from && t.id !== from ? t : { ...t, evidence: t.evidence.filter(e => e.id !== commentId) });
    const aside = result.aside.filter(a => a.id !== commentId), theme = themes.find(t => t.id === target);
    if (target === 'new') {
      let id = 'own-' + commentId, n = 2;
      while (themes.some(t => t.id === id)) id = 'own-' + commentId + '-' + n++;
      themes.push({ id, label: 'New theme', ...cfg.fallbackTheme, basis: 'person', strength: 0, evidence: [placedByHand(commentId, also)] });
    } else if (theme) {
      if (!holds(theme, commentId)) theme.evidence = [...theme.evidence, placedByHand(commentId, also)];
    } else if (!themes.some(t => holds(t, commentId))) aside.push({ id: commentId, why: 'moved' });
    return redo(result, themes, aside, cfg);
  }

  /* Counts a comment in one more theme, for a comment that raises two problems. */
  function alsoCount(result, commentId, themeId, cfg) {
    if (!result.themes.some(t => holds(t, commentId))) return result;
    return redo(result, result.themes.map(t => t.id !== themeId || holds(t, commentId) ? t : { ...t, evidence: [...t.evidence, placedByHand(commentId, true)] }), result.aside, cfg);
  }

  /* Folds one theme into another. A comment in both is counted once. */
  function merge(result, fromId, intoId, cfg) {
    const from = result.themes.find(t => t.id === fromId), into = result.themes.find(t => t.id === intoId);
    if (!from || !into || from === into) return result;
    const added = from.evidence.filter(e => !holds(into, e.id)).map(e => ({ ...e, moved: true }));
    /* If the copy that stays was the extra one, it becomes the main one. */
    const kept = into.evidence.map(e => { const twin = from.evidence.find(x => x.id === e.id); return twin && !twin.also ? { ...e, also: undefined } : e; });
    return redo(result, result.themes.filter(t => t !== from).map(t => t === into ? { ...into, evidence: [...kept, ...added] } : t), result.aside, cfg);
  }

  /* Hides a theme from the count and the suggestion, or brings it back. Its comments stay traceable. */
  const dismiss = (result, themeId, dismissed, cfg) => redo(result, result.themes.map(t => t.id === themeId ? { ...t, dismissed } : t), result.aside, cfg);

  /* After feedback is edited and run again: keeps names, placements, dismissals and decisions for every
     theme that still holds at least one of the same comments. lost counts decisions that had nowhere to go. */
  function carry(before, decisions, after, cfg) {
    const ids = new Map(after.comments.map(c => [c.text, c.id])), idNow = new Map(before.comments.map(c => [c.id, ids.get(c.text)]));
    let themes = after.themes.map(t => ({ ...t, evidence: [...t.evidence] })), aside = [...after.aside];
    const pull = id => { themes.forEach(t => { t.evidence = t.evidence.filter(e => e.id !== id || e.also); }); aside = aside.filter(a => a.id !== id); };
    for (const old of before.themes) {
      for (const e of old.evidence.filter(x => x.moved && idNow.get(x.id))) {
        const id = idNow.get(e.id);
        let theme = themes.find(t => t.id === old.id);
        if (!theme) themes.push(theme = { ...old, evidence: [] });
        if (!e.also) pull(id);
        if (!holds(theme, id)) theme.evidence.push({ ...e, id });
      }
    }
    for (const a of before.aside) if (a.why === 'moved' && idNow.get(a.id)) { pull(idNow.get(a.id)); aside.push({ id: idNow.get(a.id), why: 'moved' }); }
    const kept = {};
    for (const old of before.themes) {
      const theme = themes.find(t => t.id === old.id);
      if (!theme || !old.evidence.some(e => holds(theme, idNow.get(e.id)))) continue;
      if (old.renamed) Object.assign(theme, { label: old.label, renamed: true });
      if (old.dismissed) theme.dismissed = true;
      if (decisions[old.id]) kept[old.id] = decisions[old.id];
    }
    return { result: redo(after, themes, aside, cfg), decisions: kept, lost: Object.keys(decisions).length - Object.keys(kept).length };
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
  const cell = value => { let v = String(value ?? ''); if (/^\s*[=+\-@\t\r＝＋－＠]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  function toCsv(result, decisions) {
    const text = new Map(result.comments.map(c => [c.id, c.text]));
    const rows = [['Theme', 'Mentions', 'Decision', 'Reason', 'Comment ID', 'Comment']];
    for (const t of result.themes) for (const e of t.evidence) rows.push([t.label, t.mentions, t.dismissed ? 'dismissed' : decisions[t.id]?.status || '', decisions[t.id]?.reason || '', e.id, text.get(e.id)]);
    for (const a of result.aside) rows.push(['(set aside)', '', '', '', a.id, text.get(a.id)]);
    return '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n');
  }
  /* A comment can't add HTML, links or images to the brief when it is opened as a formatted page. */
  const inert = value => value.replace(/\\/g, '\\\\').replace(/<(?=[a-z/!?])/gi, '\\<').replace(/\]\(/g, ']\\(');
  function toBrief(result, decisions, labels, date) {
    const text = new Map(result.comments.map(c => [c.id, inert(c.text)])), total = result.comments.length;
    const out = ['# Decision brief', '', date + '. Based on ' + total + ' customer comments.', '',
      'Mentions show how often something came up in this sample. They do not show business impact.', ''];
    const dismissed = result.themes.filter(t => t.dismissed);
    for (const t of result.themes) {
      if (t.dismissed) continue;
      const d = decisions[t.id];
      out.push('## ' + inert(t.label), '', '- Mentions: ' + t.mentions + ' of ' + total + (t.level === 'single' ? ' (one comment, not a pattern)' : ''), '- Possible outcome (a guess to test): ' + t.outcome);
      out.push('- Decision: ' + (d ? labels.status[d.status] : 'Not decided'));
      if (d?.reason) out.push('- Reason: ' + inert(d.reason));
      if (d) out.push('- Checked first: ' + (d.checked.map(k => labels.checks[k]).join(', ') || 'nothing yet'));
      out.push('', 'Evidence:', '', ...t.evidence.map(e => '> ' + e.id + ': ' + text.get(e.id) + '\n>'), '', 'Questions to ask:', '', ...t.questions.map(q => '- ' + q), '');
    }
    if (dismissed.length) out.push('## Dismissed themes', '', ...dismissed.map(t => '- ' + inert(t.label) + ': ' + t.evidence.map(e => e.id + ' ' + text.get(e.id)).join(' / ')), '');
    if (result.aside.length) out.push('## Set aside', '', ...result.aside.map(a => '- ' + a.id + ': ' + text.get(a.id)), '');
    return out.join('\n');
  }

  const api = { count, mask, preview, removeLine, joinLine, parse, make, check, finish, recommend, analyse, move, alsoCount, merge, dismiss, carry, safeConfig, toCsv, toBrief };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SD_ENGINE = api;
})(typeof self !== 'undefined' ? self : this);
