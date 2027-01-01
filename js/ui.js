import { SLOGAN_PAIRS, CONFETTI_COLORS } from './data.js';
import { elephantSvg } from './pet.js';
import { opts, state, stats, ui, langData, cats, escapeHtml, escapeRegExp } from './state.js';
import { clearAdvanceTimer, buildDeck } from './learn.js';
import { render } from './main.js';

/* ================= DOM-REFERENZEN ================= */
export const view = document.getElementById('view');
export const scrollArea = document.getElementById('scrollArea');
export const modalRoot = document.getElementById('modalRoot');

/* ---------- Sound & Haptik ---------- */
let audioCtx = null;
function getAudio() {
  if (!opts.sound) return null;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch { return null; }
}
function tone(freq, start, dur, type='sine', vol=0.055) {
  const ctx = getAudio(); if (!ctx) return;
  try {
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator(); const g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  } catch {}
}
export function sfxCorrect() { tone(660, 0, .12, 'sine', .055); tone(880, .08, .16, 'sine', .055); }
export function sfxWrong() { tone(180, 0, .18, 'sawtooth', .035); }
export function sfxLevel() { [523,659,784,1047].forEach((f,i)=>tone(f, i*.09, .2, 'triangle', .055)); }
export function sfxGoal() { [784,988,1175].forEach((f,i)=>tone(f, i*.08, .18, 'sine', .055)); }
export function vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch {} }

/* ---------- Konfetti ---------- */
export function burstConfetti(count=14, cx, cy) {
  if (!document.body || !document.body.animate) return;
  const x = (cx == null) ? window.innerWidth/2 : cx;
  const y = (cy == null) ? window.innerHeight*0.42 : cy;
  for (let i=0;i<count;i++) {
    const p = document.createElement('span');
    p.className = 'confetti-piece';
    const size = 10 + Math.random()*8;
    p.style.width = size + 'px';
    p.style.height = (size*1.4) + 'px';
    p.style.background = CONFETTI_COLORS[Math.floor(Math.random()*CONFETTI_COLORS.length)];
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    document.body.appendChild(p);
    if (!p.animate) { p.remove(); continue; }
    const angle = Math.random()*Math.PI*2;
    const dist = 40 + Math.random()*110;
    const dx = Math.cos(angle)*dist;
    const dy = Math.sin(angle)*dist - 50;
    const rot = Math.random()*720 - 360;
    const dur = 650 + Math.random()*550;
    try {
      const anim = p.animate([
        { transform:'translate(-50%,-50%) translate(0,0) rotate(0deg) scale(1)', opacity:1 },
        { transform:`translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(${rot}deg) scale(.6)`, opacity:0 }
      ], { duration: dur, easing:'cubic-bezier(.2,.7,.3,1)', fill:'forwards' });
      anim.onfinish = () => p.remove();
    } catch { p.remove(); }
  }
}

/* ---------- Sprachausgabe ---------- */
let speakTimer = null;
let cachedVoices = [];
function refreshVoices() {
  if (!('speechSynthesis' in window)) return;
  try { cachedVoices = speechSynthesis.getVoices() || []; } catch { cachedVoices = []; }
}
if ('speechSynthesis' in window) { refreshVoices(); speechSynthesis.onvoiceschanged = refreshVoices; }

export function speak(text, forceSlow = false) {
  if (!('speechSynthesis' in window) || !text) return;
  const slow = !!(opts.turtle || forceSlow);
  const langPrefix = langData().speech.slice(0,2).toLowerCase();
  const run = () => {
    const u = new SpeechSynthesisUtterance(String(text));
    u.lang = langData().speech;
    u.rate = slow ? 0.4 : 0.95;
    u.pitch = 1.0;
    if (!cachedVoices.length) refreshVoices();
    const v = cachedVoices.find(x => (x.lang || '').toLowerCase().startsWith(langPrefix));
    if (v) u.voice = v;
    try { speechSynthesis.speak(u); } catch {}
  };
  if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
  try { speechSynthesis.cancel(); } catch {}
  speakTimer = setTimeout(run, 80);
}

export function highlightWord(sentence, word) {
  if (!sentence) return '';
  if (!word) return escapeHtml(sentence);
  const re = new RegExp('(' + escapeRegExp(word) + ')', 'iu');
  return sentence.split(re).map((p, i) => (i % 2 === 1 ? `<mark>${escapeHtml(p)}</mark>` : escapeHtml(p))).join('');
}

/* ---------- XP-Flug ---------- */
export function floatXp(amount) {
  if (amount <= 0) return;
  const el = document.createElement('div');
  el.className = 'xp-float';
  el.textContent = `+${amount} XP`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

/* ================= SLOGAN ================= */
let sloganIdx = Math.floor(Math.random() * SLOGAN_PAIRS.length);
let sloganTimer = null;
let sloganFadeTimer = null;

function setSloganImmediate() {
  const pair = SLOGAN_PAIRS[sloganIdx % SLOGAN_PAIRS.length];
  const uiLang = langData().ui;
  const main = uiLang === 'de' ? pair.th : pair.de;
  const sub = uiLang === 'de' ? pair.de : pair.th;
  const mainEl = document.getElementById('sloganMain');
  const subEl = document.getElementById('sloganSub');
  if (mainEl) mainEl.textContent = main;
  if (subEl) subEl.textContent = sub;
}
function rotateSlogan() {
  const el = document.getElementById('slogan');
  if (!el) return;
  el.classList.add('fade');
  clearTimeout(sloganFadeTimer);
  sloganFadeTimer = setTimeout(() => {
    let n = Math.floor(Math.random() * SLOGAN_PAIRS.length);
    if (n === sloganIdx) n = (n + 1) % SLOGAN_PAIRS.length;
    sloganIdx = n;
    setSloganImmediate();
    el.classList.remove('fade');
  }, 380);
}
export function initSlogan() {
  sloganIdx = Math.floor(Math.random() * SLOGAN_PAIRS.length);
  setSloganImmediate();
  if (sloganTimer) clearInterval(sloganTimer);
  sloganTimer = setInterval(rotateSlogan, 120000);
}

/* ================= TOAST ================= */
let toastTimer = null;
export function showToast(text) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/* ================= MODALS ================= */
let modalQueue = [];
let modalActive = false;
let activeModalTimer = null;

export function enqueueModal(fn) { modalQueue.push(fn); if (!modalActive) runModal(); }

function runModal() {
  if (activeModalTimer) { clearTimeout(activeModalTimer); activeModalTimer = null; }
  if (!modalQueue.length) { modalActive = false; modalRoot.innerHTML = ''; return; }
  modalActive = true;
  const fn = modalQueue.shift();
  modalRoot.innerHTML = `<div class="overlay"><div class="modal-card" id="mc"></div></div>`;
  const card = modalRoot.querySelector('#mc');
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    if (activeModalTimer) { clearTimeout(activeModalTimer); activeModalTimer = null; }
    runModal();
  };
  const autoClose = (ms) => {
    if (closed) return;
    if (activeModalTimer) clearTimeout(activeModalTimer);
    activeModalTimer = setTimeout(() => { if (!closed) close(); }, ms);
  };
  fn(card, close, autoClose);
}

export function enqueueSimple(emoji, title, text, button, autoCloseMs = 0, effect = null) {
  enqueueModal((card, close, autoClose) => {
    card.innerHTML = `<div class="modal-emoji">${emoji}</div>
      <div class="modal-title">${escapeHtml(title)}</div>
      <div class="modal-text">${escapeHtml(text||'')}</div>
      ${button ? `<button class="btn primary" id="mbtn" style="width:100%">${escapeHtml(button)}</button>` : ''}`;
    card.addEventListener('click', close);
    if (button) {
      const btn = card.querySelector('#mbtn');
      if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); close(); });
    }
    if (effect) { try { effect(); } catch {} }
    if (autoCloseMs > 0) autoClose(autoCloseMs);
  });
}

export function enqueueRound(correct, total) {
  enqueueModal((card, close, autoClose) => {
    const U = ui();
    const pct = total ? Math.round(correct / total * 100) : 0;
    const xp = stats.xp || 0;
    const level = Math.floor(xp / 100) + 1;
    const xpPct = xp % 100;
    const pass = correct >= Math.ceil(total * 0.8);

    card.classList.add('compact');
    card.innerHTML = `
      <div class="round-pet"><div class="pet-wrap">${elephantSvg({ celebrating: pass })}</div></div>
      <div class="modal-title">${escapeHtml(U.roundTitle)}</div>
      <div class="round-score">${correct} / ${total}</div>
      <div class="round-bar"><i style="width:${pct}%"></i></div>

      <div class="round-level">
        <div class="round-level-head">
          <span>⭐ Level ${level}</span>
          <span>${xp} XP</span>
        </div>
        <div class="round-level-bar"><i style="width:${xpPct}%"></i></div>
      </div>

      <div class="round-hint">${escapeHtml(U.tapContinue)}</div>`;

    card.addEventListener('click', close);
    autoClose(2200);
    if (pass) { burstConfetti(18); sfxCorrect(); }
  });
}

/* ================= CHIPS ================= */
export function chipsHtml() {
  const U = ui();
  const allCats = cats();
  const allSelected = state.cats.size === allCats.length && allCats.length > 0;
  let h = '<div class="chips">';
  h += `<button class="chip ${allSelected?'active':''}" data-cat="__all">${U.all}</button>`;
  for (const c of allCats) h += `<button class="chip ${state.cats.has(c)?'active':''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`;
  return h + '</div>';
}
export function attachChips() {
  view.querySelectorAll('.chip').forEach(ch => ch.addEventListener('click', () => {
    const c = ch.dataset.cat;
    const allCats = cats();
    if (c === '__all') {
      if (state.cats.size === allCats.length) state.cats.clear();
      else state.cats = new Set(allCats);
    } else if (state.cats.has(c)) state.cats.delete(c);
    else state.cats.add(c);
    clearAdvanceTimer();
    state.q = null;
    if (state.mode === 'cards') buildDeck();
    render();
  }));
}

/* ================= SWIPE ================= */
export function attachSwipe(el, h) {
  let sx=0, sy=0, dx=0, dy=0, down=false, moved=false;
  el.addEventListener('pointerdown', e => {
    down=true; moved=false; sx=e.clientX; sy=e.clientY; dx=0; dy=0;
    try { el.setPointerCapture(e.pointerId); } catch {}
    el.style.transition='none';
  });
  el.addEventListener('pointermove', e => {
    if (!down) return;
    dx = e.clientX - sx; dy = e.clientY - sy;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true;
    el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx/25}deg)`;
    if (h.onMove) h.onMove(dx, dy);
  });
  const end = () => {
    if (!down) return;
    down = false; el.style.transition = 'transform .2s';
    const TH = 70, ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax > ay && dx > TH) h.onRight && h.onRight();
    else if (ax > ay && dx < -TH) h.onLeft && h.onLeft();
    else if (ay > ax && dy < -TH) h.onUp && h.onUp();
    else { el.style.transform=''; if (h.onMove) h.onMove(0,0); if (!moved) h.onTap && h.onTap(); }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
