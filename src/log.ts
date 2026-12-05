// The history log: a list of entries that only grows. Never edit or delete an entry.
// This format is the long-term archive (see DESIGN.md "History"): add fields, never rename or remove them.
import type { Conjugation, Subject, TenseChoice } from './conjugaison';
import type { Division, StepKind } from './division';
import type { Difficulty, Question } from './sprint';

export type Mode = 'essai' | 'reel';

type Base = {
  /** Unique ID of this entry. */
  id: string;
  /** When it happened (ISO 8601, UTC). */
  at: string;
  /** Device time zone, e.g. "Europe/Vienna". */
  tz: string;
  appVersion: string;
  school: { year: string; class: string };
};

export type SprintStarted = Base & {
  type: 'sprint_started';
  runId: string;
  skill: { id: string; version: number };
  mode: Mode;
  /** Added in v0.2. Missing = 'facile'. */
  difficulty?: Difficulty;
  size: number;
  timeLimitSec: number;
  tables: number[];
  questions: Question[];
};

export type SprintAnswered = Base & {
  type: 'sprint_answered';
  runId: string;
  index: number;
  question: Question;
  /** null = skipped ("Passer"). */
  answer: number | null;
  correct: boolean;
  /** Time spent on this question. */
  ms: number;
};

export type FinishReason = 'time' | 'all_answered' | 'stopped';

export type SprintFinished = Base & {
  type: 'sprint_finished';
  runId: string;
  reason: FinishReason;
  score: number;
  answered: number;
  total: number;
};

export type BackupSaved = Base & { type: 'backup_saved'; entries: number };

/** Added in v0.5: division posée. */
export type DivisionStarted = Base & {
  type: 'division_started';
  runId: string;
  skill: { id: string; version: number };
  mode: Mode;
  difficulty: Difficulty;
  twoDigitDivisor: boolean;
  /** Complete exercises with every expected step, stored so they never need regenerating. */
  exercises: Division[];
};

/** One try at one step (a box). A step he gets wrong then fixes has several of these. */
export type DivisionStep = Base & {
  type: 'division_step';
  runId: string;
  /** Index in `exercises`. */
  exercise: number;
  /** Index in the exercise's `steps`. */
  step: number;
  kind: StepKind;
  /** For 'bring_down': the dividend column (0 = leftmost) for both `expected` and `answer`. */
  expected: number;
  answer: number;
  correct: boolean;
  /** 1 for the first try at this step. */
  attempt: number;
  /** Hint shown after a wrong answer, null when right. */
  hint: string | null;
  /** Time since the box became active (first try) or since the previous try. */
  ms: number;
};

export type DivisionFinishReason = 'all_done' | 'stopped';

export type DivisionFinished = Base & {
  type: 'division_finished';
  runId: string;
  reason: DivisionFinishReason;
  /** Divisions completed with every step right on the first try. */
  perfect: number;
  /** Divisions completed. */
  done: number;
  total: number;
};

/** Added in v0.6: conjugaison. */
export type ConjugaisonStarted = Base & {
  type: 'conjugaison_started';
  runId: string;
  skill: { id: string; version: number };
  mode: Mode;
  difficulty: Difficulty;
  /** Tense chosen for the session, or 'random' (a random tense per verb). Each exercise has its own `tense`. */
  tense: TenseChoice;
  /** Complete exercises with every accepted answer. */
  exercises: Conjugation[];
};

/** One try at one line (one subject). A line he gets wrong then fixes has several of these. */
export type ConjugaisonAnswered = Base & {
  type: 'conjugaison_answered';
  runId: string;
  /** Index in `exercises`. */
  exercise: number;
  /** Index in the exercise's `lines`. */
  line: number;
  subject: Subject;
  /** Exactly what he typed. */
  answer: string;
  correct: boolean;
  /** 1 for the first try at this line. */
  attempt: number;
  /** Hint shown after a wrong answer, null when right. */
  hint: string | null;
  ms: number;
};

export type ConjugaisonFinished = Base & {
  type: 'conjugaison_finished';
  runId: string;
  reason: DivisionFinishReason;
  /** Verbs done with every line right on the first try. */
  perfect: number;
  done: number;
  total: number;
  /** Added in v0.8: points, 1 per line (subject) right on the first try. */
  score?: number;
  /** Added in v0.8: number of lines in the session (6 per verb), what `score` is out of. */
  lines?: number;
};

export type Entry =
  | ConjugaisonStarted
  | ConjugaisonAnswered
  | ConjugaisonFinished
  | SprintStarted
  | SprintAnswered
  | SprintFinished
  | BackupSaved
  | DivisionStarted
  | DivisionStep
  | DivisionFinished;

type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewEntry = DistOmit<Entry, keyof Base>;

export type Context = Pick<Base, 'tz' | 'appVersion' | 'school'>;

export function stamp(e: NewEntry, now: Date, id: string, ctx: Context): Entry {
  return { id, at: now.toISOString(), ...ctx, school: { ...ctx.school }, ...e } as Entry;
}

export type Run = {
  runId: string;
  startedAt: string;
  mode: Mode;
  difficulty: Difficulty;
  size: number;
  timeLimitSec: number;
  /** Tables the questions came from. A single one = he practised that table on its own. */
  tables: number[];
  answers: SprintAnswered[];
  score: number;
  /** undefined = interrupted (app closed during the run). */
  finish?: SprintFinished;
};

/** All sprint runs, newest first. */
export function summarizeRuns(entries: readonly Entry[]): Run[] {
  const runs = new Map<string, Run>();
  for (const e of entries) {
    if (e.type === 'sprint_started') {
      runs.set(e.runId, {
        runId: e.runId,
        startedAt: e.at,
        mode: e.mode,
        difficulty: e.difficulty ?? 'facile',
        size: e.size,
        timeLimitSec: e.timeLimitSec,
        tables: e.tables,
        answers: [],
        score: 0,
      });
    }
  }
  for (const e of entries) {
    if (e.type === 'sprint_answered') runs.get(e.runId)?.answers.push(e);
    if (e.type === 'sprint_finished') {
      const r = runs.get(e.runId);
      if (r) r.finish = e;
    }
  }
  for (const r of runs.values()) {
    r.answers.sort((x, y) => x.index - y.index);
    r.score = r.finish ? r.finish.score : r.answers.filter((a) => a.correct).length;
  }
  return [...runs.values()].sort((x, y) => y.startedAt.localeCompare(x.startedAt));
}

export type DivisionRun = {
  runId: string;
  startedAt: string;
  mode: Mode;
  difficulty: Difficulty;
  twoDigitDivisor: boolean;
  exercises: Division[];
  /** Every try, per exercise, in order. */
  tries: DivisionStep[][];
  /** Exercises with every step filled in. */
  done: number;
  /** Exercises done with every step right on the first try. */
  perfect: number;
  /** undefined = interrupted (app closed during the run). */
  finish?: DivisionFinished;
};

/** Steps of an exercise that were wrong on the first try. */
export function stepsWithMistakes(tries: readonly DivisionStep[]): Set<number> {
  return new Set(tries.filter((t) => !t.correct).map((t) => t.step));
}

/** All division runs, newest first. */
export function summarizeDivisionRuns(entries: readonly Entry[]): DivisionRun[] {
  const runs = new Map<string, DivisionRun>();
  for (const e of entries) {
    if (e.type === 'division_started') {
      runs.set(e.runId, {
        runId: e.runId,
        startedAt: e.at,
        mode: e.mode,
        difficulty: e.difficulty,
        twoDigitDivisor: e.twoDigitDivisor,
        exercises: e.exercises,
        tries: e.exercises.map(() => []),
        done: 0,
        perfect: 0,
      });
    }
  }
  for (const e of entries) {
    if (e.type === 'division_step') runs.get(e.runId)?.tries[e.exercise]?.push(e);
    if (e.type === 'division_finished') {
      const r = runs.get(e.runId);
      if (r) r.finish = e;
    }
  }
  for (const r of runs.values()) {
    r.tries.forEach((ts, i) => {
      ts.sort((x, y) => x.step - y.step || x.attempt - y.attempt);
      const steps = r.exercises[i]!.steps.length;
      const solved = new Set(ts.filter((t) => t.correct).map((t) => t.step));
      if (solved.size < steps) return;
      r.done++;
      if (stepsWithMistakes(ts).size === 0) r.perfect++;
    });
  }
  return [...runs.values()].sort((x, y) => y.startedAt.localeCompare(x.startedAt));
}

export type ConjugaisonRun = {
  runId: string;
  startedAt: string;
  mode: Mode;
  difficulty: Difficulty;
  exercises: Conjugation[];
  /** Every try, per exercise, in order. */
  tries: ConjugaisonAnswered[][];
  done: number;
  perfect: number;
  /** 1 point per line (subject) right on the first try. */
  score: number;
  /** All lines of the session: what `score` is out of. */
  lines: number;
  /** undefined = interrupted (app closed during the run). */
  finish?: ConjugaisonFinished;
};

/** Points: lines whose first try was right. */
export function conjugaisonPoints(tries: readonly ConjugaisonAnswered[]): number {
  return tries.filter((t) => t.attempt === 1 && t.correct).length;
}

/** All conjugaison runs, newest first. */
export function summarizeConjugaisonRuns(entries: readonly Entry[]): ConjugaisonRun[] {
  const runs = new Map<string, ConjugaisonRun>();
  for (const e of entries) {
    if (e.type === 'conjugaison_started') {
      runs.set(e.runId, {
        runId: e.runId,
        startedAt: e.at,
        mode: e.mode,
        difficulty: e.difficulty,
        exercises: e.exercises,
        tries: e.exercises.map(() => []),
        done: 0,
        perfect: 0,
        score: 0,
        lines: e.exercises.reduce((n, c) => n + c.lines.length, 0),
      });
    }
  }
  for (const e of entries) {
    if (e.type === 'conjugaison_answered') runs.get(e.runId)?.tries[e.exercise]?.push(e);
    if (e.type === 'conjugaison_finished') {
      const r = runs.get(e.runId);
      if (r) r.finish = e;
    }
  }
  for (const r of runs.values()) {
    r.tries.forEach((ts, i) => {
      ts.sort((x, y) => x.line - y.line || x.attempt - y.attempt);
      r.score += conjugaisonPoints(ts);
      const solved = new Set(ts.filter((t) => t.correct).map((t) => t.line));
      if (solved.size < r.exercises[i]!.lines.length) return;
      r.done++;
      if (ts.every((t) => t.correct)) r.perfect++;
    });
  }
  return [...runs.values()].sort((x, y) => y.startedAt.localeCompare(x.startedAt));
}

export function lastBackupAt(entries: readonly Entry[]): string | null {
  let last: string | null = null;
  for (const e of entries) if (e.type === 'backup_saved' && (last === null || e.at > last)) last = e.at;
  return last;
}

/** Backup file format: one JSON entry per line, oldest first. */
export function toJsonl(entries: readonly Entry[]): string {
  return [...entries]
    .sort((x, y) => x.at.localeCompare(y.at))
    .map((e) => JSON.stringify(e))
    .join('\n') + '\n';
}

export function parseJsonl(text: string): Entry[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Entry);
}
