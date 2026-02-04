import { MatchConfig, Player, PlannerOptions, PlannerWarning } from "@/lib/types";

export function isAvailable(p: Player, minute: number): boolean {
  const a = p.availability;
  if (!a) return true;
  return minute >= a.fromMinute && minute < a.toMinute;
}

export function totalFieldMinutes(match: MatchConfig): number {
  return match.totalMinutes * match.onField;
}

export function importanceWeight(importance: number): number {
  // map 1..10 -> 0.7..1.3 roughly (smooth)
  const x = Math.max(1, Math.min(10, importance));
  return 0.65 + (x - 1) * (0.70 / 9);
}

export function buildWarningsBase(match: MatchConfig, players: Player[]): PlannerWarning[] {
  const warnings: PlannerWarning[] = [];
  if (players.length < match.onField) {
    warnings.push({
      code: "NOT_ENOUGH_PLAYERS",
      message: `Je hebt ${players.length} spelers, maar er moeten ${match.onField} tegelijk op het veld staan.`,
      details: { players: players.length, onField: match.onField }
    });
  }
  return warnings;
}

export function computeTargets(match: MatchConfig, players: Player[], options: PlannerOptions): Map<string, number> {
  const total = totalFieldMinutes(match);
  const base = total / Math.max(1, players.length);
  const weights = players.map(p => importanceWeight(p.importance));
  const avgW = weights.reduce((a,b) => a + b, 0) / Math.max(1, weights.length);

  // performance target: proportional to importance weight
  const perfTargets = players.map((p, i) => base * (weights[i] / avgW));

  // cap performance skew
  const cap = options.maxPerformanceMultiplier;
  const capped = perfTargets.map(t => Math.min(base * cap, t));

  // renormalize so sum equals total
  const sumCapped = capped.reduce((a,b) => a + b, 0);
  const scaled = capped.map(t => (sumCapped > 0 ? t * (total / sumCapped) : base));

  const alpha = Math.max(0, Math.min(1, options.fairnessVsPerformance));
  const targets = new Map<string, number>();
  players.forEach((p, i) => {
    const t = (1 - alpha) * base + alpha * scaled[i];
    targets.set(p.id, t);
  });
  return targets;
}

export function positionsById(match: MatchConfig): Map<string, string> {
  const m = new Map<string, string>();
  match.positions.forEach(p => m.set(p.id, p.label));
  return m;
}

export function pickKeeperId(players: Player[], options: PlannerOptions): string | undefined {
  if (options.keeperMode.type !== "fixed") return undefined;
  if (options.keeperMode.keeperPlayerId) return options.keeperMode.keeperPlayerId;
  // fallback: first player that can play GK
  return players.find(p => p.positions.includes("GK"))?.id;
}
