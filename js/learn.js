/* ============================================================
   DS-Thai-learn · js/learn.js
   Lern-Logik: Wortliste (Accordion), Karten/SRS, Modi-Hub,
   Fragen-Erzeugung, Auswertung, Daily-Mix.

   HIER ÄNDERN, WENN:
   - neuer Fragetyp            → SUB_MODES in data.js + renderQuestion + bindQuestion
   - neuer Kartentyp / Swipe   → rateCard / attachSwipe-Aufruf in renderCards
   - XP-/Combo-Regeln          → afterAnswer
   - Accordion-Darstellung     → renderLearn
   ============================================================ */

import { COMBINING } from './data.js';
import {
  state, stats, opts, saveStats,
  ui, vocab, filtered, shuffle, escapeHtml, escapeRegExp,
  attrModeKey, isExerciseMode
} from './state.js';
import {
  view, scrollArea, speak, sfxCorrect, sfxWrong, sfxLevel,
  vibrate, burstConfetti, highlightWord,
  chipsHtml, attachChips, attachSwipe, enqueueRound
} from './ui.js';
import {
  rec, getSrs, isDue, dueCount, isLearned, modeAcc, formatDue,
  addXp, touchStreak, checkMilestones
} from './stats.js';
import { render } from './main.js';

/* ================= HELFER ================= */

/** Zielwort beim Schreib-Modus: bei Deutsch den Artikel entfernen. */
export function writeTarget(w) {
  return state.lang === 'german' ? w.word.replace(/^(der|die|das)\s+/i, '') : w.word;
}

/** Antwortoptionen für den Töne-/Artikel-Modus. */
export function attrOptions() {
  if (state.lang === 'thai') return [
    { key:'mid', name:'mittel', mark:'–' },
    { key:'low', name:'tief', mark:'่' },
    { key:'falling', name:'fallend', mark:'้' },
    { key:'high', name:'hoch', mark:'๊' },
    { key:'rising', name:'steigend', mark:'๋' },
  ];
  return [
    { key:'der', name:'der', mark:'♂' },
    { key:'die', name:'die', mark:'♀' },
    { key:'das', name:'das', mark:'⚪' },
  ];
}

/* ================= AUTO ADVANCE ================= */
/* Nach richtiger Antwort automatisch zur nächsten Frage wechseln,
   aber warten, solange ein Modal (z. B. 10er-Auswertung) offen ist. */
export function clearAdvanceTimer() {
  if (state.advanceTimer) { clearTimeout(state.advanceTimer); state.advanceTimer = null; }
}
function scheduleAutoAdvance() {
  clearAdvanceTimer();
  const qRef = state.q;
  if (!qRef) return;
  const tick = () => {
    if (state.q !== qRef || state.mode === 'cards') { state.advanceTimer = null; return; }
    if (document.querySelector('#modalRoot .overlay')) { state.advanceTimer = setTimeout(tick, 600); return; }
    state.advanceTimer = null;
    advanceQ();
  };
  state.advanceTimer = setTimeout(tick, 750);
}

/* ================= LERNEN (Wortliste als Accordion) ================= */
export function renderLearn() {
  const U = ui();
  const all = vocab();

  /* Wörter nach Kategorie gruppieren (Reihenfolge = Reihenfolge im vocab-Array) */
  const order = [];
  const groups = new Map();
  for (const w of all) {
    if (!groups.has(w.cat)) { groups.set(w.cat, []); order.push(w.cat); }
    groups.get(w.cat).push(w);
  }

  const sections = order.map(cat => {
    const list = groups.get(cat);
    const learnedCount = list.filter(w => isLearned(w.word)).length;

    const rows = list.map(w => {
      const s = getSrs(w.word);
      const due = s.due <= Date.now();
      const dueTxt = s.reps === 0 ? U.newW : (due ? U.dueNow : formatDue(s.due));
      const attrTxt = state.lang === 'thai'
        ? `${U.toneWord}: ${U.toneLabels[w.attr]}`
        : (w.attr ? `${U.articleWord}: ${w.attr}` : '');
      return `
      <div class="row ${isLearned(w.word)?'done':''}">
        <div class="th">${escapeHtml(w.word)}</div>
        <div class="meta">
          ${w.rom ? `<span class="rom">${escapeHtml(w.rom)}</span> · ` : ''}<span class="de">${escapeHtml(w.mean)}</span>
          ${attrTxt ? `<div class="tone-tag">${attrTxt}</div>` : ''}
          <div class="due-tag ${due?'':'later'}">${U.srsLabel}: ${dueTxt}</div>
          ${opts.examples && w.ex ? `<div class="ex-line">${escapeHtml(w.ex)}<br><span class="ex-mean">${escapeHtml(w.exMean)}</span></div>` : ''}
        </div>
        <button class="speak" data-say="${escapeHtml(w.word)}">🔊</button>
      </div>`;
    }).join('');

    return `<details class="cat-acc">
      <summary>
        <span class="acc-title">${escapeHtml(cat)}</span>
        <span class="acc-count">${learnedCount}/${list.length}</span>
      </summary>
      <div class="list">${rows}</div>
    </details>`;
  }).join('');

  view.innerHTML = `<div class="learn-acc">${sections || `<p class="empty">${U.noCats}</p>`}</div>`;
  view.querySelectorAll('.speak').forEach(b => b.addEventListener('click', () => speak(b.dataset.say)));
}

/* ================= KARTEN + SRS ================= */

/** Kartenstapel aus der aktuellen Kategorieauswahl bauen. */
export function buildDeck() {
  const pool = filtered();
  const duePool = state.srsMode ? pool.filter(w => isDue(w.word)) : pool;
  state.deck = shuffle(duePool);
  state.deckIdx = 0; state.flipped = false;
  state.deckNote = (state.srsMode && pool.length && duePool.length === 0) ? 'no-due' : null;
}

/** Buttons "SRS fällig" / "Frei üben" verdrahten. */
function bindSrsBtns() {
  const on = view.querySelector('#srsOn');
  const off = view.querySelector('#srsOff');
  if (on) on.addEventListener('click', () => { state.srsMode = true; state.deckNote = null; buildDeck(); render(); });
  if (off) off.addEventListener('click', () => { state.srsMode = false; state.deckNote = null; buildDeck(); render(); });
}

/** Karte bewerten (pass/hard/fail) und SRS-Intervall fortschreiben. */
function rateCard(rating) {
  const w = state.deck[state.deckIdx];
  if (!w) return;
  const r = rec('cards', w.word);
  r[rating] = (r[rating]||0) + 1;

  const s = getSrs(w.word);
  const now = Date.now();
  if (rating === 'fail') {
    s.lapses++; s.reps = 0; s.interval = 0;
    s.ease = Math.max(1.3, s.ease - 0.2);
    s.due = now + 10*60*1000; s.lastRating = 'fail';
  } else if (rating === 'hard') {
    s.reps++;
    s.interval = s.interval > 0 ? Math.max(1, Math.round(s.interval*1.2*10)/10) : 1;
    s.ease = Math.max(1.3, s.ease - 0.15);
    s.due = now + s.interval*86400000; s.lastRating = 'hard';
  } else {
    s.reps++;
    if (s.interval <= 0) s.interval = 1;
    else if (s.interval === 1) s.interval = 3;
    else s.interval = Math.round(s.interval * s.ease * 10) / 10;
    s.ease = Math.min(3.0, s.ease + 0.05);
    s.due = now + s.interval*86400000; s.lastRating = 'pass';
  }
  saveStats();

  if (rating === 'pass') { addXp(8); sfxCorrect(); vibrate(10); burstConfetti(8); }
  else if (rating === 'hard') { addXp(4); }
  else { sfxWrong(); vibrate([15,30,15]); }

  touchStreak();
  checkMilestones();
  state.deckIdx++; state.flipped = false;
  render();
}

/** Karten-Ansicht: Front/Back, Swipe-Bewertung, SRS-Zähler. */
export function renderCards() {
  const U = ui();
  const pool = filtered();
  if (!pool.length) { view.innerHTML = chipsHtml() + `<p class="empty">${U.noCats}</p>`; attachChips(); return; }
  if (!state.deck.length && !state.deckNote) buildDeck();

  const srsBtns = `
    <div class="srs-toggle">
      <button class="btn ${state.srsMode?'active':''}" id="srsOn">${U.srsDue} (${dueCount(pool)})</button>
      <button class="btn ${!state.srsMode?'active':''}" id="srsOff">${U.free}</button>
    </div>`;

  /* Fall A: SRS-Modus, aber nichts fällig */
  if (state.srsMode && state.deckNote === 'no-due') {
    const nextDue = Math.min(...pool.map(w => getSrs(w.word).due));
    view.innerHTML = chipsHtml() + srsBtns + `
      <div class="done">
        <div class="big" style="font-size:1.4rem">${U.caughtUp}</div>
        <div class="hint">${U.nextDue(formatDue(nextDue))}</div>
        <div class="controls">
          <button class="btn" id="recheck">${U.recheck}</button>
          <button class="btn primary" id="freePractice">${U.free}</button>
        </div>
      </div>`;
    attachChips(); bindSrsBtns();
    view.querySelector('#recheck').addEventListener('click', () => { state.deckNote = null; buildDeck(); render(); });
    view.querySelector('#freePractice').addEventListener('click', () => { state.srsMode = false; state.deckNote = null; buildDeck(); render(); });
    return;
  }

  /* Fall B: Deck durchgearbeitet */
  if (state.deckIdx >= state.deck.length) {
    const dueLeft = state.srsMode ? dueCount(pool) : 0;
    view.innerHTML = chipsHtml() + srsBtns + `
      <div class="done">
        <div class="big" style="font-size:1.4rem">${U.deckDone}</div>
        <div class="hint">${U.deckDoneN(state.deck.length)}</div>
        ${dueLeft ? `<div class="hint">${dueLeft} × ${U.dueNow}</div>` : ''}
        <div class="controls">
          ${dueLeft ? `<button class="btn primary" id="again">${U.recheck}</button>` : ''}
          <button class="btn" id="freePractice">${U.free}</button>
        </div>
      </div>`;
    attachChips(); bindSrsBtns();
    const again = view.querySelector('#again');
    if (again) again.addEventListener('click', () => { buildDeck(); render(); });
    view.querySelector('#freePractice').addEventListener('click', () => { state.srsMode = false; buildDeck(); render(); });
    return;
  }

  /* Fall C: aktuelle Karte zeigen */
  const w = state.deck[state.deckIdx];
  const s = getSrs(w.word);
  const srsLabel = s.reps === 0 ? U.newW : U.reviewed(s.reps, s.interval);
  const attrTxt = state.lang === 'thai'
    ? `${U.toneWord}: ${U.toneLabels[w.attr]}`
    : (w.attr ? `${U.articleWord}: ${w.attr}` : '');

  const back = `
    <div class="card-back">
      ${w.rom ? `<div class="rom">${escapeHtml(w.rom)}</div>` : ''}
      <div class="de">${escapeHtml(w.mean)}</div>
      ${attrTxt ? `<div class="tone-tag">${attrTxt}</div>` : ''}
      ${opts.examples && w.ex ? `<div class="ex-line">${escapeHtml(w.ex)}<br><span class="ex-mean">${escapeHtml(w.exMean)}</span></div>` : ''}
    </div>`;
  const front = `<div class="th big">${escapeHtml(w.word)}</div><div class="hint">${U.flip}</div>`;

  view.innerHTML = chipsHtml() + srsBtns + `
    <div class="card-wrap">
      <div class="card" id="card">${state.flipped ? back : front}</div>
      ${opts.swipeHint ? `<div class="swipe-hint">${U.swipe}</div>` : ''}
      <div class="controls">
        <button class="speak" id="say" title="Vorlesen">🔊</button>
        <button class="speak mini" id="saySlow" title="Langsam vorlesen">🐢</button>
      </div>
      <div class="counter">${state.deckIdx+1} / ${state.deck.length}</div>
      <div class="srs-meta">${srsLabel}</div>
    </div>`;
  attachChips(); bindSrsBtns();

  /* Swipe-Gesten: links=fail, rechts=pass, oben=hard, Tipp=umdrehen */
  const card = view.querySelector('#card');
  attachSwipe(card, {
    onTap: () => { state.flipped = !state.flipped; speak(w.word); render(); },
    onLeft: () => rateCard('fail'),
    onRight: () => rateCard('pass'),
    onUp: () => rateCard('hard'),
    onMove: (dx, dy) => {
      if (dx > 45) card.style.background = 'linear-gradient(135deg,#e9ffe9,#c9f2c9)';
      else if (dx < -45) card.style.background = 'linear-gradient(135deg,#ffe9e9,#ffcaca)';
      else if (dy < -45 && Math.abs(dy) > Math.abs(dx)) card.style.background = 'linear-gradient(135deg,#fff8dc,#ffecb3)';
      else card.style.background = '';
    }
  });
  view.querySelector('#say').addEventListener('click', e => { e.stopPropagation(); speak(w.word); });
  view.querySelector('#saySlow').addEventListener('click', e => { e.stopPropagation(); speak(w.word, true); });
}

/* ================= MODI HUB ================= */
/* Zeigt die 6 Übungsmodi als Kacheln mit jeweiliger Trefferquote. */
export function renderHub() {
  const U = ui();
  const modes = ['quiz','listen','sent','cloze','attr','write'];
  const cards = modes.map(m => {
    const metaKey = m === 'attr' ? attrModeKey() : m;
    const meta = U.modes[metaKey];
    const sec = m === 'attr' ? 'attr' : m;
    const acc = modeAcc(sec);
    const badge = acc.total ? U.accLabel(acc.pct) : U.accLabel(0);
    return `<button class="hub-card" data-sub="${m}">
      <div class="hub-icon">${meta.icon}</div>
      <div class="hub-title">${escapeHtml(meta.name)}</div>
      <div class="hub-desc">${escapeHtml(meta.desc)}</div>
      <div class="hub-acc">${escapeHtml(badge)}${acc.total ? ` · ${acc.correct}/${acc.total}` : ''}</div>
    </button>`;
  }).join('');
  view.innerHTML = `<div class="hub-head">${escapeHtml(U.hubHead)}</div>
    <div class="hub-grid">${cards}</div>`;
  view.querySelectorAll('.hub-card').forEach(b => b.addEventListener('click', () => {
    state.subMode = b.dataset.sub;
    state.mode = state.subMode;
    state.q = null;
    state.combo = 0;
    clearAdvanceTimer();
    scrollArea.scrollTop = 0;
    render();
  }));
}

/* ================= FRAGEN-ERZEUGUNG ================= */

/** 3 Distraktoren für eine Frage auswählen (gleiche Kategorie bevorzugt). */
function pickDistractors(word, n = 3) {
  const others = vocab().filter(x => x.word !== word.word);
  const same = shuffle(others.filter(x => x.cat === word.cat));
  const rest = shuffle(others.filter(x => x.cat !== word.cat));
  return [...same, ...rest].slice(0, n);
}

/** Lückentext-Frage: Beispielsatz mit Platzhalter. */
function makeClozeQ(word) {
  const ex = word.ex || '';
  const target = word.word;
  if (!ex || !target) return null;
  const re = new RegExp(escapeRegExp(target), 'iu');
  if (!re.test(ex)) return null;
  const blanked = ex.replace(re, '____');
  const distract = pickDistractors(word, 3);
  if (distract.length < 3) return null;
  const opts = shuffle([word, ...distract]);
  return { word, type:'cloze', answered:false, picked:null, opts, blanked };
}

/** Satzverständnis-Frage: Satz anhören, Bedeutung wählen. */
function makeSentQ(word) {
  if (!word.ex || !word.exMean) return null;
  const distract = pickDistractors(word, 3).filter(x => x.exMean);
  if (distract.length < 3) return null;
  const opts = shuffle([word, ...distract]);
  return { word, type:'sent', answered:false, picked:null, opts };
}

/**
 * Zentrale Fragen-Fabrik.
 * - Fallback bei fehlenden Daten (cloze→quiz, sent→listen)
 * - Bei Deutsch + attr: nur Nomen (sonst auf quiz umleiten)
 * - Quiz-Richtung aus opts.quizDirection:
 *     'normal'   → Wort → Bedeutung (Standard)
 *     'reverse'  → Bedeutung → Wort
 *     'random'   → pro Frage zufällig
 *   Gespeichert wird das Flag `q.reversed`, ausgewertet in renderQuestion().
 */
function makeQ(word, type) {
  if (type === 'attr' && state.lang === 'german' && !['der','die','das'].includes(word.attr)) {
    type = 'quiz';
  }
  if (type === 'cloze') {
    const cq = makeClozeQ(word);
    if (cq) return cq;
    type = 'quiz';
  }
  if (type === 'sent') {
    const sq = makeSentQ(word);
    if (sq) return sq;
    type = 'listen';
  }
  const q = { word, type, answered:false, picked:null, opts:null, input:'', result:null, reversed:false };
  if (type === 'quiz') {
    let dir = opts.quizDirection || 'normal';
    if (dir === 'random') dir = Math.random() < 0.5 ? 'normal' : 'reverse';
    q.reversed = (dir === 'reverse');
    const others = shuffle(vocab().filter(x => x.word !== word.word)).slice(0,3);
    q.opts = shuffle([word, ...others]);
  } else if (type === 'listen') {
    const others = shuffle(vocab().filter(x => x.word !== word.word)).slice(0,3);
    q.opts = shuffle([word, ...others]);
  }
  return q;
}

/** Stellt sicher, dass eine aktuelle Frage existiert (und spielt Audio ab). */
function ensureQ() {
  if (state.q) return;
  if (state.mode === 'mix') {
    if (!state.mix) return;
    const item = state.mix.queue[state.mix.idx];
    if (!item) return;
    state.q = makeQ(item.word, item.type);
  } else {
    let list = filtered();
    if (!list.length) return;
    /* Deutsch + Artikel-Modus: nur Nomen zulassen */
    if (state.mode === 'attr' && state.lang === 'german') {
      list = list.filter(w => ['der','die','das'].includes(w.attr));
      if (!list.length) return;
    }
    const w = list[Math.floor(Math.random()*list.length)];
    state.q = makeQ(w, state.mode);
  }
  const q = state.q;
  if (q) {
    if (q.type === 'listen' || (q.type === 'attr' && state.lang === 'thai')) {
      const word = q.word.word;
      setTimeout(() => { if (state.q === q) speak(word); }, 300);
    } else if (q.type === 'sent') {
      const sentence = q.word.ex;
      setTimeout(() => { if (state.q === q) speak(sentence); }, 300);
    }
  }
}

/** Zur nächsten Frage / zum nächsten Mix-Item springen. */
function advanceQ() {
  clearAdvanceTimer();
  if (state.mode === 'mix') {
    if (!state.mix) { state.mode = 'learn'; state.q = null; return render(); }
    state.mix.idx++;
    state.q = null;
    if (state.mix.idx >= state.mix.queue.length) { state.mode = 'learn'; state.mix = null; }
    render();
  } else {
    state.q = null;
    render();
  }
}

/* ---------- Antwort-Optionen rendern ---------- */

function optionsHtml(q) {
  /* Standard: Wort → Bedeutung */
  return `<div class="options">${q.opts.map(o => {
    let cls = 'opt';
    if (q.answered) { if (o.word === q.word.word) cls += ' correct'; else if (o.word === q.picked) cls += ' wrong'; }
    return `<button class="${cls}" data-word="${escapeHtml(o.word)}">${escapeHtml(o.mean)}</button>`;
  }).join('')}</div>`;
}
function optionsWordsHtml(q) {
  /* Umgekehrt: Bedeutung → Wort */
  return `<div class="options">${q.opts.map(o => {
    let cls = 'opt';
    if (q.answered) { if (o.word === q.word.word) cls += ' correct'; else if (o.word === q.picked) cls += ' wrong'; }
    return `<button class="${cls}" data-word="${escapeHtml(o.word)}">${escapeHtml(o.word)}</button>`;
  }).join('')}</div>`;
}
function optionsMeanHtml(q) {
  /* Satzverständnis: Satz → Bedeutung (nutzt die Beispiel-Übersetzung) */
  return `<div class="options">${q.opts.map(o => {
    let cls = 'opt';
    if (q.answered) { if (o.word === q.word.word) cls += ' correct'; else if (o.word === q.picked) cls += ' wrong'; }
    return `<button class="${cls}" data-word="${escapeHtml(o.word)}">${escapeHtml(o.exMean)}</button>`;
  }).join('')}</div>`;
}

/** Schreib-Palette: Zeichen des Zielworts + 6 Zeichen aus anderen Wörtern. */
function buildPalette(target, allWords) {
  const targetSet = new Set([...target]);
  const others = new Set();
  for (const w of allWords) {
    const t = writeTarget(w);
    if (t === target) continue;
    for (const ch of t) if (!targetSet.has(ch)) others.add(ch);
  }
  const distract = shuffle([...others]).slice(0, 6);
  return shuffle([...targetSet, ...distract]);
}

/** Längste gemeinsame Teilsequenz: bewertet Schreib-Antwort in Prozent. */
function evaluate(input, target) {
  const inp = (input || '').normalize('NFC').trim();
  const tgt = (target || '').normalize('NFC');
  const a = [...inp], b = [...tgt];
  if (!b.length) return { input: inp, correct:0, total:0, percent:0 };
  const n = a.length, m = b.length;
  const dp = Array.from({length:n+1}, () => new Array(m+1).fill(0));
  for (let i=1;i<=n;i++) for (let j=1;j<=m;j++) {
    dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] + 1 : Math.max(dp[i-1][j], dp[i][j-1]);
  }
  const lcs = dp[n][m];
  const total = Math.max(n, m);
  const exact = inp === tgt;
  const correct = exact ? m : lcs;
  const percent = exact ? 100 : (total ? Math.round(lcs/total*100) : 0);
  return { input: inp, correct, total, percent };
}

/** Schreib-Frage: Eingabe + Zeichen-Palette + Auswertung. */
function renderWriteInner(q, w) {
  const U = ui();
  const target = writeTarget(w);
  if (!q.answered) {
    const pool = filtered().length ? filtered() : vocab();
    const palette = buildPalette(target, pool);
    return `
      <div class="write-q">
        <div class="q-head">${U.writeQ}</div>
        <div class="q-word" style="font-size:1.8rem">${escapeHtml(w.mean)}</div>
        ${w.rom ? `<div class="hint">${escapeHtml(w.rom)}</div>` : ''}
      </div>
      <input id="winput" class="winput" lang="${state.lang==='thai'?'th':'de'}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="…">
      <div class="palette">
        ${palette.map(ch => `<button class="pch" data-ch="${escapeHtml(ch)}">${COMBINING.has(ch) ? '◌'+ch : escapeHtml(ch)}</button>`).join('')}
      </div>
      <div class="controls">
        <button class="btn" id="wback">⌫</button>
        <button class="btn" id="wskip">${U.skip}</button>
        <button class="btn primary" id="wsubmit">${U.check}</button>
      </div>`;
  }
  const res = q.result;
  return `
    <div class="write-result">
      <div class="q-head">${escapeHtml(w.mean)}</div>
      <div class="res-percent ${res.percent===100?'perfect':''}">${res.percent}${U.pct}</div>
      <div class="res-detail">${U.chars(res.correct, res.total)}</div>
      <div class="res-line"><span class="res-label">${U.yourInput}</span>
        <span class="th">${res.input ? escapeHtml(res.input) : '—'}</span></div>
      <div class="res-line"><span class="res-label">${U.right}</span>
        <span class="th">${escapeHtml(target)}</span>${w.rom ? ` <span class="rom">(${escapeHtml(w.rom)})</span>` : ''}</div>
      <div class="controls">
        <button class="speak" id="wsay">🔊</button>
        <button class="speak mini" id="wsaySlow">🐢</button>
        <button class="btn primary" id="qnext">${U.nextWord}</button>
      </div>
    </div>`;
}

/* ---------- Fragen-Ansicht (Dispatcher nach q.type) ---------- */

export function renderQuestion() {
  const U = ui();
  const isMix = state.mode === 'mix';
  const inHubSub = isExerciseMode(state.mode);
  if (isMix && !state.mix) { state.mode = 'learn'; return render(); }
  ensureQ();
  if (!state.q) {
    view.innerHTML = (isMix ? '' : chipsHtml()) + `<p class="empty">${U.noCats}</p>`;
    if (!isMix) attachChips();
    return;
  }
  const q = state.q, w = q.word;
  const chips = isMix ? '' : chipsHtml();
  const modeKey = q.type === 'attr' ? attrModeKey() : q.type;
  const modeName = U.modes[modeKey] ? U.modes[modeKey].name : '';
  const head = isMix ? U.mixTask(state.mix.idx+1, state.mix.queue.length) : '';

  const subBar = inHubSub ? `
    <div class="sub-bar">
      <button class="back-hub" id="backHub">${U.hubBack}</button>
      <span class="sub-pill">${escapeHtml(modeName)}</span>
    </div>` : '';
  const mixHead = isMix ? `<div class="mix-head"><span>${escapeHtml(head)}</span><span>${escapeHtml(modeName)}</span></div>` : '';
  const comboHtml = (state.combo >= 2 && q.type !== 'write')
    ? `<div class="combo-row"><span class="combo-pill">🔥 ${state.combo}× Combo</span></div>` : '';

  let inner = '';

  if (q.type === 'quiz') {
    /* Zwei Richtungen: normal = Wort → Bedeutung, umgekehrt = Bedeutung → Wort */
    if (q.reversed) {
      inner = `
        <div class="q-head">${U.meaningQ}</div>
        <div class="q-word">${escapeHtml(w.mean)}</div>
        ${optionsWordsHtml(q)}`;
    } else {
      inner = `
        <div class="q-head">${U.meaningQ}</div>
        <div class="q-word">${escapeHtml(w.word)}</div>
        <div class="q-say">
          <button class="speak" id="qsay">🔊</button>
          <button class="speak mini" id="qsaySlow">🐢</button>
        </div>
        ${optionsHtml(q)}`;
    }
  } else if (q.type === 'listen') {
    inner = `
      <div class="q-head">${U.listenQ}</div>
      <div class="listen-wrap">
        <button class="listen-btn" id="qplay">🔊</button>
        <button class="listen-slow" id="qplaySlow" title="Langsam">🐢</button>
      </div>
      ${q.answered ? `<div class="q-word" style="font-size:1.4rem">${escapeHtml(w.word)}${w.rom ? ` <span class="rom">${escapeHtml(w.rom)}</span>` : ''}</div>` : ''}
      ${optionsHtml(q)}`;
  } else if (q.type === 'sent') {
    inner = `
      <div class="q-head">${U.sentQ}</div>
      <div class="listen-wrap">
        <button class="listen-btn" id="qplay">🔊</button>
        <button class="listen-slow" id="qplaySlow" title="Langsam">🐢</button>
      </div>
      ${q.answered ? `<div class="sent-reveal">${highlightWord(w.ex, w.word)}<div class="sent-trans">${escapeHtml(w.exMean)}</div></div>` : ''}
      ${optionsMeanHtml(q)}`;
  } else if (q.type === 'cloze') {
    inner = `
      <div class="q-head">${U.clozeQ}</div>
      <div class="cloze-sentence">${escapeHtml(q.blanked)}</div>
      <div class="cloze-trans">${escapeHtml(w.exMean)}</div>
      ${q.answered ? `<div class="sent-reveal">${highlightWord(w.ex, w.word)}</div>` : ''}
      ${optionsWordsHtml(q)}`;
  } else if (q.type === 'attr') {
    const list = attrOptions();
    const optsHtml = list.map(t => {
      let cls = 'opt tone-opt';
      if (q.answered) { if (t.key === w.attr) cls += ' correct'; else if (t.key === q.picked) cls += ' wrong'; }
      return `<button class="${cls}" data-attr="${t.key}">
        <span class="tone-name">${t.name}</span>${t.mark ? `<span class="tone-mark">${t.mark}</span>` : ''}</button>`;
    }).join('');
    const isThai = state.lang === 'thai';
    if (isThai) {
      inner = `
        <div class="q-head">${U.attrQThai}</div>
        <div class="tone-de">${escapeHtml(w.mean)}</div>
        <div class="listen-wrap">
          <button class="listen-btn" id="qplay">🔊</button>
          <button class="listen-slow" id="qplaySlow" title="Langsam">🐢</button>
        </div>
        ${q.answered ? `<div class="q-word" style="font-size:1.6rem">${escapeHtml(w.word)}${w.rom ? ` <span class="rom">${escapeHtml(w.rom)}</span>` : ''}</div>` : ''}
        <div class="options tone-grid">${optsHtml}</div>`;
    } else {
      const noun = w.word.replace(/^(der|die|das)\s+/i, '');
      inner = `
        <div class="q-head">${U.attrQGerman}</div>
        <div class="tone-de">${escapeHtml(noun)}</div>
        <div style="height:6px"></div>
        ${q.answered ? `
          <div class="q-word" style="font-size:1.6rem">${escapeHtml(w.word)}</div>
          <div class="hint" style="margin-bottom:10px">${escapeHtml(w.mean)}</div>
          <div class="q-say">
            <button class="speak" id="qsay">🔊</button>
            <button class="speak mini" id="qsaySlow">🐢</button>
          </div>` : ''}
        <div class="options tone-grid">${optsHtml}</div>`;
    }
  } else if (q.type === 'write') {
    inner = renderWriteInner(q, w);
  }

  const nextBtn = (q.answered && q.type !== 'write')
    ? `<button class="btn primary" id="qnext" style="width:100%;margin-top:14px">${U.next}</button>` : '';

  view.innerHTML = subBar + mixHead + comboHtml + chips + inner + nextBtn;
  if (!isMix) attachChips();

  const backHub = view.querySelector('#backHub');
  if (backHub) backHub.addEventListener('click', () => {
    clearAdvanceTimer();
    state.combo = 0;
    state.subMode = null; state.mode = 'hub'; state.q = null; scrollArea.scrollTop = 0; render();
  });
  bindQuestion(q, w);
}

/** Event-Listener für die aktuelle Frage (Antworten, Vorlesen, Schreiben). */
function bindQuestion(q, w) {
  const play = view.querySelector('#qplay');
  if (play) play.addEventListener('click', () => speak(q.type === 'sent' ? w.ex : w.word));
  const playSlow = view.querySelector('#qplaySlow');
  if (playSlow) playSlow.addEventListener('click', () => speak(q.type === 'sent' ? w.ex : w.word, true));
  const say = view.querySelector('#qsay'); if (say) say.addEventListener('click', () => speak(w.word));
  const saySlow = view.querySelector('#qsaySlow'); if (saySlow) saySlow.addEventListener('click', () => speak(w.word, true));
  const wsay = view.querySelector('#wsay'); if (wsay) wsay.addEventListener('click', () => speak(w.word));
  const wsaySlow = view.querySelector('#wsaySlow'); if (wsaySlow) wsaySlow.addEventListener('click', () => speak(w.word, true));

  /* Multiple-Choice-Antworten */
  view.querySelectorAll('.opt[data-word]').forEach(b => b.addEventListener('click', () => {
    if (q.answered) return;
    q.answered = true; q.picked = b.dataset.word;
    afterAnswer(q.picked === w.word, q.type, w);
    render();
    if (q.picked === w.word) scheduleAutoAdvance();
  }));
  /* Töne-/Artikel-Antworten */
  view.querySelectorAll('.tone-opt').forEach(b => b.addEventListener('click', () => {
    if (q.answered) return;
    q.answered = true; q.picked = b.dataset.attr;
    afterAnswer(q.picked === w.attr, 'attr', w);
    render();
    if (q.picked === w.attr) scheduleAutoAdvance();
  }));
  /* Schreib-Modus: Palette, Backspace, Skip, Submit */
  if (q.type === 'write' && !q.answered) {
    const input = view.querySelector('#winput');
    view.querySelectorAll('.pch').forEach(b => b.addEventListener('click', () => { input.value += b.dataset.ch; }));
    const back = view.querySelector('#wback');
    if (back) back.addEventListener('click', () => { const a=[...input.value]; a.pop(); input.value=a.join(''); });
    const skip = view.querySelector('#wskip');
    if (skip) skip.addEventListener('click', () => submitWrite(q, w, ''));
    const sub = view.querySelector('#wsubmit');
    if (sub) sub.addEventListener('click', () => submitWrite(q, w, input.value));
  }
  const nx = view.querySelector('#qnext');
  if (nx) nx.addEventListener('click', advanceQ);
}

/** Schreib-Antwort abschicken und auswerten. */
function submitWrite(q, w, val) {
  const target = writeTarget(w);
  const res = evaluate(val, target);
  q.answered = true; q.input = val; q.result = res;
  const perfect = res.percent === 100;
  afterAnswer(perfect, 'write', w, res);
  render();
  if (perfect) scheduleAutoAdvance();
}

/* ================= ANTWORT & RUNDE ================= */

/**
 * Zentrale Antwort-Auswertung für alle Modi:
 * - Statistik in stats[type][word]
 * - Combo-/XP-Berechnung
 * - Sound, Vibration, Konfetti
 * - Streak, Meilensteine
 * - 10er-Rundenauswertung (Modal)
 */
function afterAnswer(correct, type, word, extra) {
  const r = rec(type, word.word);
  r.total = (r.total||0) + 1;
  if (correct) r.correct = (r.correct||0) + 1;
  if (type === 'write' && extra) {
    r.attempts = (r.attempts||0) + 1;
    r.best = Math.max(r.best||0, extra.percent);
    r.lastCorrect = extra.correct; r.lastTotal = extra.total;
    r.correctChars = (r.correctChars||0) + extra.correct;
    r.totalChars = (r.totalChars||0) + extra.total;
  }
  saveStats();

  /* Combo & XP: Basis 10 XP + bis zu +10 Bonus für Combos */
  if (correct) state.combo = (state.combo||0) + 1;
  else state.combo = 0;
  let xp = 0;
  if (correct) {
    const bonus = Math.min(Math.max(state.combo - 1, 0), 5) * 2;
    xp = 10 + bonus;
  } else if (type === 'write' && extra && extra.percent > 0) {
    xp = Math.max(1, Math.round(extra.percent / 100 * 6));
  }
  if (xp > 0) addXp(xp);

  /* Feedback-Effekte */
  if (correct) {
    sfxCorrect(); vibrate(10); burstConfetti(10);
    if (state.combo >= 5 && state.combo % 5 === 0) {
      setTimeout(() => { burstConfetti(26); sfxLevel(); }, 120);
    }
  } else if (!(type === 'write' && extra && extra.percent > 0)) {
    sfxWrong(); vibrate([15,30,15]);
  }

  touchStreak();

  /* 10er-Fenster-Auswertung: nach 10 Antworten Popup */
  state.session.total++;
  state.session.windowTotal++;
  if (correct) { state.session.correct++; state.session.windowCorrect++; }
  if (state.session.windowTotal >= 10) {
    const c = state.session.windowCorrect, t = state.session.windowTotal;
    state.session.windowCorrect = 0; state.session.windowTotal = 0;
    enqueueRound(c, t);
  }
  checkMilestones();
}

/* ================= DAILY MIX ================= */
/* 10 zufällige Wörter, je eine zufällige Aufgabensorte.
   Bei Deutsch: kein attr-Typ für Nicht-Nomen (Fallback: quiz). */
export function startDailyMix() {
  clearAdvanceTimer();
  state.combo = 0;
  const pool = filtered().length ? filtered() : vocab();
  const words = shuffle(pool).slice(0, 10);
  const types = ['quiz','listen','sent','cloze','attr','write'];
  const queue = words.map(w => {
    let type = types[Math.floor(Math.random()*types.length)];
    if (type === 'attr' && state.lang === 'german' && !['der','die','das'].includes(w.attr)) {
      type = 'quiz';
    }
    return { word:w, type };
  });
  state.mode = 'mix';
  state.mix = { queue, idx:0 };
  state.q = null;
  scrollArea.scrollTop = 0;
  render();
}