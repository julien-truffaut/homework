// Division posée rules (French "potence" layout). Pure: no DOM, randomness is injected.
//
//   7 4 5 6 | 6
// - 6       |--------
//   -       | 1 2 4 2
//   1 4          ← remainder 1, then the 4 is brought down
// - 1 2
//   ---
//     2 5 ...
//
// Each turn of the loop is one "cycle": quotient digit, product, remainder, then he
// brings the next digit down himself by tapping it in the dividend (not on the last cycle).
import { DIVISION } from './config';
import type { Difficulty, Rng } from './sprint';

export type StepKind = 'quotient' | 'product' | 'remainder' | 'bring_down';

export type Cycle = {
  /** The number being divided in this cycle (e.g. 74, then 14, then 25…). */
  partial: number;
  /** Dividend column (0 = leftmost digit) where `partial`, the product and the remainder end. */
  endCol: number;
  /** Quotient digit. */
  digit: number;
  /** digit × divisor, written under `partial` with a minus sign. */
  product: number;
  /** partial − product. */
  remainder: number;
  /** Next dividend digit, brought down next to the remainder. null on the last cycle. */
  bringDown: number | null;
};

/** `value` is the number to write, except for 'bring_down': the dividend column to tap (0 = leftmost). */
export type Step = { kind: StepKind; cycle: number; value: number };

/** A complete exercise: the question plus the full expected solution, every step included. */
export type Division = {
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: number;
  cycles: Cycle[];
  /** In the order he does them: quotient digit, product, remainder, bring down, for each cycle. */
  steps: Step[];
};

export function solve(dividend: number, divisor: number): Division {
  if (!Number.isInteger(dividend) || !Number.isInteger(divisor) || dividend < 0 || divisor < 1) {
    throw new Error(`bad division ${dividend} / ${divisor}`);
  }
  const digits = String(dividend).split('').map(Number);
  // First partial: take digits until it's at least the divisor.
  let k = 1;
  let partial = digits[0]!;
  while (partial < divisor && k < digits.length) partial = partial * 10 + digits[k++]!;

  const cycles: Cycle[] = [];
  for (let end = k - 1; ; end++) {
    const digit = Math.floor(partial / divisor);
    const product = digit * divisor;
    const remainder = partial - product;
    const bringDown = end + 1 < digits.length ? digits[end + 1]! : null;
    cycles.push({ partial, endCol: end, digit, product, remainder, bringDown });
    if (bringDown === null) break;
    partial = remainder * 10 + bringDown;
  }
  const steps = cycles.flatMap((c, i): Step[] => [
    { kind: 'quotient', cycle: i, value: c.digit },
    { kind: 'product', cycle: i, value: c.product },
    { kind: 'remainder', cycle: i, value: c.remainder },
    ...(c.bringDown === null ? [] : [{ kind: 'bring_down' as const, cycle: i, value: c.endCol + 1 }]),
  ]);
  return {
    dividend,
    divisor,
    quotient: Math.floor(dividend / divisor),
    remainder: dividend % divisor,
    cycles,
    steps,
  };
}

function randInt(rng: Rng, lo: number, hi: number): number {
  return lo + Math.min(hi - lo, Math.floor(rng() * (hi - lo + 1)));
}

export function makeDivision(rng: Rng, difficulty: Difficulty, twoDigitDivisor: boolean): Division {
  const size = twoDigitDivisor ? 'twoDigits' : 'oneDigit';
  const n = DIVISION.dividendDigits[difficulty][size];
  const [dlo, dhi] = DIVISION.divisor[size];
  const divisor = randInt(rng, dlo, dhi);
  // At least 2 cycles, so there is always something brought down.
  const lo = Math.max(10 ** (n - 1), divisor * 10);
  return solve(randInt(rng, lo, 10 ** n - 1), divisor);
}

/** `count` divisions, never the same one twice in a session. */
export function makeDivisions(rng: Rng, count: number, difficulty: Difficulty, twoDigitDivisor: boolean): Division[] {
  const out: Division[] = [];
  const seen = new Set<string>();
  for (let tries = 0; out.length < count; tries++) {
    const d = makeDivision(rng, difficulty, twoDigitDivisor);
    const key = `${d.dividend}/${d.divisor}`;
    if (seen.has(key) && tries < 100) continue;
    seen.add(key);
    out.push(d);
  }
  return out;
}

/** Most digits worth typing in a step's box (the product and remainder are never bigger than the partial). */
export function maxDigits(d: Division, step: Step): number {
  return step.kind === 'quotient' || step.kind === 'bring_down' ? 1 : String(d.cycles[step.cycle]!.partial).length;
}

/** What the step looks like written down: the brought-down digit, or the number itself. */
export function stepText(d: Division, step: Step): string {
  return step.kind === 'bring_down' ? String(d.cycles[step.cycle]!.bringDown) : String(step.value);
}

/** The digit of the dividend at `col` (0 = leftmost). */
export function dividendDigit(d: Division, col: number): string {
  return String(d.dividend)[col] ?? '?';
}

/**
 * Hint after a wrong answer (for 'bring_down', `answer` is the column he tapped). `wrongSoFar` counts this one.
 * First the hint fits the mistake (a nudge); from DIVISION.wrongBeforeAnswer on it gives the answer.
 */
export function hintFor(d: Division, step: Step, answer: number, wrongSoFar: number): string {
  const c = d.cycles[step.cycle]!;
  const giveIt = wrongSoFar >= DIVISION.wrongBeforeAnswer;
  switch (step.kind) {
    case 'quotient': {
      if (giveIt) return `Dans ${c.partial}, ${d.divisor} va ${c.digit} fois : ${c.digit} × ${d.divisor} = ${c.product}.`;
      const p = answer * d.divisor;
      if (p > c.partial) return `Trop grand : ${answer} × ${d.divisor} = ${p}, c'est plus que ${c.partial}.`;
      return `Trop petit : ${answer} × ${d.divisor} = ${p}, il reste ${c.partial - p}. On peut encore mettre ${d.divisor} dedans.`;
    }
    case 'product':
      return giveIt ? `${c.digit} × ${d.divisor} = ${c.product}` : `Calcule ${c.digit} × ${d.divisor}.`;
    case 'remainder':
      return giveIt ? `${c.partial} − ${c.product} = ${c.remainder}` : `Calcule ${c.partial} − ${c.product}.`;
    case 'bring_down':
      if (giveIt) return `Abaisse le ${c.bringDown} : c'est le chiffre juste après ceux déjà utilisés.`;
      return answer < step.value
        ? 'Ce chiffre est déjà utilisé. Prends le suivant.'
        : 'Pas si loin : prends le chiffre juste après ceux déjà utilisés.';
  }
}
