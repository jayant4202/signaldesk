/* Interface. All text is inserted as text nodes, never as HTML. */
(function () {
  const E = window.SD_ENGINE, S = window.SD_STORE, C = E.safeConfig(window.SD_CONFIG);
  const $ = id => document.getElementById(id);
  const STATUS = Object.fromEntries(C.decisions.map(d => [d.id, d.done]));
  const CHECKS = Object.fromEntries(C.checks);
  const WHY = { praise: 'Praise, not a problem', unmatched: 'No clear match with other comments', overflow: 'Smaller theme, outside the top ' + C.synthesis.maxThemes, moved: 'Set aside by you' };
  const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
  const money = amount => new Intl.NumberFormat(C.pricing.locale, { style: 'currency', currency: C.pricing.currency, maximumFractionDigits: 0 }).format(amount);
  const day = at => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(at);
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

  let saving = false;
  const state = { result: null, source: '', decisions: {}, open: new Set(), renaming: null, record: null, dirty: true, seen: new Set() };

  /* ---------- small helpers ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'open') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
    return el;
  }
  const button = (label, cls, onclick, more) => h('button', { type: 'button', class: cls, onclick, ...more }, label);

  let toastTimer;
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 4000);
  }

  /* ---------- plan and quota ---------- */
  const plan = () => C.plans.find(p => p.id === S.prefs().plan) || C.plans[0];
  const has = feature => C.plans.slice(0, C.plans.indexOf(plan()) + 1).some(p => p.unlocks.includes(feature));
  const month = () => new Date().toISOString().slice(0, 7);
  const used = () => { const p = S.prefs(); return p.month === month() ? Number(p.used) || 0 : 0; };
  const left = () => plan().analyses === null ? Infinity : Math.max(0, plan().analyses - used());

  /* ---------- events: listed names, counts and listed codes only, never customer text ---------- */
  const events = window.SD_EVENTS = [], started = performance.now();
  let trace = newId();
  function track(name, props = {}) {
    const safe = {};
    for (const [k, v] of Object.entries(props)) if (C.events.fields.includes(k) && (typeof v === 'number' || typeof v === 'boolean' || C.events.codes.includes(v))) safe[k] = v;
    const event = { at: Math.round(performance.now() - started), name, trace, workspace: S.prefs().workspace, plan: plan().id, seats: plan().seats || 0, ...safe };
    events.push(event);
    if (events.length > 200) events.shift();
    if (sending) { queue.push(event); if (queue.length >= C.events.batch) flush(); }
  }
  /* Sent in small batches when the page is hidden. Browsers that ask sites not to track send nothing. */
  const queue = [], sending = C.flags.sendEvents && location.protocol.startsWith('http') && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1';
  function flush() {
    if (queue.length) navigator.sendBeacon?.('/api/events', new Blob([JSON.stringify({ events: queue.splice(0) })], { type: 'application/json' }));
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);
  window.addEventListener('error', () => track('error_shown', { code: 'script' }));
  window.addEventListener('unhandledrejection', () => track('error_shown', { code: 'promise' }));

  /* ---------- views ---------- */
  const VIEWS = ['input', 'results', 'saved'];
  function show(view, focus = true, replace = false) {
    if (!VIEWS.includes(view) || (view === 'results' && !state.result)) view = 'input';
    if (location.hash !== '#' + view) history[replace ? 'replaceState' : 'pushState'](null, '', '#' + view);
    for (const v of VIEWS) $('view-' + v).hidden = v !== view;
    const decided = Object.keys(state.decisions).length > 0, at = view === 'results' ? (decided ? 2 : 1) : 0;
    $('steps').hidden = view === 'saved';
    [...$('steps').children].forEach((li, i) => { li.className = i < at ? 'done' : ''; if (i === at) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    if (view === 'input') updateCount();
    if (view === 'results') renderResults();
    if (view === 'saved') renderSaved();
    if (focus) { window.scrollTo(0, 0); $('view-' + view).querySelector('h1')?.focus({ preventScroll: true }); }
  }
  /* Replaces the address rather than adding one, or the back button could never leave the site. */
  const route = () => {
    if (location.hash === '#main') return;
    if (dialog.open) { onClosed = null; dialog.close(); }
    show(location.hash.slice(1), false, true);
  };
  window.addEventListener('popstate', route);

  /* Decisions are the work a person can't get back by running again. */
  const unsaved = () => state.dirty && Object.keys(state.decisions).length > 0;
  function guard(message, then) {
    if (!unsaved()) return then();
    openDialog('Discard your decisions?', [h('p', {}, message), h('div', { class: 'actions' },
      button('Discard and continue', 'primary', () => { onClosed = then; dialog.close(); }, { id: 'confirm-discard' }), button('Keep working', 'secondary', () => dialog.close()))]);
  }
  const NOT_SAVED = 'They are not saved. Choose Save analysis first if you want to keep them.';
  window.addEventListener('beforeunload', e => { if (unsaved()) e.preventDefault(); });

  /* ---------- step 1: input ---------- */
  const sampleText = C.sample.join('\n');
  function updateCount() {
    const n = E.count($('feedback').value), sample = $('feedback').value === sampleText;
    const quota = sample ? '. The sample is free to run' : left() === Infinity ? '' : '. ' + plural(left(), 'analysis', 'analyses') + ' left this month';
    $('count').textContent = plural(n, 'comment') + quota;
    renderPreview();
  }
  const PROBLEMS = { repeat: 'Repeat, will be skipped', long: 'Longer than ' + C.limits.commentChars + ' characters. Shorten or remove it' };
  function renderPreview() {
    if (!$('preview').open) return;
    const items = E.preview($('feedback').value, C.limits), shown = items.slice(0, C.limits.maxComments);
    const change = (text, event, focusAt) => {
      $('feedback').value = text;
      inputError('');
      updateCount();
      track(event);
      const next = $('preview-list').querySelectorAll('.remove');
      (next[Math.min(focusAt, next.length - 1)] || $('feedback')).focus();
    };
    $('preview-list').replaceChildren(...shown.map((item, i) => h('li', {}, h('span', {}, item.text.slice(0, C.limits.commentChars), item.problem && h('span', { class: 'why' }, PROBLEMS[item.problem])),
      h('div', { class: 'tools' }, i > 0 && button('Join to above', 'link', () => change(E.joinLine($('feedback').value, item.line), 'comment_joined', i - 1), { 'aria-label': 'Join to above, comment ' + (i + 1) }),
        button('Remove', 'link remove', () => change(E.removeLine($('feedback').value, item.line), 'comment_removed', i), { 'aria-label': 'Remove comment ' + (i + 1) })))),
      items.length > shown.length ? h('li', { class: 'quiet' }, 'And ' + (items.length - shown.length) + ' more, over the limit of ' + C.limits.maxComments) : '',
      items.length ? '' : h('li', { class: 'quiet' }, 'No comments yet'));
  }
  function inputError(message, code) {
    $('error').textContent = message;
    if (message) { $('feedback').setAttribute('aria-invalid', 'true'); $('feedback').focus(); track('analysis_failed', { code }); }
    else $('feedback').removeAttribute('aria-invalid');
  }
  const ERRORS = {
    empty: () => 'Paste some customer comments first, or use the sample.',
    few: e => 'Add at least ' + e.min + ' different comments, one per line. You have ' + e.count + (e.duplicates ? ', not counting repeats.' : '.'),
    many: e => 'You have ' + e.count + ' comments. The limit is ' + e.max + ', so run them in smaller batches.',
    long: e => 'Comment ' + e.line + ' is longer than ' + e.max + ' characters. Shorten it or split it onto two lines.',
    total: e => 'That is more than ' + e.max.toLocaleString('en-US') + ' characters. Run it in smaller batches.'
  };
  function run() {
    const text = $('feedback').value;
    inputError('');
    if (state.result && text === state.source) return show('results');
    const sample = text === sampleText;
    const t0 = performance.now(), result = E.analyse(text, C), latency = Math.round(performance.now() - t0);
    if (result.ok && !sample && left() === 0) return openPlans('limit', run);
    trace = newId();
    track('analysis_started', { sample });
    if (!result.ok) return inputError(ERRORS[result.error.code](result.error), result.error.code);
    /* The same feedback after an edit keeps the decisions, names and moves that still have their comments. */
    const kept = state.result ? E.carry(state.result, state.decisions, result, C) : { result, decisions: {}, lost: 0 };
    const finish = () => showNew(kept, text, sample, latency);
    if (kept.lost) guard(plural(kept.lost, 'decision') + ' no longer ' + (kept.lost === 1 ? 'has' : 'have') + ' any of the same comments. ' + NOT_SAVED, finish); else finish();
  }
  function showNew({ result, decisions, lost }, text, sample, latency) {
    const carried = Object.keys(decisions).length;
    if (!sample) S.setPrefs({ month: month(), used: used() + 1 });
    Object.assign(state, { result, source: text, decisions, open: new Set(), renaming: null, record: null, dirty: true, seen: new Set() });
    track('analysis_completed', { comments: result.comments.length, themes: result.themes.length, aside: result.aside.length, masked: result.masked,
      dropped: result.checks.dropped, latency_ms: latency, cost_inr: 0, carried, since_landing_ms: Math.round(performance.now() - started) });
    show('results');
    if (carried || lost) toast([carried && 'Kept ' + plural(carried, 'decision'), lost && 'dropped ' + lost].filter(Boolean).join(', '));
  }

  /* ---------- step 2: results ---------- */
  const textOf = id => state.result.comments.find(c => c.id === id).text;
  function marked(text, hits) {
    const out = [];
    let at = 0;
    for (const hit of [...hits].sort((a, b) => a.start - b.start || b.end - a.end)) {
      if (hit.start < at) continue;
      out.push(text.slice(at, hit.start), h('mark', {}, text.slice(hit.start, hit.end)));
      at = hit.end;
    }
    return [...out, text.slice(at)];
  }
  /* Drops decisions whose theme is gone after a change. */
  const prune = () => { for (const key of Object.keys(state.decisions)) if (!state.result.themes.some(t => t.id === key)) delete state.decisions[key]; };
  function mover(id, themeId, also) {
    const others = state.result.themes.filter(t => !t.dismissed && !t.evidence.some(e => e.id === id)), key = 'move-' + id + (also ? '-' + themeId : '');
    const option = prefix => t => h('option', { value: prefix + t.id }, t.label);
    return h('label', { class: 'move' }, h('span', {}, 'Move ' + id + ' to '),
      h('select', { id: key, onchange: e => {
        const value = e.target.value, extra = value.startsWith('also:'), target = extra ? value.slice(5) : value, had = new Set(state.result.themes.map(t => t.id));
        if (!value) return;
        state.result = extra ? E.alsoCount(state.result, id, target, C) : E.move(state.result, id, target, C, themeId || undefined);
        prune();
        track('evidence_moved', { to: extra ? 'also' : target === 'aside' ? 'aside' : target === 'new' ? 'new' : 'theme' });
        const home = state.result.themes.find(t => target === 'new' ? !had.has(t.id) : t.id === target);
        state.open.add(home ? home.id : 'aside');
        changed(document.getElementById('move-' + id) ? 'move-' + id : 'move-' + id + '-' + target);
        toast(home ? id + (extra ? ' also counted in ' : ' moved to ') + home.label : id + (also ? ' removed from this theme' : ' set aside'));
      } }, h('option', { value: '' }, 'Choose'), others.map(option('')), themeId && h('option', { value: 'aside' }, also ? 'Out of this theme' : 'Set aside'), h('option', { value: 'new' }, 'A new theme'),
      themeId && others.length > 0 && h('optgroup', { label: 'Also count it in' }, others.map(option('also:')))));
  }
  function merger(t) {
    const others = state.result.themes.filter(x => x.id !== t.id && !x.dismissed);
    return others.length > 0 && h('label', { class: 'merge' }, h('span', {}, 'Merge this theme into '), h('select', { id: 'merge-' + t.id, onchange: e => {
      const into = others.find(x => x.id === e.target.value);
      if (!into) return;
      state.result = E.merge(state.result, t.id, into.id, C);
      if (state.decisions[t.id] && !state.decisions[into.id]) state.decisions[into.id] = state.decisions[t.id];
      prune();
      track('theme_merged', { mentions: state.result.themes.find(x => x.id === into.id).mentions });
      changed('name-' + into.id);
      toast(t.label + ' merged into ' + into.label);
    } }, h('option', { value: '' }, 'Choose'), others.map(x => h('option', { value: x.id }, x.label))));
  }
  const quote = (e, themeId, movable, why) => h('li', {}, h('span', { class: 'cid' }, e.id),
    h('div', {}, marked(textOf(e.id), e.hits || []), e.moved && h('span', { class: 'why' }, e.also ? 'Also counted here by you' : 'Placed here by you'), why && h('span', { class: 'why' }, why)), movable && mover(e.id, themeId, e.also));

  function disclosure(id, label, kids) {
    return h('details', { id: 'more-' + id, open: state.open.has(id), ontoggle: e => {
      if (!e.target.open) { state.open.delete(id); return; }
      state.open.add(id);
      if (state.seen.has(id)) return; // re-rendering an open theme isn't a new view
      state.seen.add(id);
      if (id !== 'aside') { const n = state.result.themes.find(t => t.id === id)?.mentions || 0; track('theme_opened', { mentions: n }); track('evidence_opened', { quotes: n }); }
    } }, h('summary', {}, label), kids);
  }

  function heading(t) {
    if (state.renaming !== t.id) return h('div', { class: 'theme-top' }, h('h2', { id: 'name-' + t.id, tabindex: '-1' }, t.label), h('div', { class: 'tools' },
      button('Rename', 'link', () => { state.renaming = t.id; renderResults(); $('rename').select(); }, { id: 'rename-' + t.id, 'aria-label': 'Rename ' + t.label }),
      button('Dismiss', 'link', () => setDismissed(t, true), { 'aria-label': 'Dismiss ' + t.label })));
    const close = save => {
      const value = E.mask($('rename').value.trim()).text;
      state.renaming = null;
      if (save && value && value !== t.label) { Object.assign(t, { label: value, renamed: true }); track('theme_renamed'); changed('rename-' + t.id); }
      else { renderResults(); $('rename-' + t.id).focus(); }
    };
    return h('form', { class: 'rename', onsubmit: e => { e.preventDefault(); close(true); }, onkeydown: e => { if (e.key === 'Escape') close(false); } },
      h('input', { type: 'text', id: 'rename', 'aria-label': 'Theme name', maxlength: C.limits.nameChars, value: t.label }),
      h('button', { class: 'primary' }, 'Save name'), button('Cancel', 'link', () => close(false)));
  }

  function setDismissed(t, dismissed) {
    state.result = E.dismiss(state.result, t.id, dismissed, C);
    track(dismissed ? 'theme_dismissed' : 'theme_restored', { mentions: t.mentions });
    changed(dismissed ? 'restore-' + t.id : 'name-' + t.id);
    toast(t.label + (dismissed ? ' dismissed' : ' restored'));
  }

  function themeCard(t) {
    const total = state.result.comments.length, d = state.decisions[t.id], bar = h('i');
    bar.style.setProperty('--w', (t.mentions / total * 100) + '%');
    return h('article', { class: 'panel theme', 'aria-labelledby': state.renaming === t.id ? 'rename' : 'name-' + t.id }, heading(t),
      h('div', { class: 'mentions' }, h('strong', {}, t.mentions + ' of ' + total + ' comments'), h('span', { class: 'bar', 'aria-hidden': 'true' }, bar),
        h('span', { class: 'level' }, t.level === 'recurring' ? 'Recurring' : 'One comment, not a pattern')),
      h('ul', { class: 'quotes' }, t.evidence.slice(0, C.synthesis.quotesShown).map(e => quote(e, t.id))),
      h('p', { class: 'guess' }, h('span', {}, 'Possible outcome, still a guess: '), t.outcome),
      disclosure(t.id, t.mentions === 1 ? 'Check or move this comment' : 'Check or move all ' + t.mentions + ' comments', [h('ul', { class: 'quotes' }, t.evidence.map(e => quote(e, t.id, true))), merger(t)]),
      h('div', { class: 'verdict' }, h('p', {}, d ? [h('strong', {}, STATUS[d.status]), d.reason ? ': ' + d.reason : ''] : h('span', { class: 'quiet' }, 'Not decided')),
        button(d ? 'Change' : 'Decide', d ? 'link' : 'secondary', () => openDecision(t), { id: 'decide-' + t.id, 'aria-label': (d ? 'Change decision on ' : 'Decide on ') + t.label })));
  }

  function nextPanel() {
    const { next, themes, comments } = state.result, top = themes.filter(t => next.ids.includes(t.id));
    const names = top.map(t => t.label), body = [];
    if (next.kind === 'none') body.push(h('h2', {}, 'No recurring problem yet'), h('p', {}, 'No two comments clearly share a problem. Add more feedback before you choose what to look into.'));
    if (next.kind === 'one') body.push(h('h2', {}, 'Look into “' + names[0] + '” first'), h('p', {}, 'It comes up most often: ' + top[0].mentions + ' of ' + comments.length + ' comments. That shows how common it is, not how much it matters.'));
    if (next.kind === 'tie') body.push(h('h2', {}, plural(top.length, 'theme') + ' tied for first'), h('p', {}, new Intl.ListFormat('en-GB').format(names) + ' come up equally often. Compare what the affected accounts are worth before you pick.'));
    if (top[0]) body.push(h('h3', {}, 'Ask customers' + (top.length > 1 ? ' about ' + names[0] : '')), h('ul', {}, top[0].questions.map(q => h('li', {}, q))),
      h('h3', {}, 'Check before you commit'), h('ul', {}, C.checks.map(([, label]) => h('li', {}, label))));
    return h('div', { class: 'panel next' }, h('p', { class: 'quiet' }, 'Suggested next move'), body);
  }

  function keepPanel() {
    const p = plan(), saved = state.record && !state.dirty, f = C.flags;
    const unlock = feature => { const first = C.plans.find(x => x.unlocks.includes(feature)); return first.name + ', ' + money(first.price) + ' a month'; };
    return h('div', { class: 'panel keep' }, h('h2', {}, 'Keep and share'),
      h('p', {}, 'The ' + p.name + ' plan keeps up to ' + p.maxSaved + ' analyses for ' + p.history + ' days.' + (f.brief && !has('brief') ? ' Briefs come with ' + unlock('brief') + '.' : f.csv && !has('csv') ? ' CSV export comes with ' + unlock('csv') + '.' : '')),
      h('div', { class: 'tools' },
        f.save && button(saved ? 'Analysis saved' : state.record ? 'Save changes' : 'Save analysis', 'primary', save, { id: 'save', disabled: saved }),
        f.brief && button('Save brief as PDF', 'secondary', () => gated('brief', printBrief), { id: 'print-brief' }),
        f.brief && button('Copy brief', 'secondary', () => gated('brief', copyBrief), { id: 'copy-brief' }),
        f.brief && button('Download brief', 'secondary', () => gated('brief', () => { download('signaldesk-brief.md', 'text/markdown', brief()); track('brief_exported', { how: 'download' }); }), { id: 'download-brief' }),
        f.csv && button('Export CSV', 'secondary', () => gated('csv', () => { download('signaldesk.csv', 'text/csv', E.toCsv(state.result, state.decisions)); track('csv_exported'); }), { id: 'export-csv' })));
  }

  function renderResults() {
    const r = state.result, active = r.themes.filter(t => !t.dismissed), dismissed = r.themes.filter(t => t.dismissed), n = active.length, total = r.comments.length, notes = [];
    if (r.masked) notes.push('Masked ' + plural(r.masked, 'personal detail') + '.');
    if (r.duplicates) notes.push('Ignored ' + plural(r.duplicates, 'exact repeat') + '.');
    $('view-results').replaceChildren(
      h('div', { class: 'head' }, h('div', {}, h('h1', { tabindex: '-1' }, plural(n, 'theme') + ' in ' + plural(total, 'comment')),
        h('p', {}, [(total - r.aside.length) + ' placed in a theme, ' + r.aside.length + ' set aside.' + (dismissed.length ? ' ' + plural(dismissed.length, 'theme') + ' dismissed.' : ''), ...notes].join(' '))),
      h('div', { class: 'tools' }, button('Edit feedback', 'secondary', () => show('input')), button('Start new', 'link', () => guard(NOT_SAVED, startNew)))),
      r.thin ? h('p', { class: 'note' }, 'This is a thin sample. Treat these themes as leads and add more comments if you can.') : '',
      h('div', { class: 'results' },
        h('div', { class: 'stack' }, active.map(themeCard),
          dismissed.length ? h('div', { class: 'panel' }, h('h2', {}, 'Dismissed'), h('p', { class: 'quiet' }, 'Left out of the suggestion. Their comments stay on record.'),
            h('ul', { class: 'preview' }, dismissed.map(t => h('li', {}, h('span', {}, t.label + ', ' + plural(t.mentions, 'comment')), button('Restore', 'link', () => setDismissed(t, false), { id: 'restore-' + t.id, 'aria-label': 'Restore ' + t.label }))))) : '',
          r.aside.length ? h('div', { class: 'panel' }, h('h2', {}, 'Set aside'), h('p', { class: 'quiet' }, 'These comments aren’t counted in any theme.'),
            disclosure('aside', 'Check or move ' + plural(r.aside.length, 'comment'), h('ul', { class: 'quotes' }, r.aside.map(a => quote(a, null, true, WHY[a.why]))))) : ''),
        h('aside', { class: 'stack', 'aria-label': 'Next steps' }, nextPanel(), keepPanel())));
  }
  function changed(focusId) {
    state.dirty = true;
    /* Browsers report an opened panel a moment late, so a quick change would close it again. */
    for (const panel of $('view-results').querySelectorAll('details[open]')) state.open.add(panel.id.replace('more-', ''));
    show('results', false);
    (document.getElementById(focusId) || $('view-results').querySelector('h1')).focus({ preventScroll: true });
  }
  function startNew() {
    Object.assign(state, { result: null, source: '', decisions: {}, record: null, dirty: true });
    $('feedback').value = '';
    inputError('');
    show('input');
    $('feedback').focus();
  }

  /* ---------- dialogs: native <dialog>, so focus is trapped and Escape closes ---------- */
  const dialog = $('dialog');
  let onClosed = null;
  function openDialog(title, body, after, cls = '') {
    onClosed = after || null;
    dialog.className = cls;
    dialog.replaceChildren(h('div', { class: 'dialog-top' }, h('h2', { id: 'dialog-title', tabindex: '-1' }, title), button('Close', 'link', () => dialog.close())), ...body);
    if (!dialog.open) dialog.showModal();
    $('dialog-title').focus();
  }
  dialog.addEventListener('close', () => { const f = onClosed; onClosed = null; f?.(); });
  /* Closes on a click outside, but not when a text selection inside merely ends outside. */
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', e => { pressedOutside = e.target === dialog; });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog || !pressedOutside) return;
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
  });

  /* ---------- step 3: decide ---------- */
  function openDecision(t) {
    const d = state.decisions[t.id] || { status: '', reason: '', checked: [] };
    const choice = (value, label, help) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'status', value, checked: d.status === value }), h('span', {}, label, h('small', {}, help)));
    const error = h('p', { class: 'error', role: 'alert' });
    const reason = h('textarea', { id: 'reason', rows: 2, maxlength: C.limits.reasonChars, value: d.reason });
    openDialog(t.label, [h('p', { class: 'quiet' }, t.mentions + ' of ' + state.result.comments.length + ' comments: ' + t.evidence.map(e => e.id).join(', ')),
      h('form', { novalidate: true, onsubmit: e => {
        e.preventDefault();
        const data = new FormData(e.target), status = data.get('status'), why = E.mask(reason.value.trim()).text;
        if (!status) { error.textContent = 'Choose what to do with this theme.'; e.target.querySelector('input').focus(); return; }
        if (C.decisions.find(x => x.id === status).needsReason && !why) { error.textContent = 'Say why, so the team doesn’t reopen it blind.'; reason.setAttribute('aria-invalid', 'true'); reason.focus(); return; }
        state.decisions[t.id] = { status, reason: why, checked: data.getAll('checked'), at: Date.now() };
        track('decision_saved', { status, evidence: t.mentions, checked: data.getAll('checked').length });
        onClosed = () => changed('decide-' + t.id);
        dialog.close();
        toast('Decision recorded');
      } },
      h('fieldset', {}, h('legend', {}, 'What will you do?'), C.decisions.map(x => choice(x.id, x.label, x.help))),
      h('fieldset', {}, h('legend', {}, 'What have you checked?'), C.checks.map(([key, label]) => h('label', { class: 'choice' }, h('input', { type: 'checkbox', name: 'checked', value: key, checked: d.checked.includes(key) }), h('span', {}, label)))),
      h('label', { class: 'field' }, h('strong', {}, 'Reason'), h('span', {}, 'Needed if you ' + new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(C.decisions.filter(x => x.needsReason).map(x => x.label.toLowerCase()))), reason),
      error, h('div', { class: 'actions' }, h('button', { class: 'primary' }, 'Save decision')))]);
  }

  /* ---------- plans ---------- */
  const nextPlan = () => C.plans.slice(C.plans.indexOf(plan()) + 1).find(p => !p.contact);
  function openPlans(from, then) {
    track('paywall_viewed', { from });
    const current = plan(), intro = {
      limit: 'You’ve used your ' + current.analyses + ' analyses this month on ' + current.name + '. The sample is still free to run.',
      history: current.name + ' keeps ' + current.maxSaved + ' analyses. Move up a plan, or delete one from Saved.',
      brief: 'Decision briefs start with the Individual plan.', csv: 'CSV export starts with the Team plan.'
    }[from] || 'Your first analysis and its decisions are free. Pay when you want to keep and share more.';
    const card = p => {
      const usage = [p.seats ? (p.seats > 1 ? 'Up to ' : '') + plural(p.seats, 'seat') : 'Seats to suit you', p.analyses === null ? 'Fair-use analyses' : p.analyses + ' analyses a month', p.contact ? 'History to suit you' : p.history + '-day history'];
      return h('li', { class: 'plan' + (p === current ? ' current' : '') }, h('h3', {}, p.name), h('p', { class: 'price' }, p.contact && h('small', {}, 'From '), money(p.price), h('small', {}, ' a month')), h('p', { class: 'quiet' }, p.who),
        h('ul', {}, [...usage, ...p.includes].map(x => h('li', {}, x)), p.planned.map(x => h('li', { class: 'planned' }, x, h('small', {}, ' Not built yet')))),
        p === current ? h('p', { class: 'quiet' }, 'Your plan') : p.contact ? h('p', { class: 'quiet' }, 'Agreed by contract') : button('Choose ' + p.name, 'secondary', () => choosePlan(p, then), { id: 'plan-' + p.id }));
    };
    openDialog('Plans', [h('p', {}, intro), h('ul', { class: 'plans' }, C.plans.map(card)), h('p', { class: 'quiet' }, C.pricing.note + ' Checkout is simulated, so no card is asked for and nothing is charged.')], null, 'wide');
  }
  function choosePlan(p, then) {
    track('plan_selected', { plan: p.id });
    const activate = message => {
      S.setPrefs({ plan: p.id });
      onClosed = () => { route(); then?.(); };
      dialog.close();
      toast(message);
    };
    if (!p.price) return activate('You’re on ' + p.name + '. Work you saved earlier keeps its original history period.');
    track('checkout_started', { plan: p.id });
    openDialog('Checkout for ' + p.name, [h('p', { class: 'price' }, money(p.price), h('small', {}, ' a month, excluding GST')), h('p', { class: 'note' }, 'This is a simulation. There’s no payment form, and nothing is charged.'),
      h('div', { class: 'actions' }, button('Simulate payment', 'primary', () => { track('subscription_started', { plan: p.id, simulated: true }); activate(p.name + ' is on. Nothing was charged.'); }, { id: 'pay' }), button('Back to plans', 'secondary', () => openPlans('nav', then)))]);
  }
  const gated = (feature, action) => has(feature) ? action() : openPlans(feature, action);

  /* ---------- keep and share ---------- */
  const brief = () => E.toBrief(state.result, state.decisions, { status: STATUS, checks: CHECKS }, day(Date.now()));
  function download(name, type, text) {
    const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    h('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Downloaded ' + name);
  }
  /* The browser's print window saves it as a PDF, so no PDF library is needed. */
  function printBrief() {
    if (typeof window.print !== 'function') return toast('This browser can’t print. Use Download brief instead.');
    const r = state.result, line = e => h('li', {}, e.id + ': ' + textOf(e.id)), page = $('print'), title = document.title;
    page.replaceChildren(h('h1', {}, 'Decision brief'), h('p', {}, day(Date.now()) + '. Based on ' + r.comments.length + ' customer comments. Mentions show how often something came up in this sample. They do not show business impact.'),
      ...r.themes.filter(t => !t.dismissed).map(t => { const d = state.decisions[t.id]; return h('section', {}, h('h2', {}, t.label),
        h('p', {}, h('strong', {}, d ? STATUS[d.status] : 'Not decided'), d?.reason ? ': ' + d.reason : '', '. ' + t.mentions + ' of ' + r.comments.length + ' comments' + (t.level === 'single' ? ', not a pattern' : '') + '.'),
        d?.checked.length ? h('p', {}, 'Checked first: ' + d.checked.map(k => CHECKS[k]).join(', ')) : '', h('h3', {}, 'Evidence'), h('ul', {}, t.evidence.map(line)), h('h3', {}, 'Questions to ask'), h('ul', {}, t.questions.map(q => h('li', {}, q)))); }),
      ...r.themes.filter(t => t.dismissed).map(t => h('section', {}, h('h2', {}, 'Dismissed: ' + t.label), h('ul', {}, t.evidence.map(line)))),
      r.aside.length ? h('section', {}, h('h2', {}, 'Set aside'), h('ul', {}, r.aside.map(line))) : '');
    page.hidden = false;
    document.body.classList.add('printing');
    document.title = 'SignalDesk decision brief';
    window.addEventListener('afterprint', () => { page.hidden = true; page.replaceChildren(); document.body.classList.remove('printing'); document.title = title; }, { once: true });
    track('brief_exported', { how: 'pdf' });
    window.print();
  }
  async function copyBrief() {
    try { await navigator.clipboard.writeText(brief()); track('brief_exported', { how: 'copy' }); toast('Brief copied'); }
    catch { toast('Your browser blocked copying. Use Download brief instead.'); }
  }
  async function save() {
    if (saving) return; // a double click must not save twice
    saving = true;
    const before = JSON.stringify([state.result, state.decisions]), current = state.result;
    const record = { id: state.record?.id || newId(), at: Date.now(), title: state.result.themes.slice(0, 2).map(t => t.label).join(', ') || 'No themes', result: state.result, decisions: { ...state.decisions }, source: E.mask(state.source).text };
    try {
      if (!S.available()) throw new Error('blocked');
      await S.save(record, plan());
      track('analysis_saved', { decisions: Object.keys(record.decisions).length });
      /* Work may have changed or closed while it was being saved. */
      if (current && state.result && record.result.comments === state.result.comments) {
        Object.assign(state, { record, dirty: JSON.stringify([state.result, state.decisions]) !== before });
        if (!$('view-results').hidden) { renderResults(); $('print-brief')?.focus(); }
      }
      toast('Saved in this browser for ' + plan().history + ' days');
    } catch (error) {
      if (error.message === 'full' && nextPlan()) return openPlans('history', save);
      track('error_shown', { code: 'save' });
      toast(error.message === 'full' ? 'You have ' + plan().maxSaved + ' saved analyses. Delete one to make room.' : 'This browser blocks storage, so it can’t be saved. Download the brief instead.');
    } finally { saving = false; }
  }

  async function renderSaved() {
    const view = $('view-saved'), title = () => h('div', { class: 'head' }, h('div', {}, h('h1', { tabindex: '-1' }, 'Saved analyses'), h('p', {}, 'Encrypted in this browser. New ones are deleted after ' + plan().history + ' days on the ' + plan().name + ' plan.')), button('New analysis', 'secondary', () => guard(NOT_SAVED, startNew)));
    view.replaceChildren(title());
    let found;
    try { if (!S.available()) throw new Error('blocked'); found = await S.list(plan(), Date.now()); }
    catch { view.append(h('p', { class: 'note' }, 'This browser blocks storage, so nothing can be saved here.')); return; }
    if (view.hidden) return;
    const { records, unreadable } = found;
    view.replaceChildren(title());
    if (unreadable) view.append(h('p', { class: 'note' }, plural(unreadable, 'saved analysis', 'saved analyses') + ' couldn’t be read.'));
    if (!records.length) { view.append(h('div', { class: 'panel' }, h('h2', {}, 'Nothing saved yet'), h('p', { class: 'quiet' }, 'Run an analysis, then choose Save analysis.'))); return; }
    /* North star: decisions with evidence in the last 7 days. */
    const week = new Set(records.flatMap(r => r.result.themes.filter(t => !t.dismissed && r.decisions[t.id]?.at > Date.now() - 7 * 864e5).map(t => t.id + r.decisions[t.id].at))).size; // a decision carried into a second save counts once
    view.append(h('p', { id: 'week' }, h('strong', {}, plural(week, 'decision')), ' backed by evidence in the last 7 days.'));
    const items = h('ul', { class: 'saved' }), status = h('p', { class: 'quiet', role: 'status' });
    const text = r => [r.title, ...r.result.themes.map(t => t.label), ...r.result.comments.map(c => c.text), ...Object.values(r.decisions).map(d => d.reason)].join(' ').toLowerCase();
    const fill = query => {
      const hits = records.filter(r => text(r).includes(query.trim().toLowerCase()));
      status.textContent = hits.length ? plural(hits.length, 'analysis', 'analyses') : 'No matches. Try another word.';
      items.replaceChildren(...hits.map(r => h('li', { class: 'panel' }, h('div', {}, h('h2', {}, r.title), h('p', { class: 'quiet' }, day(r.at) + '. ' + plural(r.result.comments.length, 'comment') + ', ' + plural(Object.keys(r.decisions).length, 'decision') + '.')),
        h('div', { class: 'tools' }, button('Open', 'secondary', () => guard(NOT_SAVED, () => {
          Object.assign(state, { result: r.result, decisions: r.decisions, source: r.source, record: r, dirty: false, open: new Set(), renaming: null, seen: new Set() });
          $('feedback').value = r.source;
          show('results');
        }), { 'aria-label': 'Open ' + r.title }), button('Delete', 'link', () => confirmDelete(r.title, async () => {
          try { await S.remove(r.id); } catch { return toast('That couldn’t be deleted. Please try again.'); }
          if (state.record?.id === r.id) Object.assign(state, { record: null, dirty: true });
          toast('Deleted');
          await renderSaved();
          view.querySelector('h1').focus();
        }), { 'aria-label': 'Delete ' + r.title })))));
    };
    view.append(h('label', { class: 'field' }, h('strong', {}, 'Search'), h('input', { type: 'search', id: 'search', oninput: e => fill(e.target.value) })), status, items);
    fill('');
  }

  const confirmDelete = (title, then) => openDialog('Delete this analysis?', [h('p', {}, '“' + title + '” and its decisions will be deleted from this browser. It can’t be undone.'),
    h('div', { class: 'actions' }, button('Delete', 'primary', () => { onClosed = then; dialog.close(); }, { id: 'confirm-delete' }), button('Keep it', 'secondary', () => dialog.close()))]);

  /* ---------- footer tools ---------- */
  function openEvents() {
    const rows = events.map(({ at, name, trace: t, workspace, ...props }) => h('tr', {}, h('td', {}, (at / 1000).toFixed(1) + 's'), h('td', {}, name), h('td', {}, Object.entries(props).map(([k, v]) => k + ': ' + v).join(', '))));
    openDialog('Event log', [h('p', {}, sending ? 'Everything this page counts. These lines are sent to SignalDesk without your comments, name or address.' : 'Everything this page counts. Nothing is sent, because your browser asks sites not to track or sending is off.'),
      h('div', { class: 'log', tabindex: '0', role: 'region', 'aria-label': 'Events' }, h('table', {}, h('thead', {}, h('tr', {}, ['Time', 'Event', 'Details'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, rows)))]);
  }
  function openPrivacy() {
    openDialog('Privacy', [h('ul', { class: 'plain' }, [
      'Comments, themes and decisions stay in this browser. They are never sent to a server.',
      'Saved analyses are encrypted, and deleted when your plan’s history period ends.',
      'Emails, UPI IDs, PANs, card and phone numbers are masked before anything is grouped or saved. Names aren’t recognised, so remove them first.',
      'We count actions such as “analysis completed” with a random ID, never your text. Cloudflare keeps those counts and request logs for 7 days. No IP address is written to them.',
      'Turn on Global Privacy Control or Do Not Track in your browser and no counts are sent.',
      'No cookies, adverts or third-party scripts.'].map(x => h('li', {}, x))),
      h('div', { class: 'actions' }, button('Delete my data', 'secondary', openWipe))]);
  }
  function openWipe() {
    openDialog('Delete everything?', [h('p', {}, 'This deletes saved analyses, your plan, your analysis count and your anonymous ID from this browser. Your theme choice stays. It can’t be undone.'),
      h('div', { class: 'actions' }, button('Delete my data', 'primary', async () => {
        try { await S.wipe(); } catch { dialog.close(); toast('Some data couldn’t be deleted. Clear this site’s data in your browser settings.'); return; }
        events.length = queue.length = 0;
        S.setPrefs({ workspace: newId(), seen: Date.now() });
        onClosed = () => { startNew(); useSample(); toast('Your data was deleted'); };
        dialog.close();
      }, { id: 'confirm-wipe' }), button('Keep it', 'secondary', () => dialog.close()))]);
  }

  /* ---------- start ---------- */
  function useSample() { $('feedback').value = sampleText; inputError(''); updateCount(); track('sample_loaded'); }
  $('brand').replaceChildren(C.brand.first, h('b', {}, C.brand.second));
  $('workspace').textContent = C.brand.workspace;
  $('version').textContent = 'Version ' + C.version + '.';
  $('brand').addEventListener('click', e => { e.preventDefault(); show('input'); });
  $('nav-saved').addEventListener('click', () => show('saved'));
  $('nav-plans').addEventListener('click', () => openPlans('nav'));
  $('show-events').addEventListener('click', openEvents);
  $('show-events').hidden = !C.flags.eventLog;
  $('show-privacy').addEventListener('click', openPrivacy);
  $('wipe').addEventListener('click', openWipe);
  $('preview').addEventListener('toggle', renderPreview);
  $('use-sample').addEventListener('click', useSample);
  $('clear').addEventListener('click', () => { $('feedback').value = ''; inputError(''); updateCount(); $('feedback').focus(); });
  $('feedback').addEventListener('input', () => { updateCount(); if ($('error').textContent) inputError(''); });
  $('feedback').addEventListener('paste', () => setTimeout(() => track('feedback_pasted', { comments: E.count($('feedback').value) })));
  $('form').addEventListener('submit', e => { e.preventDefault(); run(); });

  const p = S.prefs(), away = Date.now() - Number(p.seen);
  S.setPrefs({ workspace: p.workspace || newId(), seen: Date.now() });
  track('landing_view');
  if (away > 36e5 && away < 7 * 864e5) track('workspace_returned', { days: Math.floor(away / 864e5) });
  if (S.available()) S.list(plan(), Date.now()).catch(() => {}); // applies the retention limit on every visit
  useSample();
  show(location.hash.slice(1), false, true);
})();
