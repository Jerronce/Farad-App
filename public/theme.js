/* Apply before first paint. No account data, network calls or assistant rerenders. */
(() => {
  'use strict';
  const key = 'farad.theme';
  const valid = value => ['light', 'dark', 'system'].includes(value);
  let preference = 'system';
  let system;
  try { system = window.matchMedia('(prefers-color-scheme: dark)'); } catch {}
  try { const saved = localStorage.getItem(key); if (valid(saved)) preference = saved; } catch {}
  function apply() {
    const resolved = preference === 'system' ? (system?.matches ? 'dark' : 'light') : preference;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePreference = preference;
    document.documentElement.style.colorScheme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#07111f' : '#f4f8fc');
    document.querySelectorAll('[data-theme-select]').forEach(select => { select.value = preference; });
  }
  function choose(value) {
    if (!valid(value)) return;
    preference = value;
    try { localStorage.setItem(key, value); } catch {}
    apply();
  }
  document.addEventListener('change', event => {
    if (event.target.matches?.('[data-theme-select]')) choose(event.target.value);
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    preference = valid(event.newValue) ? event.newValue : 'system';
    apply();
  });
  if (system?.addEventListener) system.addEventListener('change', apply);
  else system?.addListener?.(apply);
  window.FaradTheme = Object.freeze({
    choose,
    control: () => '<label class="theme-control" for="theme-preference"><span>Theme</span><select id="theme-preference" data-theme-select aria-label="Color theme">' +
      ['light', 'dark', 'system'].map(value => '<option value="' + value + '"' + (value === preference ? ' selected' : '') + '>' + value[0].toUpperCase() + value.slice(1) + '</option>').join('') + '</select></label>'
  });
  apply();
})();
