import { GenerateScheduleResult, MatchConfig } from "@/lib/types";

export function toCsv(match: MatchConfig, result: GenerateScheduleResult): string {
  const lines: string[] = [];
  lines.push(["minuteStart", "minuteEnd", "segmentId", "positionId", "playerId"].join(","));
  for (const slot of result.schedule.slots) {
    for (const a of slot.onField) {
      lines.push([slot.startMinute, slot.endMinute, slot.segmentId, a.positionId, a.playerId].join(","));
    }
  }
  lines.push("");
  lines.push(["playerId", "minutes", "shifts", "targetMinutes", "positionsPlayed"].join(","));
  for (const m of result.metrics.perPlayer) {
    lines.push([m.playerId, m.minutes, m.shifts, m.targetMinutes, JSON.stringify(m.positionsPlayed)].join(","));
  }
  return lines.join("\n");
}
