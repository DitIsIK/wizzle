import { SportConfig, SportId } from "@/lib/types";

const hockey11: SportConfig = {
  id: "hockey11",
  label: "Hockey (11)",
  totalMinutes: 60,
  rollingSubs: true,
  onField: 11,
  segments: [
    { id: "Q1", label: "Q1", startMinute: 0, endMinute: 15, breakAfterMinutes: 2 },
    { id: "Q2", label: "Q2", startMinute: 15, endMinute: 30, breakAfterMinutes: 10 },
    { id: "Q3", label: "Q3", startMinute: 30, endMinute: 45, breakAfterMinutes: 2 },
    { id: "Q4", label: "Q4", startMinute: 45, endMinute: 60 }
  ],
  positions: [
    { id: "GK", label: "Keeper", group: "GK", required: true },
    { id: "LB", label: "Linksback", group: "DEF" },
    { id: "CB", label: "Centraal achter", group: "DEF" },
    { id: "RB", label: "Rechtsback", group: "DEF" },
    { id: "LM", label: "Linksmid", group: "MID" },
    { id: "CM", label: "Centraal mid", group: "MID" },
    { id: "RM", label: "Rechtsmid", group: "MID" },
    { id: "LW", label: "Linksbuiten", group: "FWD" },
    { id: "ST", label: "Spits", group: "FWD" },
    { id: "RW", label: "Rechtsbuiten", group: "FWD" },
    { id: "UT", label: "Utility", group: "OTHER" }
  ]
};

const football11: SportConfig = {
  id: "football11",
  label: "Voetbal (11)",
  totalMinutes: 70,
  rollingSubs: false,
  onField: 11,
  segments: [
    { id: "H1", label: "H1", startMinute: 0, endMinute: 35, breakAfterMinutes: 10 },
    { id: "H2", label: "H2", startMinute: 35, endMinute: 70 }
  ],
  positions: [
    { id: "GK", label: "Keeper", group: "GK", required: true },
    { id: "LB", label: "Linksback", group: "DEF" },
    { id: "CB", label: "Centrumverdediger", group: "DEF" },
    { id: "RB", label: "Rechtsback", group: "DEF" },
    { id: "DM", label: "Controlerend mid", group: "MID" },
    { id: "CM", label: "Centraal mid", group: "MID" },
    { id: "AM", label: "Aanvallend mid", group: "MID" },
    { id: "LW", label: "Linksbuiten", group: "FWD" },
    { id: "RW", label: "Rechtsbuiten", group: "FWD" },
    { id: "ST", label: "Spits", group: "FWD" },
    { id: "UT", label: "Utility", group: "OTHER" }
  ]
};

export const sportConfigs: Record<SportId, SportConfig> = {
  hockey11,
  football11
};

export type { SportId };
