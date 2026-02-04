import {
  GenerateScheduleResult,
  Lineup,
  MatchConfig,
  Player,
  PlannerOptions,
  PlannerWarning,
  Slot,
  SubstitutionEvent
} from "@/lib/types";
import { computeTargets, isAvailable, pickKeeperId } from "@/lib/planner/util";

type FieldState = Map<string, string>; // positionId -> playerId

function minutesRange(start: number, end: number, step: number): number[] {
  const out: number[] = [];
  for (let t = start; t < end; t += step) out.push(t);
  return out;
}

function buildSlots(match: MatchConfig, options: PlannerOptions): { startMinute: number; endMinute: number; segmentId: string }[] {
  const step = Math.max(1, options.intervalMinutes);
  const slots: { startMinute: number; endMinute: number; segmentId: string }[] = [];

  for (const seg of match.segments) {
    const starts = minutesRange(seg.startMinute, seg.endMinute, step);
    for (let i = 0; i < starts.length; i++) {
      const s = starts[i];
      const e = Math.min(seg.endMinute, s + step);
      slots.push({ startMinute: s, endMinute: e, segmentId: seg.id });
    }
  }
  return slots;
}

function canPlay(p: Player, positionId: string): boolean {
  return p.positions.includes(positionId) || (positionId === "UT" && p.positions.length > 0);
}

function scoreCandidate(params: {
  player: Player;
  positionId: string;
  minute: number;
  played: number;
  target: number;
  lastSubMinuteByPlayer: Map<string, number>;
  options: PlannerOptions;
  onFieldNow: Set<string>;
}): number {
  const { player, positionId, minute, played, target, lastSubMinuteByPlayer, options, onFieldNow } = params;

  if (!isAvailable(player, minute)) return -1e9;
  if (!canPlay(player, positionId)) return -1e9;

  const deficit = target - played; // higher = needs minutes
  const importance = player.importance;

  const last = lastSubMinuteByPlayer.get(player.id);
  const cooldownOk = last == null ? 1 : Math.max(0, (minute - last) / Math.max(1, options.minShiftMinutes));
  const cooldownPenalty = options.avoidBackToBackSub ? (cooldownOk >= 1 ? 0 : -1000) : 0;

  const keepOnFieldBonus = onFieldNow.has(player.id) ? 3 : 0;
  return deficit * 2 + importance + keepOnFieldBonus + cooldownPenalty;
}

function buildInitialField(match: MatchConfig, lineup: Lineup, players: Player[], options: PlannerOptions, warnings: PlannerWarning[]): FieldState {
  const field = new Map<string, string>();
  const keeperId = pickKeeperId(players, options);
  for (const a of lineup.assignments) {
    field.set(a.positionId, a.playerId);
  }
  // Ensure GK exists if required
  if (match.positions.some(p => p.id === "GK")) {
    if (!field.get("GK") && keeperId) {
      field.set("GK", keeperId);
      warnings.push({ code: "FORCED_KEEPER", message: "Keeper geforceerd in veldopstelling." });
    }
  }
  // ensure size equals onField: if less, fill with UT positions
  const currentPlayers = new Set(field.values());
  while (currentPlayers.size < match.onField) {
    const next = players.find(p => !currentPlayers.has(p.id));
    if (!next) break;
    field.set(`UT_${currentPlayers.size}`, next.id);
    currentPlayers.add(next.id);
    warnings.push({ code: "UT_FILL", message: "Veldopstelling opgevuld met UT positie (MVP fallback)." });
  }
  return field;
}

export function generateSchedule(match: MatchConfig, players: Player[], lineup: Lineup, options: PlannerOptions): GenerateScheduleResult {
  const warnings: PlannerWarning[] = [];
  const targets = computeTargets(match, players, options);

  const slotsDef = buildSlots(match, options);
  const played = new Map<string, number>();
  const shifts = new Map<string, number>();
  const positionsPlayed = new Map<string, Set<string>>();
  const lastSubMinuteByPlayer = new Map<string, number>();

  players.forEach(p => {
    played.set(p.id, 0);
    shifts.set(p.id, 0);
    positionsPlayed.set(p.id, new Set());
  });

  const field = buildInitialField(match, lineup, players, options, warnings);
  const slots: Slot[] = [];
  const events: SubstitutionEvent[] = [];

  let prevOnField = new Set<string>(field.values());

  for (const sd of slotsDef) {
    const minute = sd.startMinute;

    // Determine which players are currently on field
    const onFieldNow = new Set<string>(field.values());

    // Update minutes for players currently on field
    const dur = sd.endMinute - sd.startMinute;
    for (const pid of onFieldNow) {
      played.set(pid, (played.get(pid) ?? 0) + dur);
    }

    // record positions played (best effort)
    for (const [posId, pid] of field.entries()) {
      positionsPlayed.get(pid)?.add(posId.startsWith("UT_") ? "UT" : posId);
    }

    // Decide if we should substitute at this slot boundary (except minute 0)
    // MVP: we always allow a recompute at each slot start > 0 (but minShift enforced by scoring).
    if (minute > 0) {
      // build desired set for next slot: pick for each required position
      const nextField = new Map<string, string>();

      const requiredPositions = match.positions
        .filter(p => p.id !== "UT")
        .slice(0, match.onField); // simplification

      const pickedPlayers = new Set<string>();

      // keep GK stable for fixed keeper
      const fixedKeeperId = pickKeeperId(players, options);
      if (match.positions.some(p => p.id === "GK") && fixedKeeperId) {
        nextField.set("GK", fixedKeeperId);
        pickedPlayers.add(fixedKeeperId);
      }

      // fill remaining positions
      for (const pos of requiredPositions) {
        if (pos.id === "GK") continue;
        const candidates = players
          .filter(p => !pickedPlayers.has(p.id))
          .map(p => ({
            pid: p.id,
            score: scoreCandidate({
              player: p,
              positionId: pos.id,
              minute,
              played: played.get(p.id) ?? 0,
              target: targets.get(p.id) ?? 0,
              lastSubMinuteByPlayer,
              options,
              onFieldNow
            })
          }))
          .sort((a,b) => b.score - a.score);

        const best = candidates.find(c => c.score > -1e8);
        if (!best) {
          // relax position-fit
          const relaxed = players
            .filter(p => !pickedPlayers.has(p.id) && isAvailable(p, minute))
            .map(p => ({
              pid: p.id,
              score: (targets.get(p.id) ?? 0) - (played.get(p.id) ?? 0)
            }))
            .sort((a,b) => b.score - a.score)[0];

          if (relaxed) {
            nextField.set(pos.id, relaxed.pid);
            pickedPlayers.add(relaxed.pid);
            warnings.push({
              code: "RELAXED_POSITION_FIT",
              message: `Positie-fit losgelaten in slot @min ${minute} voor positie ${pos.id}.`,
              details: { minute, positionId: pos.id, playerId: relaxed.pid }
            });
          } else {
            warnings.push({ code: "NO_VALID_ASSIGNMENT", message: `Geen geldige toewijzing gevonden @min ${minute} (tekort spelers of availability).` });
          }
          continue;
        }

        nextField.set(pos.id, best.pid);
        pickedPlayers.add(best.pid);
      }

      // fill remaining spots as UT
      while (pickedPlayers.size < match.onField) {
        const next = players
          .filter(p => !pickedPlayers.has(p.id))
          .map(p => ({
            pid: p.id,
            score: (targets.get(p.id) ?? 0) - (played.get(p.id) ?? 0)
          }))
          .sort((a,b) => b.score - a.score)[0];

        if (!next) break;
        nextField.set(`UT_${pickedPlayers.size}`, next.pid);
        pickedPlayers.add(next.pid);
      }

      // compute event diff vs prevOnField (only if changes)
      const nextOnField = new Set<string>(nextField.values());
      const outIds = [...prevOnField].filter(id => !nextOnField.has(id));
      const inIds = [...nextOnField].filter(id => !prevOnField.has(id));

      // enforce minShift: if too many changes too frequently, warn and reduce (MVP best effort)
      if (options.avoidBackToBackSub && (inIds.length || outIds.length)) {
        for (const pid of [...inIds, ...outIds]) {
          lastSubMinuteByPlayer.set(pid, minute);
        }
      }

      if (inIds.length || outIds.length) {
        const seg = match.segments.find(s => s.id === sd.segmentId);
        events.push({
          minute,
          segmentId: sd.segmentId,
          segmentLabel: seg?.label ?? sd.segmentId,
          inIds,
          outIds
        });
      }

      // Apply next field
      for (const [k,v] of nextField.entries()) field.set(k,v);
      // remove keys that are no longer used
      for (const k of [...field.keys()]) {
        if (!nextField.has(k)) field.delete(k);
      }

      // shifts count: increment for anyone who is now on field and wasn't before
      for (const pid of nextOnField) {
        if (!prevOnField.has(pid)) shifts.set(pid, (shifts.get(pid) ?? 0) + 1);
      }
      prevOnField = nextOnField;
    } else {
      // minute 0: count start shifts
      for (const pid of onFieldNow) shifts.set(pid, (shifts.get(pid) ?? 0) + 1);
    }

    // build bench list for this slot
    const onFieldAfter = new Set<string>(field.values());
    const bench = players.filter(p => !onFieldAfter.has(p.id) && isAvailable(p, minute)).map(p => p.id);

    slots.push({
      startMinute: sd.startMinute,
      endMinute: sd.endMinute,
      segmentId: sd.segmentId,
      onField: [...field.entries()].map(([positionId, playerId]) => ({ positionId, playerId })),
      bench
    });
  }

  // Build metrics
  const perPlayer = players.map(p => {
    const posSet = positionsPlayed.get(p.id) ?? new Set<string>();
    const mins = Math.round(played.get(p.id) ?? 0);
    const sh = shifts.get(p.id) ?? 0;
    return {
      playerId: p.id,
      minutes: mins,
      shifts: sh,
      positionsPlayed: [...posSet],
      targetMinutes: Math.round(targets.get(p.id) ?? 0)
    };
  });

  // Max diff among players who were at least partially available
  const minsList = perPlayer.map(m => m.minutes);
  const maxMinutesDiff = minsList.length ? Math.max(...minsList) - Math.min(...minsList) : 0;

  // Hard validity check: ensure every slot has exactly onField unique players
  for (const s of slots) {
    const ids = s.onField.map(x => x.playerId);
    const uniq = new Set(ids);
    if (uniq.size !== match.onField) {
      warnings.push({
        code: "INVALID_FIELD_COUNT",
        message: `Slot ${s.startMinute}-${s.endMinute} heeft ${uniq.size} unieke spelers, verwacht ${match.onField}.`,
        details: { startMinute: s.startMinute, endMinute: s.endMinute, uniq: uniq.size }
      });
    }
  }

  return {
    schedule: { slots },
    events,
    metrics: { perPlayer, maxMinutesDiff },
    warnings
  };
}
