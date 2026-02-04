import { describe, it, expect } from "vitest";
import { sportConfigs } from "@/lib/sports";
import { generateLineup } from "@/lib/planner/lineup";
import { generateSchedule } from "@/lib/planner/schedule";
import { MatchConfig, Player, PlannerOptions } from "@/lib/types";

function mkPlayers(n: number, positions: string[]): Player[] {
  return Array.from({ length: n }).map((_, i) => ({
    id: `P${i+1}`,
    name: `P${i+1}`,
    importance: 5,
    positions,
    preferences: {},
    availability: { fromMinute: 0, toMinute: 200 }
  }));
}

describe("planner MVP", () => {
  it("generates hockey lineup + schedule with correct onField count", () => {
    const sport = sportConfigs.hockey11;
    const match: MatchConfig = { sportId: "hockey11", totalMinutes: sport.totalMinutes, segments: sport.segments, onField: sport.onField, positions: sport.positions };
    const players = mkPlayers(13, ["LB","CB","RB","LM","CM","RM","LW","ST","RW","GK"]);
    players[0].positions = ["GK"];

    const options: PlannerOptions = { intervalMinutes: 5, minShiftMinutes: 3, fairnessVsPerformance: 0.3, maxPerformanceMultiplier: 1.35, avoidBackToBackSub: true, keeperMode: { type: "fixed", keeperPlayerId: "P1" } };

    const lineup = generateLineup(match, players, options);
    const sched = generateSchedule(match, players, lineup.lineup, options);

    expect(lineup.lineup.assignments.length).toBeGreaterThanOrEqual(11);
    for (const s of sched.schedule.slots) {
      const uniq = new Set(s.onField.map(x => x.playerId));
      expect(uniq.size).toBe(match.onField);
    }
  });

  it("handles odd players (13 for 11) without crashing", () => {
    const sport = sportConfigs.football11;
    const match: MatchConfig = { sportId: "football11", totalMinutes: sport.totalMinutes, segments: sport.segments, onField: sport.onField, positions: sport.positions };
    const players = mkPlayers(13, ["GK","CB","RB","LB","CM","ST","LW","RW","AM","DM"]);
    players[0].positions = ["GK"];

    const options: PlannerOptions = { intervalMinutes: 7, minShiftMinutes: 4, fairnessVsPerformance: 0.6, maxPerformanceMultiplier: 1.35, avoidBackToBackSub: true, keeperMode: { type: "fixed", keeperPlayerId: "P1" } };
    const lineup = generateLineup(match, players, options);
    const sched = generateSchedule(match, players, lineup.lineup, options);

    expect(sched.metrics.perPlayer.length).toBe(13);
  });

  it("bottleneck position triggers warnings (no GK)", () => {
    const sport = sportConfigs.football11;
    const match: MatchConfig = { sportId: "football11", totalMinutes: sport.totalMinutes, segments: sport.segments, onField: sport.onField, positions: sport.positions };
    const players = mkPlayers(12, ["CB","RB","LB","CM","ST"]);

    const options: PlannerOptions = { intervalMinutes: 7, minShiftMinutes: 4, fairnessVsPerformance: 0.2, maxPerformanceMultiplier: 1.35, avoidBackToBackSub: true, keeperMode: { type: "fixed" } };
    const lineup = generateLineup(match, players, options);
    expect(lineup.warnings.some(w => w.code === "NO_KEEPER")).toBe(true);
  });

  it("arrival constraint respected (player arrives at minute 20)", () => {
    const sport = sportConfigs.hockey11;
    const match: MatchConfig = { sportId: "hockey11", totalMinutes: sport.totalMinutes, segments: sport.segments, onField: sport.onField, positions: sport.positions };
    const players = mkPlayers(12, ["GK","CB","CM","ST","LW","RW","LB","RB","LM","RM"]);
    players[0].positions = ["GK"];
    players[11].availability = { fromMinute: 20, toMinute: 60 }; // late

    const options: PlannerOptions = { intervalMinutes: 5, minShiftMinutes: 3, fairnessVsPerformance: 0.3, maxPerformanceMultiplier: 1.35, avoidBackToBackSub: true, keeperMode: { type: "fixed", keeperPlayerId: "P1" } };
    const lineup = generateLineup(match, players, options);
    const sched = generateSchedule(match, players, lineup.lineup, options);

    // ensure late player not on field at minute 0 slot
    const slot0 = sched.schedule.slots[0];
    expect(slot0.onField.some(x => x.playerId === "P12")).toBe(false);
  });

  it("minShift influences stability (few events at larger minShift)", () => {
    const sport = sportConfigs.hockey11;
    const match: MatchConfig = { sportId: "hockey11", totalMinutes: sport.totalMinutes, segments: sport.segments, onField: sport.onField, positions: sport.positions };
    const players = mkPlayers(14, ["GK","CB","CM","ST","LW","RW","LB","RB","LM","RM"]);
    players[0].positions = ["GK"];

    const optA: PlannerOptions = { intervalMinutes: 3, minShiftMinutes: 1, fairnessVsPerformance: 0.5, maxPerformanceMultiplier: 1.35, avoidBackToBackSub: true, keeperMode: { type: "fixed", keeperPlayerId: "P1" } };
    const optB: PlannerOptions = { intervalMinutes: 3, minShiftMinutes: 5, fairnessVsPerformance: 0.5, maxPerformanceMultiplier: 1.35, avoidBackToBackSub: true, keeperMode: { type: "fixed", keeperPlayerId: "P1" } };

    const lineupA = generateLineup(match, players, optA);
    const schedA = generateSchedule(match, players, lineupA.lineup, optA);

    const lineupB = generateLineup(match, players, optB);
    const schedB = generateSchedule(match, players, lineupB.lineup, optB);

    // heuristic: stricter minShift should not increase event count in typical cases
    expect(schedB.events.length).toBeLessThanOrEqual(schedA.events.length);
  });
});
