import { GenerateLineupResult, Lineup, MatchConfig, Player, PlannerOptions, PlannerWarning } from "@/lib/types";
import { buildWarningsBase, computeTargets, pickKeeperId } from "@/lib/planner/util";

type Candidate = { playerId: string; score: number; why: string };

function canPlay(player: Player, positionId: string) {
  return player.positions.includes(positionId) || (positionId === "UT" && player.positions.length > 0);
}

export function generateLineup(match: MatchConfig, players: Player[], options: PlannerOptions): GenerateLineupResult {
  const warnings: PlannerWarning[] = [...buildWarningsBase(match, players)];
  const targets = computeTargets(match, players, options);

  // Keeper handling (fixed)
  const keeperId = pickKeeperId(players, options);
  if (!keeperId && match.positions.some(p => p.id === "GK")) {
    warnings.push({ code: "NO_KEEPER", message: "Geen speler heeft positie GK. Voeg GK toe aan (minimaal) één speler." });
  }

  const used = new Set<string>();
  const assignments: any[] = [];

  // 1) assign GK first if exists
  const hasGK = match.positions.some(p => p.id === "GK");
  if (hasGK && keeperId) {
    used.add(keeperId);
    assignments.push({ positionId: "GK", playerId: keeperId, rationale: "Keeper gekozen (GK-positie + voorkeur vaste keeper)." });
  }

  // 2) for remaining positions, greedily pick best target + fit
  const positions = match.positions
    .filter(p => p.id !== "GK")
    .slice(0, match.onField - (hasGK ? 1 : 0));

  for (const pos of positions) {
    const candidates: Candidate[] = players
      .filter(p => !used.has(p.id))
      .filter(p => canPlay(p, pos.id))
      .map(p => {
        const target = targets.get(p.id) ?? 0;
        const startBonus = p.preferences.preferStart ? 6 : 0;
        const avoidPenalty = p.preferences.avoidStart ? -6 : 0;
        const importance = p.importance;
        // score favors higher target, and slight importance, plus preference
        const score = target + importance * 2 + startBonus + avoidPenalty;
        const why = `target≈${Math.round(target)}; imp=${importance}${startBonus ? "; preferStart" : ""}${avoidPenalty ? "; avoidStart" : ""}`;
        return { playerId: p.id, score, why };
      })
      .sort((a,b) => b.score - a.score);

    if (!candidates.length) {
      // relax: allow any not-used player even if position mismatch (will warn)
      const relaxed = players.filter(p => !used.has(p.id)).map(p => ({ playerId: p.id, score: (targets.get(p.id) ?? 0), why: "RELAX_POS" }))
        .sort((a,b) => b.score - a.score);

      if (!relaxed.length) {
        warnings.push({ code: "LINEUP_INCOMPLETE", message: "Kon geen volledige startopstelling maken (te weinig spelers)." });
        break;
      }

      const picked = relaxed[0];
      used.add(picked.playerId);
      assignments.push({ positionId: pos.id, playerId: picked.playerId, rationale: "Positie-fit losgelaten om opstelling te vullen." });
      warnings.push({
        code: "RELAXED_POSITION_FIT",
        message: `Positie-fit losgelaten voor positie ${pos.id} in startopstelling.`,
        details: { positionId: pos.id, pickedPlayerId: picked.playerId }
      });
      continue;
    }

    const picked = candidates[0];
    used.add(picked.playerId);
    assignments.push({ positionId: pos.id, playerId: picked.playerId, rationale: picked.why });
  }

  // If still not enough players on field, fill with best remaining (bench shortage)
  while (assignments.length < match.onField) {
    const remaining = players.filter(p => !used.has(p.id)).sort((a,b) => (targets.get(b.id) ?? 0) - (targets.get(a.id) ?? 0));
    if (!remaining.length) break;
    const p = remaining[0];
    used.add(p.id);
    assignments.push({ positionId: "UT", playerId: p.id, rationale: "Opgevuld als Utility." });
    warnings.push({ code: "FILLED_WITH_UTILITY", message: "Opstelling opgevuld met Utility vanwege mismatch/tekort posities." });
  }

  const lineup: Lineup = { assignments };
  return { lineup, warnings };
}
