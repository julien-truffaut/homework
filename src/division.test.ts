import { describe, expect, it } from 'vitest';
import { DIVISION } from './config';
import { hintFor, makeDivision, makeDivisions, maxDigits, solve, stepText } from './division';

function seeded(seed: number): () => number {
  // mulberry32: deterministic so the tests never flake
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('solve', () => {
  it('lays out 7456 ÷ 6 cycle by cycle', () => {
    const d = solve(7456, 6);
    expect(d.quotient).toBe(1242);
    expect(d.remainder).toBe(4);
    expect(d.cycles).toEqual([
      { partial: 7, endCol: 0, digit: 1, product: 6, remainder: 1, bringDown: 4 },
      { partial: 14, endCol: 1, digit: 2, product: 12, remainder: 2, bringDown: 5 },
      { partial: 25, endCol: 2, digit: 4, product: 24, remainder: 1, bringDown: 6 },
      { partial: 16, endCol: 3, digit: 2, product: 12, remainder: 4, bringDown: null },
    ]);
  });

  it('starts with as many digits as needed and keeps zeros in the quotient (Wikipedia: 85312 ÷ 37)', () => {
    const d = solve(85312, 37);
    expect(d.cycles.map((c) => c.partial)).toEqual([85, 113, 21, 212]);
    expect(d.cycles.map((c) => c.digit).join('')).toBe('2305');
    expect(d.cycles[0]!.endCol).toBe(1);
    expect(d.cycles[2]!.product).toBe(0);
    expect(d.remainder).toBe(27);
  });

  it('has quotient, product, remainder, bring down per cycle, no bring down at the end', () => {
    const d = solve(7456, 6);
    expect(d.steps).toHaveLength(4 * 3 + 3);
    expect(d.steps.slice(0, 5)).toEqual([
      { kind: 'quotient', cycle: 0, value: 1 },
      { kind: 'product', cycle: 0, value: 6 },
      { kind: 'remainder', cycle: 0, value: 1 },
      { kind: 'bring_down', cycle: 0, value: 1 }, // the 4, column 1
      { kind: 'quotient', cycle: 1, value: 2 },
    ]);
    expect(d.steps[d.steps.length - 1]!.kind).toBe('remainder');
    expect(stepText(d, d.steps[3]!)).toBe('4');
  });

  it('brings down the digit right after the first partial (85312 ÷ 37: the 3, column 2)', () => {
    const d = solve(85312, 37);
    expect(d.steps.filter((s) => s.kind === 'bring_down').map((s) => s.value)).toEqual([2, 3, 4]);
  });

  it('always agrees with plain arithmetic', () => {
    for (let n = 10; n < 3000; n += 7) {
      for (const div of [2, 3, 7, 9, 11, 37, 99]) {
        const d = solve(n, div);
        expect(d.cycles.map((c) => c.digit).join('').replace(/^0+(?=.)/, '')).toBe(String(Math.floor(n / div)));
        expect(d.cycles[d.cycles.length - 1]!.remainder).toBe(n % div);
        for (const c of d.cycles) {
          expect(c.remainder).toBeGreaterThanOrEqual(0);
          expect(c.remainder).toBeLessThan(div);
        }
      }
    }
  });
});

describe('makeDivision', () => {
  it('follows the config: dividend digits by level, divisor range by option', () => {
    const rng = seeded(1);
    for (let i = 0; i < 300; i++) {
      for (const level of ['facile', 'difficile'] as const) {
        for (const two of [false, true]) {
          const d = makeDivision(rng, level, two);
          const [lo, hi] = two ? DIVISION.divisor.twoDigits : DIVISION.divisor.oneDigit;
          expect(d.divisor).toBeGreaterThanOrEqual(lo);
          expect(d.divisor).toBeLessThanOrEqual(hi);
          expect(String(d.dividend)).toHaveLength(DIVISION.dividendDigits[level][two ? 'twoDigits' : 'oneDigit']);
          expect(d.cycles.length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('never repeats a division in a session', () => {
    const ds = makeDivisions(seeded(2), 5, 'facile', false);
    expect(ds).toHaveLength(5);
    expect(new Set(ds.map((d) => `${d.dividend}/${d.divisor}`)).size).toBe(5);
  });
});

describe('maxDigits', () => {
  it('is 1 for a quotient digit, the size of the partial otherwise', () => {
    const d = solve(7456, 6);
    expect(maxDigits(d, d.steps[0]!)).toBe(1);
    expect(maxDigits(d, d.steps[5]!)).toBe(2); // product under 14
  });
});

describe('hintFor', () => {
  const d = solve(7456, 6); // cycle 1: 14 ÷ 6 → 2, 12, 2
  const q = d.steps[4]!;

  it('says when the quotient digit is too big or too small', () => {
    expect(hintFor(d, q, 3, 1)).toMatch(/Trop grand : 3 × 6 = 18/);
    expect(hintFor(d, q, 1, 1)).toMatch(/Trop petit : 1 × 6 = 6, il reste 8/);
  });

  it('nudges first, then gives the answer', () => {
    expect(hintFor(d, d.steps[5]!, 14, 1)).toBe('Calcule 2 × 6.');
    expect(hintFor(d, d.steps[5]!, 14, 2)).toBe('2 × 6 = 12');
    expect(hintFor(d, d.steps[6]!, 3, 1)).toBe('Calcule 14 − 12.');
    expect(hintFor(d, q, 3, 2)).toMatch(/6 va 2 fois/);
  });

  it('says whether the tapped digit is already used or too far, then which one', () => {
    const down = d.steps[7]!; // bring down the 5, column 2
    expect(down.kind).toBe('bring_down');
    expect(hintFor(d, down, 1, 1)).toMatch(/déjà utilisé/);
    expect(hintFor(d, down, 3, 1)).toMatch(/Pas si loin/);
    expect(hintFor(d, down, 3, 2)).toMatch(/Abaisse le 5/);
  });
});
