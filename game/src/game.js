// KESTREL SURVEY — game core: state machine, fixed-step loop, docking,
// landing, mission end, and the deterministic demo driver used for screenshots.
import { generateStarChart, STAR, WORLD_W, WORLD_H, anomalyInfo } from './starmap.js';
import { createShip, stepShip, collideWorld, shipSpeed, FUEL_MAX } from './ship.js';
import {
  scanTarget, landTarget, doScan, doLand, addLog, gradeFor,
  SCAN_RANGE, SCAN_FUEL_COST, LAND_FUEL_COST, LAND_SECONDS, SURVEY_QUOTA, SOL_SECONDS, SOLS_TOTAL,
} from './survey.js';
import { renderGame } from './render.js';
import { syncHud } from './hud.js';
import { makeRng } from './rng.js';
import * as sfx from './audio.js';

export const STEP = 1 / 60;
const DOCK_RANGE = 70;
const DOCK_SPEED = 90;
const REFUEL_RATE = 30; // fuel per second while docked

export function formatClock(elapsed) {
  const m = Math.floor(elapsed / 60);
  const s = Math.floor(elapsed % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createState(seed) {
  const chart = generateStarChart(seed);
  const base = chart.stations[0];
  return {
    seed,
    chart,
    ship: createShip(base.x + 90, base.y),
    cam: { x: 0, y: 0 },
    mode: 'title', // title | playing | paused | landing | debrief
    fuel: FUEL_MAX,
    data: 0,
    credits: 60,
    discoveries: 0,
    elapsed: 0,
    sol: 1,
    solProgress: 0,
    solsTotal: SOLS_TOTAL,
    clockText: 'T+00:00',
    log: [],
    banner: null,
    particles: [],
    scanRings: [],
    target: null,
    landing: null,
    docked: null,
    endReason: null,
    grade: '—',
    time: 0, // visual clock for twinkle/flame
    fuelEmptyTimer: 0,
    warnedLowFuel: false,
    frozen: false,
    fxRng: makeRng('kestrel-fx-' + seed),
    shot: null,
    shotTicks: 0,
  };
}

function resetState(state, seed) {
  const fresh = createState(seed);
  Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
}

function briefLog(state) {
  addLog(state, 'info', 'Mission brief: survey 8 worlds before SOL 12 ends. Deeper rings pay more data.');
  addLog(state, 'info', 'MERIDIAN STATION refuels for free. Depots charge 1 credit per 2 fuel.');
}

export function startGame(state) {
  if (state.mode === 'title' || state.mode === 'debrief') {
    if (state.mode === 'debrief' || state.log.length === 0) briefLog(state);
    state.mode = 'playing';
    sfx.unlockAudio();
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
  }
}

function endMission(state, reason) {
  if (state.mode === 'debrief') return;
  state.mode = 'debrief';
  state.endReason = reason;
  state.grade = gradeFor(state.data, state.discoveries, reason === 'quota');
  state.landing = null;
  if (reason === 'quota') {
    addLog(state, 'discovery', `QUOTA MET — ${state.discoveries} worlds surveyed. The chart is complete.`);
    sfx.playDiscovery();
  } else if (reason === 'fuel') {
    addLog(state, 'warn', 'OUT OF FUEL — the Kestrel is adrift. Rescue tug dispatched.');
    sfx.playWarn();
  } else {
    addLog(state, 'warn', 'MISSION TIME UP — twelve sols have passed.');
    sfx.playWarn();
  }
  sfx.setThrust(false);
}

function nearestStation(state) {
  let best = null;
  let bestD = Infinity;
  for (const s of state.chart.stations) {
    const d = Math.hypot(state.ship.x - s.x, state.ship.y - s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { station: best, dist: bestD };
}

function updateDocking(state, dt) {
  const { station, dist } = nearestStation(state);
  const speed = shipSpeed(state.ship);
  state.docked = null;
  if (station && dist < station.r + DOCK_RANGE && speed < DOCK_SPEED && state.mode === 'playing') {
    state.docked = station;
    if (state.fuel < FUEL_MAX) {
      if (station.kind === 'base') {
        state.fuel = Math.min(FUEL_MAX, state.fuel + REFUEL_RATE * dt);
      } else if (state.credits > 0) {
        const want = REFUEL_RATE * dt;
        const afford = Math.min(want, state.credits * 2);
        state.fuel = Math.min(FUEL_MAX, state.fuel + afford);
        state.credits = Math.max(0, state.credits - afford / 2);
      }
    }
  }
}

// One fixed step of the live game. Input is {x, y} thrust direction.
export function update(state, input, dt) {
  state.time += dt;
  if (state.banner) state.banner.t += dt;
  for (const r of state.scanRings) r.t += dt;
  state.scanRings = state.scanRings.filter((r) => r.t < r.dur);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.mode === 'landing' && state.landing) {
    state.landing.t += dt;
    state.elapsed += dt;
    if (state.landing.t >= state.landing.dur) {
      const body = state.landing.body;
      state.landing = null;
      state.mode = 'playing';
      doLand(state, body);
      sfx.playLand();
      if (state.discoveries >= SURVEY_QUOTA) endMission(state, 'quota');
    }
    return;
  }
  if (state.mode !== 'playing') return;

  state.elapsed += dt;
  state.sol = Math.min(SOLS_TOTAL, Math.floor(state.elapsed / SOL_SECONDS) + 1);
  state.solProgress = (state.elapsed % SOL_SECONDS) / SOL_SECONDS;
  state.clockText = formatClock(state.elapsed);
  if (state.elapsed >= SOLS_TOTAL * SOL_SECONDS) {
    endMission(state, 'time');
    return;
  }

  const burn = stepShip(state.ship, input, dt, state.fuel);
  state.fuel = Math.max(0, state.fuel - burn);
  collideWorld(state.ship, state.chart.planets, WORLD_W, WORLD_H);
  sfx.setThrust(state.ship.thrusting);

  // thrust particles (seeded jitter, visual only)
  if (state.ship.thrusting) {
    for (let i = 0; i < 2; i++) {
      const a = state.ship.angle + Math.PI + (state.fxRng.next() - 0.5) * 0.7;
      const sp = 60 + state.fxRng.next() * 90;
      state.particles.push({
        x: state.ship.x - Math.cos(state.ship.angle) * 12,
        y: state.ship.y - Math.sin(state.ship.angle) * 12,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.5 + state.fxRng.next() * 0.3,
      });
    }
  }

  updateDocking(state, dt);

  if (state.fuel <= 0) {
    state.fuelEmptyTimer += dt;
    if (state.fuelEmptyTimer > 8) endMission(state, 'fuel');
  } else {
    state.fuelEmptyTimer = 0;
  }
  if (state.fuel < 25 && !state.warnedLowFuel) {
    state.warnedLowFuel = true;
    addLog(state, 'warn', 'LOW FUEL — dock at Meridian Station or a depot to refuel.');
    sfx.playWarn();
  }
  if (state.fuel > 40) state.warnedLowFuel = false;

  // camera follows the ship
  const vw = state.viewW;
  const vh = state.viewH;
  const tx = Math.max(0, Math.min(WORLD_W - vw, state.ship.x - vw / 2));
  const ty = Math.max(0, Math.min(WORLD_H - vh, state.ship.y - vh / 2));
  state.cam.x += (tx - state.cam.x) * Math.min(1, 5 * dt);
  state.cam.y += (ty - state.cam.y) * Math.min(1, 5 * dt);
}

export function tryScan(state) {
  if (state.mode !== 'playing') return false;
  const body = scanTarget(state);
  if (body && state.fuel >= SCAN_FUEL_COST) {
    doScan(state, body);
    sfx.playScan();
    return true;
  }
  return false;
}

export function tryLand(state) {
  if (state.mode !== 'playing') return false;
  const body = landTarget(state);
  if (body && state.fuel >= LAND_FUEL_COST) {
    state.mode = 'landing';
    state.landing = { body, t: 0, dur: LAND_SECONDS };
    state.ship.vx = 0;
    state.ship.vy = 0;
    sfx.setThrust(false);
    sfx.playLand();
    addLog(state, 'info', `Landing on ${body.name} — survey team deploying…`);
    return true;
  }
  return false;
}

// ---------- deterministic demo driver (screenshots) ----------

// Autopilot steering: desired velocity toward a point, brake when close.
// Returns a thrust direction {x, y} using the same physics as a player.
function autopilotInput(state, destX, destY, arriveDist) {
  const dx = destX - state.ship.x;
  const dy = destY - state.ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.min(280, dist * 1.4);
  const desVx = dist > 0.01 ? (dx / dist) * want : 0;
  const desVy = dist > 0.01 ? (dy / dist) * want : 0;
  const ax = desVx - state.ship.vx;
  const ay = desVy - state.ship.vy;
  const am = Math.hypot(ax, ay);
  if (dist < arriveDist && shipSpeed(state.ship) < 60) return { x: 0, y: 0 };
  if (am < 25) return { x: 0, y: 0 };
  return { x: ax / am, y: ay / am };
}

function runSteps(state, ticks, inputFn) {
  for (let i = 0; i < ticks; i++) {
    const input = inputFn ? inputFn(i) : { x: 0, y: 0 };
    update(state, input, STEP);
    state.shotTicks += 1;
    if (state.mode === 'debrief') break;
  }
}

// Fly to a body, scan it if unscanned, then land on it. Returns true on success.
function demoVisit(state, body, maxTicks) {
  let ticks = 0;
  // approach + scan
  while (ticks < maxTicks) {
    const d = Math.hypot(state.ship.x - body.x, state.ship.y - body.y) - body.r;
    if (d <= SCAN_RANGE && !body.scanned) {
      update(state, { x: 0, y: 0 }, STEP);
      state.shotTicks += 1;
      tryScan(state);
      break;
    }
    update(state, autopilotInput(state, body.x, body.y, 60), STEP);
    state.shotTicks += 1;
    ticks += 1;
    if (state.mode === 'debrief') return false;
  }
  // approach + land
  ticks = 0;
  while (ticks < maxTicks) {
    const d = Math.hypot(state.ship.x - body.x, state.ship.y - body.y) - body.r;
    const sp = shipSpeed(state.ship);
    if (d <= 55 && sp < 55) {
      update(state, { x: 0, y: 0 }, STEP);
      state.shotTicks += 1;
      if (tryLand(state)) break;
    }
    update(state, autopilotInput(state, body.x, body.y, 55), STEP);
    state.shotTicks += 1;
    ticks += 1;
    if (state.mode === 'debrief') return false;
  }
  // landing runs out in the update loop
  runSteps(state, Math.ceil(LAND_SECONDS / STEP) + 5, () => ({ x: 0, y: 0 }));
  return body.surveyed;
}

function demoRefuel(state) {
  const { station } = nearestStation(state);
  let ticks = 0;
  while (ticks < 6000 && state.fuel < 96) {
    const d = Math.hypot(state.ship.x - station.x, state.ship.y - station.y);
    if (d < station.r + DOCK_RANGE && shipSpeed(state.ship) < DOCK_SPEED) {
      update(state, { x: 0, y: 0 }, STEP);
    } else {
      update(state, autopilotInput(state, station.x, station.y, 40), STEP);
    }
    state.shotTicks += 1;
    ticks += 1;
    if (state.mode === 'debrief') return;
  }
}

export function runShot(state, shot) {
  state.shot = shot;
  state.shotTicks = 0;
  state.frozen = true;
  if (shot === 'start') {
    state.mode = 'title';
    briefLog(state);
    // frame the ship left of the title panel, below the nav panel, so it
    // stays visible on the cover
    state.cam.x = Math.max(0, Math.min(WORLD_W - state.viewW, state.ship.x - 330));
    state.cam.y = Math.max(0, Math.min(WORLD_H - state.viewH, state.ship.y - 520));
    state.target = state.chart.planets[3];
    state.chart.planets[3].targeted = true;
    return;
  }
  state.mode = 'playing';
  if (state.log.length === 0) briefLog(state);
  if (shot === 'play') {
    // pick a far, deep-ring world so the shot shows real flight, not a scan
    // fired from the launch pad
    const far = state.chart.planets
      .filter((p) => Math.hypot(p.x - state.ship.x, p.y - state.ship.y) - p.r > 420)
      .sort((a, b) => (b.tier - a.tier) || (Math.hypot(b.x - state.ship.x, b.y - state.ship.y) - Math.hypot(a.x - state.ship.x, a.y - state.ship.y)));
    const target = far[0] || state.chart.planets[8];
    state.target = target;
    target.targeted = true;
    demoVisitScanOnly(state, target);
    // coast a little so the scan pulse is mid-flight in the shot
    runSteps(state, 42, () => ({ x: 0, y: 0 }));
    return;
  }
  if (shot === 'scan') {
    const target = state.chart.planets[1];
    state.target = target;
    target.targeted = true;
    demoVisitScanOnly(state, target);
    // fly in and start the landing, freeze mid-survey
    let ticks = 0;
    while (ticks < 6000) {
      const d = Math.hypot(state.ship.x - target.x, state.ship.y - target.y) - target.r;
      if (d <= 55 && shipSpeed(state.ship) < 55) {
        update(state, { x: 0, y: 0 }, STEP);
        state.shotTicks += 1;
        if (tryLand(state)) break;
      }
      update(state, autopilotInput(state, target.x, target.y, 55), STEP);
      state.shotTicks += 1;
      ticks += 1;
      if (state.mode === 'debrief') break;
    }
    runSteps(state, Math.ceil(LAND_SECONDS / STEP / 2), () => ({ x: 0, y: 0 }));
    return;
  }
  if (shot === 'end') {
    // greedy tour: nearest unsurveyed world first, refuel when low
    const order = [...state.chart.planets].sort((a, b) => {
      const da = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
      const db = Math.hypot(b.x - state.ship.x, b.y - state.ship.y);
      return da - db;
    });
    let done = 0;
    for (const p of order) {
      if (done >= SURVEY_QUOTA) break;
      if (state.fuel < 35) demoRefuel(state);
      if (state.mode === 'debrief') break;
      state.target = p;
      p.targeted = true;
      if (demoVisit(state, p, 6000)) done += 1;
      p.targeted = false;
    }
    if (state.mode !== 'debrief' && state.discoveries >= SURVEY_QUOTA) endMission(state, 'quota');
    return;
  }
}

// Fly to a body and scan it, without landing.
function demoVisitScanOnly(state, body) {
  let ticks = 0;
  while (ticks < 6000) {
    const d = Math.hypot(state.ship.x - body.x, state.ship.y - body.y) - body.r;
    if (d <= SCAN_RANGE && !body.scanned) {
      update(state, { x: 0, y: 0 }, STEP);
      state.shotTicks += 1;
      tryScan(state);
      return;
    }
    update(state, autopilotInput(state, body.x, body.y, 60), STEP);
    state.shotTicks += 1;
    ticks += 1;
    if (state.mode === 'debrief') return;
  }
}

// ---------- boot / main loop ----------

export function createGame(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const state = createState(seed);
  state.viewW = canvas.width;
  state.viewH = canvas.height;
  const keys = {};
  let last = 0;
  let hudTick = 0;

  function keyInput() {
    let x = 0;
    let y = 0;
    if (keys['arrowleft'] || keys['a']) x -= 1;
    if (keys['arrowright'] || keys['d']) x += 1;
    if (keys['arrowup'] || keys['w']) y -= 1;
    if (keys['arrowdown'] || keys['s']) y += 1;
    if (x && y) { const m = Math.hypot(x, y); x /= m; y /= m; }
    return { x, y };
  }

  function frame(t) {
    requestAnimationFrame(frame);
    const now = t / 1000;
    if (!last) last = now;
    let dt = Math.min(0.1, now - last);
    last = now;
    if (!state.frozen && state.mode !== 'paused') {
      let acc = dt;
      while (acc > 0) {
        const step = Math.min(STEP, acc);
        update(state, keyInput(), step);
        acc -= step;
        if (state.mode === 'debrief') break;
      }
    } else if (state.mode === 'title') {
      state.time += dt;
    }
    renderGame(ctx, state, canvas.width, canvas.height, state.time);
    if (++hudTick % 5 === 0) syncHud(state);
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (k === ' ' && state.mode === 'playing') { tryScan(state); return; }
    if (k === 'e' && state.mode === 'playing') { tryLand(state); return; }
    if (k === 'enter' && (state.mode === 'title' || state.mode === 'debrief')) { startGame(state); return; }
    if ((k === 'p' || k === 'escape') && (state.mode === 'playing' || state.mode === 'paused')) {
      state.mode = state.mode === 'playing' ? 'paused' : 'playing';
      sfx.setThrust(false);
      return;
    }
    if (k === 'r' && (state.mode === 'debrief' || state.mode === 'paused')) {
      resetState(state, state.seed);
      state.viewW = canvas.width;
      state.viewH = canvas.height;
      startGame(state);
      return;
    }
    if (k === 'm') {
      const muted = sfx.toggleMute();
      addLog(state, 'info', muted ? 'Audio muted.' : 'Audio on.');
      return;
    }
    keys[k] = true;
  }

  function onKeyUp(e) {
    keys[e.key.toLowerCase()] = false;
  }

  function onClick(e) {
    sfx.unlockAudio();
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const wx = sx + state.cam.x;
    const wy = sy + state.cam.y;
    const bodies = [...state.chart.planets, ...state.chart.stations];
    let best = null;
    let bestD = Infinity;
    for (const b of bodies) {
      const d = Math.hypot(wx - b.x, wy - b.y);
      if (d < Math.max(70, b.r + 14) && d < bestD) { bestD = d; best = b; }
    }
    for (const p of state.chart.planets) p.targeted = false;
    if (best) {
      state.target = best;
      if (!best.kind) best.targeted = true;
      sfx.playClick();
    } else {
      state.target = null;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    // deterministic screenshot mode: build the scene, then freeze it
    runShot(state, shot);
    syncHud(state);
    renderGame(ctx, state, canvas.width, canvas.height, state.time);
  } else {
    briefLog(state);
    syncHud(state);
  }
  requestAnimationFrame(frame);

  return {
    state,
    start: () => startGame(state),
    runShot: (s) => { runShot(state, s); syncHud(state); },
    reset: (seed) => { resetState(state, seed || state.seed); state.viewW = canvas.width; state.viewH = canvas.height; briefLog(state); syncHud(state); },
  };
}
