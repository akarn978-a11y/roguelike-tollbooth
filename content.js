(() => {
const DEFAULTS = { sites: ['youtube.com','reddit.com','twitter.com','x.com','instagram.com','facebook.com','tiktok.com'], tollSeconds: 20, passMinutes: 15 };
let KEY, PASS_MS = 15 * 60 * 1000, TOLL_S = 20;
const store = { get: () => chrome.storage.local.get({ passes: {}, tokens: 0 }), set: o => chrome.storage.local.set(o) };
let active = false, host, sh, lock;

const FACTS = [
  ["Cleopatra's timeline", "Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid of Giza. The pyramid was already about 2,500 years old when she was born, and she lived roughly 2,000 years before Apollo 11. Ancient Egypt lasted an absurdly long time."],
  ["Older than the Aztecs", "Teaching was happening at Oxford by 1096. The Aztec city of Tenochtitlan wasn't founded until 1325. So the University of Oxford is older than the Aztec Empire's capital, which is a strange thing to hold in your head."],
  ["The Great Emu War", "In 1932, Australian soldiers with machine guns were sent to deal with thousands of emus damaging farmland. The emus split into small groups and were hard to hit. The operation was widely considered a failure, and the army withdrew."],
  ["Trial of a corpse", "In 897, Pope Stephen VI had the corpse of his predecessor Formosus dug up and put on trial, an event called the Cadaver Synod. The dead pope was found guilty. Stephen was later imprisoned and died there."],
  ["The Vasa", "In 1628, Sweden's grandest warship, the Vasa, sailed on her maiden voyage, got about 1,300 metres, and sank in Stockholm harbour. She was top-heavy. Salvaged in 1961, she is now one of the best preserved ships in the world."],
  ["The Great Stink", "In the hot summer of 1858, the stench of untreated sewage in the Thames became so bad that Parliament struggled to meet. It pushed London to fund Joseph Bazalgette's huge sewer system, which is still in use today."],
  ["The dancing plague", "In July 1518, a woman began dancing in the streets of Strasbourg and didn't stop. Within weeks dozens more joined, and authorities even hired musicians, thinking it would help. Historians still debate what caused it."],
  ["Self-healing concrete", "Some ancient Roman concrete appears to repair its own cracks. Researchers found lime chunks in it that can dissolve and recrystallise when water seeps in, sealing small cracks. Some Roman harbours are still standing after two thousand years."]
];

const CSS = `
*{box-sizing:border-box}
.wrap{position:fixed;inset:0;z-index:2147483647;background:#14101d;color:#f4efe6;font:16px/1.4 system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;overflow:auto;padding:28px 16px}
h1{margin:8px 0 2px;font-size:30px;letter-spacing:.5px} .sub{opacity:.6;margin:0 0 24px}
.cards{display:flex;gap:20px;flex-wrap:wrap;justify-content:center;perspective:1000px}
.card{width:190px;height:270px;cursor:pointer}
.inner{position:relative;width:100%;height:100%;transition:transform .6s cubic-bezier(.3,1.4,.5,1);transform-style:preserve-3d}
.card.up .inner{transform:rotateY(180deg)} .card.up:hover .inner{transform:rotateY(180deg) translateY(8px)}
.face{position:absolute;inset:0;backface-visibility:hidden;border-radius:14px;border:3px solid #f4efe6;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:14px;text-align:center}
.back{background:repeating-linear-gradient(45deg,#3a2a6b,#3a2a6b 10px,#2c1f52 10px,#2c1f52 20px);font-size:56px}
.front{transform:rotateY(180deg);background:#f4efe6;color:#14101d;gap:8px}
.front .ic{font-size:54px} .front b{font-size:17px} .front i{font-size:13px;opacity:.7}
.card.toy .front{background:#bde0fe}.card.fact .front{background:#ffe8a3}.card.chore .front{background:#f7b7a3}
.ctrl{margin-top:26px;display:flex;gap:12px}
button{font:inherit;color:#f4efe6;background:#3a2a6b;border:2px solid #f4efe6;border-radius:10px;padding:8px 16px;cursor:pointer}
button:disabled{opacity:.35;cursor:default} button.go{background:#2f8f5b}
.bar{position:fixed;top:0;left:0;right:0;z-index:2;background:#2f8f5b;padding:10px;display:flex;gap:12px;justify-content:center;align-items:center}
.stage{width:min(560px,100%);display:flex;flex-direction:column;align-items:center;gap:14px;margin-top:10px}
.prog{width:100%;height:8px;background:#ffffff22;border-radius:4px;overflow:hidden}.prog>div{height:100%;background:#ffd166;width:0}
.fact{background:#ffe8a3;color:#14101d;border-radius:14px;padding:22px;font-size:18px}.fact h2{margin:0 0 8px}
.grid{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;width:100%}
.bub{aspect-ratio:1;border-radius:50%;border:2px solid #9fd3ff;background:radial-gradient(circle at 30% 30%,#fff9,#4aa3ff55);padding:0;transition:transform .1s}
.bub.pop{transform:scale(.55);background:#ffffff11;border-color:#ffffff33}
canvas{background:#0b0813;border-radius:12px;width:100%;touch-action:none}
.pots{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.pot{font-size:40px;background:none;border:0}
.churn{font-size:64px;padding:18px 28px}.pulse{animation:p .7s infinite}@keyframes p{50%{transform:scale(1.12)}}
`;

const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---- toys (finite, self-contained) ----
const TOYS = [
  { name: 'Bubble Wrap', blurb: 'Pop what you like.', mount(s) {
    const g = el('div', 'grid'); for (let i = 0; i < 48; i++) { const b = el('button', 'bub'); b.onclick = () => b.classList.add('pop'); g.append(b); } s.append(g); } },
  { name: 'Ink Bloom', blurb: 'Drag to paint.', mount(s) {
    const c = el('canvas'); c.width = 560; c.height = 320; s.append(c); const x = c.getContext('2d'); let down = false, h = 0;
    const draw = e => { const r = c.getBoundingClientRect(); x.fillStyle = `hsla(${h = (h + 4) % 360},90%,65%,.35)`; x.beginPath(); x.arc((e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height, 6 + Math.random() * 14, 0, 7); x.fill(); };
    c.onpointerdown = e => { down = true; draw(e); }; c.onpointermove = e => down && draw(e); addEventListener('pointerup', () => down = false); } }
];

// ---- chores (earn a skip token on completion) ----
const CHORES = [
  { name: 'Peel 10 Potatoes', blurb: 'Three clicks each.', mount(s, win) {
    const w = el('div', 'pots'); let left = 10; s.append(w);
    for (let i = 0; i < 10; i++) { const p = el('button', 'pot', '🥔'); let n = 3; p.onclick = () => { if (--n > 0) p.style.opacity = .4 + n * .2; else if (n === 0) { p.textContent = '✨'; p.disabled = true; if (!--left) win(); } }; w.append(p); } } },
  { name: 'Churn Butter', blurb: 'Keep a steady beat.', mount(s, win) {
    const b = el('button', 'churn pulse', '🧈'), pr = el('div', 'prog', '<div></div>'); s.append(b, pr, el('p', '', 'Click on the beat, not too fast, not too slow.'));
    let last = 0, streak = 0; b.onclick = () => { const t = Date.now(), gap = t - last; last = t; streak = gap > 350 && gap < 1100 ? streak + 1 : 1; pr.firstChild.style.width = streak * 10 + '%'; if (streak >= 10) { b.disabled = true; win(); } }; } }
];

const FACT_CARD = () => { const f = pick(FACTS); return { name: f[0], blurb: 'A weird true story.', mount(s) { s.append(el('div', 'fact', `<h2>${f[0]}</h2><p>${f[1]}</p>`)); } }; };

const TYPES = [
  { t: 'toy', ic: '🎈', label: 'Toy', make: () => pick(TOYS), timed: true },
  { t: 'fact', ic: '📜', label: 'Weird History', make: FACT_CARD, timed: true },
  { t: 'chore', ic: '🪓', label: 'Peasant Chore', make: () => pick(CHORES), timed: false }
];

// ---- flow ----
async function check() {
  if (active) return;
  const { settings } = await chrome.storage.local.get({ settings: DEFAULTS });
  const cfg = { ...DEFAULTS, ...settings }, h = location.hostname;
  KEY = cfg.sites.find(d => h === d || h.endsWith('.' + d));
  if (!KEY) return;
  TOLL_S = cfg.tollSeconds; PASS_MS = cfg.passMinutes * 60 * 1000;
  const { passes } = await store.get();
  if ((passes[KEY] || 0) > Date.now()) return;
  show();
}

async function grant() {
  const { passes } = await store.get(); passes[KEY] = Date.now() + PASS_MS; await store.set({ passes });
  clearInterval(lock); host.remove(); document.documentElement.style.overflow = ''; active = false;
}

async function show() {
  active = true; const { tokens } = await store.get();
  host = document.createElement('div'); sh = host.attachShadow({ mode: 'open' });
  sh.innerHTML = `<style>${CSS}</style><div class="wrap"><h1>Toll booth</h1><p class="sub">Pay a small toll to enter ${KEY}.</p><div class="cards"></div><div class="ctrl"><button id="re">Reroll (1)</button><button id="sk">Use skip token (${tokens})</button></div><div class="stage" hidden></div></div>`;
  (document.body || document.documentElement).append(host);
  document.documentElement.style.overflow = 'hidden';
  lock = setInterval(() => document.querySelectorAll('video,audio').forEach(m => !m.paused && m.pause()), 400);
  const $ = q => sh.querySelector(q); let rerolls = 1;
  $('#sk').disabled = tokens < 1;
  $('#sk').onclick = async () => { const s = await store.get(); await store.set({ tokens: s.tokens - 1 }); grant(); };
  $('#re').onclick = () => { if (rerolls-- > 0) deal(); if (rerolls < 1) $('#re').disabled = true; };
  function deal() {
    const box = $('.cards'); box.innerHTML = '';
    TYPES.forEach((T, i) => {
      const item = T.make(), c = el('div', 'card ' + T.t, `<div class="inner"><div class="face back">?</div><div class="face front"><span class="ic">${T.ic}</span><i>${T.label}</i><b>${item.name}</b><i>${item.blurb}</i></div></div>`);
      c.onclick = () => run(T, item); box.append(c); setTimeout(() => c.classList.add('up'), 150 + i * 180);
    });
  }
  function run(T, item) {
    $('.cards').hidden = true; $('.ctrl').hidden = true; const st = $('.stage'); st.hidden = false;
    const pr = el('div', 'prog', '<div></div>'); const body = el('div'); body.className = 'stage'; st.append(pr, body);
    let finished = false;
    const finish = msg => { if (finished) return; finished = true; pr.firstChild.style.width = '100%';
      const bar = el('div', 'bar', `<span>${msg}</span><button class="go">Take a pass</button><button>Close this tab</button>`);
      bar.children[1].onclick = grant; bar.children[2].onclick = () => chrome.runtime.sendMessage({ type: 'close' });
      sh.querySelector('.wrap').prepend(bar); };
    const win = async () => { const s = await store.get(); await store.set({ tokens: s.tokens + 1 }); finish('Chore done. +1 skip token. Still want in?'); };
    item.mount(body, win);
    if (T.timed) { const t0 = Date.now(), iv = setInterval(() => { const p = (Date.now() - t0) / (TOLL_S * 1000); pr.firstChild.style.width = Math.min(p, 1) * 100 + '%'; if (p >= 1) { clearInterval(iv); finish('Toll paid. Still want in?'); } }, 100); }
  }
  deal();
}

check(); setInterval(check, 5000);
})();
