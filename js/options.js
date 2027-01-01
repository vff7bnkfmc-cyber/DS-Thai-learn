import { FS_OPTS, LS_PREFIX, WORD_MS, STREAK_MS } from './data.js';
import { OPTION_DEFS, DAILY_GOAL_RANGE, THEMES, QUIZ_DIRECTIONS } from './option-defs.js';
import {
  state, opts, stats, saveOpts, saveStats, applyFontSize, applyTheme,
  ui, langData, todayStr, vocab
} from './state.js';
import { enqueueModal, sfxCorrect } from './ui.js';
import { updateLevelPill } from './stats.js';
import { setLearningLang, render, reloadAll } from './main.js';

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/* ================= OPTIONEN & BACKUP ================= */
export function openOptions() {
  enqueueModal((card, close) => {
    const U = ui();
    const uiLang = langData().ui;

    const langBtns = `
      <button class="seg-btn ${state.lang==='thai'?'active':''}" data-setlang="thai">${U.uiDe}</button>
      <button class="seg-btn ${state.lang==='german'?'active':''}" data-setlang="german">${U.uiTh}</button>`;
    const themeBtns = THEMES.map(t =>
      `<button class="seg-btn theme-btn ${opts.theme===t.key?'active':''}" data-settheme="${t.key}">
        <span class="theme-dot" style="background:${t.dot}"></span>${escapeHtml(t.label[uiLang])}
      </button>`
    ).join('');
    const dirBtns = QUIZ_DIRECTIONS.map(d =>
      `<button class="seg-btn ${opts.quizDirection===d.key?'active':''}" data-setqdir="${d.key}">${escapeHtml(d.label[uiLang])}</button>`
    ).join('');
    const fsBtns = FS_OPTS.map(f =>
      `<button class="seg-btn ${opts.fontSize===f.key?'active':''}" data-fs="${f.key}">${U[f.labelKey]}</button>`
    ).join('');
    const checkRows = OPTION_DEFS.map(o =>
      `<label class="opt-row"><input type="checkbox" id="opt_${o.key}" ${opts[o.key]?'checked':''}> <span>${o.label[uiLang]}</span></label>`
    ).join('');

    const devSection = opts.devMode ? `
      <div class="opt-sep"></div>
      <div class="opt-sub">${U.devTools}</div>
      <button class="btn" id="devAllLearned" style="width:100%;margin-bottom:8px">${U.devAllLearned}</button>
      <button class="btn" id="devAddXp" style="width:100%;margin-bottom:8px">${U.devAddXp}</button>
      <button class="btn" id="devResetMs" style="width:100%;margin-bottom:8px">${U.devResetMilestones}</button>
    ` : '';

    card.innerHTML = `
      <div class="modal-title" style="margin-bottom:14px">⚙️ ${U.opts}</div>

      <div class="opt-sub">${U.uiSection}</div>
      <div class="seg-row">${langBtns}</div>

      <div class="opt-sub">${U.themeSection}</div>
      <div class="seg-row">${themeBtns}</div>

      <div class="opt-sub">${U.quizDirSection}</div>
      <div class="seg-row">${dirBtns}</div>

      <div class="opt-sub">${U.fontSection}</div>
      <div class="seg-row">${fsBtns}</div>

      <div class="opt-sub" style="display:flex;justify-content:space-between;align-items:center">
        <span>${U.dailyGoal}</span>
        <span id="goalVal" style="font-weight:800;color:var(--accent)">${opts.dailyGoal} XP</span>
      </div>
      <input type="range" id="optDailyGoal" class="opt-slider"
        min="${DAILY_GOAL_RANGE.min}" max="${DAILY_GOAL_RANGE.max}" step="${DAILY_GOAL_RANGE.step}"
        value="${opts.dailyGoal}">

      <div class="opt-sep"></div>

      ${checkRows}

      ${devSection}

      <div class="opt-sep"></div>
      <div class="opt-sub">${U.backup}</div>
      <button class="btn" id="expBtn" style="width:100%;margin-bottom:8px">${U.export}</button>
      <button class="btn" id="impBtn" style="width:100%;margin-bottom:8px">${U.import}</button>
      <input type="file" id="impFile" accept=".json,application/json" style="display:none">
      <button class="btn primary" id="closeBtn" style="width:100%;margin-top:8px">${U.close}</button>`;

    card.querySelectorAll('[data-setlang]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const lang = b.dataset.setlang;
      if (lang === state.lang) return;
      setLearningLang(lang);
      close();
      openOptions();
    }));

    card.querySelectorAll('[data-settheme]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      opts.theme = b.dataset.settheme;
      saveOpts();
      applyTheme();
      card.querySelectorAll('[data-settheme]').forEach(x => x.classList.toggle('active', x.dataset.settheme === opts.theme));
    }));

    card.querySelectorAll('[data-setqdir]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      opts.quizDirection = b.dataset.setqdir;
      saveOpts();
      card.querySelectorAll('[data-setqdir]').forEach(x => x.classList.toggle('active', x.dataset.setqdir === opts.quizDirection));
    }));

    card.querySelectorAll('[data-fs]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      opts.fontSize = b.dataset.fs; saveOpts(); applyFontSize();
      card.querySelectorAll('[data-fs]').forEach(x => x.classList.toggle('active', x.dataset.fs === opts.fontSize));
    }));

    const goalSlider = card.querySelector('#optDailyGoal');
    const goalVal = card.querySelector('#goalVal');
    goalSlider.addEventListener('input', e => { goalVal.textContent = e.target.value + ' XP'; });
    goalSlider.addEventListener('change', e => {
      opts.dailyGoal = Number(e.target.value);
      saveOpts();
      if (stats.daily && stats.daily.date === todayStr()) {
        stats.daily.goalDone = stats.daily.xp >= opts.dailyGoal;
        saveStats();
      }
      render();
    });

    card.querySelectorAll('input[id^="opt_"]').forEach(inp => inp.addEventListener('change', () => {
      const key = inp.id.slice(4);
      opts[key] = inp.checked;
      saveOpts();
      if (key === 'sound' && opts.sound) sfxCorrect();
      if (key === 'devMode') { close(); openOptions(); }
      else render();
    }));

    if (opts.devMode) {
      card.querySelector('#devAllLearned').addEventListener('click', (e) => {
        e.stopPropagation();
        for (const w of vocab()) {
          if (!stats.cards[w.word]) stats.cards[w.word] = {};
          stats.cards[w.word].pass = Math.max(stats.cards[w.word].pass || 0, 1);
        }
        saveStats();
        render();
      });
      card.querySelector('#devAddXp').addEventListener('click', (e) => {
        e.stopPropagation();
        stats.xp = (stats.xp || 0) + 500;
        const today = todayStr();
        if (!stats.daily || stats.daily.date !== today) {
          stats.daily = { date: today, xp: 0, goalDone: false };
        }
        stats.daily.xp = (stats.daily.xp || 0) + 500;
        saveStats();
        updateLevelPill();
        render();
      });
      card.querySelector('#devResetMs').addEventListener('click', (e) => {
        e.stopPropagation();
        stats.milestones = [];
        saveStats();
        render();
      });
    }

    card.querySelector('#expBtn').addEventListener('click', (e) => { e.stopPropagation(); exportBackup(); });
    const file = card.querySelector('#impFile');
    card.querySelector('#impBtn').addEventListener('click', (e) => { e.stopPropagation(); file.click(); });
    file.addEventListener('change', () => {
      const f = file.files[0]; if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try { importBackup(reader.result); close(); }
        catch (err) { alert('Import failed: ' + err.message); }
      };
      reader.readAsText(f);
    });
    card.querySelector('#closeBtn').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  });
}

export function exportBackup() {
  const data = {};
  for (let i=0;i<localStorage.length;i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(LS_PREFIX)) data[k] = localStorage.getItem(k);
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type:'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'thai-app-backup.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importBackup(text) {
  const data = JSON.parse(text);
  for (const k in data) if (k.startsWith(LS_PREFIX)) localStorage.setItem(k, data[k]);
  reloadAll();
}