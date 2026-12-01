// Draws a division posée as HTML (the potence). No state, no events: main.ts wires it.
import type { Division, StepKind } from './division';

export type BoxView = {
  /** Text in the box (his answer or the expected value). '' = empty. */
  text: string;
  /** Extra CSS classes: 'cur' active, 'retry' after a wrong try, 'bad' had a mistake, 'drop' just brought down. */
  cls?: string;
};

export type PotenceOptions = {
  /** Dividend digits can be tapped (bring-down step). */
  tappable?: boolean;
  /** Dividend column to point at (hint for the bring-down step). */
  pointCol?: number;
};

type Cell = { t: string; cls: string[]; col?: number; style?: string };

/**
 * `boxes[i]` is what to show for step i; steps with no entry (undefined) are not reached yet.
 */
export function potenceHtml(d: Division, boxes: readonly (BoxView | undefined)[], opts: PotenceOptions = {}): string {
  const digits = String(d.dividend);
  const cols = digits.length + 1; // one extra on the left for the minus sign
  const blankRow = (): Cell[] => Array.from({ length: cols }, () => ({ t: '', cls: [] }));
  const rows: Cell[][] = [];
  const box = (cycle: number, kind: StepKind): BoxView | undefined => {
    const i = d.steps.findIndex((s) => s.cycle === cycle && s.kind === kind);
    return i < 0 ? undefined : boxes[i];
  };
  const classes = (b: BoxView) => (b.cls ? b.cls.split(' ').filter(Boolean) : []);

  const top = blankRow();
  [...digits].forEach((ch, i) => {
    const cls = ['given'];
    if (opts.tappable) cls.push('tap');
    if (opts.pointCol === i) cls.push('point');
    top[i + 1] = { t: ch, cls, col: i };
  });
  rows.push(top);

  /** Writes `b` right-aligned so it ends at dividend column `endCol`. Returns its first grid column. */
  const put = (row: Cell[], endCol: number, b: BoxView): number => {
    const text = b.text === '' && classes(b).includes('cur') ? ' ' : b.text;
    for (let k = 0; k < text.length; k++) {
      const c = endCol - (text.length - 1) + k + 1;
      if (c >= 0 && c < cols) row[c] = { t: text[k]!, cls: ['mine', ...classes(b)] };
    }
    return endCol - text.length + 2;
  };

  d.cycles.forEach((c, i) => {
    const product = box(i, 'product');
    if (!product) return;
    const prow = blankRow();
    const first = put(prow, c.endCol, product);
    if (first - 1 >= 0) prow[first - 1] = { t: '−', cls: ['sign'] };
    const width = String(c.partial).length;
    for (let k = c.endCol - width + 2; k <= c.endCol + 1; k++) prow[k]!.cls.push('line');
    rows.push(prow);

    const remainder = box(i, 'remainder');
    if (!remainder) return;
    const rrow = blankRow();
    put(rrow, c.endCol, remainder);
    const down = box(i, 'bring_down');
    if (down && down.text !== '' && c.bringDown !== null) {
      // --rows: how far it slides from the dividend row when it has just been brought down
      rrow[c.endCol + 2] = { t: down.text, cls: ['down', ...classes(down)], style: `--rows:${rows.length}` };
    }
    rows.push(rrow);
  });

  const cell = (x: Cell) =>
    `<span class="cell ${x.cls.join(' ')}"${x.col !== undefined ? ` data-col="${x.col}"` : ''}${x.style ? ` style="${x.style}"` : ''}>${x.t === ' ' ? '&nbsp;' : x.t}</span>`;
  const left = rows.map((r) => `<div class="drow">${r.map(cell).join('')}</div>`).join('');

  const divisor = [...String(d.divisor)].map((t) => cell({ t, cls: ['given'] })).join('');
  const quotient = d.cycles
    .map((_, i) => {
      const b = box(i, 'quotient');
      if (!b) return cell({ t: '', cls: [] });
      return cell({ t: b.text === '' ? ' ' : b.text, cls: ['mine', ...classes(b)] });
    })
    .join('');

  return `<div class="potence" style="--cols:${cols}">
    <div class="dleft">${left}</div>
    <div class="dright">
      <div class="drow divisor">${divisor}</div>
      <div class="drow quotient">${quotient}</div>
    </div>
  </div>`;
}
