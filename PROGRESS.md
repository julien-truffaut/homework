# Progress

## Status (2026-12-05)

**v0.9: one table on its own.** On the Multiplications home screen he can pick « Toutes » or one table (× 2 … × 9, × 12 when « table de 12 » is ticked). With × 7 every question is 7 × n, n random from 0 to 10, with the same Facile / Difficile proportions. History shows « × 7 ».

**v0.8: conjugaison** shows the tense in a big coloured label; score is 1 point per subject right the first time (out of 6 per verb).

**v0.7: no more Essai / Pour de vrai.** One way to do each exercise; the history is a single list.

**v0.6: conjugaison** (new, not tried on the iPad yet)
- Third tab on the home screen: Conjugaison ✏️
- Tense chosen on the home screen (présent, imparfait, passé composé) or « Au hasard » (a random tense per verb, the default), then random verbs; he types the verb for je, tu, il/elle, nous, vous, ils/elles with the iPad keyboard (autocorrect off)
- Each line checked on Return; wrong → hint that fits the mistake (accents, ending, auxiliary, agreement…), 2nd wrong → the answer, he types it to go on
- Facile = regular verbs (-er, -ger/-cer included, and -ir like finir), Difficile = irregular verbs (être, avoir, aller, faire…); about 50 verbs each; 1 · 3 · 5 verbs per session, score = 1 point per subject right the first time
- History shows each verb's lines with his wrong tries

**v0.5: division posée** (new, not tried on the iPad yet)
- Home has two tabs: Multiplications ⚡ / Divisions ➗
- Potence layout (as on Wikipedia "Division posée"): he fills quotient digit → product → remainder, then taps the next dividend digit to bring it down (it slides down next to the remainder)
- Every step checked when he presses OK; wrong → hint that fits the mistake, 2nd wrong → hint gives the answer, he types it to go on
- Session of 1 · 3 · 5 divisions, no timer; score = divisions sans faute
- Facile 3-digit ÷ 1-digit, Difficile 4-digit ÷ 1-digit; option "diviseur à 2 chiffres"
- History lists both exercises; a division run shows each potence with the wrong steps in red and what he typed

**v0.4: multiplication sprint**, live at https://julien-truffaut.github.io/homework/
- 25 · 50 · 100 questions (1 · 2 · 4 min), tables 0–10 (+12 option)
- Facile / Difficile switch with set proportions per level (très facile ×0/×10 kept rare); level recorded per question
- History screen, per-answer detail
- Every answer recorded on the iPad; Sauvegarder → JSONL backup; 7-day reminder
- Installs to the home screen, works offline

## Next

- Julien tries it with his son on the iPad; adjust from what they find.
- Division: check against how his teacher writes it (does she write the "−0" line when a quotient digit is 0? does she want the subtraction written, or only the remainder?).
- Conjugaison: check on the iPad that the keyboard stays open from one line to the next, and that autocorrect doesn't fix his spelling.
- Conjugaison later: verbs that change inside the stem (appeler, jeter, acheter, payer, envoyer), more tenses (futur, passé simple…).
- Not built yet: restore from a backup file, parent screen, skill tracker, other opérations posées (addition, multiplication), retenues, Padlet checklist, points.

## Decisions log

- 2026-11-15 Process over final answer for written calculations; speed drills judged on score only.
- 2026-11-15 Every exercise has a trial mode (recorded, marked, never counted).
- 2026-11-15 Storage v1: iPad only + JSONL backup file; sync server later (home or hosted).
- 2026-11-15 Hosting: GitHub Pages, public repo, address julien-truffaut.github.io/homework (must not change).
- 2026-11-15 Difficulty: fixed general levels (F/M/D grid in DESIGN.md) + Facile/Difficile switch; personal difficulty from his data later.
- 2026-11-15 ×0 and ×10 split out as "très facile" and kept rare (10% Facile, 5% Difficile).
- 2026-11-15 Essai gets 50% more time than Pour de vrai.
- 2026-12-01 Division posée: one step = one number (quotient digit, product, remainder), checked on OK. He brings each digit down himself by tapping it, so he remembers to do it on paper; a wrong tap is a mistake like any other step. A step is judged on the first try; he must fix it before going on, so the layout below always stays right.
- 2026-12-01 Division: always write the product, even "−0" when the quotient digit is 0 (as in the Wikipedia picture).
- 2026-12-01 Conjugaison: Facile means regular, Difficile means irregular. Conjugations come from rules + hand-written tables, all checked by tests (no AI). He types only the verb; typing the pronoun too is accepted. Accents count. With être, both agreements are right (allé / allée).
- 2026-12-01 Essai / Pour de vrai removed from all exercises: every run counts, the sprint always runs at school pace with no feedback during the run. Old essai runs stay in the history, marked « essai ». New entries keep the `mode` field, always 'reel'.
- 2026-12-01 Conjugaison score: 1 point per subject right on the first try (was 1 per verb sans faute). `conjugaison_finished` gets new fields `score` and `lines`; older runs are scored from their recorded tries.
- Deferred until v1 works: points/rewards, session length.
- 2026-12-05 Multiplication: a single table can be practised on its own, always written table first (7 × 4, never 4 × 7). Recorded through the existing `tables` field ([7]), no new field.
