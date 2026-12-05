// Canvas rendering: the star chart, the ship, scan pulses and the minimap.
// Everything is drawn from the seeded chart and the live game state.
import { PLANET_TYPES, STAR, WORLD_W, WORLD_H } from './starmap.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlanet(ctx, p, cam, time, vw, vh) {
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const t = PLANET_TYPES[p.type];
  // atmosphere glow
  const glow = ctx.createRadialGradient(sx, sy, p.r * 0.7, sx, sy, p.r * 1.7);
  glow.addColorStop(0, t.glow + '55');
  glow.addColorStop(1, t.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, p.r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // body
  const g = ctx.createRadialGradient(sx - p.r * 0.35, sy - p.r * 0.4, p.r * 0.1, sx, sy, p.r);
  g.addColorStop(0, t.light);
  g.addColorStop(0.45, t.base);
  g.addColorStop(1, t.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
  ctx.fill();
  // surface detail: gas bands or craters
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
  ctx.clip();
  if (p.type === 'gas') {
    for (const b of p.bands) {
      ctx.fillStyle = ['#ffffff22', '#00000026', '#ffd9a022'][b.shade];
      ctx.fillRect(sx - p.r, sy + b.y * p.r - (b.w * p.r) / 2, p.r * 2, b.w * p.r);
    }
    ctx.fillStyle = '#ff5a3c55';
    ctx.beginPath();
    ctx.ellipse(sx + p.r * 0.25, sy + p.r * 0.3, p.r * 0.34, p.r * 0.16, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#00000030';
    for (const c of p.craters) {
      const cx = sx + Math.cos(c.a) * c.d * p.r;
      const cy = sy + Math.sin(c.a) * c.d * p.r;
      ctx.beginPath();
      ctx.arc(cx, cy, c.r * p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.type === 'lava') {
      ctx.fillStyle = '#ffcf3dcc';
      for (const c of p.craters.slice(0, 3)) {
        const cx = sx + Math.cos(c.a) * c.d * p.r;
        const cy = sy + Math.sin(c.a) * c.d * p.r;
        ctx.beginPath();
        ctx.arc(cx, cy, c.r * p.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (p.type === 'ice' || p.type === 'terra') {
      ctx.fillStyle = '#ffffff30';
      ctx.beginPath();
      ctx.ellipse(sx, sy - p.r * 0.72, p.r * 0.8, p.r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // night side shade
  const shade = ctx.createLinearGradient(sx - p.r, sy - p.r, sx + p.r, sy + p.r);
  shade.addColorStop(0, '#00000000');
  shade.addColorStop(1, '#00000044');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - p.r, sy - p.r, p.r * 2, p.r * 2);
  ctx.restore();
  // gas giant ring
  if (p.type === 'gas') {
    ctx.strokeStyle = '#e8d5a855';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.r * 1.7, p.r * 0.42, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  // labels only where they cannot collide with the HUD: a label under a
  // side panel is readable only below that panel's bottom edge
  const navClear = sx > 265 || sy > 570;
  const logClear = sx < vw - 315 || sy > 480;
  const labelsClear = navClear && logClear && sy > 72 && sy < vh - 30;
  if (labelsClear) {
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.surveyed ? '#8fe388' : '#dfe9f5';
    ctx.fillText(p.name, sx, sy - p.r - 10);
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8fa3bd';
    ctx.fillText(`${PLANET_TYPES[p.type].label} · ${p.designation}`, sx, sy + p.r + 15);
    if (p.surveyed) {
      ctx.fillStyle = '#8fe388';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('✓ SURVEYED', sx, sy + p.r + 28);
    } else if (p.scanned) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('◉ SCANNED', sx, sy + p.r + 28);
    }
  }
  // survey radius hint when targeted
  if (p.targeted) {
    ctx.strokeStyle = '#ffd166aa';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, p.r + 55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStation(ctx, s, cam, time, vw, vh) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  const blink = 0.5 + 0.5 * Math.sin(time * 2 + s.x);
  ctx.fillStyle = s.kind === 'base' ? '#3fa9d8' : '#ffd166';
  ctx.strokeStyle = '#dfe9f5';
  ctx.lineWidth = 1.5;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-s.r * 0.55, -s.r * 0.55, s.r * 1.1, s.r * 1.1);
  ctx.strokeRect(-s.r * 0.55, -s.r * 0.55, s.r * 1.1, s.r * 1.1);
  ctx.restore();
  ctx.fillStyle = `rgba(255,255,255,${0.35 + blink * 0.6})`;
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, Math.PI * 2);
  ctx.fill();
  const navClear = sx > 265 || sy > 570;
  const logClear = sx < vw - 315 || sy > 480;
  const labelsClear = navClear && logClear && sy > 72 && sy < vh - 30;
  if (labelsClear) {
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#dfe9f5';
    ctx.fillText(s.name, sx, sy - s.r - 12);
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8fa3bd';
    ctx.fillText(s.kind === 'base' ? 'HOME BASE · free refuel' : 'FUEL DEPOT · refuel here', sx, sy + s.r + 15);
  }
}

function drawShip(ctx, ship, cam) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.18, 1.18);
  ctx.rotate(ship.angle);
  // engine flame
  if (ship.thrusting) {
    const fl = 16 + ship.flame * 14;
    const fg = ctx.createLinearGradient(-10, 0, -10 - fl, 0);
    fg.addColorStop(0, '#fff3b0');
    fg.addColorStop(0.5, '#ff9a3d');
    fg.addColorStop(1, '#ff5a3c00');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - fl, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // hull: a slim survey dart
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#16233a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -9);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3fa9d8';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-13, -2, 4, 4);
  ctx.restore();
  // soft glow under the ship
  const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 34);
  glow.addColorStop(0, '#3fa9d833');
  glow.addColorStop(1, '#3fa9d800');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 34, 0, Math.PI * 2);
  ctx.fill();
  // the ship's name, so the silhouette reads as the Kestrel at a glance
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc4e8';
  ctx.fillText('KESTREL', sx, sy + 30);
}

function drawMinimap(ctx, state, vw, vh) {
  const mw = 160;
  const mh = Math.round((190 * WORLD_H) / WORLD_W);
  const mx = 14;
  const my = vh - mh - 14;
  const kx = mw / WORLD_W;
  const ky = mh / WORLD_H;
  ctx.fillStyle = '#0a1220cc';
  roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 12, 8);
  ctx.fill();
  ctx.strokeStyle = '#2c3f5c';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(mx + STAR.x * kx, my + STAR.y * ky, 3.5, 0, Math.PI * 2);
  ctx.fill();
  for (const p of state.chart.planets) {
    ctx.fillStyle = p.surveyed ? '#8fe388' : p.scanned ? '#ffd166' : '#9fc4e8';
    ctx.beginPath();
    ctx.arc(mx + p.x * kx, my + p.y * ky, p.surveyed ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of state.chart.stations) {
    ctx.fillStyle = s.kind === 'base' ? '#3fa9d8' : '#ffd166';
    ctx.fillRect(mx + s.x * kx - 2, my + s.y * ky - 2, 4, 4);
  }
  // view rectangle
  ctx.strokeStyle = '#ffffff88';
  ctx.strokeRect(mx + state.cam.x * kx, my + state.cam.y * ky, vw * kx, vh * ky);
  // ship
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + state.ship.x * kx, my + state.ship.y * ky, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa3bd';
  ctx.fillText('STAR CHART', mx, my - 12);
}

// Deterministic landing vista: while the survey team is on the surface,
// the chart gives way to the world itself — sky, sun, horizon ridge, the
// landed Kestrel and its surveyors. Seeded from the planet, so a shot of
// the same landing always looks the same.
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawLandingVista(ctx, state, vw, vh) {
  const body = state.landing.body;
  const t = PLANET_TYPES[body.type];
  const prog = Math.min(1, state.landing.t / state.landing.dur);
  const rng = mulberry(hashSeed(state.seed + ':' + body.id));
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, vh);
  sky.addColorStop(0, '#04060f');
  sky.addColorStop(0.55, t.dark);
  sky.addColorStop(1, t.base);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, vw, vh);
  // stars in the sky
  for (let i = 0; i < 46; i++) {
    const sx = rng() * vw;
    const sy = rng() * vh * 0.45;
    ctx.fillStyle = `rgba(230,238,255,${0.25 + rng() * 0.55})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 0.6 + rng() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // low sun with glow (kept left of the log panel)
  const sunX = vw * 0.60;
  const sunY = vh * 0.30;
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  sg.addColorStop(0, '#fff3b0ee');
  sg.addColorStop(0.3, '#ffb34766');
  sg.addColorStop(1, '#ffb34700');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 20, 0, Math.PI * 2);
  ctx.fill();
  // far ridge
  const horizonY = vh * 0.62;
  ctx.fillStyle = t.dark;
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 30);
  for (let x = 0; x <= vw; x += 40) {
    ctx.lineTo(x, horizonY + 30 - rng() * 46 - Math.sin(x * 0.004) * 26);
  }
  ctx.lineTo(vw, vh);
  ctx.lineTo(0, vh);
  ctx.closePath();
  ctx.fill();
  // near ground
  ctx.fillStyle = '#00000038';
  ctx.beginPath();
  ctx.moveTo(0, vh * 0.78);
  for (let x = 0; x <= vw; x += 52) {
    ctx.lineTo(x, vh * 0.78 - rng() * 30);
  }
  ctx.lineTo(vw, vh);
  ctx.lineTo(0, vh);
  ctx.closePath();
  ctx.fill();
  // the landed Kestrel, nose up on the plain
  const lx = vw * 0.42;
  const ly = vh * 0.74;
  ctx.fillStyle = '#00000055';
  ctx.beginPath();
  ctx.ellipse(lx, ly + 12, 42, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#16233a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-13, -10);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-13, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3fa9d8';
  ctx.beginPath();
  ctx.arc(7, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // surveyors: two beacons walking the plain, lit by the scan
  for (let i = 0; i < 2; i++) {
    const px = lx + 90 + i * 70 + Math.sin(prog * 6 + i * 2.4) * 14;
    const py = vh * 0.76 + (i % 2) * 14;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(px, py - 8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dfe9f5';
    ctx.fillRect(px - 1.5, py - 8, 3, 9);
    const blink = 0.5 + 0.5 * Math.sin(state.time * 4 + i * 2);
    ctx.fillStyle = `rgba(255,90,60,${blink})`;
    ctx.beginPath();
    ctx.arc(px, py - 12, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // scan beam from the lander toward the ridge
  const beam = ctx.createLinearGradient(lx + 20, ly - 10, lx + 240, vh * 0.6);
  beam.addColorStop(0, 'rgba(127,212,192,0.35)');
  beam.addColorStop(1, 'rgba(127,212,192,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx + 20, ly - 10);
  ctx.lineTo(lx + 240, vh * 0.6 - 26);
  ctx.lineTo(lx + 240, vh * 0.6 + 10);
  ctx.closePath();
  ctx.fill();
  // caption + progress
  ctx.textAlign = 'left';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`SURFACE SURVEY · ${body.name}`, 40, vh - 118);
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#dfe9f5';
  ctx.fillText(`${PLANET_TYPES[body.type].label} · ${body.designation} — ${body.note}`, 40, vh - 96);
  ctx.fillStyle = '#1a2740';
  ctx.fillRect(40, vh - 82, 300, 6);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(40, vh - 82, 300 * prog, 6);
}

export function renderGame(ctx, state, vw, vh, time) {
  const cam = state.cam;
  // deep space backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, vh);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.55, '#0a1128');
  bg.addColorStop(1, '#0d0a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, vw, vh);
  // nebulae (parallax 0.25)
  for (const n of state.chart.nebulae) {
    const nx = n.x * 0.25 - cam.x * 0.25;
    const ny = n.y * 0.25 - cam.y * 0.25;
    const g = ctx.createRadialGradient(nx, ny, 10, nx, ny, n.r);
    g.addColorStop(0, `rgba(${n.color},0.20)`);
    g.addColorStop(1, `rgba(${n.color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(nx, ny, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // parallax starfield
  for (const s of state.chart.stars) {
    const par = 0.3 + s.layer * 0.3;
    let sx = (s.x * par - cam.x * par) % vw;
    let sy = (s.y * par - cam.y * par) % vh;
    if (sx < 0) sx += vw;
    if (sy < 0) sy += vh;
    const tw = 0.45 + 0.4 * Math.sin(time * 1.5 + s.tw);
    ctx.fillStyle = `rgba(230,238,255,${tw * (0.35 + s.layer * 0.3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
    // bright stars get a cross flare
    if (s.flare) {
      ctx.strokeStyle = `rgba(230,238,255,${tw * 0.5})`;
      ctx.lineWidth = 1;
      const f = s.r * 4;
      ctx.beginPath();
      ctx.moveTo(sx - f, sy);
      ctx.lineTo(sx + f, sy);
      ctx.moveTo(sx, sy - f);
      ctx.lineTo(sx, sy + f);
      ctx.stroke();
    }
  }
  // asteroid belt out in the deep rings
  for (const a of state.chart.asteroids || []) {
    const ax = a.x - cam.x;
    const ay = a.y - cam.y;
    if (ax < -10 || ax > vw + 10 || ay < -10 || ay > vh + 10) continue;
    ctx.fillStyle = a.shade;
    ctx.beginPath();
    ctx.arc(ax, ay, a.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // orbit rings around the star
  ctx.strokeStyle = '#ffffff14';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const ring = 330 + i * 96;
    ctx.beginPath();
    ctx.ellipse(STAR.x - cam.x, STAR.y - cam.y, ring, ring * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // ring zone labels: inner ring vs deep ring, where the map rewards going far
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5d7a9e';
  const innerTop = STAR.y - 330 * 0.82 - cam.y;
  if (innerTop > 66 && innerTop < vh - 8) ctx.fillText('INNER RING', STAR.x - cam.x, innerTop - 6);
  const deepTop = STAR.y - 1386 * 0.82 - cam.y;
  if (deepTop > 66 && deepTop < vh - 8) ctx.fillText('DEEP RING · DOUBLE DATA', STAR.x - cam.x, deepTop - 6);
  // the star
  const starX = STAR.x - cam.x;
  const starY = STAR.y - cam.y;
  const sg = ctx.createRadialGradient(starX, starY, 10, starX, starY, STAR.r * 2.6);
  sg.addColorStop(0, '#fff3b0ee');
  sg.addColorStop(0.25, '#ffb34788');
  sg.addColorStop(1, '#ffb34700');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(starX, starY, STAR.r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(starX - 18, starY - 18, 5, starX, starY, STAR.r);
  core.addColorStop(0, '#fffbe8');
  core.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(starX, starY, STAR.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(STAR.name, starX, starY - STAR.r - 12);

  // nav course line to the target
  if (state.target) {
    const t = state.target;
    ctx.strokeStyle = '#ffd166bb';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(state.ship.x - cam.x, state.ship.y - cam.y);
    ctx.lineTo(t.x - cam.x, t.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const midX = (state.ship.x + t.x) / 2 - cam.x;
    const midY = (state.ship.y + t.y) / 2 - cam.y;
    const dist = Math.round(Math.hypot(t.x - state.ship.x, t.y - state.ship.y));
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${dist} u · ~${Math.max(1, Math.round(dist / 380))} s`, midX, midY - 8);
  }

  for (const p of state.chart.planets) drawPlanet(ctx, p, cam, time, vw, vh);
  for (const s of state.chart.stations) drawStation(ctx, s, cam, time, vw, vh);

  // thrust particles
  for (const pt of state.particles) {
    ctx.fillStyle = `rgba(255,${150 + Math.floor(pt.life * 80)},60,${pt.life})`;
    ctx.beginPath();
    ctx.arc(pt.x - cam.x, pt.y - cam.y, 1 + pt.life * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // scan pulses
  for (const ring of state.scanRings) {
    const p = ring.t / ring.dur;
    ctx.strokeStyle = `rgba(127,212,192,${1 - p})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ring.x - cam.x, ring.y - cam.y, ring.r + p * 260, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127,212,192,${(1 - p) * 0.5})`;
    ctx.beginPath();
    ctx.arc(ring.x - cam.x, ring.y - cam.y, ring.r + p * 130, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawShip(ctx, state.ship, cam);

  drawMinimap(ctx, state, vw, vh);

  // landing: the chart gives way to the surface vista
  if (state.mode === 'landing' && state.landing) drawLandingVista(ctx, state, vw, vh);
}
