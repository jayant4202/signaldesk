/* Theme picker, the same behaviour as jayantgoswami.com: Dark, Light or System, remembered in this browser.
   Loaded in <head> before the page is drawn, so the wrong theme never flashes. It needs nothing else, so a new
   prototype can copy this file. The default comes from data-default-theme on <html>. */
(function () {
  const NAMES = { dark: 'Dark', light: 'Light', system: 'System' }, KEY = 'theme', root = document.documentElement;
  const valid = t => Object.hasOwn(NAMES, t ?? '');
  const fallback = valid(root.dataset.defaultTheme) ? root.dataset.defaultTheme : 'dark';
  let theme = fallback;
  try { const saved = localStorage.getItem(KEY); if (valid(saved)) theme = saved; } catch { /* storage blocked: keep the default */ }
  root.dataset.theme = theme;

  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.querySelector('[data-theme-picker]');
    if (!picker) return;
    const toggle = picker.querySelector('[data-theme-toggle]'), menu = picker.querySelector('[role=menu]'), options = [...picker.querySelectorAll('[data-theme-option]')];
    const apply = t => {
      root.dataset.theme = t;
      for (const o of options) o.setAttribute('aria-checked', String(o.dataset.themeOption === t));
      toggle.setAttribute('aria-label', 'Change theme (current: ' + NAMES[t] + ')');
    };
    const open = focus => { menu.hidden = false; toggle.setAttribute('aria-expanded', 'true'); if (focus) options.find(o => o.getAttribute('aria-checked') === 'true').focus(); };
    const close = focus => { if (menu.hidden) return; menu.hidden = true; toggle.setAttribute('aria-expanded', 'false'); if (focus) toggle.focus(); };
    toggle.addEventListener('click', () => menu.hidden ? open() : close());
    toggle.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(true); } });
    options.forEach((o, i) => {
      o.addEventListener('click', () => {
        apply(o.dataset.themeOption);
        try { localStorage.setItem(KEY, o.dataset.themeOption); } catch { /* applies to this visit only */ }
        close(true);
      });
      o.addEventListener('keydown', e => {
        const to = { ArrowDown: i + 1, ArrowUp: i - 1 + options.length, Home: 0, End: options.length - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); options[to % options.length].focus(); } else if (e.key === 'Tab') close();
      });
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(true); });
    document.addEventListener('click', e => { if (!picker.contains(e.target)) close(); });
    window.addEventListener('storage', e => { if (e.key === KEY) apply(valid(e.newValue) ? e.newValue : fallback); }); // changed in another tab
    apply(root.dataset.theme);
  });
})();
