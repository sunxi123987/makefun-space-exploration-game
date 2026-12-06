// DOM HUD: resource readouts, nav target, discovery log, banners and overlays.
// The canvas draws the map; the HUD is DOM so text stays crisp in screenshots.
import { PLANET_TYPES } from './starmap.js';
import { SURVEY_QUOTA, scanTarget, landTarget } from './survey.js';
import { UPGRADES } from './station.js';

function el(id) {
  return document.getElementById(id);
}

function resourcePips(n) {
  return '●'.repeat(n) + '○'.repeat(Math.max(0, 3 - n));
}

export function buildHud() {
  // static help text is in index.html; this only wires the action buttons.
}

export function syncHud(state) {
  const ship = state.ship;
  el('hud-sol').textContent = `SOL ${state.sol}/${state.solsTotal}`;
  const solPct = Math.round((state.solProgress / 1) * 100);
  el('hud-solbar').style.width = solPct + '%';
  el('hud-data').textContent = String(state.data);
  el('hud-credits').textContent = String(state.credits);
  el('hud-fuel').textContent = `${Math.round(state.fuel)} / ${state.fuelMax}`;
  el('hud-fuelbar').style.width = Math.round((state.fuel / state.fuelMax) * 100) + '%';
  el('hud-fuelbar').className = 'bar-fill' + (state.fuel < 25 ? ' low' : state.fuel < 50 ? ' mid' : '');
  el('hud-worlds').textContent = `${state.discoveries}/${SURVEY_QUOTA} worlds`;
  el('hud-speed').textContent = `${Math.round(Math.hypot(ship.vx, ship.vy))} u/s`;

  // nav target panel
  const t = state.target;
  const nav = el('nav-body');
  if (!t) {
    nav.innerHTML = '<div class="nav-empty">Click a planet or station on the chart to plot a course.</div>';
  } else {
    const dist = Math.round(Math.hypot(t.x - ship.x, t.y - ship.y));
    const fuelEst = Math.max(1, Math.round(dist / 380) * 2);
    let html = `<div class="nav-name">${t.name}</div>`;
    if (t.kind) {
      html += `<div class="nav-line">${t.kind === 'base' ? 'HOME BASE' : 'FUEL DEPOT'} · ${dist} u away</div>`;
      html += `<div class="nav-line">${t.kind === 'base' ? 'Dock to refuel for free.' : 'Dock to refuel — 1 credit per 2 fuel.'}</div>`;
    } else {
      html += `<div class="nav-line">${PLANET_TYPES[t.type].label} · ${t.designation} · ${dist} u away</div>`;
      html += `<div class="nav-line">Est. fuel to reach: ~${fuelEst} · Ring ${t.tier} — deeper pays more</div>`;
      if (t.scanned) {
        html += `<div class="nav-line">Ore ${resourcePips(t.resources.ore)} · Ice ${resourcePips(t.resources.ice)} · Xeno ${resourcePips(t.resources.xeno)}</div>`;
        html += `<div class="nav-line">${t.note}</div>`;
      } else {
        html += `<div class="nav-line dim">Unscanned — fly within ${state.scanRange} u and press SPACE.</div>`;
      }
      if (t.surveyed) html += `<div class="nav-line good">✓ Surveyed · +${t.dataValue} DATA banked</div>`;
    }
    nav.innerHTML = html;
  }

  // mission objectives checklist
  const objs = [
    { done: state.discoveries >= SURVEY_QUOTA, label: `Survey ${SURVEY_QUOTA} worlds (${state.discoveries}/${SURVEY_QUOTA})` },
    { done: state.objectives.deepCharted, label: 'Chart a deep-ring world (Ring 3+)' },
    { done: state.objectives.derelictFound, label: 'Answer a derelict encounter' },
  ];
  el('objectives-list').innerHTML = objs.map((o) => `<div class="objective-item${o.done ? ' done' : ''}">${o.done ? '✓' : '○'} ${o.label}</div>`).join('');

  // action buttons (planet-specific: stations never count as scan/land targets)
  const scanBody = state.mode === 'playing' ? scanTarget(state) : null;
  const landBody = state.mode === 'playing' ? landTarget(state) : null;
  const scanBtn = el('btn-scan');
  const landBtn = el('btn-land');
  scanBtn.disabled = !scanBody;
  landBtn.disabled = !landBody && !state.landing;
  scanBtn.textContent = scanBody ? `SCAN ${scanBody.name}  [SPACE]` : 'SCAN  [SPACE]';
  landBtn.textContent = state.landing
    ? `SURVEYING… ${Math.round((state.landing.t / state.landing.dur) * 100)}%`
    : landBody ? `LAND & SURVEY ${landBody.name}  [E]` : 'LAND & SURVEY  [E]';
  el('hint-line').textContent = state.docked
    ? 'DOCKED — refuelling…'
    : state.landing
      ? `Survey team on the surface of ${state.landing.body.name}…`
      : landBody
        ? 'In landing range — press E to survey this world.'
        : scanBody
          ? 'In scan range — press SPACE to scan.'
          : 'WASD / arrows to thrust · click a world to plot a course · deeper rings pay more.';

  // discovery log
  const logEl = el('log-list');
  logEl.innerHTML = state.log.map((e) => {
    const cls = e.kind === 'discovery' ? 'log-discovery' : e.kind === 'anomaly' ? 'log-anomaly' : e.kind === 'warn' ? 'log-warn' : 'log-info';
    return `<div class="log-entry ${cls}"><span class="log-sol">SOL ${e.sol} · ${e.clock}</span>${e.text}</div>`;
  }).join('') || '<div class="log-entry log-info">No discoveries yet — fly out and scan something.</div>';

  // banner — never over the title or debrief screens: a banner bleeding
  // through the debrief panel reads as a broken layout in a screenshot
  const banner = el('banner');
  if (state.banner && state.banner.t < state.banner.dur && state.mode !== 'debrief' && state.mode !== 'title') {
    banner.className = 'banner show ' + state.banner.kind;
    el('banner-title').textContent = state.banner.text;
    el('banner-sub').textContent = state.banner.sub;
  } else {
    banner.className = 'banner';
  }

  // anomaly encounter dialog
  const ev = state.event;
  el('event-dialog').classList.toggle('hidden', !ev);
  if (ev) {
    el('event-title').textContent = ev.def.title;
    el('event-text').textContent = `${ev.def.text} — on ${ev.body.name}.`;
    ev.def.choices.forEach((c, i) => {
      const btn = el(`evt-choice-${i}`);
      btn.innerHTML = `<b>[${c.key}] ${c.label}</b><span>${c.hint}</span>`;
    });
  }

  // station services panel, while docked
  const stn = el('station-panel');
  stn.classList.toggle('hidden', !state.docked);
  if (state.docked) {
    el('station-name').textContent = `${state.docked.name} · SERVICES`;
    el('station-list').innerHTML = UPGRADES.map((u, i) => {
      const owned = state.upgrades.includes(u.id);
      const afford = state.credits >= u.cost;
      return `<div class="station-item"><div><b>${u.name}</b><span>${u.desc}</span></div>` +
        `<button data-upgrade="${u.id}" ${owned || !afford ? 'disabled' : ''}>` +
        (owned ? 'INSTALLED ✓' : `${u.cost} CR [${i + 1}]`) + `</button></div>`;
    }).join('');
  }

  // overlays
  el('title-screen').classList.toggle('hidden', state.mode !== 'title');
  el('debrief-screen').classList.toggle('hidden', state.mode !== 'debrief');
  el('pause-screen').classList.toggle('hidden', state.mode !== 'paused');
  if (state.mode === 'debrief') {
    el('debrief-title').textContent = state.endReason === 'quota' ? 'SURVEY COMPLETE' : state.endReason === 'fuel' ? 'OUT OF FUEL' : 'MISSION TIME UP';
    el('debrief-sub').textContent = state.endReason === 'quota'
      ? 'Quota met — the Kestrel charted eight new worlds.'
      : state.endReason === 'fuel'
        ? 'The Kestrel ran dry and drifted. A rescue tug is on its way.'
        : 'Twelve sols are gone. The survey ends with what was found.';
    el('debrief-data').textContent = String(state.data);
    el('debrief-worlds').textContent = `${state.discoveries} / ${SURVEY_QUOTA}`;
    el('debrief-credits').textContent = String(state.credits);
    el('debrief-grade').textContent = state.grade;
  }
  if (state.mode === 'title') {
    el('title-seed').textContent = `STAR CHART SEED ${state.seed} · 12 WORLDS · 12 SOLS`;
  }
}
