// Star chart generation: builds the whole survey map from one seed.
// Planets, stations, names, resources, anomalies and surface detail are all
// decided here, so a seed always means the same chart.
import { makeRng } from './rng.js';

export const WORLD_W = 3600;
export const WORLD_H = 2600;
export const STAR = { x: 1800, y: 1300, r: 90, name: 'HELIOS PRIME' };

const NAME_A = ['Tha', 'Vel', 'Kor', 'Zyn', 'Ash', 'Bel', 'Dra', 'Eo', 'Ith', 'Kael', 'Mor', 'Nyx', 'Orr', 'Pell', 'Quin', 'Rho', 'Syl', 'Tav', 'Ulm', 'Vex', 'Wyn', 'Xal', 'Yara', 'Zor'];
const NAME_B = ['lea', 'dor', 'mar', 'thos', 'ria', 'gan', 'vane', 'kira', 'nox', 'tal', 'bor', 'sheth', 'lune', 'fell', 'ara', 'ion', 'eth', 'ora'];

export const PLANET_TYPES = {
  terra:   { label: 'Ocean World',  base: '#2e7fb8', dark: '#123f63', light: '#7fd4c0', glow: '#3fa9d8' },
  desert:  { label: 'Desert World', base: '#c98f3d', dark: '#7a4d16', light: '#f2cd8a', glow: '#d8a24a' },
  ice:     { label: 'Ice World',    base: '#a8c8e0', dark: '#5d7f9e', light: '#eef7ff', glow: '#9fd0e8' },
  lava:    { label: 'Volcanic World', base: '#b03a1e', dark: '#4d130a', light: '#ff9a3d', glow: '#ff6a2a' },
  gas:     { label: 'Gas Giant',    base: '#d8b078', dark: '#8a6a3e', light: '#f4e2b8', glow: '#e0b878' },
  barren:  { label: 'Barren Rock',  base: '#8d8578', dark: '#4a443c', light: '#c9c0ae', glow: '#a89e8c' },
  jungle:  { label: 'Jungle World', base: '#2f7d3a', dark: '#123f1c', light: '#7fd07a', glow: '#4aa84f' },
  crystal: { label: 'Crystal World', base: '#8a5fc0', dark: '#3e2368', light: '#d0aef2', glow: '#a878e8' },
};

const TYPE_KEYS = Object.keys(PLANET_TYPES);

const SURVEY_NOTES = {
  terra: ['Subsurface ocean, bioluminescent plankton blooms.', 'Shallow seas hide reef chains rich in organics.', 'Rain cycles feed river deltas — a living world.'],
  desert: ['Buried riverbeds wind under the dunes.', 'Glass plains mark an ancient impact field.', 'Dust storms expose fossil seabeds.'],
  ice: ['Cryovolcanoes vent ammonia geysers.', 'A frozen sea hides liquid water below the crust.', 'Methane frost fields glitter at the poles.'],
  lava: ['Magma rivers carve fresh basalt channels.', 'Obsidian plains crack over a molten mantle.', 'Sulphur vents feed mineral-rich pools.'],
  gas: ['Storm bands churn helium rain below the clouds.', 'A great red vortex has raged for centuries.', 'Lightning storms light the upper atmosphere.'],
  barren: ['Crater floors hold exposed metal veins.', 'Ancient lava tubes offer natural shelter.', 'Regolith dust hides nickel-iron deposits.'],
  jungle: ['Canopy seas breathe oxygen into the air.', 'Spore forests glow at nightfall.', 'River networks braid through the green dark.'],
  crystal: ['Resonant crystal fields hum in the wind.', 'Prism caves split starlight into rainbows.', 'Growth lattices store charge like batteries.'],
};

const ANOMALIES = {
  'fuel-cache': { label: 'Fuel Cache', hint: 'Landing here refuels the Kestrel for free.' },
  derelict: { label: 'Derelict Station', hint: 'Salvage on landing pays +40 credits.' },
  'rich-vein': { label: 'Rich Vein', hint: 'Survey data here is worth double.' },
  'ion-storm': { label: 'Ion Storm', hint: 'Landing here burns +6 extra fuel.' },
};

function planetName(rng) {
  return (rng.pick(NAME_A) + rng.pick(NAME_B)).toUpperCase();
}

export function generateStarChart(seed) {
  const rng = makeRng('kestrel-chart-' + seed);
  const planets = [];
  const golden = 2.39996;
  for (let i = 0; i < 12; i++) {
    const type = TYPE_KEYS[i % TYPE_KEYS.length];
    const ring = 330 + i * 96 + rng.range(-28, 28);
    const angle = i * golden + rng.range(-0.22, 0.22);
    const x = STAR.x + Math.cos(angle) * ring;
    const y = STAR.y + Math.sin(angle) * ring * 0.82;
    const r = type === 'gas' ? rng.range(70, 88) : rng.range(34, 62);
    const tier = 1 + Math.floor(ring / 420); // deeper rings pay more
    const resources = {
      ore: rng.int(0, 3),
      ice: rng.int(0, 3),
      xeno: type === 'terra' || type === 'jungle' ? rng.int(1, 3) : rng.int(0, 2),
    };
    const anomalyKey = rng.chance(0.42) ? rng.pick(Object.keys(ANOMALIES)) : 'none';
    const craters = [];
    const craterCount = type === 'gas' ? 0 : rng.int(3, 7);
    for (let c = 0; c < craterCount; c++) {
      craters.push({ a: rng.range(0, Math.PI * 2), d: rng.range(0.1, 0.62), r: rng.range(0.08, 0.2) });
    }
    const bands = [];
    if (type === 'gas') {
      for (let b = 0; b < 5; b++) bands.push({ y: -0.7 + b * 0.35, w: rng.range(0.1, 0.22), shade: rng.pick([0, 1, 2]) });
    }
    planets.push({
      id: 'p' + i,
      name: planetName(rng),
      designation: 'K-' + (214 + i * 7) + String.fromCharCode(97 + (i % 5)),
      type,
      x, y, r, ring, tier,
      resources,
      anomaly: anomalyKey,
      dataValue: Math.round((60 + tier * 45 + (resources.ore + resources.ice + resources.xeno) * 15) * (anomalyKey === 'rich-vein' ? 2 : 1)),
      note: rng.pick(SURVEY_NOTES[type]),
      craters, bands,
      scanned: false,
      surveyed: false,
    });
  }

  const stations = [
    { id: 'base', name: 'MERIDIAN STATION', kind: 'base', x: 640, y: 1300, r: 34 },
    { id: 'depot1', name: 'DEPOT HALCYON', kind: 'depot', x: 2650, y: 620, r: 26 },
    { id: 'depot2', name: 'DEPOT VESPER', kind: 'depot', x: 2900, y: 2050, r: 26 },
  ];

  const stars = [];
  for (let i = 0; i < 900; i++) {
    stars.push({ x: rng.range(0, WORLD_W), y: rng.range(0, WORLD_H), r: rng.range(0.5, 1.9), layer: rng.int(0, 2), tw: rng.range(0, Math.PI * 2) });
  }
  // a few bright stars with cross flares, for depth in the field
  for (let i = 0; i < 20; i++) {
    stars.push({ x: rng.range(0, WORLD_W), y: rng.range(0, WORLD_H), r: rng.range(2.2, 3.1), layer: 2, tw: rng.range(0, Math.PI * 2), flare: true });
  }
  // asteroid belt: a rubble band out in the deep rings, for texture and cover
  const asteroids = [];
  for (let i = 0; i < 110; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = rng.range(1120, 1520);
    asteroids.push({
      x: STAR.x + Math.cos(a) * rad,
      y: STAR.y + Math.sin(a) * rad * 0.82,
      r: rng.range(1.5, 4.5),
      shade: rng.pick(['#6a7280', '#8a8578', '#556070']),
    });
  }
  const nebulae = [];
  const nebColors = ['58,110,180', '120,70,170', '40,140,130', '170,90,60'];
  for (let i = 0; i < 6; i++) {
    nebulae.push({ x: rng.range(200, WORLD_W - 200), y: rng.range(200, WORLD_H - 200), r: rng.range(380, 640), color: nebColors[i % nebColors.length] });
  }

  return { seed, planets, stations, stars, nebulae, asteroids };
}

export function anomalyInfo(key) {
  return ANOMALIES[key] || null;
}

export function typeLabel(type) {
  return PLANET_TYPES[type].label;
}
