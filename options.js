const DEFAULTS = { sites: ['youtube.com','reddit.com','twitter.com','x.com','instagram.com','facebook.com','tiktok.com'], tollSeconds: 20, passMinutes: 15 };
const $ = id => document.getElementById(id);
const clamp = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;
const clean = t => [...new Set(t.split('\n').map(l => l.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]).filter(Boolean))];
function fill(c) { $('sites').value = c.sites.join('\n'); $('toll').value = c.tollSeconds; $('pass').value = c.passMinutes; }
function flash(t) { $('msg').textContent = t; setTimeout(() => $('msg').textContent = '', 1800); }
chrome.storage.local.get({ settings: DEFAULTS }).then(({ settings }) => fill({ ...DEFAULTS, ...settings }));
$('save').onclick = async () => {
  const settings = { sites: clean($('sites').value), tollSeconds: clamp(+$('toll').value, 5, 120, 20), passMinutes: clamp(+$('pass').value, 1, 240, 15) };
  await chrome.storage.local.set({ settings }); fill(settings); flash('Saved');
};
$('reset').onclick = async () => { await chrome.storage.local.set({ settings: DEFAULTS }); fill(DEFAULTS); flash('Reset'); };
