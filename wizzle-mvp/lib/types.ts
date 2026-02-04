export type SportId = "hockey11" | "football11";

export type Segment = {
  id: string;
  label: string;
  startMinute: number; // inclusive
  endMinute: number;   // exclusive
  breakAfterMinutes?: number;
};

export type Position = {
  id: string;
  label: string;
  group?: "GK" | "DEF" | "MID" | "FWD" | "OTHER";
  required?: boolean;
};

export type SportConfig = {
  id: SportId;
  label: string;
  totalMinutes: number;
  segments: Segment[];
  onField: number;
  rollingSubs: boolean;
  positions: Position[];
};

export type PlayerPreferences = {
  preferStart?: boolean;
  avoidStart?: boolean;
  maxMinutes?: number;
  minMinutes?: number;
};

export type PlayerAvailability = {
  fromMinute: number; // inclusive
  toMinute: number;   // exclusive
};

export type Player = {
  id: string;
  name: string;
  number?: number;
  importance: number; // 1..10
  positions: string[]; // position ids
  preferences: PlayerPreferences;
  availability?: PlayerAvailability;
};

export type MatchConfig = {
  sportId: SportId;
  totalMinutes: number;
  segments: Segment[];
  onField: number;
  positions: Position[];
};

export type KeeperMode =
  | { type: "fixed"; keeperPlayerId?: string }
  | { type: "rotate"; minKeeperShiftMinutes: number };

export type PlannerOptions = {
  intervalMinutes: number; // MVP: fixed interval
  minShiftMinutes: number;
  fairnessVsPerformance: number; // 0..1
  maxPerformanceMultiplier: number; // cap on how much more top players get
  avoidBackToBackSub: boolean;
  keeperMode: KeeperMode;
};

export type LineupAssignment = {
  positionId: string;
  playerId: string;
  rationale: string;
};

export type Lineup = {
  assignments: LineupAssignment[];
};

export type Slot = {
  startMinute: number; // inclusive
  endMinute: number;   // exclusive
  segmentId: string;
  onField: { positionId: string; playerId: string }[];
  bench: string[]; // player ids
};

export type SubstitutionEvent = {
  minute: number;
  segmentId: string;
  segmentLabel: string;
  inIds: string[];
  outIds: string[];
};

export type Schedule = {
  slots: Slot[];
};

export type PlayerMetrics = {
  playerId: string;
  minutes: number;
  shifts: number;
  positionsPlayed: string[];
  targetMinutes: number;
};

export type PlannerWarning = {
  code: string;
  message: string;
  details?: any;
};

export type GenerateLineupResult = {
  lineup: Lineup;
  warnings: PlannerWarning[];
};

export type GenerateScheduleResult = {
  schedule: Schedule;
  events: SubstitutionEvent[];
  metrics: {
    perPlayer: PlayerMetrics[];
    maxMinutesDiff: number;
  };
  warnings: PlannerWarning[];
};
