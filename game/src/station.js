// Station services: what a docked ship can buy. Credits stop being dead
// weight once the Kestrel can spend them on a bigger tank, a longer scan
// reach, or a survey drone — each one changes how the next leg is flown.
import { addLog } from './survey.js';

export const UPGRADES = [
  {
    id: 'tank',
    name: 'Extended Tanks',
    desc: '+25 max fuel, tanks topped up now',
    cost: 40,
    apply(state) {
      state.fuelMax += 25;
      state.fuel = Math.min(state.fuelMax, state.fuel + 25);
    },
  },
  {
    id: 'scanner',
    name: 'Long-Range Scanner',
    desc: 'Scan range 300 → 450 u',
    cost: 50,
    apply(state) {
      state.scanRange += 150;
    },
  },
  {
    id: 'drone',
    name: 'Survey Drone',
    desc: 'Every survey pays +25% DATA',
    cost: 60,
    apply(state) {
      state.dataBonus *= 1.25;
    },
  },
];

// Buy an upgrade while docked. Returns true on a completed purchase.
export function buyUpgrade(state, id) {
  if (!state.docked) return false;
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || state.upgrades.includes(id)) return false;
  if (state.credits < up.cost) return false;
  state.credits -= up.cost;
  state.upgrades.push(id);
  up.apply(state);
  addLog(state, 'discovery', `Installed ${up.name} at ${state.docked.name} — ${up.desc}. −${up.cost} CREDITS.`);
  state.banner = { text: `${up.name} INSTALLED`, sub: up.desc, t: 0, dur: 2.6, kind: 'discovery' };
  return true;
}
