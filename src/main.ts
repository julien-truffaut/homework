// Screens and wiring. Rules live in sprint.ts, the history format in log.ts.
import './style.css';
import { APP_VERSION, BACKUP_REMINDER_DAYS, CONJUGAISON, DIVISION, SCHOOL, SPRINT } from './config';
import {
  hintFor as conjHint,
  isRight,
  makeConjugations,
  TENSES,
  verbPart,
  type Conjugation,
  type Tense,
  type TenseChoice,
} from './conjugaison';
import { dividendDigit, hintFor, makeDivisions, maxDigits, stepText, type Division, type StepKind } from './division';
import { potenceHtml, type BoxView } from './divisionView';
import { isCorrect, makeQuestions, tablesFor, timeLimitSeconds, type Difficulty, type Level, type Question } from './sprint';
import {
  lastBackupAt,
  stamp,
  stepsWithMistakes,
  summarizeConjugaisonRuns,
  summarizeDivisionRuns,
  summarizeRuns,
  toJsonl,
  type ConjugaisonRun,
  type DivisionFinishReason,
  type DivisionRun,
  type Entry,
  type FinishReason,
  type Mode,
  type NewEntry,
  type Run,
} from './log';
import { openStore, requestPersistence, type Store } from './store';
import { uuid } from './uuid';

const app = document.getElementById('app')!;

let store: Store | null = null;
let entries: Entry[] = [];
let saveError = false;
let writes: Promise<void> = Promise.resolve();

const ctx = {
  tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  appVersion: APP_VERSION,
  school: SCHOOL,
};

function record(e: NewEntry): void {
  const entry = stamp(e, new Date(), uuid(), ctx);
  entries.push(entry);
  writes = writes
    .then(() => store?.append(entry))
    .catch((err: unknown) => {
      console.error('save failed', err);
      saveError = true;
    });
}

// ---------- small per-device preferences (not history) ----------

function pref(key: string, fallback: string): string {
  try {
    return localStorage.getItem(`pref.${key}`) ?? fallback;
  } catch {
    return fallback;
  }
}
function setPref(key: string, value: string): void {
  try {
    localStorage.setItem(`pref.${key}`, value);
  } catch {
    /* ignore */
  }
}

let mode: Mode = pref('mode', 'essai') === 'reel' ? 'reel' : 'essai';
let size: number = Number(pref('size', '25'));
if (!(SPRINT.sizes as readonly number[]).includes(size)) size = SPRINT.sizes[0];
let difficulty: Difficulty = pref('difficulty', 'facile') === 'difficile' ? 'difficile' : 'facile';
let withTwelve = pref('twelve', 'no') === 'yes';
let historyTab: Mode = 'reel';
type Exercise = 'mult' | 'div' | 'conj';
const EXERCISES: readonly Exercise[] = ['mult', 'div', 'conj'];
function asExercise(s: string | undefined): Exercise {
  return EXERCISES.find((e) => e === s) ?? 'mult';
}
let exercise: Exercise = asExercise(pref('exercise', 'mult'));
let conjSize: number = Number(pref('conj.size', '3'));
if (!(CONJUGAISON.sizes as readonly number[]).includes(conjSize)) conjSize = CONJUGAISON.sizes[1];
const TENSE_CHOICES: readonly TenseChoice[] = ['random', ...TENSES];
const TENSE_BUTTON: Record<TenseChoice, string> = {
  random: 'Au hasard 🎲',
  present: 'Présent',
  imparfait: 'Imparfait',
  passe_compose: 'Passé composé',
};
let conjTense: TenseChoice = TENSE_CHOICES.find((t) => t === pref('conj.tense', 'random')) ?? 'random';
let divSize: number = Number(pref('div.size', '3'));
if (!(DIVISION.sizes as readonly number[]).includes(divSize)) divSize = DIVISION.sizes[1];
let twoDigitDivisor = pref('div.two', 'no') === 'yes';

// ---------- helpers ----------

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s} s`;
  return s === 0 ? `${m} min` : `${m} min ${String(s).padStart(2, '0')}`;
}
function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
}
const DIFFICULTY_LABEL: Record<Difficulty, string> = { facile: 'Facile', difficile: 'Difficile' };
const LEVEL_LABEL: Record<Level, string> = { tres_facile: 'TF', facile: 'F', moyen: 'M', difficile: 'D' };

function q2s(q: Pick<Question, 'a' | 'b'>): string {
  return `${q.a} × ${q.b}`;
}
function on(sel: string, fn: () => void): void {
  app.querySelectorAll<HTMLElement>(sel).forEach((el) => el.addEventListener('click', fn));
}
function errorBanner(): string {
  return saveError
    ? `<div class="banner bad">⚠️ Problème d'enregistrement : des réponses n'ont peut-être pas été sauvegardées.</div>`
    : '';
}

// ---------- home ----------

function backupReminder(): string {
  const any =
    summarizeRuns(entries).length + summarizeDivisionRuns(entries).length + summarizeConjugaisonRuns(entries).length;
  if (any === 0) return '';
  const last = lastBackupAt(entries);
  const ageDays = last ? (Date.now() - Date.parse(last)) / 86_400_000 : Infinity;
  if (ageDays < BACKUP_REMINDER_DAYS) return '';
  const when = last ? fmtDate(last) : 'jamais';
  return `<div class="banner">💾 Pense à sauvegarder (dernière sauvegarde : ${when})</div>`;
}

const TITLE: Record<Exercise, string> = {
  mult: 'Multiplications ⚡',
  div: 'Divisions posées ➗',
  conj: 'Conjugaison ✏️',
};

function showHome(): void {
  const isDiv = exercise === 'div';
  const isConj = exercise === 'conj';
  const sizes = isConj
    ? CONJUGAISON.sizes
        .map(
          (s) => `<button class="choice ${s === conjSize ? 'on' : ''}" data-size="${s}">
        <span class="big">${s}</span><span class="small">${s === 1 ? 'verbe' : 'verbes'}</span></button>`,
        )
        .join('')
    : isDiv
    ? DIVISION.sizes
        .map(
          (s) => `<button class="choice ${s === divSize ? 'on' : ''}" data-size="${s}">
        <span class="big">${s}</span><span class="small">${s === 1 ? 'division' : 'divisions'}</span></button>`,
        )
        .join('')
    : SPRINT.sizes
        .map(
          (s) => `<button class="choice ${s === size ? 'on' : ''}" data-size="${s}">
        <span class="big">${s}</span><span class="small">${fmtDuration(timeLimitSeconds(s, mode))}</span></button>`,
        )
        .join('');
  const option = isConj
    ? ''
    : isDiv
    ? `<label class="link"><input type="checkbox" id="option" ${twoDigitDivisor ? 'checked' : ''}> diviseur à 2 chiffres</label>`
    : `<label class="link"><input type="checkbox" id="option" ${withTwelve ? 'checked' : ''}> table de 12</label>`;
  app.innerHTML = `
    <main class="home">
      ${errorBanner()}${backupReminder()}
      <div class="tabs">
        <button class="tab ${exercise === 'mult' ? 'on' : ''}" data-exercise="mult">Multiplications ⚡</button>
        <button class="tab ${isDiv ? 'on' : ''}" data-exercise="div">Divisions ➗</button>
        <button class="tab ${isConj ? 'on' : ''}" data-exercise="conj">Conjugaison ✏️</button>
      </div>
      <h1>${TITLE[exercise]}</h1>
      <div class="row">
        <button class="choice ${mode === 'essai' ? 'on' : ''}" data-mode="essai">Essai</button>
        <button class="choice ${mode === 'reel' ? 'on' : ''}" data-mode="reel">Pour de vrai</button>
      </div>
      ${
        isConj
          ? `<div class="row">${TENSE_CHOICES.map(
              (t) =>
                `<button class="choice compact ${t === conjTense ? 'on' : ''}" data-tense="${t}">${TENSE_BUTTON[t]}</button>`,
            ).join('')}</div>`
          : ''
      }
      <div class="row">${sizes}</div>
      <div class="row">
        <button class="choice ${difficulty === 'facile' ? 'on' : ''}" data-difficulty="facile">Facile</button>
        <button class="choice ${difficulty === 'difficile' ? 'on' : ''}" data-difficulty="difficile">Difficile 🔥</button>
      </div>
      <button class="go" id="start">C'est parti !</button>
      <footer>
        <button class="link" id="history">Historique</button>
        <button class="link" id="backup">Sauvegarder</button>
        ${option}
      </footer>
      <div class="version">v${APP_VERSION}</div>
    </main>`;
  app.querySelectorAll<HTMLElement>('[data-exercise]').forEach((el) =>
    el.addEventListener('click', () => {
      exercise = asExercise(el.dataset.exercise);
      setPref('exercise', exercise);
      showHome();
    }),
  );
  app.querySelectorAll<HTMLElement>('[data-mode]').forEach((el) =>
    el.addEventListener('click', () => {
      mode = el.dataset.mode === 'reel' ? 'reel' : 'essai';
      setPref('mode', mode);
      showHome();
    }),
  );
  app.querySelectorAll<HTMLElement>('[data-size]').forEach((el) =>
    el.addEventListener('click', () => {
      if (isConj) {
        conjSize = Number(el.dataset.size);
        setPref('conj.size', String(conjSize));
      } else if (isDiv) {
        divSize = Number(el.dataset.size);
        setPref('div.size', String(divSize));
      } else {
        size = Number(el.dataset.size);
        setPref('size', String(size));
      }
      showHome();
    }),
  );
  app.querySelectorAll<HTMLElement>('[data-difficulty]').forEach((el) =>
    el.addEventListener('click', () => {
      difficulty = el.dataset.difficulty === 'difficile' ? 'difficile' : 'facile';
      setPref('difficulty', difficulty);
      showHome();
    }),
  );
  app.querySelectorAll<HTMLElement>('[data-tense]').forEach((el) =>
    el.addEventListener('click', () => {
      conjTense = TENSE_CHOICES.find((t) => t === el.dataset.tense) ?? 'random';
      setPref('conj.tense', conjTense);
      showHome();
    }),
  );
  on('#start', isConj ? startConj : isDiv ? startDivision : startRun);
  on('#history', showHistory);
  on('#backup', () => void saveBackup());
  app.querySelector<HTMLInputElement>('#option')?.addEventListener('change', (ev) => {
    const checked = (ev.target as HTMLInputElement).checked;
    if (isDiv) {
      twoDigitDivisor = checked;
      setPref('div.two', checked ? 'yes' : 'no');
    } else {
      withTwelve = checked;
      setPref('twelve', checked ? 'yes' : 'no');
    }
  });
}

// ---------- run ----------

type Live = {
  runId: string;
  mode: Mode;
  difficulty: Difficulty;
  questions: Question[];
  index: number;
  typed: string;
  deadline: number;
  shownAt: number;
  score: number;
  answered: number;
  feedback: { ok: boolean; text: string } | null;
  timer: number;
};
let live: Live | null = null;

function startRun(): void {
  const tables = tablesFor(withTwelve);
  const questions = makeQuestions(Math.random, size, tables, difficulty);
  const limit = timeLimitSeconds(size, mode);
  const runId = uuid();
  record({
    type: 'sprint_started',
    runId,
    skill: { id: SPRINT.skillId, version: SPRINT.skillVersion },
    mode,
    difficulty,
    size,
    timeLimitSec: limit,
    tables,
    questions,
  });
  const now = performance.now();
  live = {
    runId,
    mode,
    difficulty,
    questions,
    index: 0,
    typed: '',
    deadline: now + limit * 1000,
    shownAt: now,
    score: 0,
    answered: 0,
    feedback: null,
    timer: window.setInterval(tick, 100),
  };
  renderRun();
}

function remainingSec(l: Live): number {
  return Math.max(0, Math.ceil((l.deadline - performance.now()) / 1000));
}

function tick(): void {
  if (!live) return;
  const left = remainingSec(live);
  const el = app.querySelector('#clock');
  if (el) {
    el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    el.classList.toggle('hurry', left <= 10);
  }
  if (performance.now() >= live.deadline) finishRun('time');
}

function renderRun(): void {
  if (!live) return;
  const l = live;
  const q = l.questions[l.index]!;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK']
    .map((k) => `<button class="key ${k === 'OK' ? 'ok' : ''}" data-key="${k}">${k}</button>`)
    .join('');
  const fb = l.feedback
    ? `<div class="feedback ${l.feedback.ok ? 'good' : 'bad'}">${l.feedback.text}</div>`
    : `<div class="feedback"></div>`;
  app.innerHTML = `
    <main class="run">
      <header>
        <button class="link" id="stop">Arrêter</button>
        <span class="tag">${l.mode === 'essai' ? 'Essai' : 'Pour de vrai'} · ${DIFFICULTY_LABEL[l.difficulty]}</span>
        <span class="progress">${l.index + 1} / ${l.questions.length}</span>
        <span id="clock" class="clock"></span>
      </header>
      ${fb}
      <div class="question">${q2s(q)} = <span class="answer">${l.typed || '&nbsp;'}</span></div>
      <div class="keypad">${keys}</div>
      <button class="skip" id="skip">Passer</button>
    </main>`;
  tick();
  app.querySelectorAll<HTMLElement>('[data-key]').forEach((el) =>
    el.addEventListener('click', () => press(el.dataset.key!)),
  );
  on('#skip', () => answer(null));
  on('#stop', () => finishRun('stopped'));
}

function press(k: string): void {
  if (!live) return;
  if (k === 'OK') {
    if (live.typed !== '') answer(Number(live.typed));
    return;
  }
  if (k === '⌫') live.typed = live.typed.slice(0, -1);
  else if (live.typed.length < SPRINT.maxAnswerDigits) live.typed = live.typed === '0' ? k : live.typed + k;
  const el = app.querySelector('.answer');
  if (el) el.innerHTML = live.typed || '&nbsp;';
}

function answer(value: number | null): void {
  if (!live) return;
  const l = live;
  const q = l.questions[l.index]!;
  const correct = isCorrect(q, value);
  const now = performance.now();
  record({
    type: 'sprint_answered',
    runId: l.runId,
    index: l.index,
    question: q,
    answer: value,
    correct,
    ms: Math.round(now - l.shownAt),
  });
  l.answered++;
  if (correct) l.score++;
  if (l.mode === 'essai') {
    const full = `${q2s(q)} = ${q.a * q.b}`;
    l.feedback = correct
      ? { ok: true, text: `✓ ${full}` }
      : { ok: false, text: value === null ? `Passé : ${full}` : `✗ ${q2s(q)} ≠ ${value}, c'est ${q.a * q.b}` };
  }
  l.index++;
  l.typed = '';
  l.shownAt = now;
  if (l.index >= l.questions.length) finishRun('all_answered');
  else renderRun();
}

function finishRun(reason: FinishReason): void {
  if (!live) return;
  const l = live;
  live = null;
  window.clearInterval(l.timer);
  record({
    type: 'sprint_finished',
    runId: l.runId,
    reason,
    score: l.score,
    answered: l.answered,
    total: l.questions.length,
  });
  showEnd(l, reason);
}

function showEnd(l: Live, reason: FinishReason): void {
  const why =
    reason === 'time' ? "Temps écoulé !" : reason === 'all_answered' ? 'Tout répondu !' : 'Arrêté.';
  const note = l.mode === 'essai' ? `<p class="note">C'était un essai : ça ne compte pas.</p>` : '';
  app.innerHTML = `
    <main class="end">
      ${errorBanner()}
      <p class="why">${why}</p>
      <div class="score">${l.score} / ${l.questions.length}</div>
      ${note}
      <div class="row">
        <button class="go" id="again">Rejouer</button>
        <button class="choice" id="home">Accueil</button>
      </div>
    </main>`;
  on('#again', startRun);
  on('#home', showHome);
}

// ---------- history ----------

function showHistory(): void {
  const sprints = summarizeRuns(entries)
    .filter((r) => r.mode === historyTab)
    .map((r) => ({
      at: r.startedAt,
      html: `<li><button class="runrow" data-run="${r.runId}">
        <span>${fmtDate(r.startedAt)}</span>
        <span class="tag ${r.mode}">⚡ ${DIFFICULTY_LABEL[r.difficulty]}</span>
        <span class="runscore">${r.score} / ${r.size}</span>
        <span class="small">${r.finish ? '' : 'interrompu'}</span>
      </button></li>`,
    }));
  const divs = summarizeDivisionRuns(entries)
    .filter((r) => r.mode === historyTab)
    .map((r) => ({
      at: r.startedAt,
      html: `<li><button class="runrow" data-divrun="${r.runId}">
        <span>${fmtDate(r.startedAt)}</span>
        <span class="tag ${r.mode}">➗ ${DIFFICULTY_LABEL[r.difficulty]}${r.twoDigitDivisor ? ' · 2 ch.' : ''}</span>
        <span class="runscore">${r.perfect} / ${r.exercises.length}</span>
        <span class="small">${r.finish ? 'sans faute' : 'interrompu'}</span>
      </button></li>`,
    }));
  const conjs = summarizeConjugaisonRuns(entries)
    .filter((r) => r.mode === historyTab)
    .map((r) => ({
      at: r.startedAt,
      html: `<li><button class="runrow" data-conjrun="${r.runId}">
        <span>${fmtDate(r.startedAt)}</span>
        <span class="tag ${r.mode}">✏️ ${DIFFICULTY_LABEL[r.difficulty]}</span>
        <span class="runscore">${r.perfect} / ${r.exercises.length}</span>
        <span class="small">${r.finish ? 'sans faute' : 'interrompu'}</span>
      </button></li>`,
    }));
  const runs = [...sprints, ...divs, ...conjs].sort((x, y) => y.at.localeCompare(x.at));
  const rows = runs.map((r) => r.html).join('');
  const tab = (m: Mode, label: string) =>
    `<button class="tab ${historyTab === m ? 'on' : ''}" data-tab="${m}">${label}</button>`;
  app.innerHTML = `
    <main class="history">
      <header>
        <button class="link" id="home">← Accueil</button>
        <h2>Historique</h2>
        <span></span>
      </header>
      <div class="tabs">${tab('reel', 'Pour de vrai')}${tab('essai', 'Essais')}</div>
      ${runs.length ? `<ul class="runs">${rows}</ul>` : '<p class="note">Rien pour le moment.</p>'}
    </main>`;
  on('#home', showHome);
  app.querySelectorAll<HTMLElement>('[data-tab]').forEach((el) =>
    el.addEventListener('click', () => {
      historyTab = el.dataset.tab === 'essai' ? 'essai' : 'reel';
      showHistory();
    }),
  );
  app.querySelectorAll<HTMLElement>('[data-run]').forEach((el) =>
    el.addEventListener('click', () => {
      const run = summarizeRuns(entries).find((r) => r.runId === el.dataset.run);
      if (run) showRun(run);
    }),
  );
  app.querySelectorAll<HTMLElement>('[data-divrun]').forEach((el) =>
    el.addEventListener('click', () => {
      const run = summarizeDivisionRuns(entries).find((r) => r.runId === el.dataset.divrun);
      if (run) showDivisionRun(run);
    }),
  );
  app.querySelectorAll<HTMLElement>('[data-conjrun]').forEach((el) =>
    el.addEventListener('click', () => {
      const run = summarizeConjugaisonRuns(entries).find((r) => r.runId === el.dataset.conjrun);
      if (run) showConjRun(run);
    }),
  );
}

function showRun(r: Run): void {
  const rows = r.answers
    .map((a) => {
      const res = a.answer === null ? '<span class="skipped">passé</span>' : a.correct ? '✓' : '✗';
      return `<tr class="${a.correct ? 'good' : 'bad'}">
        <td>${a.index + 1}</td><td>${q2s(a.question)}</td><td class="lvl">${a.question.level ? LEVEL_LABEL[a.question.level] : ''}</td>
        <td>${a.answer ?? ''}</td><td>${res}</td><td>${(a.ms / 1000).toFixed(1)} s</td></tr>`;
    })
    .join('');
  const end = r.finish
    ? { time: 'temps écoulé', all_answered: 'tout répondu', stopped: 'arrêté' }[r.finish.reason]
    : 'interrompu';
  app.innerHTML = `
    <main class="history">
      <header>
        <button class="link" id="back">← Historique</button>
        <h2>${r.score} / ${r.size}</h2>
        <span class="tag ${r.mode}">${r.mode === 'essai' ? 'Essai' : 'Pour de vrai'} · ${DIFFICULTY_LABEL[r.difficulty]}</span>
      </header>
      <p class="note">${fmtDate(r.startedAt)} · ${fmtDuration(r.timeLimitSec)} · ${end}</p>
      <table class="answers"><thead><tr><th>#</th><th>Calcul</th><th>Niveau</th><th>Réponse</th><th></th><th>Temps</th></tr></thead>
      <tbody>${rows}</tbody></table>
    </main>`;
  on('#back', showHistory);
}

// ---------- division posée ----------

const STEP_LABEL: Record<StepKind, string> = {
  quotient: 'chiffre du quotient',
  product: 'produit',
  remainder: 'reste',
  bring_down: 'chiffre abaissé',
};
const STEP_PROMPT: Record<StepKind, string> = {
  quotient: 'Écris le chiffre du quotient.',
  product: 'Écris le produit.',
  remainder: 'Écris le reste.',
  bring_down: 'Abaisse le chiffre suivant : touche-le en haut ⬆️',
};

/** How a step's answer reads to him: the tapped digit for a bring-down, the number otherwise. */
function answerText(d: Division, kind: StepKind, answer: number): string {
  return kind === 'bring_down' ? dividendDigit(d, answer) : String(answer);
}

type DivLive = {
  runId: string;
  mode: Mode;
  difficulty: Difficulty;
  exercises: Division[];
  index: number;
  /** Current step in the current exercise. */
  step: number;
  typed: string;
  /** Wrong tries on the current step. */
  wrong: number;
  /** Steps of the current exercise that had a mistake. */
  mistakes: Set<number>;
  hint: { ok: boolean; text: string } | null;
  shownAt: number;
  perfect: number;
  done: number;
  /** Current exercise finished, waiting for "Suivant". */
  solved: boolean;
  /** Bring-down step just done: its digit slides down once. */
  dropped: number | null;
};
let divLive: DivLive | null = null;

function startDivision(): void {
  const exercises = makeDivisions(Math.random, divSize, difficulty, twoDigitDivisor);
  const runId = uuid();
  record({
    type: 'division_started',
    runId,
    skill: { id: DIVISION.skillId, version: DIVISION.skillVersion },
    mode,
    difficulty,
    twoDigitDivisor,
    exercises,
  });
  divLive = {
    runId,
    mode,
    difficulty,
    exercises,
    index: 0,
    step: 0,
    typed: '',
    wrong: 0,
    mistakes: new Set(),
    hint: null,
    shownAt: performance.now(),
    perfect: 0,
    done: 0,
    solved: false,
    dropped: null,
  };
  renderDivision();
}

function divBoxes(l: DivLive): BoxView[] {
  const d = l.exercises[l.index]!;
  const out: BoxView[] = [];
  for (let i = 0; i < d.steps.length && (i <= l.step || l.solved); i++) {
    const done = i < l.step || l.solved;
    const step = d.steps[i]!;
    if (!done && step.kind === 'bring_down') {
      out.push({ text: '' }); // nothing to show until he taps the digit
      continue;
    }
    let cls = done ? (l.mistakes.has(i) ? 'bad' : '') : `cur${l.wrong > 0 ? ' retry' : ''}`;
    if (done && i === l.dropped) cls += ' drop';
    out.push({ text: done ? stepText(d, step) : l.typed, cls });
  }
  return out;
}

function renderDivision(): void {
  if (!divLive) return;
  const l = divLive;
  const d = l.exercises[l.index]!;
  const step = l.solved ? null : d.steps[l.step]!;
  const tapping = step?.kind === 'bring_down';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK']
    .map((k) => `<button class="key ${k === 'OK' ? 'ok' : ''}" data-key="${k}">${k}</button>`)
    .join('');
  const last = l.index + 1 >= l.exercises.length;
  const side = l.solved
    ? `<div class="solved">
        <p class="big-ok">${l.mistakes.size === 0 ? 'Sans faute ! ⭐' : 'Terminé ✓'}</p>
        <p>${d.dividend} = ${d.divisor} × ${d.quotient} + ${d.remainder}</p>
        <p class="small">quotient ${d.quotient}, reste ${d.remainder}</p>
        <button class="go" id="next">${last ? 'Fini !' : 'Suivant →'}</button>
      </div>`
    : `<div class="keypad ${tapping ? 'off' : ''}">${keys}</div>`;
  const hint = l.hint
    ? `<div class="feedback ${l.hint.ok ? 'good' : 'bad'}">${l.hint.text}</div>`
    : `<div class="feedback">${step ? STEP_PROMPT[step.kind] : ''}</div>`;
  const opts = tapping
    ? { tappable: true, pointCol: l.wrong >= DIVISION.wrongBeforeAnswer ? step.value : undefined }
    : {};
  app.innerHTML = `
    <main class="run divrun">
      <header>
        <button class="link" id="stop">Arrêter</button>
        <span class="tag">${l.mode === 'essai' ? 'Essai' : 'Pour de vrai'} · ${DIFFICULTY_LABEL[l.difficulty]}</span>
        <span class="progress">${l.index + 1} / ${l.exercises.length}</span>
      </header>
      ${hint}
      <div class="work">
        ${potenceHtml(d, divBoxes(l), opts)}
        ${side}
      </div>
    </main>`;
  app.querySelectorAll<HTMLElement>('[data-key]').forEach((el) =>
    el.addEventListener('click', () => divPress(el.dataset.key!)),
  );
  if (tapping) {
    app.querySelectorAll<HTMLElement>('.cell.tap').forEach((el) =>
      el.addEventListener('click', () => divSubmit(Number(el.dataset.col))),
    );
  }
  l.dropped = null; // animate a brought-down digit only once
  on('#next', nextDivision);
  on('#stop', () => finishDivision('stopped'));
}

function divPress(k: string): void {
  if (!divLive) return;
  const l = divLive;
  if (l.solved) {
    if (k === 'OK') nextDivision();
    return;
  }
  const d = l.exercises[l.index]!;
  const step = d.steps[l.step]!;
  if (step.kind === 'bring_down') return; // he taps the digit instead
  if (k === 'OK') {
    if (l.typed !== '') divSubmit(Number(l.typed));
    return;
  }
  const max = maxDigits(d, step);
  if (k === '⌫') l.typed = l.typed.slice(0, -1);
  else if (max === 1) l.typed = k;
  else if (l.typed.length < max) l.typed = l.typed === '0' ? k : l.typed + k;
  renderDivision();
}

function divSubmit(value: number): void {
  if (!divLive) return;
  const l = divLive;
  const d = l.exercises[l.index]!;
  const step = d.steps[l.step]!;
  const correct = value === step.value;
  const now = performance.now();
  const hint = correct ? null : hintFor(d, step, value, l.wrong + 1);
  record({
    type: 'division_step',
    runId: l.runId,
    exercise: l.index,
    step: l.step,
    kind: step.kind,
    expected: step.value,
    answer: value,
    correct,
    attempt: l.wrong + 1,
    hint,
    ms: Math.round(now - l.shownAt),
  });
  l.shownAt = now;
  l.typed = '';
  if (!correct) {
    l.wrong++;
    l.mistakes.add(l.step);
    l.hint = { ok: false, text: `✗ ${answerText(d, step.kind, value)} : ${hint}` };
    renderDivision();
    return;
  }
  l.hint = l.wrong > 0 ? { ok: true, text: '✓ Corrigé !' } : null;
  l.wrong = 0;
  if (step.kind === 'bring_down') l.dropped = l.step;
  l.step++;
  if (l.step >= d.steps.length) {
    l.solved = true;
    l.done++;
    if (l.mistakes.size === 0) l.perfect++;
    l.hint = null;
  }
  renderDivision();
}

function nextDivision(): void {
  if (!divLive) return;
  const l = divLive;
  if (l.index + 1 >= l.exercises.length) {
    finishDivision('all_done');
    return;
  }
  l.index++;
  l.step = 0;
  l.typed = '';
  l.wrong = 0;
  l.mistakes = new Set();
  l.hint = null;
  l.solved = false;
  l.shownAt = performance.now();
  renderDivision();
}

function finishDivision(reason: DivisionFinishReason): void {
  if (!divLive) return;
  const l = divLive;
  divLive = null;
  record({
    type: 'division_finished',
    runId: l.runId,
    reason,
    perfect: l.perfect,
    done: l.done,
    total: l.exercises.length,
  });
  const note = l.mode === 'essai' ? `<p class="note">C'était un essai : ça ne compte pas.</p>` : '';
  app.innerHTML = `
    <main class="end">
      ${errorBanner()}
      <p class="why">${reason === 'all_done' ? 'Tout fini !' : 'Arrêté.'}</p>
      <div class="score">${l.perfect} / ${l.exercises.length}</div>
      <p class="why">sans faute${l.done > l.perfect ? ` · ${l.done - l.perfect} corrigée${l.done - l.perfect > 1 ? 's' : ''}` : ''}</p>
      ${note}
      <div class="row">
        <button class="go" id="again">Rejouer</button>
        <button class="choice" id="home">Accueil</button>
      </div>
    </main>`;
  on('#again', startDivision);
  on('#home', showHome);
}

function showDivisionRun(r: DivisionRun): void {
  const parts = r.exercises
    .map((d, i) => {
      const tries = r.tries[i]!;
      const bad = stepsWithMistakes(tries);
      const reached = new Set(tries.filter((t) => t.correct).map((t) => t.step));
      const boxes: BoxView[] = d.steps.map((s, k) =>
        reached.has(k) ? { text: stepText(d, s), cls: bad.has(k) ? 'bad' : '' } : { text: '' },
      );
      // Only draw up to the last step he got to.
      let lastReached = -1;
      reached.forEach((k) => (lastReached = Math.max(lastReached, k)));
      const shown = boxes.map((b, k) => (k <= lastReached ? b : undefined));
      const wrongs = tries
        .filter((t) => !t.correct)
        .map(
          (t) =>
            `<li>${STEP_LABEL[t.kind]} : ${answerText(d, t.kind, t.answer)} au lieu de ${answerText(d, t.kind, t.expected)}</li>`,
        )
        .join('');
      const status =
        reached.size < d.steps.length ? 'pas fini' : bad.size === 0 ? 'sans faute ⭐' : `${bad.size} étape${bad.size > 1 ? 's' : ''} à corriger`;
      const secs = Math.round(tries.reduce((s, t) => s + t.ms, 0) / 1000);
      return `<section class="divdetail">
        <h3>${d.dividend} ÷ ${d.divisor} <span class="small">${status} · ${fmtDuration(secs)}</span></h3>
        ${potenceHtml(d, shown)}
        ${wrongs ? `<ul class="wrongs">${wrongs}</ul>` : ''}
      </section>`;
    })
    .join('');
  const end = r.finish ? { all_done: 'tout fini', stopped: 'arrêté' }[r.finish.reason] : 'interrompu';
  app.innerHTML = `
    <main class="history">
      <header>
        <button class="link" id="back">← Historique</button>
        <h2>${r.perfect} / ${r.exercises.length} sans faute</h2>
        <span class="tag ${r.mode}">${r.mode === 'essai' ? 'Essai' : 'Pour de vrai'} · ${DIFFICULTY_LABEL[r.difficulty]}</span>
      </header>
      <p class="note">${fmtDate(r.startedAt)} · divisions posées${r.twoDigitDivisor ? ' (diviseur à 2 chiffres)' : ''} · ${end}</p>
      ${parts}
    </main>`;
  on('#back', showHistory);
}

// ---------- conjugaison ----------
// The text box is created once per verb and never replaced, so the iPad keyboard stays open
// from one line to the next. Only the parts around it are updated.

const TENSE_INTRO: Record<Tense, string> = {
  present: 'au présent',
  imparfait: "à l'imparfait",
  passe_compose: 'au passé composé',
};

type ConjLive = {
  runId: string;
  mode: Mode;
  difficulty: Difficulty;
  exercises: Conjugation[];
  index: number;
  /** Current line (subject). */
  line: number;
  /** What he wrote on each finished line. */
  written: string[];
  /** Wrong tries on the current line. */
  wrong: number;
  /** Lines of the current verb that had a mistake. */
  mistakes: Set<number>;
  hint: { ok: boolean; text: string } | null;
  shownAt: number;
  perfect: number;
  done: number;
  solved: boolean;
};
let conjLive: ConjLive | null = null;

function startConj(): void {
  const exercises = makeConjugations(Math.random, conjSize, difficulty, conjTense);
  const runId = uuid();
  record({
    type: 'conjugaison_started',
    runId,
    skill: { id: CONJUGAISON.skillId, version: CONJUGAISON.skillVersion },
    mode,
    difficulty,
    tense: conjTense,
    exercises,
  });
  conjLive = {
    runId,
    mode,
    difficulty,
    exercises,
    index: 0,
    line: 0,
    written: [],
    wrong: 0,
    mistakes: new Set(),
    hint: null,
    shownAt: performance.now(),
    perfect: 0,
    done: 0,
    solved: false,
  };
  renderConj();
}

/** "j'aime" / "tu aimes": label and verb glued the French way. */
function withLabel(label: string, verbText: string): string {
  return label === "j'" ? `j'${verbText}` : `${label} ${verbText}`;
}

function renderConj(): void {
  if (!conjLive) return;
  const l = conjLive;
  const c = l.exercises[l.index]!;
  app.innerHTML = `
    <main class="run conjrun">
      <header>
        <button class="link" id="stop">Arrêter</button>
        <span class="tag">${l.mode === 'essai' ? 'Essai' : 'Pour de vrai'} · ${DIFFICULTY_LABEL[l.difficulty]}</span>
        <span class="progress">${l.index + 1} / ${l.exercises.length}</span>
      </header>
      <div class="conjhead"><span class="verb">${c.infinitive}</span> <span class="tense">${TENSE_INTRO[c.tense]}</span></div>
      <table class="conj"><tbody id="lines"></tbody></table>
      <div class="feedback" id="fb"></div>
      <form id="conjform" class="conjform" autocomplete="off">
        <span class="who" id="who"></span>
        <input id="conjin" type="text" lang="fr" autocomplete="off" autocorrect="off" autocapitalize="none"
          spellcheck="false" enterkeyhint="go" />
        <button class="go small" type="submit">OK</button>
      </form>
      <div id="conjdone"></div>
    </main>`;
  const form = app.querySelector<HTMLFormElement>('#conjform')!;
  const input = app.querySelector<HTMLInputElement>('#conjin')!;
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (input.value.trim() === '') return;
    conjSubmit(input.value);
    input.value = '';
    if (conjLive && !conjLive.solved) input.focus();
  });
  on('#stop', () => finishConj('stopped'));
  updateConj();
  input.focus();
}

function updateConj(): void {
  if (!conjLive) return;
  const l = conjLive;
  const c = l.exercises[l.index]!;
  const rows = c.lines
    .map((line, i) => {
      const done = i < l.line || l.solved;
      const cur = i === l.line && !l.solved;
      const text = done ? l.written[i]! : cur ? '…' : '';
      const cls = [done && l.mistakes.has(i) ? 'bad' : '', cur ? 'cur' : ''].join(' ');
      return `<tr class="${cls}"><td class="who">${line.label}</td><td>${text}</td></tr>`;
    })
    .join('');
  app.querySelector('#lines')!.innerHTML = rows;
  const fb = app.querySelector<HTMLElement>('#fb')!;
  const form = app.querySelector<HTMLFormElement>('#conjform')!;
  const doneBox = app.querySelector<HTMLElement>('#conjdone')!;
  if (l.solved) {
    form.hidden = true;
    app.querySelector<HTMLInputElement>('#conjin')!.blur();
    fb.className = 'feedback';
    fb.textContent = '';
    const last = l.index + 1 >= l.exercises.length;
    doneBox.innerHTML = `<div class="solved">
        <p class="big-ok">${l.mistakes.size === 0 ? 'Sans faute ! ⭐' : 'Terminé ✓'}</p>
        <button class="go" id="next">${last ? 'Fini !' : 'Suivant →'}</button>
      </div>`;
    on('#next', nextConj);
    return;
  }
  const line = c.lines[l.line]!;
  app.querySelector('#who')!.textContent = line.label;
  if (l.hint) {
    fb.className = `feedback ${l.hint.ok ? 'good' : 'bad'}`;
    fb.textContent = l.hint.text;
  } else {
    fb.className = 'feedback';
    fb.textContent = `Écris le verbe avec « ${line.label === "j'" ? 'je' : line.label} ».`;
  }
}

function conjSubmit(text: string): void {
  if (!conjLive || conjLive.solved) return;
  const l = conjLive;
  const c = l.exercises[l.index]!;
  const line = c.lines[l.line]!;
  const correct = isRight(line, text);
  const now = performance.now();
  const hint = correct ? null : conjHint(c, line, text, l.wrong + 1);
  record({
    type: 'conjugaison_answered',
    runId: l.runId,
    exercise: l.index,
    line: l.line,
    subject: line.subject,
    answer: text,
    correct,
    attempt: l.wrong + 1,
    hint,
    ms: Math.round(now - l.shownAt),
  });
  l.shownAt = now;
  if (!correct) {
    l.wrong++;
    l.mistakes.add(l.line);
    l.hint = { ok: false, text: `✗ ${withLabel(line.label, verbPart(line, text))} : ${hint}` };
    updateConj();
    return;
  }
  l.written[l.line] = verbPart(line, text);
  l.hint = l.wrong > 0 ? { ok: true, text: '✓ Corrigé !' } : null;
  l.wrong = 0;
  l.line++;
  if (l.line >= c.lines.length) {
    l.solved = true;
    l.done++;
    if (l.mistakes.size === 0) l.perfect++;
  }
  updateConj();
}

function nextConj(): void {
  if (!conjLive) return;
  const l = conjLive;
  if (l.index + 1 >= l.exercises.length) {
    finishConj('all_done');
    return;
  }
  l.index++;
  l.line = 0;
  l.written = [];
  l.wrong = 0;
  l.mistakes = new Set();
  l.hint = null;
  l.solved = false;
  l.shownAt = performance.now();
  renderConj();
}

function finishConj(reason: DivisionFinishReason): void {
  if (!conjLive) return;
  const l = conjLive;
  conjLive = null;
  record({
    type: 'conjugaison_finished',
    runId: l.runId,
    reason,
    perfect: l.perfect,
    done: l.done,
    total: l.exercises.length,
  });
  const fixed = l.done - l.perfect;
  const note = l.mode === 'essai' ? `<p class="note">C'était un essai : ça ne compte pas.</p>` : '';
  app.innerHTML = `
    <main class="end">
      ${errorBanner()}
      <p class="why">${reason === 'all_done' ? 'Tout fini !' : 'Arrêté.'}</p>
      <div class="score">${l.perfect} / ${l.exercises.length}</div>
      <p class="why">sans faute${fixed > 0 ? ` · ${fixed} corrigé${fixed > 1 ? 's' : ''}` : ''}</p>
      ${note}
      <div class="row">
        <button class="go" id="again">Rejouer</button>
        <button class="choice" id="home">Accueil</button>
      </div>
    </main>`;
  on('#again', startConj);
  on('#home', showHome);
}

function showConjRun(r: ConjugaisonRun): void {
  const parts = r.exercises
    .map((c, i) => {
      const tries = r.tries[i]!;
      const rows = c.lines
        .map((line, k) => {
          const mine = tries.filter((t) => t.line === k);
          const right = mine.find((t) => t.correct);
          const wrong = mine.filter((t) => !t.correct).map((t) => t.answer);
          const secs = Math.round(mine.reduce((s, t) => s + t.ms, 0) / 1000);
          return `<tr class="${wrong.length ? 'bad' : ''}">
            <td class="who">${line.label}</td>
            <td>${right ? verbPart(line, right.answer) : '—'}</td>
            <td class="wrongs">${wrong.map((w) => `✗ ${w}`).join(' · ')}</td>
            <td class="small">${mine.length ? `${secs} s` : ''}</td></tr>`;
        })
        .join('');
      const bad = new Set(tries.filter((t) => !t.correct).map((t) => t.line)).size;
      const finished = new Set(tries.filter((t) => t.correct).map((t) => t.line)).size === c.lines.length;
      if (tries.length === 0) {
        return `<section class="divdetail"><h3>${c.infinitive} ${TENSE_INTRO[c.tense]} <span class="small">pas commencé</span></h3></section>`;
      }
      const status = !finished ? 'pas fini' : bad === 0 ? 'sans faute ⭐' : `${bad} ligne${bad > 1 ? 's' : ''} à corriger`;
      return `<section class="divdetail">
        <h3>${c.infinitive} ${TENSE_INTRO[c.tense]} <span class="small">${status}</span></h3>
        <table class="answers"><tbody>${rows}</tbody></table>
      </section>`;
    })
    .join('');
  const end = r.finish ? { all_done: 'tout fini', stopped: 'arrêté' }[r.finish.reason] : 'interrompu';
  app.innerHTML = `
    <main class="history">
      <header>
        <button class="link" id="back">← Historique</button>
        <h2>${r.perfect} / ${r.exercises.length} sans faute</h2>
        <span class="tag ${r.mode}">${r.mode === 'essai' ? 'Essai' : 'Pour de vrai'} · ${DIFFICULTY_LABEL[r.difficulty]}</span>
      </header>
      <p class="note">${fmtDate(r.startedAt)} · conjugaison · ${end}</p>
      ${parts}
    </main>`;
  on('#back', showHistory);
}

// ---------- backup ----------

async function saveBackup(): Promise<void> {
  await writes;
  const text = toJsonl(entries);
  const name = `devoirs-sauvegarde-${new Date().toISOString().slice(0, 10)}.jsonl`;
  const file = new File([text], name, { type: 'text/plain' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return; // cancelled
    console.error('backup failed', err);
    alert("La sauvegarde n'a pas marché.");
    return;
  }
  record({ type: 'backup_saved', entries: entries.length });
  showHome();
}

// ---------- keyboard (handy when testing on the Mac) ----------

document.addEventListener('keydown', (ev) => {
  const k = /^[0-9]$/.test(ev.key) ? ev.key : ev.key === 'Backspace' ? '⌫' : ev.key === 'Enter' ? 'OK' : null;
  if (k === null) return;
  if (live) press(k);
  else if (divLive) divPress(k);
  else if (conjLive?.solved && k === 'OK') nextConj();
});

// ---------- start ----------

async function boot(): Promise<void> {
  try {
    store = await openStore();
    entries = await store.all();
  } catch (err) {
    console.error('store failed', err);
    saveError = true;
  }
  void requestPersistence();
  showHome();
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(console.error);
  }
}

void boot();
