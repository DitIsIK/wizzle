"use client";

import { useEffect, useMemo, useState } from "react";
import { demoHockeyTeam, demoFootballTeam } from "@/data/seed";
import { SportId, sportConfigs } from "@/lib/sports";
import { MatchConfig, PlannerOptions, Player } from "@/lib/types";
import { generateLineup } from "@/lib/planner/lineup";
import { generateSchedule } from "@/lib/planner/schedule";
import { toCsv } from "@/lib/export/csv";
import { downloadTextFile } from "@/lib/export/download";

type Stored = {
  sportId: SportId;
  matchConfig: MatchConfig;
  players: Player[];
  options: PlannerOptions;
};

const STORAGE_KEY = "wizzle:mvp:v1";

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export default function HomePage() {
  const [sportId, setSportId] = useState<SportId>("hockey11");
  const [players, setPlayers] = useState<Player[]>(demoHockeyTeam.players);
  const [matchConfig, setMatchConfig] = useState<MatchConfig>(demoHockeyTeam.matchConfig);
  const [options, setOptions] = useState<PlannerOptions>(demoHockeyTeam.options);

  const [result, setResult] = useState<any>(null);
  const sport = sportConfigs[sportId];

  useEffect(() => {
    // load storage
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Stored;
      setSportId(parsed.sportId);
      setPlayers(parsed.players);
      setMatchConfig(parsed.matchConfig);
      setOptions(parsed.options);
    } catch {}
  }, []);

  useEffect(() => {
    // persist
    const stored: Stored = { sportId, players, matchConfig, options };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  }, [sportId, players, matchConfig, options]);

  useEffect(() => {
    // if switching sport, load demo defaults (MVP behavior)
    if (sportId === "hockey11") {
      setPlayers(demoHockeyTeam.players);
      setMatchConfig(demoHockeyTeam.matchConfig);
      setOptions(demoHockeyTeam.options);
    }
    if (sportId === "football11") {
      setPlayers(demoFootballTeam.players);
      setMatchConfig(demoFootballTeam.matchConfig);
      setOptions(demoFootballTeam.options);
    }
    setResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sportId]);

  const totals = useMemo(() => {
    const available = players.filter(p => p.availability?.fromMinute ?? 0 <= 10_000); // placeholder
    return { count: available.length, onField: sport.onField };
  }, [players, sport.onField]);

  function updatePlayer(idx: number, patch: Partial<Player>) {
    setPlayers(prev => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  }

  function addPlayer() {
    const nextNum = players.length + 1;
    setPlayers(prev => prev.concat([{
      id: crypto.randomUUID(),
      name: `Speler ${nextNum}`,
      number: undefined,
      importance: 5,
      positions: [sport.positions[0].id],
      preferences: {}
    }]));
  }

  function removePlayer(id: string) {
    setPlayers(prev => prev.filter(p => p.id !== id));
  }

  function run() {
    const mc: MatchConfig = {
      ...matchConfig,
      sportId,
      segments: sport.segments,
      totalMinutes: sport.totalMinutes,
      onField: sport.onField,
      positions: sport.positions
    };

    const lineupRes = generateLineup(mc, players, options);
    const schedRes = generateSchedule(mc, players, lineupRes.lineup, options);

    setResult({ lineupRes, schedRes, matchConfig: mc });
  }

  function exportCsv() {
    if (!result) return;
    const csv = toCsv(result.matchConfig, result.schedRes);
    downloadTextFile(csv, "wizzle-schema.csv", "text/csv");
  }

  function exportPrint() {
    if (!result) return;
    const html = buildPrintHtml(result.matchConfig, result.lineupRes, result.schedRes);
    downloadTextFile(html, "wizzle-print.html", "text/html");
  }

  return (
    <div style={{ display: "grid", gap: 14, padding: "14px 0" }}>
      <header className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>Wizzle — Wisselschema Generator (MVP)</div>
          <div className="small">Hockey & voetbal • offline-first (localStorage) • heuristische planner + warnings</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn" onClick={() => localStorage.removeItem(STORAGE_KEY)}>Reset opslag</button>
        </div>
      </header>

      <div className="row cols2">
        <section className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontWeight: 800 }}>1) Setup</div>
            <span className="badge">{totals.count} spelers • {totals.onField} op veld</span>
          </div>
          <hr className="hr" />

          <div className="row">
            <div className="field">
              <div className="label">Sport</div>
              <select value={sportId} onChange={(e) => setSportId(e.target.value as SportId)}>
                <option value="hockey11">Hockey (11)</option>
                <option value="football11">Voetbal (11)</option>
              </select>
            </div>

            <div className="row cols2">
              <div className="field">
                <div className="label">Wisselinterval (min)</div>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={options.intervalMinutes ?? 5}
                  onChange={(e) => setOptions(o => ({ ...o, intervalMinutes: clamp(parseInt(e.target.value || "5", 10), 1, 60) }))}
                />
                <div className="small">MVP: vaste interval. (Auto-optimaliseren kan later als toggle.)</div>
              </div>

              <div className="field">
                <div className="label">Minimale shift (min)</div>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={options.minShiftMinutes}
                  onChange={(e) => setOptions(o => ({ ...o, minShiftMinutes: clamp(parseInt(e.target.value || "3", 10), 1, 60) }))}
                />
                <div className="small">Voorkomt wissel na 30 sec.</div>
              </div>
            </div>

            <div className="field">
              <div className="label">Fairness ↔ Performance ({Math.round(options.fairnessVsPerformance * 100)}%)</div>
              <input
                className="input"
                type="range"
                min={0}
                max={100}
                value={Math.round(options.fairnessVsPerformance * 100)}
                onChange={(e) => setOptions(o => ({ ...o, fairnessVsPerformance: clamp(parseInt(e.target.value, 10) / 100, 0, 1) }))}
              />
              <div className="small">0% = gelijke speeltijd • 100% = belangrijkheid weegt zwaarder (met cap).</div>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn primary" onClick={run}>Genereer schema</button>
              <button className="btn" onClick={() => setResult(null)} disabled={!result}>Clear resultaat</button>
            </div>
          </div>
        </section>

        <section className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontWeight: 800 }}>2) Spelers</div>
            <button className="btn" onClick={addPlayer}>+ Speler</button>
          </div>
          <hr className="hr" />

          <div style={{ display: "grid", gap: 10 }}>
            {players.map((p, idx) => (
              <div key={p.id} style={{ border: "1px solid #eef1f4", borderRadius: 12, padding: 10, background: "#fff" }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "grid", gap: 6, flex: 1 }}>
                    <input className="input" value={p.name} onChange={(e) => updatePlayer(idx, { name: e.target.value })} />
                    <div className="row cols2">
                      <div className="field">
                        <div className="label">Belangrijkheid (1–10)</div>
                        <input
                          className="input"
                          type="number"
                          min={1}
                          max={10}
                          value={p.importance}
                          onChange={(e) => updatePlayer(idx, { importance: clamp(parseInt(e.target.value || "5", 10), 1, 10) })}
                        />
                      </div>
                      <div className="field">
                        <div className="label">Rugnummer (optioneel)</div>
                        <input
                          className="input"
                          type="number"
                          value={p.number ?? ""}
                          onChange={(e) => updatePlayer(idx, { number: e.target.value ? parseInt(e.target.value, 10) : undefined })}
                        />
                      </div>
                    </div>

                    <div className="field">
                      <div className="label">Posities (multi)</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {sport.positions.map(pos => {
                          const on = p.positions.includes(pos.id);
                          return (
                            <button
                              key={pos.id}
                              className="btn"
                              style={{ padding: "6px 10px", borderColor: on ? "#101418" : undefined }}
                              onClick={() => {
                                const next = on ? p.positions.filter(x => x !== pos.id) : p.positions.concat([pos.id]);
                                updatePlayer(idx, { positions: next.length ? next : [pos.id] });
                              }}
                              type="button"
                            >
                              {on ? "✓ " : ""}{pos.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="row cols2">
                      <div className="field">
                        <div className="label">Aanwezig vanaf (min)</div>
                        <input
                          className="input"
                          type="number"
                          min={0}
                          value={p.availability?.fromMinute ?? 0}
                          onChange={(e) => updatePlayer(idx, { availability: { ...(p.availability ?? {}), fromMinute: clamp(parseInt(e.target.value || "0", 10), 0, sport.totalMinutes) } })}
                        />
                      </div>
                      <div className="field">
                        <div className="label">Weg na (min)</div>
                        <input
                          className="input"
                          type="number"
                          min={1}
                          value={p.availability?.toMinute ?? sport.totalMinutes}
                          onChange={(e) => updatePlayer(idx, { availability: { ...(p.availability ?? {}), toMinute: clamp(parseInt(e.target.value || String(sport.totalMinutes), 10), 1, sport.totalMinutes) } })}
                        />
                      </div>
                    </div>
                  </div>

                  <button className="btn" onClick={() => removePlayer(p.id)} type="button">Verwijder</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {result && (
        <section className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
            <div style={{ fontWeight: 800 }}>Resultaat</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn" onClick={exportCsv}>Export CSV</button>
              <button className="btn" onClick={exportPrint}>Print/PDF (HTML)</button>
            </div>
          </div>
          <hr className="hr" />

          <Warnings warnings={[...(result.lineupRes.warnings ?? []), ...(result.schedRes.warnings ?? [])]} />

          <div className="row cols2">
            <div>
              <div style={{ fontWeight: 800, marginBottom: 8 }}>1) Basisopstelling</div>
              <table className="table">
                <thead>
                  <tr><th>Positie</th><th>Speler</th><th className="muted">Waarom</th></tr>
                </thead>
                <tbody>
                  {result.lineupRes.lineup.assignments.map((a: any) => (
                    <tr key={a.positionId}>
                      <td>{sport.positions.find(p => p.id === a.positionId)?.label ?? a.positionId}</td>
                      <td>{playerName(players, a.playerId)}</td>
                      <td className="muted">{a.rationale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <div style={{ fontWeight: 800, marginBottom: 8 }}>2) Metrics</div>
              <div style={{ display: "grid", gap: 10 }}>
                <div className="card" style={{ borderRadius: 12 }}>
                  <div className="small">Max speeltijdverschil</div>
                  <div style={{ fontSize: 20, fontWeight: 900 }}>{result.schedRes.metrics.maxMinutesDiff} min</div>
                </div>
                <div className="card" style={{ borderRadius: 12 }}>
                  <div className="small">Wisselmomenten</div>
                  <div style={{ fontSize: 20, fontWeight: 900 }}>{result.schedRes.events.length}</div>
                </div>
                <div className="card" style={{ borderRadius: 12 }}>
                  <div className="small">On-field slots</div>
                  <div style={{ fontSize: 20, fontWeight: 900 }}>{result.schedRes.schedule.slots.length}</div>
                </div>
              </div>
            </div>
          </div>

          <hr className="hr" />

          <div style={{ fontWeight: 800, marginBottom: 8 }}>3) Wisselschema (events)</div>
          <table className="table">
            <thead>
              <tr><th>Min</th><th>In</th><th>Uit</th><th className="muted">Segment</th></tr>
            </thead>
            <tbody>
              {result.schedRes.events.map((e: any, i: number) => (
                <tr key={i}>
                  <td>{e.minute}</td>
                  <td>{e.inIds.map((id: string) => playerName(players, id)).join(", ") || "—"}</td>
                  <td>{e.outIds.map((id: string) => playerName(players, id)).join(", ") || "—"}</td>
                  <td className="muted">{e.segmentLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <hr className="hr" />

          <div style={{ fontWeight: 800, marginBottom: 8 }}>4) Speeltijd per speler</div>
          <table className="table">
            <thead>
              <tr><th>Speler</th><th>Minuten</th><th>Beurten</th><th className="muted">Posities</th></tr>
            </thead>
            <tbody>
              {result.schedRes.metrics.perPlayer.map((m: any) => (
                <tr key={m.playerId}>
                  <td>{playerName(players, m.playerId)}</td>
                  <td>{m.minutes}</td>
                  <td>{m.shifts}</td>
                  <td className="muted">{m.positionsPlayed.map((pid: string) => sport.positions.find(p => p.id === pid)?.label ?? pid).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>

        </section>
      )}

      <footer className="small muted" style={{ paddingBottom: 10 }}>
        MVP: generator + exports. Volgende stap: drag&drop overrides per slot + “herbereken vanaf hier”.
      </footer>
    </div>
  );
}

function playerName(players: Player[], id: string) {
  const p = players.find(x => x.id === id);
  return p ? `${p.name}${p.number ? ` (#${p.number})` : ""}` : id;
}

function Warnings({ warnings }: { warnings: { code: string; message: string; details?: any }[] }) {
  if (!warnings?.length) return null;
  return (
    <div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
      {warnings.map((w, i) => (
        <div key={i} className="card" style={{ borderRadius: 12, borderColor: "#f0d7a6", background: "#fff8ea" }}>
          <div style={{ fontWeight: 800 }}>{w.code}</div>
          <div className="small">{w.message}</div>
          {w.details ? <pre className="small" style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(w.details, null, 2)}</pre> : null}
        </div>
      ))}
    </div>
  );
}

function buildPrintHtml(matchConfig: MatchConfig, lineupRes: any, schedRes: any) {
  const title = `Wizzle schema — ${matchConfig.sportId} — ${new Date().toISOString().slice(0,10)}`;
  const warnings = [...(lineupRes.warnings ?? []), ...(schedRes.warnings ?? [])]
    .map((w: any) => `<li><b>${escapeHtml(w.code)}</b> — ${escapeHtml(w.message)}</li>`).join("");

  const lineupRows = lineupRes.lineup.assignments.map((a: any) => (
    `<tr><td>${escapeHtml(a.positionId)}</td><td>${escapeHtml(a.playerId)}</td><td>${escapeHtml(a.rationale)}</td></tr>`
  )).join("");

  const eventRows = schedRes.events.map((e: any) => (
    `<tr><td>${e.minute}</td><td>${escapeHtml(e.inIds.join(", "))}</td><td>${escapeHtml(e.outIds.join(", "))}</td><td>${escapeHtml(e.segmentLabel)}</td></tr>`
  )).join("");

  const playerRows = schedRes.metrics.perPlayer.map((m: any) => (
    `<tr><td>${escapeHtml(m.playerId)}</td><td>${m.minutes}</td><td>${m.shifts}</td><td>${escapeHtml(m.positionsPlayed.join(", "))}</td></tr>`
  )).join("");

  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial;margin:24px;color:#101418}
  h1{margin:0 0 6px 0;font-size:20px}
  .muted{color:#647180}
  table{width:100%;border-collapse:collapse;margin:10px 0 18px 0}
  th,td{border-bottom:1px solid #eef1f4;padding:8px;text-align:left;font-size:13px;vertical-align:top}
  .warn{background:#fff8ea;border:1px solid #f0d7a6;border-radius:10px;padding:10px;margin:12px 0}
  @media print { body{margin:10mm} }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="muted">Totaal ${matchConfig.totalMinutes} min • ${matchConfig.onField} op veld</div>

  ${warnings ? `<div class="warn"><b>Warnings</b><ul>${warnings}</ul></div>` : ""}

  <h2>Basisopstelling</h2>
  <table>
    <thead><tr><th>Positie</th><th>SpelerId</th><th>Motivatie</th></tr></thead>
    <tbody>${lineupRows}</tbody>
  </table>

  <h2>Wissels (events)</h2>
  <table>
    <thead><tr><th>Min</th><th>In</th><th>Uit</th><th>Segment</th></tr></thead>
    <tbody>${eventRows}</tbody>
  </table>

  <h2>Speeltijd per speler</h2>
  <table>
    <thead><tr><th>SpelerId</th><th>Min</th><th>Beurten</th><th>Posities</th></tr></thead>
    <tbody>${playerRows}</tbody>
  </table>

  <div class="muted">Tip: print naar PDF vanuit je browser.</div>
</body>
</html>`;
}

function escapeHtml(s: string) {
  return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
