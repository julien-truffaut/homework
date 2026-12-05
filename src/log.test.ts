import { describe, expect, it } from 'vitest';
import { conjugate } from './conjugaison';
import { solve } from './division';
import { lastBackupAt, parseJsonl, stamp, summarizeConjugaisonRuns, summarizeDivisionRuns, summarizeRuns, toJsonl, type Entry, type NewEntry } from './log';

const ctx = { tz: 'Europe/Vienna', appVersion: 'test', school: { year: '2026-27', class: 'CM1' } };
let n = 0;
function at(minute: number, e: NewEntry): Entry {
  return stamp(e, new Date(Date.UTC(2026, 10, 15, 9, minute)), `id-${n++}`, ctx);
}

function run(runId: string, minute: number, mode: 'essai' | 'reel', answers: (number | null)[], finished = true): Entry[] {
  const questions = answers.map(() => ({ a: 3, b: 4, level: 'moyen' as const }));
  const out: Entry[] = [
    at(minute, {
      type: 'sprint_started',
      runId,
      skill: { id: 'mult-sprint', version: 1 },
      mode,
      size: answers.length,
      timeLimitSec: 60,
      tables: [3],
      questions,
    }),
  ];
  answers.forEach((answer, index) =>
    out.push(
      at(minute, {
        type: 'sprint_answered',
        runId,
        index,
        question: questions[index]!,
        answer,
        correct: answer === 12,
        ms: 1500,
      }),
    ),
  );
  const score = answers.filter((a) => a === 12).length;
  if (finished)
    out.push(at(minute, { type: 'sprint_finished', runId, reason: 'time', score, answered: answers.length, total: answers.length }));
  return out;
}

describe('stamp', () => {
  it('adds id, time, zone, app version and school context to every entry', () => {
    const e = at(0, { type: 'backup_saved', entries: 3 });
    expect(e).toMatchObject({ at: '2026-11-15T09:00:00.000Z', tz: 'Europe/Vienna', appVersion: 'test', school: { class: 'CM1' } });
    expect(e.id).toMatch(/^id-/);
  });
});

describe('summarizeRuns', () => {
  it('rebuilds each run with its answers and score, newest first', () => {
    const entries = [...run('r1', 1, 'reel', [12, 11, null]), ...run('r2', 5, 'essai', [12, 12])];
    const runs = summarizeRuns(entries);
    expect(runs.map((r) => r.runId)).toEqual(['r2', 'r1']);
    expect(runs[1]).toMatchObject({ mode: 'reel', score: 1, size: 3 });
    expect(runs[1]!.answers.map((a) => a.answer)).toEqual([12, 11, null]);
    expect(runs[0]).toMatchObject({ mode: 'essai', score: 2 });
  });

  it("treats runs recorded before the difficulty switch as 'facile'", () => {
    const [r] = summarizeRuns(run('r1', 1, 'reel', [12]));
    expect(r!.difficulty).toBe('facile');
  });

  it('keeps an interrupted run (no finish entry) and scores what was answered', () => {
    const [r] = summarizeRuns(run('r1', 1, 'reel', [12, 12, 5], false));
    expect(r!.finish).toBeUndefined();
    expect(r!.score).toBe(2);
  });

  it('puts answers back in question order even if stored out of order', () => {
    const entries = run('r1', 1, 'reel', [12, 5, null]);
    const [r] = summarizeRuns([entries[0]!, entries[3]!, entries[1]!, entries[2]!]);
    expect(r!.answers.map((a) => a.index)).toEqual([0, 1, 2]);
  });
});

describe('lastBackupAt', () => {
  it('is null before any backup, then the latest one', () => {
    expect(lastBackupAt(run('r1', 1, 'reel', [12]))).toBeNull();
    const entries = [at(10, { type: 'backup_saved', entries: 1 }), at(30, { type: 'backup_saved', entries: 2 })];
    expect(lastBackupAt(entries)).toBe('2026-11-15T09:30:00.000Z');
  });
});

describe('backup file', () => {
  it('is one JSON entry per line and reads back identically', () => {
    const entries = [...run('r1', 1, 'reel', [12, null]), at(2, { type: 'backup_saved', entries: 4 })];
    const text = toJsonl(entries);
    expect(text.trim().split('\n')).toHaveLength(entries.length);
    expect(parseJsonl(text)).toEqual(entries);
  });
});

describe('summarizeDivisionRuns', () => {
  const ex = [solve(7456, 6), solve(845, 5)];
  function step(exercise: number, step: number, answer: number, attempt = 1): Entry {
    const s = ex[exercise]!.steps[step]!;
    return at(30, {
      type: 'division_step',
      runId: 'd1',
      exercise,
      step,
      kind: s.kind,
      expected: s.value,
      answer,
      correct: answer === s.value,
      attempt,
      hint: answer === s.value ? null : 'hint',
      ms: 1000,
    });
  }
  const start = at(30, {
    type: 'division_started',
    runId: 'd1',
    skill: { id: 'division-posee', version: 1 },
    mode: 'reel',
    difficulty: 'difficile',
    twoDigitDivisor: false,
    exercises: ex,
  });

  it('counts a division as perfect only if every step was right the first time', () => {
    const tries: Entry[] = [];
    ex[0]!.steps.forEach((s, i) => tries.push(step(0, i, s.value)));
    ex[1]!.steps.forEach((s, i) => {
      if (i === 1) tries.push(step(1, i, s.value + 1));
      tries.push(step(1, i, s.value, i === 1 ? 2 : 1));
    });
    const [r] = summarizeDivisionRuns([start, ...tries]);
    expect(r!.done).toBe(2);
    expect(r!.perfect).toBe(1);
    expect(r!.tries[1]).toHaveLength(ex[1]!.steps.length + 1);
    expect(r!.finish).toBeUndefined();
  });

  it('does not count an unfinished division as done', () => {
    const [r] = summarizeDivisionRuns([start, step(0, 0, 1), step(0, 1, 6)]);
    expect(r!.done).toBe(0);
  });

  it('ignores division entries in sprint summaries and vice versa', () => {
    expect(summarizeRuns([start])).toEqual([]);
    expect(summarizeDivisionRuns(run('r1', 0, 'reel', [12]))).toEqual([]);
  });
});

describe('summarizeConjugaisonRuns', () => {
  const ex = [conjugate('chanter', 'present'), conjugate('aller', 'passe_compose')];
  const start = at(40, {
    type: 'conjugaison_started',
    runId: 'c1',
    skill: { id: 'conjugaison', version: 1 },
    mode: 'essai',
    difficulty: 'facile',
    tense: 'present',
    exercises: ex,
  });
  function answer(exercise: number, line: number, text: string, attempt = 1): Entry {
    const l = ex[exercise]!.lines[line]!;
    const correct = l.accepted.includes(text);
    return at(40, {
      type: 'conjugaison_answered',
      runId: 'c1',
      exercise,
      line,
      subject: l.subject,
      answer: text,
      correct,
      attempt,
      hint: correct ? null : 'hint',
      ms: 2000,
    });
  }

  it('counts a verb as perfect only if every line was right the first time', () => {
    const tries: Entry[] = [];
    ex[0]!.lines.forEach((l, i) => tries.push(answer(0, i, l.accepted[0]!)));
    tries.push(answer(1, 0, 'ai allé'));
    ex[1]!.lines.forEach((l, i) => tries.push(answer(1, i, l.accepted[1]!, i === 0 ? 2 : 1)));
    const [r] = summarizeConjugaisonRuns([start, ...tries]);
    expect(r!.done).toBe(2);
    expect(r!.perfect).toBe(1);
    expect(r!.tries[1]![0]!.answer).toBe('ai allé');
    expect(r!.score).toBe(11); // 12 lines, one wrong on the first try
    expect(r!.lines).toBe(12);
  });

  it('does not count an unfinished verb as done', () => {
    const [r] = summarizeConjugaisonRuns([start, answer(0, 0, 'chante')]);
    expect(r!.done).toBe(0);
    expect(r!.score).toBe(1);
    expect(r!.lines).toBe(12);
  });
});
