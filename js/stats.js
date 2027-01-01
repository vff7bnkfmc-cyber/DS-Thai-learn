import { WORD_MS, STREAK_MS, DAILY_GOAL_XP } from './data.js';
import {
  stats, saveStats, resetStats, ui, vocab, cats,
  todayStr, yesterdayStr, escapeHtml
} from './state.js';
import {
  view, showToast, enqueueSimple, burstConfetti,
  sfxGoal, sfxLevel, floatXp
} from './ui.js';
import { buildDeck } from './learn.js';
import { render } from './main.js';

/* ================= SRS / LERNSTAND ================= */
export function rec(section, key) {
  if (!stats[section]) stats[section] = {};
  if (!stats[section][key]) stats[section][key] = {};
  return stats[section][key];
}
export function getSrs(key) {
  if (!stats.srs[key]) stats.srs[key] = { due:0, interval:0, ease:2.5, reps:0, lapses:0, lastRating:null };
  return stats.srs[key];
}
export function isDue(key) { return getSrs(key).due <= Date.now(); }
export function dueCount(list) { return list.filter(w => isDue(w.word)).length; }
export function isLearned(key) {
  const c=stats.cards[key]||{}, q=stats.quiz[key]||{}, l=stats.listen[key]||{}, a=stats.attr[key]||{}, se=stats.sent[key]||{}, cz=stats.cloze[key]||{};
  return (c.pass||0)>0 || (q.correct||0)>0 || (l.correct||0)>0 || (a.correct||0)>0 || (se.correct||0)>0 || (cz.correct||0)>0;
}
export function modeAcc(section) {
  let correct=0, total=0;
  for (const k in stats[section]) { const r=stats[section][k]; correct += r.correct||0; total += r.total||0; }
  return { correct, total, pct: total ? Math.round(correct/total*100) : 0 };
}
export function formatDue(ts) {
  const U = ui(); const diff = ts - Date.now();
  if (diff <= 0) return U.dueNow;
  const min = Math.ceil(diff/60000);
  if (min < 60) return U.inMin(min);
  const h = Math.ceil(min/60);
  if (h < 24) return U.inHour(h);
  return U.inDay(Math.round(diff/86400000*10)/10);
}

/* ---------- XP / Level / Tagesziel ---------- */
export function updateLevelPill() {
  const lv = Math.floor((stats.xp||0)/100) + 1;
  const pct = (stats.xp||0) % 100;
  const ln = document.getElementById('levelNum');
  const bar = document.getElementById('xpBar');
  if (ln) ln.textContent = lv;
  if (bar) bar.style.width = pct + '%';
}
export function addXp(amount) {
  if (!amount || amount <= 0) return;
  const U = ui();
  const today = todayStr();
  if (!stats.daily || stats.daily.date !== today) {
    stats.daily = { date: today, xp: 0, goalDone: false };
  }
  const prevLevel = Math.floor((stats.xp||0)/100) + 1;
  stats.xp = (stats.xp||0) + amount;
  stats.daily.xp = (stats.daily.xp||0) + amount;
  const newLevel = Math.floor(stats.xp/100) + 1;
  saveStats();
  floatXp(amount);
  updateLevelPill();
  if (!stats.daily.goalDone && stats.daily.xp >= DAILY_GOAL_XP) {
    stats.daily.goalDone = true;
    saveStats();
    enqueueSimple('🎯', U.goalTitle, U.goalText, '', 2600, () => { burstConfetti(26); sfxGoal(); });
  }
  if (newLevel > prevLevel) {
    enqueueSimple('⭐', U.levelTitle, U.levelText(newLevel), '', 2600, () => { burstConfetti(44); sfxLevel(); });
  }
}

/* ================= STREAK & MEILENSTEINE ================= */
export function touchStreak() {
  const st = stats.streak || (stats.streak = { count:0, lastDate:null });
  const today = todayStr();
  if (st.lastDate === today) return;
  st.count = (st.lastDate === yesterdayStr()) ? (st.count||0)+1 : 1;
  st.lastDate = today;
  saveStats();
  showToast(ui().streakToast(st.count));
}
export function checkMilestones() {
  const U = ui();
  const n = vocab().filter(w => isLearned(w.word)).length;
  for (const m of WORD_MS) {
    if (m <= vocab().length && n >= m && !stats.milestones.includes('w'+m)) {
      stats.milestones.push('w'+m); saveStats();
      enqueueSimple('🏆', U.msTitle, U.msWords(m), '', 2600, () => { burstConfetti(28); sfxGoal(); });
    }
  }
  const s = stats.streak.count || 0;
  for (const m of STREAK_MS) {
    if (s >= m && !stats.milestones.includes('s'+m)) {
      stats.milestones.push('s'+m); saveStats();
      enqueueSimple('🔥', U.msTitle, U.msStreak(m), '', 2600, () => { burstConfetti(28); sfxGoal(); });
    }
  }
}

/* ================= STATISTIK ================= */
export function renderStats() {
  const U = ui();
  const V = vocab();
  const learnedCount = V.filter(w => isLearned(w.word)).length;
  const quizAcc = modeAcc('quiz'), listenAcc = modeAcc('listen'), attrAcc = modeAcc('attr');
  const clozeAcc = modeAcc('cloze'), sentAcc = modeAcc('sent');
  const dueNow = V.filter(w => isDue(w.word)).length;
  const due24 = V.filter(w => getSrs(w.word).due <= Date.now() + 86400000).length;
  let pass=0, fail=0, hard=0, cardTotal=0;
  for (const k in stats.cards) { const r=stats.cards[k]; pass+=r.pass||0; fail+=r.fail||0; hard+=r.hard||0; cardTotal+=(r.pass||0)+(r.fail||0)+(r.hard||0); }
  let wAttempts=0, wCorrect=0, wTotal=0;
  for (const k in stats.write) { const r=stats.write[k]; wAttempts+=r.attempts||0; wCorrect+=r.correctChars||0; wTotal+=r.totalChars||0; }

  const xp = stats.xp || 0;
  const level = Math.floor(xp / 100) + 1;
  const xpPct = xp % 100;
  const today = todayStr();
  const dailyXp = (stats.daily && stats.daily.date === today) ? (stats.daily.xp || 0) : 0;
  const dailyPct = Math.min(100, Math.round(dailyXp / DAILY_GOAL_XP * 100));

  const perCat = cats().map(cat => {
    const words = V.filter(w => w.cat === cat);
    const learned = words.filter(w => isLearned(w.word)).length;
    return `<div class="stat-cat"><b>${escapeHtml(cat)}</b> — ${learned}/${words.length}</div>`;
  }).join('');

  const rows = V.map(w => {
    const c=stats.cards[w.word]||{}, q=stats.quiz[w.word]||{}, l=stats.listen[w.word]||{}, a=stats.attr[w.word]||{};
    const se=stats.sent[w.word]||{}, cz=stats.cloze[w.word]||{}, wr=stats.write[w.word]||{};
    const s = getSrs(w.word);
    const dueTxt = s.due <= Date.now() ? U.dueNow : formatDue(s.due);
    return `<tr>
      <td class="th">${escapeHtml(w.word)}</td>
      <td>${escapeHtml(w.mean)}</td>
      <td>${c.pass||0}/${c.hard||0}/${c.fail||0}</td>
      <td>${q.correct||0}/${q.total||0}</td>
      <td>${l.correct||0}/${l.total||0}</td>
      <td>${se.correct||0}/${se.total||0}</td>
      <td>${cz.correct||0}/${cz.total||0}</td>
      <td>${a.correct||0}/${a.total||0}</td>
      <td>${wr.best != null ? wr.best+'%' : '–'}</td>
      <td>${s.reps||0}× · ${dueTxt}</td>
    </tr>`;
  }).join('');

  view.innerHTML = `
    <div class="progress-card">
      <div class="pc-row"><span>⭐ Level ${level}</span><span>${xp} XP</span></div>
      <div class="pc-bar"><i style="width:${xpPct}%"></i></div>
      <div class="pc-row" style="margin-top:10px"><span>🎯 ${escapeHtml(U.dailyGoal)}</span><span>${dailyXp}/${DAILY_GOAL_XP} XP</span></div>
      <div class="pc-bar goal"><i style="width:${dailyPct}%"></i></div>
    </div>
    <div class="stat-grid">
      <div class="stat-box"><div class="stat-num">${learnedCount}/${V.length}</div><div class="stat-label">${U.learned}</div></div>
      <div class="stat-box"><div class="stat-num">${dueNow}</div><div class="stat-label">${U.due} (24h: ${due24})</div></div>
      <div class="stat-box"><div class="stat-num">${quizAcc.pct}%</div><div class="stat-label">${U.quizStat} (${quizAcc.correct}/${quizAcc.total})</div></div>
      <div class="stat-box"><div class="stat-num">${listenAcc.pct}%</div><div class="stat-label">${U.listenStat} (${listenAcc.correct}/${listenAcc.total})</div></div>
      <div class="stat-box"><div class="stat-num">${sentAcc.pct}%</div><div class="stat-label">${U.sentStat} (${sentAcc.correct}/${sentAcc.total})</div></div>
      <div class="stat-box"><div class="stat-num">${clozeAcc.pct}%</div><div class="stat-label">${U.clozeStat} (${clozeAcc.correct}/${clozeAcc.total})</div></div>
      <div class="stat-box"><div class="stat-num">${attrAcc.pct}%</div><div class="stat-label">${U.attrStat} (${attrAcc.correct}/${attrAcc.total})</div></div>
      <div class="stat-box"><div class="stat-num">${cardTotal}</div><div class="stat-label">${U.cardsStat} ✅${pass} ⬆️${hard} ❌${fail}</div></div>
      <div class="stat-box"><div class="stat-num">${wTotal ? Math.round(wCorrect/wTotal*100) : 0}%</div><div class="stat-label">${U.writeStat} (${wAttempts})</div></div>
      <div class="stat-box"><div class="stat-num">🔥${stats.streak.count||0}</div><div class="stat-label">${U.streak}</div></div>
    </div>
    <h3>${U.byCat}</h3>${perCat}
    <h3>${U.details}</h3>
    <div class="table-wrap">
      <table class="stat-table">
        <thead><tr><th>–</th><th>–</th><th>${U.cardsStat}</th><th>${U.quizStat}</th><th>${U.listenStat}</th><th>${U.sentStat}</th><th>${U.clozeStat}</th><th>${U.attrStat}</th><th>${U.writeStat}</th><th>${U.srsLabel}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="controls"><button class="btn" id="reset">${U.reset}</button></div>`;
  view.querySelector('#reset').addEventListener('click', () => {
    if (confirm(U.resetC)) {
      resetStats(); buildDeck(); updateLevelPill(); render();
    }
  });
}
