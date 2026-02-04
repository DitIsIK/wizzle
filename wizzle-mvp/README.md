# Wizzle (MVP) — Wisselschema Generator

Mobiel-first wisselschema-generator voor teamsporten (MVP: hockey & voetbal).
Coach vult spelers + constraints in → app genereert:
1) basisopstelling (start) en
2) wisselschema met minuut-voor-minuut wisselmomenten, plus metrics & warnings.

## Installatie

```bash
npm install
npm run dev
```

Tests:

```bash
npm run test
```

## Projectstructuur

- `app/` Next.js (App Router) UI + state
- `lib/` domein types, sportconfig, planner (heuristiek), exporters
- `data/` seed data (demo teams)
- `tests/` unit tests voor planner

## Planner: heuristiek (MVP)

### Kernidee
We plannen in privileged “slots” (bijv. elke 3–7 minuten) binnen segmenten (kwarten/helften).
Elk slot heeft een volledige opstelling van N spelers met posities.

### Variabelen
- `totalMinutes`: totale speeltijd van wedstrijd
- `N`: spelers op het veld
- `fairnessVsPerformance` in [0..1]
  - 0 = pure fairness (gelijke minuten)
  - 1 = performance (belangrijkheid → meer minuten, maar capped)
- `minShiftMinutes`: minimale duur dat iemand op het veld blijft
- `intervalMinutes`: gewenste wissel-interval; "auto" kiest een interval dat past bij segmenten en minShift

### Stappen
1. **Target speeltijd**:
   - Base target = (totalMinutes * N) / #availablePlayers
   - Performance component = gewicht op basis van belangrijkheid (1..10)
   - Mix via slider + cap (maxMultiplier, default 1.35)
2. **Startopstelling**:
   - Kies spelers met hoogste (target - expected) en beste positie-fit
   - Respecteer keeper-rol (vast/rouleren) en arrival constraints
3. **Iteratief per slot**:
   - Houd `playedMinutes[playerId]` bij
   - Score kandidaten op:
     - tekort t.o.v. target
     - positie-compatibiliteit
     - “niet net gewisseld” (cooldown)
     - voorkeuren (liefst starten, liever niet starten)
   - Vul posities via greedy assignment + backtracking-lite
4. **Local improvements**:
   - Probeer swaps tussen bench en field om:
     - max verschil in speeltijd te verlagen
     - bottleneck posities te verbeteren
   - Elke swap moet constraints respecteren; anders skip
5. **Conflicten**:
   - Als geen geldige opstelling: planner “relax” soft rules in volgorde:
     1) cooldown (“niet 2x achter elkaar wisselen”)
     2) voorkeuren
     3) minShift (maar nooit < 1 minuut)
   - Output `warnings[]` met concrete uitleg.

## Planner API

- `generateLineup(matchConfig, players) -> { lineup, rationale, warnings }`
- `generateSchedule(matchConfig, players, lineup, options) -> { schedule, events, metrics, warnings }`

