// Anomaly encounters: a scan that finds something strange opens a choice.
// The discovery changes the next move — salvage it, risk it, or walk away.
// Resolving an encounter marks the world, so landing there never pays the
// same anomaly twice.
import { addLog } from './survey.js';

export const ENCOUNTERS = {
  derelict: {
    title: 'DERELICT STATION',
    text: 'The scan finds a dead station adrift off this world — hull intact, crew gone, cargo manifest still warm. Something here is worth a decision.',
    choices: [
      {
        key: '1',
        label: 'Salvage the wreck',
        hint: '+40 CREDITS now',
        apply(state, body) {
          state.credits += 40;
          return 'Salvaged the derelict: +40 CREDITS.';
        },
      },
      {
        key: '2',
        label: 'Board the derelict',
        hint: '+60 DATA · −8 FUEL',
        apply(state, body) {
          state.data += 60;
          state.fuel = Math.max(0, state.fuel - 8);
          return 'Boarded the derelict: black-box logs recovered, +60 DATA, −8 FUEL.';
        },
      },
    ],
  },
  'ion-storm': {
    title: 'ION STORM',
    text: 'Charged particles boil off this world in a storm front. Flying through it would fry the hull — but the readings it throws off are priceless.',
    choices: [
      {
        key: '1',
        label: 'Ride the storm',
        hint: '+40 DATA · −10 FUEL',
        apply(state, body) {
          state.data += 40;
          state.fuel = Math.max(0, state.fuel - 10);
          return 'Rode the ion storm: storm readings banked, +40 DATA, −10 FUEL.';
        },
      },
      {
        key: '2',
        label: 'Give it a wide berth',
        hint: 'Safe approach · no bonus',
        apply(state, body) {
          return 'Gave the ion storm a wide berth. Landing here will not scorch the hull.';
        },
      },
    ],
  },
  'fuel-cache': {
    title: 'FUEL CACHE',
    text: 'An old survey buoy marks a buried fuel cache on this world — enough to fill the tanks. A depot relay nearby would pay well for the coordinates instead.',
    choices: [
      {
        key: '1',
        label: 'Tap the cache',
        hint: '+30 FUEL now',
        apply(state, body) {
          state.fuel = Math.min(state.fuelMax, state.fuel + 30);
          return 'Tapped the fuel cache: +30 FUEL.';
        },
      },
      {
        key: '2',
        label: 'Sell the coordinates',
        hint: '+25 CREDITS now',
        apply(state, body) {
          state.credits += 25;
          return 'Sold the cache coordinates to the depot relay: +25 CREDITS.';
        },
      },
    ],
  },
  'rich-vein': {
    title: 'RICH VEIN',
    text: 'The scan lights up a mineral vein running under this world like a river of light. Mine it properly and the survey pays half again — or grab samples and move on.',
    choices: [
      {
        key: '1',
        label: 'Mine the vein',
        hint: 'Survey here pays +50% DATA',
        apply(state, body) {
          body.veinBonus = true;
          return 'Vein marked for mining: the survey here will pay +50% DATA.';
        },
      },
      {
        key: '2',
        label: 'Take samples',
        hint: '+25 DATA now',
        apply(state, body) {
          state.data += 25;
          return 'Took vein samples on the fly: +25 DATA.';
        },
      },
    ],
  },
};

// Open the encounter: freeze the game until the player picks.
export function openEncounter(state, body) {
  const def = ENCOUNTERS[body.anomaly];
  if (!def) return false;
  state.event = { body, anomaly: body.anomaly, def, t: 0 };
  state.mode = 'event';
  addLog(state, 'anomaly', `ANOMALY on ${body.name}: ${def.title} — a choice is waiting.`);
  return true;
}

// Apply a choice (index 0 or 1), log it, and resume play.
export function resolveEncounter(state, index) {
  const ev = state.event;
  if (!ev || !ev.def.choices[index]) return false;
  const choice = ev.def.choices[index];
  const outcome = choice.apply(state, ev.body);
  ev.body.anomalyResolved = true;
  if (ev.anomaly === 'derelict') state.objectives.derelictFound = true;
  addLog(state, 'discovery', `${choice.label} — ${ev.body.name}: ${outcome}`);
  state.banner = { text: `${choice.label} · ${ev.body.name}`, sub: outcome, t: 0, dur: 3.2, kind: 'discovery' };
  state.event = null;
  state.mode = 'playing';
  return true;
}
