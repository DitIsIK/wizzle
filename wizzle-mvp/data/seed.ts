import { MatchConfig, PlannerOptions, Player } from "@/lib/types";

function mkPlayer(name: string, importance: number, positions: string[], number?: number): Player {
  return {
    id: crypto.randomUUID(),
    name,
    number,
    importance,
    positions,
    preferences: {},
    availability: { fromMinute: 0, toMinute: 60 }
  };
}

export const demoHockeyTeam: {
  matchConfig: MatchConfig;
  players: Player[];
  options: PlannerOptions;
} = {
  matchConfig: {
    sportId: "hockey11",
    totalMinutes: 60,
    segments: [],
    onField: 11,
    positions: []
  },
  players: [
    mkPlayer("Keeper", 7, ["GK"], 1),
    mkPlayer("Back A", 6, ["LB","CB","RB"], 2),
    mkPlayer("Back B", 6, ["LB","CB","RB"], 3),
    mkPlayer("Back C", 5, ["LB","CB","RB"], 4),
    mkPlayer("Mid A", 7, ["LM","CM","RM"], 5),
    mkPlayer("Mid B", 6, ["LM","CM","RM"], 6),
    mkPlayer("Mid C", 5, ["LM","CM","RM"], 7),
    mkPlayer("Forward A", 8, ["LW","ST","RW"], 8),
    mkPlayer("Forward B", 7, ["LW","ST","RW"], 9),
    mkPlayer("Forward C", 6, ["LW","ST","RW"], 10),
    mkPlayer("Utility", 5, ["LB","LM","LW","CM","ST","CB"], 11),
    mkPlayer("Bench 1", 4, ["LM","CM","RM","LW"], 12),
    mkPlayer("Bench 2", 4, ["LB","CB","RB","CM"], 13)
  ],
  options: {
    fairnessVsPerformance: 0.35,
    intervalMinutes: 5,
    minShiftMinutes: 3,
    avoidBackToBackSub: true,
    maxPerformanceMultiplier: 1.35,
    keeperMode: { type: "fixed", keeperPlayerId: undefined }
  }
};

export const demoFootballTeam: {
  matchConfig: MatchConfig;
  players: Player[];
  options: PlannerOptions;
} = {
  matchConfig: {
    sportId: "football11",
    totalMinutes: 70,
    segments: [],
    onField: 11,
    positions: []
  },
  players: [
    mkPlayer("GK", 7, ["GK"], 1),
    mkPlayer("CB1", 6, ["CB","RB","LB"], 2),
    mkPlayer("CB2", 6, ["CB","RB","LB"], 3),
    mkPlayer("RB", 5, ["RB","LB"], 4),
    mkPlayer("LB", 5, ["LB","RB"], 5),
    mkPlayer("CM1", 7, ["CM","DM"], 6),
    mkPlayer("CM2", 6, ["CM","AM"], 7),
    mkPlayer("RW", 7, ["RW","LW"], 8),
    mkPlayer("LW", 7, ["LW","RW"], 9),
    mkPlayer("ST", 8, ["ST"], 10),
    mkPlayer("AM", 6, ["AM","CM"], 11),
    mkPlayer("Bench A", 5, ["CM","AM","RW"], 12),
    mkPlayer("Bench B", 4, ["RB","LB","CB"], 13),
    mkPlayer("Bench C", 4, ["LW","RW","ST"], 14)
  ],
  options: {
    fairnessVsPerformance: 0.45,
    intervalMinutes: 7,
    minShiftMinutes: 4,
    avoidBackToBackSub: true,
    maxPerformanceMultiplier: 1.35,
    keeperMode: { type: "fixed", keeperPlayerId: undefined }
  }
};
