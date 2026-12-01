# Progress

## Status (2026-12-01)

**v0.5: division posée** (new, not tried on the iPad yet)
- Home has two tabs: Multiplications ⚡ / Divisions ➗
- Potence layout (as on Wikipedia "Division posée"): he fills quotient digit → product → remainder, then taps the next dividend digit to bring it down (it slides down next to the remainder)
- Every step checked when he presses OK; wrong → hint that fits the mistake, 2nd wrong → hint gives the answer, he types it to go on
- Session of 1 · 3 · 5 divisions, no timer; score = divisions sans faute
- Facile 3-digit ÷ 1-digit, Difficile 4-digit ÷ 1-digit; option "diviseur à 2 chiffres"
- History lists both exercises; a division run shows each potence with the wrong steps in red and what he typed

**v0.4: multiplication sprint**, live at https://julien-truffaut.github.io/homework/
- Essai / Pour de vrai, 25 · 50 · 100 questions (1 · 2 · 4 min; essai +50%), tables 0–10 (+12 option)
- Facile / Difficile switch with set proportions per level (très facile ×0/×10 kept rare); level recorded per question
- History screen with Pour de vrai / Essais tabs, per-answer detail
- Every answer recorded on the iPad; Sauvegarder → JSONL backup; 7-day reminder
- Installs to the home screen, works offline

## Next

- Julien tries it with his son on the iPad; adjust from what they find.
- Division: check against how his teacher writes it (does she write the "−0" line when a quotient digit is 0? does she want the subtraction written, or only the remainder?).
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
- Deferred until v1 works: points/rewards, session length.
