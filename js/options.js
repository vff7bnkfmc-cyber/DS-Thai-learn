import { FS_OPTS, LS_PREFIX } from './data.js';
import { OPTION_DEFS } from './option-defs.js';
import {
  state, opts, saveOpts, applyFontSize, ui, langData
} from './state.js';
import { enqueueModal, sfxCorrect } from './ui.js';
import { setLearningLang, render, reloadAll } from './main.js';

/* ================= OPTIONEN & BACKUP ================= */
export function openOptions() {
  enqueueModal((card, close) => {
    const U = ui();
    const fsBtns = FS_OPTS.map(f =>
      `<button class="seg-btn ${opts.fontSize===f.key?'active':''}" data-fs="${f.key}">${U[f.labelKey]}</button>`
    ).join('');
    const langBtns = `
      <button class="seg-btn ${state.lang==='thai'?'active':''}" data-setlang="thai">${U.uiDe}</button>
      <button class="seg-btn ${state.lang==='german'?'active':''}" data-setlang="german">${U.uiTh}</button>`;
    const checkRows = OPTION_DEFS.map(o =>
      `<label class="opt-row"><input type="checkbox" id="opt_${o.key}" ${opts[o.key]?'checked':''}> <span>${o.label[langData().ui]}</span></label>`
    ).join('');

    card.innerHTML = `
      <div class="modal-title" style="margin-bottom:14px">⚙️ ${U.opts}</div>

      <div class="opt-sub">${U.uiSection}</div>
      <div class="seg-row">${langBtns}</div>

      <div class="opt-sub">${U.fontSection}</div>
      <div class="seg-row">${fsBtns}</div>

      <div class="opt-sep"></div>

      ${checkRows}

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

    card.querySelectorAll('[data-fs]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      opts.fontSize = b.dataset.fs; saveOpts(); applyFontSize();
      card.querySelectorAll('[data-fs]').forEach(x => x.classList.toggle('active', x.dataset.fs === opts.fontSize));
    }));

    card.querySelectorAll('input[id^="opt_"]').forEach(inp => inp.addEventListener('change', () => {
      const key = inp.id.slice(4);
      opts[key] = inp.checked;
      saveOpts();
      if (key === 'sound' && opts.sound) sfxCorrect();
      render();
    }));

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