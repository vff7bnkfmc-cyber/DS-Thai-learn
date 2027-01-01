import { FS_OPTS, LS_PREFIX } from './data.js';
import {
  state, opts, saveOpts, applyFontSize, ui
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

    card.innerHTML = `
      <div class="modal-title" style="margin-bottom:14px">⚙️ ${U.opts}</div>

      <div class="opt-sub">${U.uiSection}</div>
      <div class="seg-row">${langBtns}</div>

      <div class="opt-sub">${U.fontSection}</div>
      <div class="seg-row">${fsBtns}</div>

      <div class="opt-sep"></div>

      <label class="opt-row"><input type="checkbox" id="optTurtle" ${opts.turtle?'checked':''}> <span>${U.turtle}</span></label>
      <label class="opt-row"><input type="checkbox" id="optExamples" ${opts.examples?'checked':''}> <span>${U.examples}</span></label>
      <label class="opt-row"><input type="checkbox" id="optSound" ${opts.sound?'checked':''}> <span>${U.sound}</span></label>
      <label class="opt-row"><input type="checkbox" id="optSwipe" ${opts.swipeHint?'checked':''}> <span>${U.swipeHint}</span></label>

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

    card.querySelector('#optTurtle').addEventListener('change', e => { opts.turtle = e.target.checked; saveOpts(); });
    card.querySelector('#optExamples').addEventListener('change', e => { opts.examples = e.target.checked; saveOpts(); render(); });
    card.querySelector('#optSound').addEventListener('change', e => { opts.sound = e.target.checked; saveOpts(); if (opts.sound) sfxCorrect(); });
    card.querySelector('#optSwipe').addEventListener('change', e => { opts.swipeHint = e.target.checked; saveOpts(); render(); });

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