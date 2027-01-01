import { LANG_KEY } from './data.js';
import {
  state, reloadOpts, reloadStatsForLang, applyFontSize, applyTheme,
  ui, langData, vocab, cats, isExerciseMode
} from './state.js';
import { scrollArea, initSlogan } from './ui.js';
import { updateLevelPill, dueCount, renderStats } from './stats.js';
import {
  clearAdvanceTimer, buildDeck, renderLearn, renderCards,
  renderHub, renderQuestion, startDailyMix
} from './learn.js';
import { openOptions } from './options.js';

/* ================= LABELS / RENDER ================= */
export function updateLabels() {
  const U = ui();
  const LD = langData();
  const brandTag = document.getElementById('brandTag');
  const appTitle = document.getElementById('appTitle');
  if (brandTag) brandTag.textContent = LD.brandTag;
  if (appTitle) appTitle.textContent = LD.title;

  const dailyTitle = document.getElementById('dailyTitle');
  const dailySub = document.getElementById('dailySub');
  const dailyBadge = document.getElementById('dailyBadge');
  const dailyBtn = document.getElementById('dailyBtn');
  if (dailyTitle) dailyTitle.textContent = U.daily;
  if (dailySub) dailySub.textContent = U.dailySub;
  const mixActive = state.mode === 'mix';
  if (dailyBtn) dailyBtn.classList.toggle('active', mixActive);
  if (dailyBadge) {
    if (mixActive && state.mix) {
      const idx = Math.min(state.mix.idx + 1, state.mix.queue.length);
      dailyBadge.textContent = `${U.dailyActive} · ${idx}/${state.mix.queue.length}`;
    } else {
      dailyBadge.textContent = '';
    }
  }

  document.querySelectorAll('.tab').forEach(t => {
    const m = t.dataset.mode;
    let label = U.tabs[m];
    if (m === 'cards') {
      const due = dueCount(vocab());
      if (due > 0) label += ` (${due})`;
    }
    t.textContent = label;
    const active = (m === 'hub') ? (state.mode === 'hub' || isExerciseMode(state.mode)) : (state.mode === m);
    t.classList.toggle('active', active);
  });
  updateLevelPill();
}

export function render() {
  updateLabels();
  switch (state.mode) {
    case 'learn': return renderLearn();
    case 'cards': return renderCards();
    case 'hub': return renderHub();
    case 'stats': return renderStats();
    case 'quiz': case 'listen': case 'sent': case 'cloze': case 'attr': case 'write': case 'mix':
      return renderQuestion();
  }
}

export function setMode(m) {
  clearAdvanceTimer();
  state.combo = 0;
  state.mode = m;
  state.q = null;
  state.mix = null;
  if (m === 'hub') state.subMode = null;
  else if (!isExerciseMode(m)) state.subMode = null;
  if (m === 'cards') buildDeck();
  scrollArea.scrollTop = 0;
  render();
}

export function setLearningLang(lang) {
  if (lang === state.lang) return;
  clearAdvanceTimer();
  state.combo = 0;
  state.lang = lang;
  localStorage.setItem(LANG_KEY, lang);
  reloadStatsForLang(lang);
  state.cats = new Set(cats());
  state.q = null; state.mix = null; state.subMode = null; state.mode = 'learn';
  buildDeck(); updateLabels(); updateLevelPill(); initSlogan(); scrollArea.scrollTop = 0; render();
}

export function reloadAll() {
  clearAdvanceTimer();
  state.lang = localStorage.getItem(LANG_KEY) || 'thai';
  reloadOpts();
  applyFontSize();
  applyTheme();
  reloadStatsForLang(state.lang);
  state.cats = new Set(cats());
  state.q = null; state.mix = null; state.subMode = null; state.mode = 'learn'; state.combo = 0;
  buildDeck(); updateLabels(); updateLevelPill(); initSlogan(); scrollArea.scrollTop = 0; render();
}

/* ================= EVENTS ================= */
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  const m = t.dataset.mode;
  if (m === 'hub' && isExerciseMode(state.mode)) {
    clearAdvanceTimer();
    state.combo = 0;
    state.subMode = null; state.mode = 'hub'; state.q = null; scrollArea.scrollTop = 0; render();
  } else {
    setMode(m);
  }
}));
document.getElementById('optsBtn').addEventListener('click', openOptions);
document.getElementById('dailyBtn').addEventListener('click', startDailyMix);

/* ================= INIT ================= */
applyFontSize();
applyTheme();
buildDeck();
updateLevelPill();
initSlogan();
updateLabels();
render();