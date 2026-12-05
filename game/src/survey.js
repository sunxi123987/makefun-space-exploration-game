// Survey mechanics: scanning, landing, discoveries and the mission log.
// Every discovery changes the next move — anomalies pay out on landing,
// surveyed worlds count toward the mission quota.
import { anomalyInfo } from './starmap.js';
import { openEncounter } from './events.js';

export const SCAN_RANGE = 300;
export const SCAN_FUEL_COST = 2;
export const SCAN_DATA = 25;
export const LAND_RANGE_EXTRA = 55;
export const LAND_FUEL_COST = 4;
export const LAND_SECONDS = 3;
export const SURVEY_QUOTA = 8;
export const SOL_SECONDS = 40;
export const SOLS_TOTAL = 12;

export function nearestBody(ship, bodies) {
  let best = null;
  let bestD = Infinity;
  for (const b of bodies) {
    const d = Math.hypot(ship.x - b.x, ship.y - b.y) - b.r;
    if (d < bestD) { bestD = d; best = b; }
  }
  return { body: best, edgeDist: bestD };
}

// The nearest unscanned planet within scan range of the ship (stations never
// count: scanning is for worlds, and the ship often sits next to a station).
// Range grows with the Long-Range Scanner upgrade (state.scanRange).
export function scanTarget(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.chart.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y) - p.r;
    if (d <= state.scanRange && d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// The nearest unsurveyed planet within landing range of the ship.
export function landTarget(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.chart.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y) - p.r;
    if (d <= LAND_RANGE_EXTRA && d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function canScan(state, body) {
  if (!body || body.kind) return false; // stations are not scanned
  if (body.scanned) return false;
  const d = Math.hypot(state.ship.x - body.x, state.ship.y - body.y) - body.r;
  return d <= state.scanRange && state.fuel >= SCAN_FUEL_COST;
}

export function canLand(state, body) {
  if (!body || body.kind) return false;
  if (body.surveyed) return false;
  const d = Math.hypot(state.ship.x - body.x, state.ship.y - body.y) - body.r;
  return d <= LAND_RANGE_EXTRA && state.fuel >= LAND_FUEL_COST;
}

// Scan a world: reveal its resources and anomaly, pay fuel, log the find.
// An anomaly opens an encounter choice instead of a plain banner — the
// player decides what the find is worth before flying on.
export function doScan(state, body) {
  body.scanned = true;
  state.fuel = Math.max(0, state.fuel - SCAN_FUEL_COST);
  state.data += SCAN_DATA;
  const an = anomalyInfo(body.anomaly);
  addLog(state, 'scan', `Scan complete — ${body.name}: ore ${'●'.repeat(body.resources.ore) || '—'} · ice ${'●'.repeat(body.resources.ice) || '—'} · xeno ${'●'.repeat(body.resources.xeno) || '—'}. +${SCAN_DATA} DATA.`);
  if (an && openEncounter(state, body)) {
    state.scanRings.push({ x: body.x, y: body.y, r: body.r, t: 0, dur: 1.4 });
    return true;
  }
  if (an) {
    addLog(state, 'anomaly', `ANOMALY on ${body.name}: ${an.label} — ${an.hint}`);
    state.banner = { text: `ANOMALY DETECTED · ${an.label}`, sub: an.hint, t: 0, dur: 3.2, kind: 'anomaly' };
  } else {
    state.banner = { text: `SCAN COMPLETE · ${body.name}`, sub: body.note, t: 0, dur: 2.6, kind: 'scan' };
  }
  state.scanRings.push({ x: body.x, y: body.y, r: body.r, t: 0, dur: 1.4 });
  return true;
}

// Finish a landing: survey the world, pay out its anomaly, log the discovery.
// An anomaly already settled by an encounter choice pays nothing twice;
// a mined rich vein and the survey drone both lift the payout.
export function doLand(state, body) {
  body.surveyed = true;
  state.fuel = Math.max(0, state.fuel - LAND_FUEL_COST);
  let gained = body.dataValue;
  if (body.veinBonus) gained = Math.round(gained * 1.5);
  gained = Math.round(gained * state.dataBonus);
  let extra = '';
  if (!body.anomalyResolved) {
    if (body.anomaly === 'fuel-cache') {
      state.fuel = Math.min(state.fuelMax, state.fuel + 30);
      extra = ' Fuel cache tapped: +30 FUEL.';
    } else if (body.anomaly === 'derelict') {
      state.credits += 40;
      extra = ' Derelict salvaged: +40 CREDITS.';
    } else if (body.anomaly === 'ion-storm') {
      state.fuel = Math.max(0, state.fuel - 6);
      extra = ' Ion storm scorched the hull: −6 FUEL.';
    }
  }
  if (body.tier >= 3) state.objectives.deepCharted = true;
  state.data += gained;
  state.discoveries += 1;
  addLog(state, 'discovery', `SURVEYED ${body.name} (${body.designation}) — ${body.note} +${gained} DATA.${extra} (${state.discoveries}/${SURVEY_QUOTA} worlds)`);
  state.banner = { text: `DISCOVERY LOGGED · ${body.name}`, sub: `${body.note}  +${gained} DATA`, t: 0, dur: 3.4, kind: 'discovery' };
  return gained;
}

export function addLog(state, kind, text) {
  state.log.unshift({ sol: state.sol, clock: state.clockText, kind, text });
  if (state.log.length > 40) state.log.length = 40;
}

export function gradeFor(data, discoveries, won) {
  if (!won) return discoveries >= 5 ? 'C' : 'D';
  if (data >= 1400) return 'S';
  if (data >= 1100) return 'A';
  if (data >= 850) return 'B';
  return 'C';
}
