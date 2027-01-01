import {
  LANGS, T, LS_PREFIX, LANG_KEY, OPTS_KEY, FS_OPTS, SUB_MODES
} from './data.js';
import { OPTION_DEFAULTS } from './option-defs.js';

export let opts = loadOpts();

export const state = {
  lang: localStorage.getItem(LANG_KEY) || 'thai',
  mode: 'learn',
  subMode: null,
  cats: new Set(),
  srsMode: true,
  deck: [], deckIdx: 0, flipped: false, deckNote: null,
  q: null,
  mix: null,
  combo: 0,
  advanceTimer: null,
  session: { total:0, correct:0, windowTotal:0, windowCorrect:0 },
};

export let stats = loadStats(state.lang);
state.cats = new Set(cats());

/* ================= STORAGE ================= */
export function loadOpts() {
  try {
    return Object.assign({ ...OPTION_DEFAULTS }, JSON.parse(localStorage.getItem(OPTS_KEY) || '{}'));
  } catch {
    return { ...OPTION_DEFAULTS };
  }
}
export function saveOpts() { localStorage.setItem(OPTS_KEY, JSON.stringify(opts)); }
export function reloadOpts() { opts = loadOpts(); }

export function statsKey(lang) { return LS_PREFIX + 'stats-' + lang; }
export function defaultStats() {
  return {
    cards:{}, quiz:{}, listen:{}, sent:{}, cloze:{}, attr:{}, write:{}, srs:{},
    streak:{ count:0, lastDate:null }, milestones:[], xp:0,
    daily:{ date:null, xp:0, goalDone:false }
  };
}
export function loadStats(lang) {
  try {
    const s = JSON.parse(localStorage.getItem(statsKey(lang)) || '{}');
    const d = defaultStats();
    let daily = s.daily && typeof s.daily === 'object' ? s.daily : d.daily;
    if (!daily.date) daily = { date: daily.date || null, xp: daily.xp || 0, goalDone: !!daily.goalDone };
    return {
      cards:s.cards||{}, quiz:s.quiz||{}, listen:s.listen||{}, sent:s.sent||{}, cloze:s.cloze||{},
      attr:s.attr||{}, write:s.write||{}, srs:s.srs||{},
      streak: s.streak || d.streak, milestones: s.milestones || [],
      xp: Number(s.xp) || 0, daily
    };
  } catch { return defaultStats(); }
}
export function saveStats() { localStorage.setItem(statsKey(state.lang), JSON.stringify(stats)); }
export function reloadStatsForLang(lang) { stats = loadStats(lang); }
export function resetStats() { stats = defaultStats(); saveStats(); }

/* ================= HELFER ================= */
export const shuffle = a => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[c]));
export const escapeRegExp = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function langData() { return LANGS[state.lang]; }
export function ui() { return T[langData().ui]; }
export function vocab() { return langData().vocab; }
export function cats() { return [...new Set(vocab().map(w => w.cat))]; }
export function filtered() {
  if (!state.cats.size) return [];
  return vocab().filter(w => state.cats.has(w.cat));
}
export function attrModeKey() { return state.lang === 'thai' ? 'attrThai' : 'attrGerman'; }
export function isExerciseMode(m) { return SUB_MODES.includes(m); }

export function applyFontSize() {
  const f = FS_OPTS.find(x => x.key === opts.fontSize) || FS_OPTS[1];
  document.documentElement.style.setProperty('--fs', f.scale);
}
export function applyTheme() {
  document.documentElement.dataset.theme = opts.theme || 'orange';
}

export function dateStr(d) { return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate(); }
export function todayStr() { return dateStr(new Date()); }
export function yesterdayStr() { return dateStr(new Date(Date.now() - 86400000)); }