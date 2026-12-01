import { describe, expect, it } from 'vitest';
import { CONJUGAISON } from './config';
import { conjugate, hintFor, isRight, makeConjugations, normalize, TENSES, verbPart, type Tense } from './conjugaison';

function seeded(seed: number): () => number {
  // mulberry32: deterministic so the tests never flake
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** "label display" for the 6 lines, e.g. "j'ai mangé". */
function said(inf: string, t: Tense): string[] {
  return conjugate(inf, t).lines.map((l) => (l.label === "j'" ? `j'${l.display}` : `${l.label} ${l.display}`));
}

describe('conjugate: présent', () => {
  it('regular -er, with elision', () => {
    expect(said('chanter', 'present')).toEqual([
      'je chante', 'tu chantes', 'il / elle chante', 'nous chantons', 'vous chantez', 'ils / elles chantent',
    ]);
    expect(said('aimer', 'present')[0]).toBe("j'aime");
    expect(said('écouter', 'present')[0]).toBe("j'écoute");
  });

  it('-ger and -cer keep their sound with nous', () => {
    expect(conjugate('manger', 'present').lines[3]!.display).toBe('mangeons');
    expect(conjugate('nager', 'present').lines[3]!.display).toBe('nageons');
    expect(conjugate('commencer', 'present').lines[3]!.display).toBe('commençons');
    expect(conjugate('lancer', 'present').lines[4]!.display).toBe('lancez');
  });

  it('2nd group like finir', () => {
    expect(conjugate('choisir', 'present').lines.map((l) => l.display)).toEqual([
      'choisis', 'choisis', 'choisit', 'choisissons', 'choisissez', 'choisissent',
    ]);
  });

  it('irregular verbs', () => {
    expect(conjugate('être', 'present').lines.map((l) => l.display)).toEqual(['suis', 'es', 'est', 'sommes', 'êtes', 'sont']);
    expect(said('avoir', 'present')[0]).toBe("j'ai");
    expect(conjugate('aller', 'present').lines.map((l) => l.display)).toEqual(['vais', 'vas', 'va', 'allons', 'allez', 'vont']);
    expect(conjugate('prendre', 'present').lines[5]!.display).toBe('prennent');
    expect(said('ouvrir', 'present')[0]).toBe("j'ouvre");
    expect(said('écrire', 'present')[3]).toBe('nous écrivons');
    expect(conjugate('recevoir', 'present').lines[5]!.display).toBe('reçoivent');
  });

  it('irregular verbs at the imparfait and passé composé', () => {
    expect(conjugate('boire', 'imparfait').lines[0]!.display).toBe('buvais');
    expect(said('écrire', 'imparfait')[0]).toBe("j'écrivais");
    expect(conjugate('croire', 'imparfait').lines[3]!.display).toBe('croyions');
    expect(conjugate('recevoir', 'imparfait').lines[2]!.display).toBe('recevait');
    expect(conjugate('devoir', 'passe_compose').lines[0]!.display).toBe('ai dû');
    expect(conjugate('ouvrir', 'passe_compose').lines[1]!.display).toBe('as ouvert');
    expect(conjugate('descendre', 'passe_compose').lines[0]!.display).toBe('suis descendu(e)');
    expect(conjugate('sortir', 'passe_compose').aux).toBe('etre');
  });
});

describe('conjugate: imparfait', () => {
  it('stem from nous at the présent', () => {
    expect(conjugate('finir', 'imparfait').lines.map((l) => l.display)).toEqual([
      'finissais', 'finissais', 'finissait', 'finissions', 'finissiez', 'finissaient',
    ]);
    expect(conjugate('faire', 'imparfait').lines[0]!.display).toBe('faisais');
    expect(conjugate('voir', 'imparfait').lines.map((l) => l.display)).toEqual([
      'voyais', 'voyais', 'voyait', 'voyions', 'voyiez', 'voyaient',
    ]);
    expect(conjugate('travailler', 'imparfait').lines[3]!.display).toBe('travaillions');
  });

  it('être starts with ét-', () => {
    expect(said('être', 'imparfait')).toEqual([
      "j'étais", 'tu étais', 'il / elle était', 'nous étions', 'vous étiez', 'ils / elles étaient',
    ]);
  });

  it('-ger keeps the e and -cer the ç only before a', () => {
    expect(conjugate('manger', 'imparfait').lines.map((l) => l.display)).toEqual([
      'mangeais', 'mangeais', 'mangeait', 'mangions', 'mangiez', 'mangeaient',
    ]);
    expect(conjugate('commencer', 'imparfait').lines.map((l) => l.display)).toEqual([
      'commençais', 'commençais', 'commençait', 'commencions', 'commenciez', 'commençaient',
    ]);
  });
});

describe('conjugate: passé composé', () => {
  it('with avoir', () => {
    expect(said('manger', 'passe_compose')).toEqual([
      "j'ai mangé", 'tu as mangé', 'il / elle a mangé', 'nous avons mangé', 'vous avez mangé', 'ils / elles ont mangé',
    ]);
    expect(conjugate('être', 'passe_compose').lines[0]!.display).toBe('ai été');
    expect(conjugate('avoir', 'passe_compose').lines[2]!.display).toBe('a eu');
    expect(conjugate('prendre', 'passe_compose').lines[3]!.display).toBe('avons pris');
    expect(conjugate('finir', 'passe_compose').lines[1]!.display).toBe('as fini');
    expect(conjugate('faire', 'passe_compose').aux).toBe('avoir');
  });

  it('with être, the participle agrees: both forms are right', () => {
    const c = conjugate('aller', 'passe_compose');
    expect(c.aux).toBe('etre');
    expect(said('aller', 'passe_compose')).toEqual([
      'je suis allé(e)', 'tu es allé(e)', 'il / elle est allé(e)', 'nous sommes allé(e)s', 'vous êtes allé(e)s', 'ils / elles sont allé(e)s',
    ]);
    expect(isRight(c.lines[2]!, 'est allée')).toBe(true);
    expect(isRight(c.lines[2]!, 'est allés')).toBe(false);
    expect(isRight(c.lines[3]!, 'sommes allés')).toBe(true);
    expect(isRight(c.lines[3]!, 'sommes allé')).toBe(false);
    expect(conjugate('tomber', 'passe_compose').lines[5]!.accepted).toEqual(['sont tombés', 'sont tombées']);
    expect(conjugate('venir', 'passe_compose').lines[0]!.display).toBe('suis venu(e)');
  });
});

describe('every verb in the config', () => {
  it('Facile is regular (1st and 2nd group), Difficile is irregular', () => {
    for (const inf of CONJUGAISON.verbs.facile) expect([1, 2]).toContain(conjugate(inf, 'present').group);
    for (const inf of CONJUGAISON.verbs.difficile) expect(conjugate(inf, 'present').group).toBe(3);
  });

  it('has no verb twice', () => {
    const all = [...CONJUGAISON.verbs.facile, ...CONJUGAISON.verbs.difficile];
    expect(new Set(all).size).toBe(all.length);
  });

  it('conjugates in every tense', () => {
    for (const level of ['facile', 'difficile'] as const) {
      for (const inf of CONJUGAISON.verbs[level]) {
        for (const t of TENSES) {
          const c = conjugate(inf, t);
          expect(c.lines).toHaveLength(6);
          for (const l of c.lines) expect(l.accepted.length).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('checking an answer', () => {
  const c = conjugate('manger', 'present');
  it('ignores case, extra spaces and the pronoun if he typed it', () => {
    expect(isRight(c.lines[0]!, '  Mange ')).toBe(true);
    expect(isRight(c.lines[0]!, 'je mange')).toBe(true);
    expect(isRight(c.lines[2]!, 'elle mange')).toBe(true);
    expect(verbPart(conjugate('aimer', 'present').lines[0]!, 'j’aime')).toBe('aime');
    expect(normalize('Ai   Mangé')).toBe('ai mangé');
  });

  it('counts accents', () => {
    expect(isRight(conjugate('manger', 'passe_compose').lines[0]!, 'ai mange')).toBe(false);
  });
});

describe('hintFor', () => {
  const at = (inf: string, t: Tense, i: number, a: string, n = 1) => {
    const c = conjugate(inf, t);
    return hintFor(c, c.lines[i]!, a, n);
  };

  it('fits the mistake', () => {
    expect(at('manger', 'passe_compose', 0, 'ai mange')).toMatch(/accents/);
    expect(at('chanter', 'present', 1, 'chante')).toMatch(/-s/);
    expect(at('chanter', 'present', 5, 'chante')).toMatch(/-nt/);
    expect(at('manger', 'present', 3, 'mangons')).toMatch(/-geons/);
    expect(at('chanter', 'imparfait', 3, 'chantais')).toMatch(/-ions/);
    expect(at('faire', 'imparfait', 0, 'fairais')).toMatch(/nous faisons/);
    expect(at('aller', 'passe_compose', 0, 'allé')).toMatch(/deux mots/);
    expect(at('aller', 'passe_compose', 0, 'ai allé')).toMatch(/avec être/);
    expect(at('aller', 'passe_compose', 3, 'sommes allé')).toMatch(/s'accorde/);
    expect(at('prendre', 'passe_compose', 0, 'ai prendu')).toMatch(/participe passé de « prendre »/);
  });

  it('gives the answer after two wrong tries', () => {
    expect(at('aimer', 'present', 0, 'aimes', 2)).toBe("C'est « j'aime ».");
    expect(at('aller', 'passe_compose', 2, 'et allé', 2)).toBe("C'est « il / elle est allé(e) ».");
  });
});

describe('makeConjugations', () => {
  it('picks different verbs from the level, with a chosen tense', () => {
    const cs = makeConjugations(seeded(3), 5, 'difficile', 'imparfait');
    expect(cs).toHaveLength(5);
    expect(new Set(cs.map((c) => c.infinitive)).size).toBe(5);
    for (const c of cs) {
      expect(CONJUGAISON.verbs.difficile).toContain(c.infinitive);
      expect(c.tense).toBe('imparfait');
    }
  });

  it("'random' gives each verb its own tense, and every tense comes up", () => {
    const cs = makeConjugations(seeded(4), 40, 'facile', 'random');
    expect(new Set(cs.map((c) => c.tense)).size).toBe(3);
  });

});
