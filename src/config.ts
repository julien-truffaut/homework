// The dials. Most tweaks are a one-line change here.

export const APP_VERSION: string = __APP_VERSION__;

/** Recorded on every history entry. Update at the start of each school year. */
export const SCHOOL = { year: '2026-27', class: 'CM1' } as const;

export const SPRINT = {
  /** Permanent skill ID: never reuse. Bump the version if the exercise changes meaning. */
  skillId: 'mult-sprint',
  skillVersion: 1,
  sizes: [25, 50, 100] as const,
  /** Same pace as the school sheet: 100 questions in 4 minutes. */
  secondsPerQuestion: 2.4,
  baseTables: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  extraTable: 12,
  /** Tables he can pick to practise on their own ("que la table de 7"). 12 is offered when "table de 12" is ticked. */
  focusTables: [2, 3, 4, 5, 6, 7, 8, 9],
  /** The other factor goes from 0 to this. */
  maxFactor: 10,
  maxAnswerDigits: 3,
  /** A fact is "très facile" if either factor is one of these. */
  veryEasyFactors: [0, 10],
  /** Otherwise "facile" if either factor is one of these. */
  easyFactors: [1, 2, 5],
  /** "difficile" if both factors are among these (or one of them is 12 and it isn't easier). */
  hardFactors: [6, 7, 8, 9],
  /** Share of questions per level, for each position of the Facile / Difficile switch. */
  mix: {
    facile: { tres_facile: 0.1, facile: 0.55, moyen: 0.2, difficile: 0.15 },
    difficile: { tres_facile: 0.05, facile: 0.15, moyen: 0.3, difficile: 0.5 },
  },
} as const;

export const DIVISION = {
  /** Permanent skill ID: never reuse. Bump the version if the exercise changes meaning. */
  skillId: 'division-posee',
  skillVersion: 1,
  /** Number of divisions in a session. No timer: the process matters, not speed. */
  sizes: [1, 3, 5] as const,
  /** Divisor range (inclusive), by the "diviseur à 2 chiffres" option. */
  divisor: { oneDigit: [2, 9], twoDigits: [11, 99] },
  /** Digits in the dividend, by switch position and divisor size. */
  dividendDigits: {
    facile: { oneDigit: 3, twoDigits: 3 },
    difficile: { oneDigit: 4, twoDigits: 4 },
  },
  /** After this many wrong tries on a step, the hint gives the answer. */
  wrongBeforeAnswer: 2,
} as const;

export const CONJUGAISON = {
  /** Permanent skill ID: never reuse. Bump the version if the exercise changes meaning. */
  skillId: 'conjugaison',
  skillVersion: 1,
  /** Number of verbs in a session. No timer. */
  sizes: [1, 3, 5] as const,
  /** Verbs drawn for each switch position. Each must be known to conjugaison.ts. */
  verbs: {
    /** Facile = regular: -er (1st group, -ger / -cer included) and -ir like finir (2nd group). */
    facile: [
      'chanter', 'jouer', 'parler', 'aimer', 'regarder', 'écouter', 'danser', 'travailler',
      'donner', 'porter', 'montrer', 'trouver', 'penser', 'demander', 'chercher', 'marcher',
      'sauter', 'fermer', 'gagner', 'habiter', 'laver', 'préparer', 'raconter', 'rêver',
      'tourner', 'dessiner', 'garder', 'apporter', 'inviter', 'oublier', 'crier', 'coller',
      'arriver', 'tomber', 'rester', 'entrer', 'rentrer', 'monter',
      'manger', 'nager', 'ranger', 'bouger', 'partager', 'voyager', 'plonger',
      'commencer', 'lancer', 'placer', 'avancer', 'effacer',
      'finir', 'choisir', 'grandir', 'réussir', 'remplir', 'obéir', 'réfléchir', 'rougir',
      'applaudir', 'punir', 'salir', 'nourrir', 'bâtir',
    ],
    /** Difficile = irregular (3rd group, être, avoir). */
    difficile: [
      'être', 'avoir', 'aller', 'faire', 'dire', 'venir', 'pouvoir', 'voir', 'vouloir', 'prendre', 'partir',
      'mettre', 'lire', 'écrire', 'savoir', 'devoir', 'courir', 'sortir', 'dormir', 'boire', 'comprendre',
      'apprendre', 'descendre', 'entendre', 'attendre', 'répondre', 'tenir', 'devenir', 'revenir', 'ouvrir',
      'offrir', 'recevoir', 'croire',
    ],
  },
  /** After this many wrong tries on a line, the hint gives the answer. */
  wrongBeforeAnswer: 2,
} as const;

/** Show the backup reminder when the last backup is older than this. */
export const BACKUP_REMINDER_DAYS = 7;
