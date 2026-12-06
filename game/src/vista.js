// Landing vista: while the survey team is on the surface, the chart gives
// way to the world itself — sky, sun and a moon overhead, ridges, the
// landed Kestrel, its rover and its surveyors. Seeded from the planet, so a
// shot of the same landing always looks the same.
import { PLANET_TYPES } from './starmap.js';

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

// Surface features that say what kind of world this is, drawn per type.
function drawSurfaceFeatures(ctx, rng, type, vw, vh, horizonY) {
  if (type === 'crystal') {
    // resonant crystal spires catching the light
    for (let i = 0; i < 7; i++) {
      const x = rng() * vw;
      const h = 40 + rng() * 90;
      const w = 10 + rng() * 14;
      const g = ctx.createLinearGradient(x, horizonY - h, x, horizonY + 10);
      g.addColorStop(0, '#e8d0ff');
      g.addColorStop(0.6, '#a878e8');
      g.addColorStop(1, '#3e2368');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - w, horizonY + 10);
      ctx.lineTo(x - w * 0.3, horizonY - h);
      ctx.lineTo(x + w * 0.4, horizonY - h * 0.7);
      ctx.lineTo(x + w, horizonY + 10);
      ctx.closePath();
      ctx.fill();
    }
  } else if (type === 'lava') {
    // glowing cracks across the basalt
    for (let i = 0; i < 6; i++) {
      const x = rng() * vw;
      const y = horizonY + 20 + rng() * (vh - horizonY - 40);
      ctx.strokeStyle = `rgba(255,${120 + Math.floor(rng() * 80)},40,${0.5 + rng() * 0.4})`;
      ctx.lineWidth = 2 + rng() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 30 + rng() * 50, y + (rng() - 0.5) * 24);
      ctx.lineTo(x + 70 + rng() * 60, y + (rng() - 0.5) * 30);
      ctx.stroke();
    }
  } else if (type === 'ice') {
    // ice shards glinting on the plain
    for (let i = 0; i < 9; i++) {
      const x = rng() * vw;
      const y = horizonY + 14 + rng() * (vh - horizonY - 30);
      ctx.fillStyle = 'rgba(238,247,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(x, y - 16 - rng() * 14);
      ctx.lineTo(x + 7, y);
      ctx.lineTo(x - 7, y);
      ctx.closePath();
      ctx.fill();
    }
  } else if (type === 'jungle') {
    // spore glow in the dark undergrowth
    for (let i = 0; i < 12; i++) {
      const x = rng() * vw;
      const y = horizonY + 10 + rng() * (vh - horizonY - 20);
      ctx.fillStyle = `rgba(127,208,122,${0.35 + rng() * 0.45})`;
      ctx.beginPath();
      ctx.arc(x, y, 2 + rng() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // craters and boulders for the dry worlds
    for (let i = 0; i < 8; i++) {
      const x = rng() * vw;
      const y = horizonY + 16 + rng() * (vh - horizonY - 40);
      const r = 4 + rng() * 12;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.2, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawLandingVista(ctx, state, vw, vh) {
  const body = state.landing.body;
  const t = PLANET_TYPES[body.type];
  const prog = Math.min(1, state.landing.t / state.landing.dur);
  const rng = mulberry(hashSeed(state.seed + ':' + body.id));
  // sky — the world's own colours, stronger than the chart's dark space
  const sky = ctx.createLinearGradient(0, 0, 0, vh);
  sky.addColorStop(0, '#04060f');
  sky.addColorStop(0.45, t.dark);
  sky.addColorStop(0.75, t.base);
  sky.addColorStop(1, t.dark);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, vw, vh);
  // stars in the sky
  for (let i = 0; i < 60; i++) {
    const sx = rng() * vw;
    const sy = rng() * vh * 0.45;
    ctx.fillStyle = `rgba(230,238,255,${0.25 + rng() * 0.55})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 0.6 + rng() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // a moon overhead, so the sky reads as a place, not a backdrop — kept
  // clear of both side panels (nav ends x=264, log starts x=968 at 1280w)
  const moonX = vw * 0.38;
  const moonY = vh * 0.13;
  const moonR = 26 + rng() * 14;
  const mg = ctx.createRadialGradient(moonX - moonR * 0.3, moonY - moonR * 0.3, moonR * 0.1, moonX, moonY, moonR);
  mg.addColorStop(0, '#fdfdf4');
  mg.addColorStop(1, '#9a94a8');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(moonX + (rng() - 0.5) * moonR, moonY + (rng() - 0.5) * moonR, 3 + rng() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fa3bd';
  ctx.fillText('MOON · ' + body.name.toUpperCase() + '-I', moonX, moonY + moonR + 16);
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
  // mid ridge, a lighter band for depth
  ctx.fillStyle = t.base;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 70);
  for (let x = 0; x <= vw; x += 52) {
    ctx.lineTo(x, horizonY + 70 - rng() * 30 - Math.sin(x * 0.006 + 2) * 18);
  }
  ctx.lineTo(vw, vh);
  ctx.lineTo(0, vh);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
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
  // what makes this world itself
  drawSurfaceFeatures(ctx, rng, body.type, vw, vh, horizonY);
  // the landed Kestrel, nose up on the plain — big enough to read as a ship
  const lx = vw * 0.40;
  const ly = vh * 0.72;
  ctx.fillStyle = '#00000055';
  ctx.beginPath();
  ctx.ellipse(lx, ly + 16, 62, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(-0.5);
  ctx.scale(1.7, 1.7);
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
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-14, -2, 4, 4);
  ctx.restore();
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc4e8';
  ctx.fillText('KESTREL · LANDED', lx, ly + 34);
  // the survey rover, parked by the lander with its mast up
  const rx = lx + 120;
  const ry = vh * 0.755;
  ctx.fillStyle = '#00000055';
  ctx.beginPath();
  ctx.ellipse(rx, ry + 8, 26, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8d6e8';
  ctx.fillRect(rx - 18, ry - 8, 36, 10);
  ctx.fillStyle = '#3fa9d8';
  ctx.fillRect(rx - 8, ry - 16, 16, 8);
  ctx.strokeStyle = '#dfe9f5';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rx + 4, ry - 16);
  ctx.lineTo(rx + 4, ry - 28);
  ctx.stroke();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(rx + 4, ry - 30, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16233a';
  ctx.beginPath();
  ctx.arc(rx - 11, ry + 4, 5, 0, Math.PI * 2);
  ctx.arc(rx + 11, ry + 4, 5, 0, Math.PI * 2);
  ctx.fill();
  // surveyors: two beacons walking the plain, lit by the scan
  for (let i = 0; i < 2; i++) {
    const px = lx + 200 + i * 80 + Math.sin(prog * 6 + i * 2.4) * 14;
    const py = vh * 0.76 + (i % 2) * 16;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(px, py - 10, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dfe9f5';
    ctx.fillRect(px - 2, py - 10, 4, 11);
    const blink = 0.5 + 0.5 * Math.sin(state.time * 4 + i * 2);
    ctx.fillStyle = `rgba(255,90,60,${blink})`;
    ctx.beginPath();
    ctx.arc(px, py - 15, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // scan beam from the lander toward the ridge
  const beam = ctx.createLinearGradient(lx + 30, ly - 14, lx + 320, vh * 0.6);
  beam.addColorStop(0, 'rgba(127,212,192,0.35)');
  beam.addColorStop(1, 'rgba(127,212,192,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx + 30, ly - 14);
  ctx.lineTo(lx + 320, vh * 0.6 - 26);
  ctx.lineTo(lx + 320, vh * 0.6 + 10);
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
