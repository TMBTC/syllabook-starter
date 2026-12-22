# Syllabook: instructions for Claude

You are working in a student's personal study app. It is a static, offline-capable phone web app (PWA) hosted on GitHub Pages. The owner adds classes by giving you a **syllabus** and a **textbook**. Your job is to turn them into a new class card with **lessons, checked practice, flashcards, a teach-it mode and a plan**.

## First run
If `courses.json` is `[]`, greet the owner briefly and ask for the syllabus and textbook of the class to start with (they can upload both files in the chat). Ask which class and which term. Do not invent content.

## Hard rules
1. **Everything in the app must be verified or left out.** Book facts must be checked against the book's page. Math answers must be checked by computer algebra. Say plainly at the end what was machine-checked and what was not.
2. **Never publish book text.** Only page numbers ship. Quotes (`ex`) exist only while authoring, for verification, and must be stripped before committing (`tools/strip_quotes.py`). Never commit a PDF or extracted page text (`.gitignore` blocks them; keep them in a scratch folder outside the repo).
3. **Write items in your own words.** Short facts and definitions are fine; do not copy passages.
4. **Flag problems, do not silently fix them:** dates that do not match the meeting days or the year, section numbers that differ from the book, grading weights that do not add to 100, an exam whose chapters are unclear. Show dates as written, mark questionable ones, and ask the owner.
5. **Do not add AI attribution, trailers or footers** to commits, files or the app unless the owner asks. Commit as the owner's configured identity.
6. Be honest: the app runs offline, so teach-it grading by Claude only works inside Claude; on GitHub Pages it is keyword matching.

## How the project fits together
- `courses.json` lists the classes. Each class has a folder `src/<id>/` with `template.html`, `app.js`, `pack.json` (all of its content).
- `src/_template/` is the generic class app (Home, Learn, Practice, Plan, Teach). `tools/new_class.py` copies it. Edit the copy freely: a class may need its own labs and pictures.
- `src/shared/lesson.js` + `lesson.css` are injected into every class page by `tools/build_site.py`. They implement the Learn tab, the lesson reader and the \u201clearn it first?\u201d prompt. A class app supplies `window.DIAGRAMS` (pictures), `window.practiceFor(lesson)` and `window.learnExtras()`.
- `python3 tools/build_site.py` writes `index.html`, `courses/<id>/index.html` and `sw.js` (offline cache). GitHub Pages serves the repo root, so commit those outputs.
- Each class stores progress in `localStorage` under `meta.key`. Keep `S.tot` and `S.days` in the stored object: the launcher reads them.

## Adding a class: steps
1. **Read the syllabus.** Extract: class code and name, term, meeting days, textbook and edition, the weekly schedule with dates and chapters, exam dates and what each covers, grading breakdown, calculator and notes rules. Check weekdays against the meeting days and the year (`python3 -c "import datetime; ..."`). Note mismatches for the owner.
2. **Scaffold:** `python3 tools/new_class.py <id> "<CODE>" "<Class name>" --term "<Term>"` (use `--unit Module` if the book uses modules).
3. **Read the book.** `python3 tools/extract_pages.py book.pdf /tmp/pages.json`. Find the offset between PDF page and printed page on several pages (`offset = pdf_page - printed_page`). Read the chapters for the first exam in full before writing anything.
4. **Write `src/<id>/pack.json`** (schema below). Start with the first exam's chapters, then add more on request. Put the syllabus facts in `meta`, `plan`, `exams` and `notes`.
5. **Verify.** For book facts: `python3 tools/verify_quotes.py /tmp/pages.json src/<id>/pack.json --offset N` must find every quote. Fix or drop what fails and report counts. For math: see below.
6. **Fill the class card:** in `courses.json` set this class's `note` (what is loaded, for example "Chapters 1 to 3 \u00b7 Exam 1") and `book` (textbook and edition). **Strip quotes:** `python3 tools/strip_quotes.py src/<id>/pack.json`. Then build: `python3 tools/build_site.py`.
7. **Test on an emulated phone** (Playwright is usually preinstalled: `chromium.launch()`, `devices['iPhone 13']`): open the class, walk every lesson block with real taps, answer the check questions, take a quiz, flip flashcards, open Plan, then go offline and reload. Check there are no console errors. Take a screenshot of anything visual (pictures, equations).
8. **Commit and push** to the default branch. Tell the owner the site updates the next time the app opens with a connection (close and reopen once).

## Pack schema (`src/<id>/pack.json`)
```
meta:    {code, name, short, term, unit ("Chapter"|"Module"|...), key (localStorage key, e.g. "bio101.v1"), book, start (ISO date), note}
units:   {"1": "Unit title", ...}                       # keys are unit/chapter numbers
Q:       [{ch, pg, q, a, d:[3 wrong answers], why, ex}]  # multiple choice. ex = short quote for verification (stripped before commit)
F:       [{ch, pg, t, d}]                                # flashcards: term and definition
TEACH:   [{id, ch, topic, friend, points:[{t, kw:[keywords], pg}]}]
lessons: [{id, ch, group, tag, title, mins, goal, blocks:[...]}]
plan:    [{ch:[1], topic, due:"YYYY-MM-DD", exam: n?}]   # the weekly schedule from the syllabus
exams:   {"1": {ch:[1,2,3], date:"YYYY-MM-DD"}}
notes:   [{h, t, warn?}]                                  # grading, policies, flagged problems
```
`src/_template/pack.example.json` is a complete tiny example.

### Lesson blocks (`blocks`)
- `{t:"text", h, p:[paragraphs], pg, ex}` and `{t:"rule", h, p, pg, ex}`: a short explanation. Keep each block small and tied to one cited page.
- `{t:"visual", kind, cap}`: a picture drawn by `window.DIAGRAMS[kind](block)` in the class `app.js` (an SVG built with `document.createElementNS`). Draw only what the book states. Look at every picture in a screenshot: labels must not overlap and arrows must not cross text.
- `{t:"example", q, steps:[[action, why, resultEquation?]], ans, h?, lead?}`: a worked example revealed one step at a time. Each step says what to do, why, and shows the result.
- `{t:"try", q, a, d:[{t, why}], why, steps?}`: a check-yourself question (the wrong choices name the mistake they come from).
- `{t:"mistakes", items:[[mistake, fix]]}` and `{t:"recap", items:[...]}` (always last).
Lessons should teach before practice: idea, picture or demo, worked examples, a check, common mistakes, recap. Write for a student who is meeting the idea for the first time. Explain WHY, start worked solutions with the goal, end with a check using real numbers.

## Math classes
Do not generate problems in the browser. Generate and verify in Python with SymPy (`pip install sympy` in a venv):
- Build problems from a chosen answer, then **re-parse the displayed question text** and solve it independently; compare to the displayed answer.
- Build each wrong choice from a named mistake (sign error, forgot to distribute, forgot to reverse the inequality) and confirm it is not equal to the answer.
- Keep numbers hand-solvable (tests often allow only a basic calculator). Word problems: require sensible answers (whole numbers where the story needs them).
- Compute every number in the worked steps and the final check from the problem; never type them by hand. Each step is `[action, why, resultEquation]`.
- Stacked fractions: set `window.mathFmt` in the class app to turn `x/3` or `(a + b)/2` into numerator-over-denominator. Never stack inside running prose (it makes lines uneven); stack in problems, answers, choices and result equations.
- Be explicit about what is not machine-checked (for example the English-to-equation step in word problems).

## Labs and pictures
Hands-on labs help visual, trial-and-error learners. Build drags on **pointer events** (not the HTML5 drag-and-drop API, which does not fire on touch). Also support tap-to-select as a fallback. Test with real touch events (Playwright `Input.dispatchTouchEvent`) on an emulated phone.

## Conventions
Phone first: tap targets at least 44px, readable text, no sideways scroll. Self-hosted fonts and no external requests (the site must work offline). Keep the existing look: tokens in the template's `:root` block, bottom tab bar. Do not edit `src/shared/lesson.*` for one class: extend it in a way that works for all classes. Keep each class's data separate; never mix classes in one pack.
