// ---------- Lessons (shared by every class) ----------
// A class supplies: D.lessons (array), window.DIAGRAMS (visual blocks), window.practiceFor(lesson), and optionally window.learnExtras().
// Lesson: {id, group, title, goal, mins, sec|ch, blocks:[{t:'text'|'rule'|'visual'|'example'|'try'|'mistakes'|'recap', ...}]}
let les = null, gateState = null;
const LES = () => (window.DATA && D.lessons) || [];
function lessonRec(id) { S.lessons = S.lessons || {}; return S.lessons[id] || null; }
const lessonDone = id => !!(lessonRec(id) && lessonRec(id).done);
const lessonStarted = id => !!lessonRec(id);
function openLesson(id) {
  const l = LES().find(x => x.id === id); if (!l) return;
  const r = lessonRec(id); les = {l, i: r && !r.done ? Math.min(r.i || 0, l.blocks.length - 1) : 0, tries: {}, shown: {}};
  go('learn');
}
const nextLesson = () => LES().find(l => !lessonDone(l.id)) || null;
const citeOf = (l, b) => b.pg ? (l.ch ? `Ch ${l.ch}, p. ${b.pg}` : `Book p. ${b.pg}`) : '';
const paras = p => [].concat(p || []);
const FM = s => (window.mathFmt ? window.mathFmt(s) : s);   // classes with fractions set window.mathFmt (stacked fractions)

function vLearn() { return les ? vLesson() : vLearnList(); }
function lessonCard(l) {
  const done = lessonDone(l.id), started = lessonStarted(l.id);
  return h('section', {class: 'card'},
    h('div', {class: 'row'}, h('span', {class: 'tag'}, done ? 'Done' : started ? 'In progress' : `${l.mins} min`), h('span', {class: 'muted small'}, l.tag || '')),
    h('h3', {}, l.title), h('p', {class: 'muted small'}, l.goal),
    h('button', {class: 'btn' + (done ? '' : ' primary'), onclick: () => openLesson(l.id)}, done ? 'Review lesson' : started ? 'Continue' : 'Start lesson'));
}
function vLearnList() {
  const L = LES(), done = L.filter(l => lessonDone(l.id)).length, nx = nextLesson();
  const out = h('div', {class: 'stack'}, h('h1', {}, 'Learn'),
    h('p', {class: 'muted'}, 'Start here. Each lesson teaches one idea with a picture, worked examples and a quick check. Then you practice it.'),
    h('div', {class: 'bar'}, h('i', {style: `width:${L.length ? Math.round(100 * done / L.length) : 0}%`})), h('p', {class: 'muted small'}, `${done} of ${L.length} lessons done`));
  if (nx) out.append(h('section', {class: 'card examcard'}, h('span', {class: 'tag'}, 'Up next'), h('h3', {}, nx.title), h('p', {class: 'muted'}, nx.goal),
    h('button', {class: 'btn primary', onclick: () => openLesson(nx.id)}, lessonStarted(nx.id) ? 'Continue' : 'Start lesson')));
  let g = null;
  for (const l of L) { if (l.group !== g) { g = l.group; out.append(h('h2', {}, g)); } out.append(lessonCard(l)); }
  (window.learnExtras ? window.learnExtras() : []).forEach(n => out.append(n));
  return out;
}

function vLesson() {
  const {l} = les, n = l.blocks.length;
  if (les.i >= n) les.i = n - 1;
  const i = les.i, b = l.blocks[i], last = i === n - 1;
  const t = les.tries[i];
  const needAnswer = b.t === 'try' && !(t && (t.ok || t.n >= 2));
  const el = h('div', {class: 'stack'},
    h('button', {class: 'linkbtn', onclick: () => { les = null; render(); }}, '\u2190 All lessons'),
    h('div', {class: 'row'}, h('span', {class: 'tag'}, l.tag || l.group), h('span', {class: 'muted small'}, `${i + 1} / ${n}`)),
    h('div', {class: 'bar'}, h('i', {style: `width:${Math.round(100 * (i + 1) / n)}%`})), h('p', {class: 'muted small'}, l.title), blockNode(l, b, i));
  const nav = h('div', {class: 'nav'});
  if (i > 0) nav.append(h('button', {class: 'btn', id: 'lback', onclick: () => step(-1)}, 'Back'));
  if (!last) nav.append(h('button', {class: 'btn primary', id: 'lnext', disabled: needAnswer ? '' : null, onclick: () => step(1)}, needAnswer ? 'Answer to continue' : 'Next'));
  el.append(nav);
  return el;
}
function step(d) {
  const {l} = les; les.i = Math.max(0, Math.min(l.blocks.length - 1, les.i + d));
  const r = lessonRec(l.id) || {done: false}; r.i = Math.max(r.i || 0, les.i); S.lessons[l.id] = r; save(); window.scrollTo(0, 0); render();
}
function blockNode(l, b, i) {
  const cite = citeOf(l, b), src = cite ? h('p', {class: 'source'}, h('span', {class: 'tag'}, cite)) : null;
  switch (b.t) {
    case 'text': return h('div', {class: 'stack'}, b.h && h('h2', {}, b.h), ...paras(b.p).map(p => h('p', {class: 'ltext'}, FM(p))), src);
    case 'rule': return h('div', {class: 'stack'}, h('section', {class: 'rule'}, h('b', {}, b.h || 'Key idea'), ...paras(b.p).map(p => h('p', {class: 'ltext'}, FM(p)))), src);
    case 'visual': { const d = (window.DIAGRAMS || {})[b.kind]; return h('div', {class: 'stack'}, b.h && h('h2', {}, b.h), d ? d(b) : h('p', {class: 'muted'}, '(picture unavailable)'), b.cap && h('p', {class: 'muted'}, FM(b.cap)), src); }
    case 'example': return exampleNode(b, i);
    case 'try': return tryNode(b, i);
    case 'mistakes': return h('div', {class: 'stack'}, h('h2', {}, b.h || 'Common mistakes'), ...b.items.map(([m, f]) => h('section', {class: 'card'}, h('p', {}, h('b', {class: 'bad-text'}, '\u2717 '), FM(m)), h('p', {}, h('b', {class: 'ok-text'}, '\u2713 '), FM(f)))), src);
    case 'recap': return recapNode(l, b);
  }
  return h('p', {}, '');
}
function stepList(steps, upto) {
  const ol = h('ol', {class: 'steps lsteps'});
  steps.slice(0, upto == null ? steps.length : upto).forEach(st => {
    const [a, w, eq] = Array.isArray(st) ? st : [st, '', ''];
    const kind = /^Goal/.test(a) ? 'goal' : /^(Check|Test)/.test(a) ? 'chk' : '';
    ol.append(h('li', {class: kind}, h('span', {class: 'act'}, FM(a)), eq ? h('div', {class: 'eqbox'}, FM(eq)) : null,
      w ? h('div', {class: 'whyrow'}, h('span', {class: 'whytag'}, 'why'), h('span', {}, w)) : null));
  });
  return ol;
}
function exampleNode(b, i) {
  const k = les.shown[i] == null ? 1 : les.shown[i], n = b.steps.length;
  const box = h('div', {class: 'stack'}, b.h && h('h2', {}, b.h), h('section', {class: 'card'}, h('p', {class: 'muted small'}, b.lead || 'Worked example'), h('p', {class: 'qtext'}, FM(b.q))), stepList(b.steps, k));
  if (k < n) box.append(h('div', {class: 'row gap'}, h('button', {class: 'btn primary', id: 'estep', onclick: () => { les.shown[i] = k + 1; render(); }}, 'Next step'), h('button', {class: 'btn', onclick: () => { les.shown[i] = n; render(); }}, 'Show all')));
  else box.append(h('section', {class: 'card fb good'}, h('b', {}, FM('Answer: ' + b.ans))));
  return box;
}
function tryNode(b, i) {
  let t = les.tries[i];
  if (!t) t = les.tries[i] = {opts: shuffle([{t: b.a, ok: true}, ...b.d.map(d => ({t: d.t, why: d.why}))]), pick: null, ok: false, n: 0};
  const el = h('div', {class: 'stack'}, h('span', {class: 'tag'}, 'Check yourself'), b.lead && h('p', {class: 'muted'}, b.lead), h('p', {class: 'qtext'}, FM(b.q)),
    h('div', {class: 'opts'}, t.opts.map((o, k) => {
      let cls = 'opt';
      if (t.pick === k) cls += o.ok ? ' right' : ' wrong'; else if (t.n >= 2 && !t.ok && o.ok) cls += ' right';
      return h('button', {class: cls, disabled: t.pick != null || t.ok ? '' : null, onclick: () => { t.pick = k; t.n++; t.ok = !!o.ok; render(); }}, FM(o.t));
    })));
  if (t.pick != null) {
    const o = t.opts[t.pick];
    if (t.ok) el.append(h('section', {class: 'card fb good'}, h('b', {}, 'Correct'), b.why && h('p', {}, FM(b.why)), b.steps && h('details', {}, h('summary', {}, 'See the steps'), stepList(b.steps))));
    else {
      const rev = t.n >= 2;
      el.append(h('section', {class: 'card fb bad'}, h('b', {}, 'Not quite'), o.why && h('p', {}, `That choice comes from this mistake: ${o.why}.`),
        rev ? h('p', {class: 'right-text'}, FM('Answer: ' + b.a)) : h('p', {class: 'muted'}, 'Look again at the worked examples, then try once more.'),
        rev && b.why && h('p', {}, FM(b.why)), rev && b.steps && stepList(b.steps),
        !rev && h('button', {class: 'btn', onclick: () => { t.pick = null; render(); }}, 'Try again')));
    }
  }
  return el;
}
function recapNode(l, b) {
  const done = lessonDone(l.id), nx = LES().find(x => !lessonDone(x.id) && x.id !== l.id);
  const el = h('div', {class: 'stack'}, h('h2', {}, b.h || 'Recap'), h('ul', {class: 'recap'}, b.items.map(x => h('li', {class: 'ltext'}, FM(x)))));
  if (!done) el.append(h('button', {class: 'btn primary', id: 'lfinish', onclick: () => { S.lessons[l.id] = {done: true, at: today(), i: l.blocks.length - 1}; save(); render(); }}, 'I finished this lesson'));
  else {
    el.append(h('section', {class: 'card fb good'}, h('b', {}, 'Lesson complete'), h('p', {}, 'Now practice it while it is fresh. Practice is where it sticks.')),
      h('button', {class: 'btn primary', id: 'lpractice', onclick: () => { const f = window.practiceFor; les = null; f && f(l); }}, 'Practice this topic'),
      nx && h('button', {class: 'btn', onclick: () => openLesson(nx.id)}, 'Next lesson: ' + nx.title),
      h('button', {class: 'btn', onclick: () => { les = null; render(); }}, 'All lessons'));
  }
  return el;
}

// "Learn it first?" prompt before practicing a topic whose lesson has not been taken
function lessonGate(key, proceed) {
  const ls = LES().filter(l => String(l.sec) === String(key) || String(l.ch) === String(key));
  if (!ls.length || ls.some(l => lessonDone(l.id))) return proceed();
  gateState = {ls, proceed}; go('gate');
}
function vGate() {
  if (!gateState) return h('p', {}, '');
  const g = gateState, first = g.ls.find(l => !lessonDone(l.id)) || g.ls[0];
  return h('div', {class: 'stack'}, h('h1', {}, 'Learn it first?'),
    h('section', {class: 'card'}, h('b', {}, first.title), h('p', {class: 'muted'}, 'You have not taken the lesson for this topic yet. A short lesson first makes practice much more useful, and you will make fewer wrong guesses.'),
      h('button', {class: 'btn primary', id: 'gstart', onclick: () => openLesson(first.id)}, `Start the lesson (${first.mins} min)`),
      h('button', {class: 'btn', id: 'gskip', onclick: () => { const p = g.proceed; gateState = null; p(); }}, 'Practice anyway')));
}
