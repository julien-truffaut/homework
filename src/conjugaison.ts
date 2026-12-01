// Conjugaison rules: présent, imparfait, passé composé. Pure: no DOM, randomness is injected.
// Regular verbs follow rules; irregular verbs have hand-written tables (checked in the tests).
import { CONJUGAISON } from './config';
import type { Difficulty, Rng } from './sprint';

export type Tense = 'present' | 'imparfait' | 'passe_compose';
export const TENSES: readonly Tense[] = ['present', 'imparfait', 'passe_compose'];

export type Subject = 'je' | 'tu' | 'il' | 'nous' | 'vous' | 'ils';
export const SUBJECTS: readonly Subject[] = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];

/** 1 = -er, 2 = -ir like finir (nous finissons), 3 = the rest. */
export type Group = 1 | 2 | 3;
export type Aux = 'avoir' | 'etre';

type Verb = {
  infinitive: string;
  group: Group;
  /** je, tu, il, nous, vous, ils */
  present: readonly [string, string, string, string, string, string];
  participle: string;
  aux: Aux;
};

/** Present tense forms of the irregular verbs we use. */
const IRREGULAR: Record<string, Omit<Verb, 'infinitive' | 'group'>> = {
  être: { present: ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'], participle: 'été', aux: 'avoir' },
  avoir: { present: ['ai', 'as', 'a', 'avons', 'avez', 'ont'], participle: 'eu', aux: 'avoir' },
  aller: { present: ['vais', 'vas', 'va', 'allons', 'allez', 'vont'], participle: 'allé', aux: 'etre' },
  faire: { present: ['fais', 'fais', 'fait', 'faisons', 'faites', 'font'], participle: 'fait', aux: 'avoir' },
  dire: { present: ['dis', 'dis', 'dit', 'disons', 'dites', 'disent'], participle: 'dit', aux: 'avoir' },
  venir: { present: ['viens', 'viens', 'vient', 'venons', 'venez', 'viennent'], participle: 'venu', aux: 'etre' },
  pouvoir: { present: ['peux', 'peux', 'peut', 'pouvons', 'pouvez', 'peuvent'], participle: 'pu', aux: 'avoir' },
  voir: { present: ['vois', 'vois', 'voit', 'voyons', 'voyez', 'voient'], participle: 'vu', aux: 'avoir' },
  vouloir: { present: ['veux', 'veux', 'veut', 'voulons', 'voulez', 'veulent'], participle: 'voulu', aux: 'avoir' },
  prendre: { present: ['prends', 'prends', 'prend', 'prenons', 'prenez', 'prennent'], participle: 'pris', aux: 'avoir' },
  partir: { present: ['pars', 'pars', 'part', 'partons', 'partez', 'partent'], participle: 'parti', aux: 'etre' },
  mettre: { present: ['mets', 'mets', 'met', 'mettons', 'mettez', 'mettent'], participle: 'mis', aux: 'avoir' },
  lire: { present: ['lis', 'lis', 'lit', 'lisons', 'lisez', 'lisent'], participle: 'lu', aux: 'avoir' },
  écrire: { present: ['écris', 'écris', 'écrit', 'écrivons', 'écrivez', 'écrivent'], participle: 'écrit', aux: 'avoir' },
  savoir: { present: ['sais', 'sais', 'sait', 'savons', 'savez', 'savent'], participle: 'su', aux: 'avoir' },
  devoir: { present: ['dois', 'dois', 'doit', 'devons', 'devez', 'doivent'], participle: 'dû', aux: 'avoir' },
  courir: { present: ['cours', 'cours', 'court', 'courons', 'courez', 'courent'], participle: 'couru', aux: 'avoir' },
  sortir: { present: ['sors', 'sors', 'sort', 'sortons', 'sortez', 'sortent'], participle: 'sorti', aux: 'etre' },
  dormir: { present: ['dors', 'dors', 'dort', 'dormons', 'dormez', 'dorment'], participle: 'dormi', aux: 'avoir' },
  boire: { present: ['bois', 'bois', 'boit', 'buvons', 'buvez', 'boivent'], participle: 'bu', aux: 'avoir' },
  comprendre: { present: ['comprends', 'comprends', 'comprend', 'comprenons', 'comprenez', 'comprennent'], participle: 'compris', aux: 'avoir' },
  apprendre: { present: ['apprends', 'apprends', 'apprend', 'apprenons', 'apprenez', 'apprennent'], participle: 'appris', aux: 'avoir' },
  descendre: { present: ['descends', 'descends', 'descend', 'descendons', 'descendez', 'descendent'], participle: 'descendu', aux: 'etre' },
  entendre: { present: ['entends', 'entends', 'entend', 'entendons', 'entendez', 'entendent'], participle: 'entendu', aux: 'avoir' },
  attendre: { present: ['attends', 'attends', 'attend', 'attendons', 'attendez', 'attendent'], participle: 'attendu', aux: 'avoir' },
  répondre: { present: ['réponds', 'réponds', 'répond', 'répondons', 'répondez', 'répondent'], participle: 'répondu', aux: 'avoir' },
  tenir: { present: ['tiens', 'tiens', 'tient', 'tenons', 'tenez', 'tiennent'], participle: 'tenu', aux: 'avoir' },
  devenir: { present: ['deviens', 'deviens', 'devient', 'devenons', 'devenez', 'deviennent'], participle: 'devenu', aux: 'etre' },
  revenir: { present: ['reviens', 'reviens', 'revient', 'revenons', 'revenez', 'reviennent'], participle: 'revenu', aux: 'etre' },
  ouvrir: { present: ['ouvre', 'ouvres', 'ouvre', 'ouvrons', 'ouvrez', 'ouvrent'], participle: 'ouvert', aux: 'avoir' },
  offrir: { present: ['offre', 'offres', 'offre', 'offrons', 'offrez', 'offrent'], participle: 'offert', aux: 'avoir' },
  recevoir: { present: ['reçois', 'reçois', 'reçoit', 'recevons', 'recevez', 'reçoivent'], participle: 'reçu', aux: 'avoir' },
  croire: { present: ['crois', 'crois', 'croit', 'croyons', 'croyez', 'croient'], participle: 'cru', aux: 'avoir' },
};

/** Regular verbs conjugated with être in the passé composé. */
const ETRE_VERBS = new Set(['arriver', 'tomber', 'rester', 'entrer', 'rentrer', 'monter']);
/** -ir verbs of the 2nd group (finir) we use. */
const SECOND_GROUP = new Set([
  'finir', 'choisir', 'grandir', 'réussir', 'remplir', 'obéir', 'réfléchir', 'rougir',
  'applaudir', 'punir', 'salir', 'nourrir', 'bâtir',
]);

const AUX_PRESENT: Record<Aux, readonly string[]> = {
  avoir: ['ai', 'as', 'a', 'avons', 'avez', 'ont'],
  etre: ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'],
};
const IMPARFAIT_ENDINGS = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'] as const;

export function verb(infinitive: string): Verb {
  const irr = IRREGULAR[infinitive];
  if (irr) return { infinitive, group: 3, ...irr };
  if (SECOND_GROUP.has(infinitive)) {
    const s = infinitive.slice(0, -2);
    return {
      infinitive,
      group: 2,
      present: [`${s}is`, `${s}is`, `${s}it`, `${s}issons`, `${s}issez`, `${s}issent`],
      participle: `${s}i`,
      aux: 'avoir',
    };
  }
  if (infinitive.endsWith('er')) {
    const s = infinitive.slice(0, -2);
    // manger → nous mangeons, commencer → nous commençons
    const nous = s.endsWith('g') ? `${s}eons` : s.endsWith('c') ? `${s.slice(0, -1)}çons` : `${s}ons`;
    return {
      infinitive,
      group: 1,
      present: [`${s}e`, `${s}es`, `${s}e`, nous, `${s}ez`, `${s}ent`],
      participle: `${s}é`,
      aux: ETRE_VERBS.has(infinitive) ? 'etre' : 'avoir',
    };
  }
  throw new Error(`unknown verb ${infinitive}`);
}

/** Imparfait stem: the "nous" present form without -ons (être: ét-). */
function imparfaitStem(v: Verb): string {
  return v.infinitive === 'être' ? 'ét' : v.present[3].slice(0, -3);
}

function imparfait(v: Verb, i: number): string {
  const ending = IMPARFAIT_ENDINGS[i]!;
  let stem = imparfaitStem(v);
  // nous mangions (not mangeions), nous commencions (not commençions)
  if (ending.startsWith('i')) stem = stem.replace(/ge$/, 'g').replace(/ç$/, 'c');
  return stem + ending;
}

export type Line = {
  subject: Subject;
  /** What is shown before the box: "je", "j'", "il / elle"… */
  label: string;
  /** What he must write (after the pronoun). Several when the participle agrees (allé / allée). */
  accepted: string[];
  /** The answer as shown to him, e.g. "suis allé(e)". */
  display: string;
};

/** A complete exercise: the question plus every expected answer. */
export type Conjugation = {
  infinitive: string;
  group: Group;
  tense: Tense;
  /** Passé composé only. */
  aux?: Aux;
  lines: Line[];
};

const LABEL: Record<Subject, string> = {
  je: 'je',
  tu: 'tu',
  il: 'il / elle',
  nous: 'nous',
  vous: 'vous',
  ils: 'ils / elles',
};

function startsWithVowel(s: string): boolean {
  return /^[aeiouyhâàéèêîïôû]/.test(s);
}

/** Participle with être: agrees with the subject. */
function agreed(p: string, subject: Subject): { accepted: string[]; display: string } {
  switch (subject) {
    case 'je':
    case 'tu':
    case 'il':
      return { accepted: [p, `${p}e`], display: `${p}(e)` };
    case 'nous':
    case 'ils':
      return { accepted: [`${p}s`, `${p}es`], display: `${p}(e)s` };
    case 'vous': // plural, or one person being polite
      return { accepted: [`${p}s`, `${p}es`, p, `${p}e`], display: `${p}(e)s` };
  }
}

export function conjugate(infinitive: string, tense: Tense): Conjugation {
  const v = verb(infinitive);
  const lines = SUBJECTS.map((subject, i): Line => {
    let accepted: string[];
    let display: string;
    if (tense === 'present') {
      accepted = [v.present[i]!];
      display = accepted[0]!;
    } else if (tense === 'imparfait') {
      accepted = [imparfait(v, i)];
      display = accepted[0]!;
    } else {
      const aux = AUX_PRESENT[v.aux][i]!;
      if (v.aux === 'etre') {
        const a = agreed(v.participle, subject);
        accepted = a.accepted.map((p) => `${aux} ${p}`);
        display = `${aux} ${a.display}`;
      } else {
        accepted = [`${aux} ${v.participle}`];
        display = accepted[0]!;
      }
    }
    const label = subject === 'je' && startsWithVowel(display) ? "j'" : LABEL[subject];
    return { subject, label, accepted, display };
  });
  return {
    infinitive,
    group: v.group,
    tense,
    ...(tense === 'passe_compose' ? { aux: v.aux } : {}),
    lines,
  };
}

/** A tense, or 'random': a random tense for each verb. */
export type TenseChoice = Tense | 'random';

/**
 * `count` exercises, each with a random verb (never twice in a session),
 * in the chosen tense, or a random tense per verb.
 */
export function makeConjugations(rng: Rng, count: number, difficulty: Difficulty, tense: TenseChoice): Conjugation[] {
  const pool = [...CONJUGAISON.verbs[difficulty]];
  const out: Conjugation[] = [];
  while (out.length < count) {
    if (pool.length === 0) pool.push(...CONJUGAISON.verbs[difficulty]);
    const i = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    const [inf] = pool.splice(i, 1);
    const t = tense === 'random' ? TENSES[Math.min(TENSES.length - 1, Math.floor(rng() * TENSES.length))]! : tense;
    out.push(conjugate(inf!, t));
  }
  return out;
}

/** Same writing for comparison: lower case, single spaces, straight apostrophe. Accents are kept. */
export function normalize(s: string): string {
  return s.normalize('NFC').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
}

function withoutAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
}

/** What he wrote, without the pronoun if he typed it too ("je mange" → "mange"). */
export function verbPart(line: Line, answer: string): string {
  const a = normalize(answer);
  const pronouns: Record<Subject, string[]> = {
    je: ["j'", 'je '],
    tu: ['tu '],
    il: ['il ', 'elle ', 'il/elle ', 'il / elle '],
    nous: ['nous '],
    vous: ['vous '],
    ils: ['ils ', 'elles ', 'ils/elles ', 'ils / elles '],
  };
  for (const p of pronouns[line.subject]) if (a.startsWith(p)) return a.slice(p.length).trim();
  return a;
}

export function isRight(line: Line, answer: string): boolean {
  return line.accepted.includes(verbPart(line, answer));
}

const TENSE_NAME: Record<Tense, string> = { present: 'présent', imparfait: 'imparfait', passe_compose: 'passé composé' };
export function tenseName(t: Tense): string {
  return TENSE_NAME[t];
}

/**
 * Hint after a wrong answer. `wrongSoFar` counts this one.
 * First a nudge that fits the mistake; from CONJUGAISON.wrongBeforeAnswer on it gives the answer.
 */
export function hintFor(c: Conjugation, line: Line, answer: string, wrongSoFar: number): string {
  const who = line.label.replace(' / ', '/');
  if (wrongSoFar >= CONJUGAISON.wrongBeforeAnswer) return `C'est « ${line.label === "j'" ? "j'" : `${line.label} `}${line.display} ».`;
  const a = verbPart(line, answer);
  if (line.accepted.some((x) => withoutAccents(x) === withoutAccents(a))) return 'Presque ! Regarde bien les accents.';

  if (c.tense === 'passe_compose') {
    const words = a.split(' ');
    const auxWord = line.accepted[0]!.split(' ')[0]!;
    const auxName = c.aux === 'etre' ? 'être' : 'avoir';
    if (words.length < 2) return "Au passé composé, il faut deux mots : l'auxiliaire (avoir ou être) et le participe passé.";
    if (words[0] !== auxWord) {
      const other = c.aux === 'etre' ? AUX_PRESENT.avoir : AUX_PRESENT.etre;
      if (other.includes(words[0]!)) return `« ${c.infinitive} » se conjugue avec ${auxName} au passé composé.`;
      return `Vérifie l'auxiliaire : ${auxName} au présent, avec « ${who} ».`;
    }
    const p = verb(c.infinitive).participle;
    if (c.aux === 'etre' && words[1]!.startsWith(p)) return 'Avec être, le participe passé s\'accorde avec le sujet.';
    return `Vérifie le participe passé de « ${c.infinitive} ».`;
  }

  if (c.tense === 'imparfait') {
    const i = SUBJECTS.indexOf(line.subject);
    const ending = IMPARFAIT_ENDINGS[i]!;
    if (!a.endsWith(ending)) return `À l'imparfait, avec « ${who} », la terminaison est -${ending}.`;
    const v = verb(c.infinitive);
    if (v.infinitive === 'être') return "À l'imparfait, « être » commence par ét-.";
    return `Pars de « nous ${v.present[3]} » au présent, et enlève -ons.`;
  }

  // présent
  const expected = line.accepted[0]!;
  const group = c.group;
  switch (line.subject) {
    case 'tu':
      if (!/[sx]$/.test(a)) return 'Avec « tu », le verbe finit par -s (ou -x).';
      break;
    case 'ils':
      if (!a.endsWith('nt')) return 'Avec « ils / elles », le verbe finit par -nt.';
      break;
    case 'nous':
      if (expected.endsWith('ons') && !a.endsWith('ons')) return 'Avec « nous », le verbe finit par -ons.';
      if (expected.endsWith('geons')) return 'Pour garder le son « je » devant -ons, on écrit -geons.';
      if (expected.endsWith('çons')) return 'Pour garder le son « s » devant -ons, on écrit -çons.';
      break;
    case 'vous':
      if (expected.endsWith('ez') && !a.endsWith('ez')) return 'Avec « vous », le verbe finit par -ez.';
      break;
    case 'je':
    case 'il':
      if (group === 1 && !a.endsWith('e')) return `Pour un verbe en -er, avec « ${who} », la terminaison est -e.`;
      if (group === 2) return `Comme « finir » : je finis, il finit.`;
      break;
  }
  if (group === 3) return `« ${c.infinitive} » est un verbe irrégulier : réfléchis bien.`;
  return 'Regarde bien le verbe et sa terminaison.';
}
