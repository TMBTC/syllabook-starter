// Generic Syllabook class app. Everything comes from the class pack (window.DATA, see pack.example.json).
// Home, Learn (shared lessons), Practice (quizzes, practice test, flashcards), Plan (syllabus schedule), Teach it.
'use strict';
const D = window.DATA, M = D.meta || {};
const KEY = M.key || 'class.v1', UNIT = M.unit || 'Chapter';
const Q_ = D.Q || [], F_ = D.F || [], TEACH_ = D.TEACH || [], PLAN_ = D.plan || [], EXAMS_ = D.exams || {};
const UN = (() => { const ks = new Set(Object.keys(D.units || {}).map(Number)); [...Q_, ...F_, ...(D.lessons || [])].forEach(x => x.ch && ks.add(+x.ch)); return [...ks].sort((a, b) => a - b); })();
const UNAME = ch => (D.units || {})[ch] || `${UNIT} ${ch}`;

// ---------- helpers ----------
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const $ = (s, r = document) => r.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoOf(new Date());
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const hash = s => { let x = 5381; for (const c of String(s)) x = ((x << 5) + x + c.charCodeAt(0)) | 0; return (x >>> 0).toString(36); };
const dayDiff = iso => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(y, m - 1, d) - t) / 864e5); };
const fmtDate = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, {month: 'short', day: 'numeric'}); };
const cite = o => `${UNIT === 'Chapter' ? 'Ch' : UNIT} ${o.ch}, p. ${o.pg}`;
const source = o => h('p', {class: 'source'}, h('span', {class: 'tag'}, cite(o)));

// ---------- persistence ----------
let S = {q: {}, cards: {}, days: [], tot: {a: 0, r: 0}, teach: {}, lessons: {}};
let storageOK = true;
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch (e) { storageOK = false; }
function save() { const t = today(); if (!S.days.includes(t)) S.days.push(t); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { storageOK = false; } }
Q_.forEach(x => x.id = 'q' + hash(x.ch + x.q)); F_.forEach(x => x.id = 'f' + hash(x.ch + x.t));
function streak() {
  let n = 0; const d = new Date(), has = x => S.days.includes(isoOf(x));
  if (!has(d)) d.setDate(d.getDate() - 1);
  while (has(d)) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------- routing ----------
let ui = {view: 'home', sub: null};
const root = $('#app');
function go(view, sub) { ui = {view, sub: sub || null}; window.scrollTo(0, 0); render(); }
function render() {
  root.replaceChildren(({home: vHome, learn: vLearn, gate: vGate, quiz: vQuiz, cards: vCards, plan: vPlan, teach: vTeach})[ui.view]());   // build first, then swap
  const cur = ({cards: 'quiz', gate: 'quiz'})[ui.view] || ui.view;
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.v === cur ? 'page' : 'false'));
  try { window.claude?.hot?.snapshot(() => ({view: ui.view})); } catch (e) {}
}

// ---------- progress ----------
function unitStats(ch) {
  const qs = Q_.filter(x => x.ch === ch), fs = F_.filter(x => x.ch === ch);
  const qDone = qs.filter(x => S.q[x.id] && S.q[x.id].last === 1).length, fDone = fs.filter(x => S.cards[x.id] && S.cards[x.id].box >= 3).length, total = qs.length + fs.length;
  return {qs: qs.length, fs: fs.length, qDone, fDone, pct: total ? Math.round(100 * (qDone + fDone) / total) : 0};
}
const dueCards = ch => { const t = today(); return F_.filter(x => (!ch || x.ch === ch) && (!S.cards[x.id] || S.cards[x.id].due <= t)); };
const hasContent = ch => Q_.some(x => x.ch === ch) || F_.some(x => x.ch === ch) || LES().some(l => l.ch === ch);
function nextExam() { for (const n of Object.keys(EXAMS_).sort((a, b) => EXAMS_[a].date.localeCompare(EXAMS_[b].date))) if (dayDiff(EXAMS_[n].date) >= 0) return {n, ...EXAMS_[n]}; return null; }
function examMastery(e) { const r = (e.ch || []).filter(hasContent); return r.length ? Math.round(r.reduce((a, c) => a + unitStats(c).pct, 0) / r.length) : null; }

// ---------- HOME ----------
const stat = (n, l) => h('div', {class: 'stat'}, h('b', {}, String(n)), h('span', {}, l));
function vHome() {
  const acc = S.tot.a ? Math.round(100 * S.tot.r / S.tot.a) : null, missed = Q_.filter(x => S.q[x.id] && S.q[x.id].last === 0).length, ne = nextExam(), nx = nextLesson();
  const out = h('div', {class: 'stack'},
    h('header', {class: 'hero'}, h('p', {class: 'eyebrow'}, `${M.code || ''} \u00b7 ${M.name || 'Class'}`), h('h1', {}, M.short || M.name || 'Class'),
      h('p', {class: 'muted'}, M.note || 'Lessons, practice and a plan built from your syllabus and textbook.')));
  if (ne) out.append(h('button', {class: 'tile wide examcard', onclick: () => go('plan')}, h('span', {class: 'eyebrow'}, `Exam ${ne.n} \u00b7 ${fmtDate(ne.date)}`), h('b', {}, `${dayDiff(ne.date)} days away`),
    h('span', {}, (examMastery(ne) == null ? 'Content not loaded yet' : examMastery(ne) + '% mastered') + ` \u00b7 ${UNIT}s ${ne.ch.join(', ')}`)));
  if (nx) out.append(h('button', {class: 'tile wide examcard', onclick: () => openLesson(nx.id)}, h('span', {class: 'eyebrow'}, lessonStarted(nx.id) ? 'Continue learning' : 'Start here'), h('b', {}, nx.title), h('span', {}, nx.goal)));
  out.append(h('div', {class: 'stats'}, stat(streak(), 'day streak'), stat(acc == null ? '\u2014' : acc + '%', 'answered right'), stat(dueCards().length, 'cards due')));
  if (UN.length) out.append(h('h2', {}, UNIT + 's'));
  UN.forEach(ch => {
    const s = unitStats(ch), ls = LES().filter(l => l.ch === ch), first = ls.find(l => !lessonDone(l.id)) || ls[0], all = ls.length && ls.every(l => lessonDone(l.id));
    out.append(h('section', {class: 'card'}, h('div', {class: 'row'}, h('span', {class: 'tag'}, `${UNIT} ${ch}`), h('span', {class: 'muted small'}, s.pct + '% mastered')),
      h('h3', {}, UNAME(ch)), h('div', {class: 'bar'}, h('i', {style: `width:${s.pct}%`})),
      h('p', {class: 'muted small'}, `${ls.length} lessons \u00b7 ${s.qs} questions \u00b7 ${s.fs} flashcards`),
      h('div', {class: 'row gap'}, first && h('button', {class: 'btn' + (all ? '' : ' primary'), onclick: () => all ? go('learn') : openLesson(first.id)}, all ? 'Lessons done' : 'Learn it'),
        h('button', {class: 'btn' + (all || !first ? ' primary' : ''), onclick: () => lessonGate(ch, () => go('quiz', {ch, auto: true}))}, 'Quiz'))));
  });
  if (!UN.length) out.append(h('section', {class: 'card'}, h('b', {}, 'No content yet'), h('p', {class: 'muted'}, 'This class has no lessons or questions yet. Ask Claude to add them from your syllabus and textbook.')));
  out.append(h('div', {class: 'grid2'}, h('button', {class: 'tile', onclick: () => go('quiz', {mode: 'test'})}, h('b', {}, 'Practice test'), h('span', {}, '20 mixed, graded at the end')),
    h('button', {class: 'tile', onclick: () => go('quiz', {mode: 'misses'})}, h('b', {}, 'Review misses'), h('span', {}, missed + ' to fix'))),
    h('p', {class: 'muted small'}, storageOK ? 'Progress saves on this device in this browser.' : 'This browser blocked saving, so progress resets when you close the page.'));
  return out;
}

// ---------- PRACTICE: menu, quiz ----------
let run = null, toast = '';
function vQuiz() {
  if (ui.sub && (ui.sub.auto || ui.sub.mode) && !run) startQuiz(ui.sub);
  ui.sub = null;
  if (!run) return quizMenu();
  return run.finished ? quizResults() : quizQuestion();
}
function quizMenu() {
  const note = toast; toast = '';
  return h('div', {class: 'stack'}, h('h1', {}, 'Practice'), note && h('section', {class: 'card fb good'}, note),
    h('p', {class: 'muted'}, 'Quizzes show the answer and the book page right after each question. The practice test waits until the end, like a real exam.'),
    F_.length ? h('button', {class: 'tile wide', onclick: () => go('cards')}, h('b', {}, 'Flashcards'), h('span', {}, `${dueCards().length} cards due \u00b7 missed cards come back sooner`)) : null,
    ...UN.filter(ch => Q_.some(x => x.ch === ch)).map(ch => h('button', {class: 'tile wide', onclick: () => lessonGate(ch, () => go('quiz', {ch, auto: true}))}, h('b', {}, `${UNIT} ${ch} quiz`), h('span', {}, UNAME(ch)))),
    Q_.length ? h('button', {class: 'tile wide', onclick: () => startQuiz({mode: 'test'}) || render()}, h('b', {}, 'Practice test'), h('span', {}, '20 mixed questions \u00b7 graded at the end')) : null,
    Q_.length ? h('button', {class: 'tile wide', onclick: () => { startQuiz({mode: 'misses'}); render(); }}, h('b', {}, 'Review misses'), h('span', {}, 'Questions you got wrong last time')) : null,
    !Q_.length && !F_.length ? h('p', {class: 'muted'}, 'No practice questions yet.') : null);
}
function startQuiz(o) {
  let pool, n = 10, test = false, title;
  if (o.mode === 'test') { pool = Q_; n = 20; test = true; title = 'Practice test'; }
  else if (o.mode === 'misses') { pool = Q_.filter(x => S.q[x.id] && S.q[x.id].last === 0); title = 'Review misses'; }
  else { pool = Q_.filter(x => x.ch === o.ch); title = `${UNIT} ${o.ch} quiz`; }
  pool = shuffle(pool).slice(0, n);
  if (!pool.length) { run = null; toast = 'Nothing to review yet.'; return; }
  run = {title, test, o, items: pool.map(x => ({x, opts: shuffle([x.a, ...x.d]), pick: null})), i: 0, finished: false};
}
function quizQuestion() {
  const it = run.items[run.i], x = it.x, answered = it.pick != null;
  const el = h('div', {class: 'stack'}, h('div', {class: 'row'}, h('span', {class: 'tag'}, run.title), h('span', {class: 'muted small'}, `${run.i + 1} / ${run.items.length}`)),
    h('div', {class: 'bar'}, h('i', {style: `width:${100 * run.i / run.items.length}%`})), h('h2', {class: 'q'}, x.q),
    h('div', {class: 'opts'}, it.opts.map((o, k) => {
      let cls = 'opt';
      if (answered && !run.test) { if (o === x.a) cls += ' right'; else if (k === it.pick) cls += ' wrong'; } else if (answered && k === it.pick) cls += ' picked';
      return h('button', {class: cls, disabled: answered && !run.test ? '' : null, onclick: () => pickAns(k)}, o);
    })));
  if (answered && !run.test) { const ok = it.opts[it.pick] === x.a; el.append(h('section', {class: 'card fb ' + (ok ? 'good' : 'bad')}, h('b', {}, ok ? 'Correct' : 'Not quite'), h('p', {}, ok ? (x.why || '') : `The answer is: ${x.a}. ${x.why || ''}`), source(x))); }
  if (answered) el.append(h('button', {class: 'btn primary', onclick: nextQ}, run.i + 1 === run.items.length ? 'See results' : 'Next'));
  return el;
}
function pickAns(k) { const it = run.items[run.i]; if (it.pick != null && !run.test) return; it.pick = k; if (!run.test) record(it); render(); }
function record(it) {
  const ok = it.opts[it.pick] === it.x.a, s = S.q[it.x.id] || {seen: 0, right: 0, last: null};
  s.seen++; if (ok) s.right++; s.last = ok ? 1 : 0; S.q[it.x.id] = s; S.tot.a++; if (ok) S.tot.r++; save();
}
function nextQ() { if (run.test) record(run.items[run.i]); if (run.i + 1 >= run.items.length) run.finished = true; else run.i++; render(); }
function quizResults() {
  const n = run.items.length, right = run.items.filter(i => i.opts[i.pick] === i.x.a).length, pct = Math.round(100 * right / n), wrong = run.items.filter(i => i.opts[i.pick] !== i.x.a);
  return h('div', {class: 'stack'}, h('h1', {}, run.title),
    h('section', {class: 'card center'}, h('p', {class: 'big'}, `${right} / ${n}`), h('p', {class: 'muted'}, `${pct}%` + (pct === 100 ? ' \u2014 clean sweep' : pct >= 90 ? ' \u2014 A range' : ' \u2014 keep going'))),
    wrong.length ? h('h2', {}, 'Review what you missed') : h('p', {}, 'No misses.'),
    ...wrong.map(it => h('section', {class: 'card'}, h('b', {}, it.x.q), h('p', {class: 'right-text'}, 'Answer: ' + it.x.a), h('p', {class: 'muted'}, it.x.why || ''), source(it.x))),
    h('div', {class: 'row gap'}, h('button', {class: 'btn', onclick: () => { run = null; render(); }}, 'Menu'),
      h('button', {class: 'btn primary', onclick: () => { const o = run.o; run = null; startQuiz(o); render(); }}, 'Go again')));
}

// ---------- flashcards ----------
let csess = null;
function vCards() {
  const sub = ui.sub || {};
  if (!csess || sub.fresh) { const ch = sub.ch || 0; const q = shuffle(dueCards(ch)).sort((a, b) => ((S.cards[a.id] || {}).box || 0) - ((S.cards[b.id] || {}).box || 0)).slice(0, 15); csess = {ch, queue: q, flipped: false, done: 0, total: q.length}; ui.sub = {ch}; }
  const s = csess, back = h('button', {class: 'linkbtn', onclick: () => go('quiz')}, '\u2190 Practice');
  if (!s.queue.length) return h('div', {class: 'stack'}, back, h('h1', {}, 'Flashcards'), h('section', {class: 'card center'}, h('h3', {}, s.total ? 'Session done' : 'Nothing due'),
    h('p', {class: 'muted'}, s.total ? `You went through ${s.total} cards. Missed cards come back sooner.` : 'Every card is scheduled for later.'),
    h('button', {class: 'btn primary', onclick: () => { csess = null; ui.sub = {ch: s.ch, fresh: true}; render(); }}, 'Check again')));
  const c = s.queue[0];
  const out = h('div', {class: 'stack'}, back, h('h1', {}, 'Flashcards'), h('p', {class: 'muted small'}, `${s.done} of ${s.total} done`),
    h('button', {class: 'flash', onclick: () => { s.flipped = !s.flipped; render(); }, 'aria-label': 'Flip card'}, h('span', {class: 'tag'}, cite(c)), h('span', {class: 'flash-text'}, s.flipped ? c.d : c.t), h('span', {class: 'muted small'}, s.flipped ? 'Tap to see the term' : 'Tap to flip')));
  if (s.flipped) out.append(source(c), h('div', {class: 'row gap'}, h('button', {class: 'btn bad', onclick: () => gradeCard(c, false)}, 'Missed it'), h('button', {class: 'btn good', onclick: () => gradeCard(c, true)}, 'Got it')));
  return out;
}
function gradeCard(c, ok) {
  const st = S.cards[c.id] || {box: 0, due: today()}, days = [0, 0, 1, 3, 7, 14];
  st.box = ok ? Math.min(5, st.box + 1) : 1; const d = new Date(); d.setDate(d.getDate() + days[st.box]); st.due = isoOf(d); S.cards[c.id] = st; save();
  csess.queue.shift(); if (ok) csess.done++; else csess.queue.push(c); csess.flipped = false; render();
}

// ---------- PLAN (from the syllabus) ----------
function vPlan() {
  const out = h('div', {class: 'stack'}, h('h1', {}, 'Plan'), M.book && h('p', {class: 'muted'}, 'Textbook: ' + M.book));
  (D.notes || []).forEach(n => out.append(h('section', {class: 'card' + (n.warn ? ' warn' : '')}, n.h && h('b', {}, n.h), h('p', {}, n.t))));
  const ex = Object.keys(EXAMS_).sort((a, b) => EXAMS_[a].date.localeCompare(EXAMS_[b].date));
  if (ex.length) { out.append(h('h2', {}, 'Exams')); ex.forEach(n => { const e = EXAMS_[n], left = dayDiff(e.date), m = examMastery(e);
    out.append(h('section', {class: 'card'}, h('div', {class: 'row'}, h('span', {class: 'tag'}, `Exam ${n}`), h('span', {class: 'small muted'}, `${fmtDate(e.date)} \u00b7 ${left >= 0 ? left + ' days' : 'past'}`)),
      h('p', {class: 'muted'}, `${UNIT}s ${e.ch.join(', ')}`), m != null && h('div', {class: 'bar'}, h('i', {style: `width:${m}%`})))); }); }
  if (PLAN_.length) out.append(h('h2', {}, 'Weekly schedule'));
  PLAN_.forEach(w => { const left = w.due ? dayDiff(w.due) : null, rd = (w.ch || []).length && w.ch.every(hasContent), first = (w.ch || [])[0];
    out.append(h('section', {class: 'card'}, h('div', {class: 'row'}, h('span', {class: 'tag'}, (w.ch || []).length ? `${UNIT} ${w.ch.join(' & ')}` : 'Note'), w.due && h('span', {class: 'small muted'}, `due ${fmtDate(w.due)}` + (left >= 0 ? ` \u00b7 ${left}d` : ''))),
      h('b', {}, w.topic), w.exam && h('p', {class: 'small'}, `Exam ${w.exam}`),
      first && (rd ? h('button', {class: 'btn', onclick: () => lessonGate(first, () => go('quiz', {ch: first, auto: true}))}, 'Study') : h('span', {class: 'tag'}, 'coming soon'))));
  });
  if (!PLAN_.length && !ex.length && !(D.notes || []).length) out.append(h('section', {class: 'card'}, h('p', {class: 'muted'}, 'No schedule yet. Ask Claude to add it from your syllabus.')));
  return out;
}

// ---------- TEACH IT ----------
let teach = {id: null, text: '', res: null, busy: false};
let samp = null; (async () => { try { samp = await window.claude?.use('sample'); } catch (e) { samp = null; } })();
function vTeach() {
  if (!teach.id) return h('div', {class: 'stack'}, h('h1', {}, 'Teach it'), h('p', {class: 'muted'}, 'Explaining something in your own words shows what you really know. Pick a topic and write what you would say to a friend.'),
    ...TEACH_.map(t => h('button', {class: 'tile wide', onclick: () => { teach = {id: t.id, text: '', res: null, busy: false}; render(); }}, h('b', {}, t.topic), h('span', {}, `${UNIT} ${t.ch}` + (S.teach[t.id] ? ` \u00b7 best ${S.teach[t.id]}%` : '')))),
    !TEACH_.length ? h('p', {class: 'muted'}, 'No topics yet.') : null);
  const t = TEACH_.find(x => x.id === teach.id);
  const out = h('div', {class: 'stack'}, h('button', {class: 'linkbtn', onclick: () => { teach.id = null; render(); }}, '\u2190 All topics'), h('h1', {}, t.topic), h('section', {class: 'card'}, h('p', {}, t.friend)),
    h('textarea', {id: 'explain', rows: 6, placeholder: 'Explain it like you are talking to a friend\u2026', oninput: e => { teach.text = e.target.value; }}, teach.text),
    h('button', {class: 'btn primary', disabled: teach.busy ? '' : null, onclick: () => checkTeach(t)}, teach.busy ? 'Checking\u2026' : 'Check my explanation'));
  if (teach.res) { const r = teach.res;
    out.append(h('section', {class: 'card'}, h('b', {}, `You covered ${r.cov.filter(Boolean).length} of ${t.points.length} key points`), r.tip && h('p', {}, r.tip),
      ...t.points.map((p, k) => h('div', {class: 'kp ' + (r.cov[k] ? 'yes' : 'no')}, h('b', {}, (r.cov[k] ? '\u2713 ' : '\u2717 ') + p.t), p.pg ? source({ch: t.ch, pg: p.pg}) : null))),
      h('p', {class: 'muted small'}, r.how === 'claude' ? 'Checked by Claude against the sourced key points only.' : 'Checked by keyword match against the key points. Keywords can miss a good answer worded differently, so compare yourself too.')); }
  return out;
}
async function checkTeach(t) {
  const text = teach.text.trim();
  if (text.length < 20) { teach.res = {cov: t.points.map(() => false), tip: 'Write at least a couple of sentences first.', how: 'kw'}; render(); return; }
  teach.busy = true; render(); let res = null;
  if (samp) { try {
    const r = await samp.json(`You are grading a student's explanation. Judge ONLY whether it covers each key point below, in the student's own words. Do not add or correct any facts beyond these points.\n\nKey points:\n${t.points.map((p, k) => `${k}: ${p.t}`).join('\n')}\n\nStudent explanation:\n"""${text}"""\n\nReturn JSON only: {"covered":[true or false per key point in order],"tip":"one short encouraging sentence naming what to add next, based only on the key points"}`, {modelTier: 'default'});
    if (Array.isArray(r.covered) && r.covered.length === t.points.length) res = {cov: r.covered.map(Boolean), tip: String(r.tip || ''), how: 'claude'};
  } catch (e) { res = null; } }
  if (!res) { const low = text.toLowerCase(); res = {cov: t.points.map(p => (p.kw || []).some(k => low.includes(String(k).toLowerCase()))), tip: '', how: 'kw'}; }
  const pct = Math.round(100 * res.cov.filter(Boolean).length / t.points.length); S.teach[t.id] = Math.max(S.teach[t.id] || 0, pct); save();
  teach.res = res; teach.busy = false; render();
}

// ---------- hooks for the shared lesson system ----------
window.DIAGRAMS = window.DIAGRAMS || {};     // a class can add pictures here: DIAGRAMS.name = block => element
window.practiceFor = l => go('quiz', {ch: l.ch, auto: true});
window.learnExtras = () => F_.length ? [h('h2', {}, 'Quick review'), h('button', {class: 'tile wide', onclick: () => go('cards')}, h('b', {}, 'Flashcards'), h('span', {}, `${dueCards().length} cards due`))] : [];

// ---------- boot ----------
document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => { run = null; csess = null; les = null; go(b.dataset.v); }));
function start(d) {
  if (d && d.view) ui.view = d.view;
  const hv = location.hash.slice(1); if (['plan', 'learn', 'quiz', 'teach', 'home'].includes(hv)) ui.view = hv;
  render();
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start({});
