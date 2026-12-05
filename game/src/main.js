// KESTREL SURVEY — boot: size the canvas, create the game, wire the buttons.
// ?seed=N picks the star chart; ?shot=start|cover|choice|play|scan|end builds
// a frozen deterministic scene for screenshots.
import { createGame, tryScan, tryLand } from './game.js';

const canvas = document.getElementById('game-canvas');

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;

const game = createGame(canvas, seed);
window.__kestrel = game;

window.addEventListener('resize', () => {
  fitCanvas();
  game.state.viewW = canvas.width;
  game.state.viewH = canvas.height;
});

document.getElementById('btn-start').addEventListener('click', () => game.start());
document.getElementById('btn-again').addEventListener('click', () => {
  game.reset();
  game.start();
});
document.getElementById('btn-resume').addEventListener('click', () => game.start());
document.getElementById('btn-scan').addEventListener('click', () => tryScan(game.state));
document.getElementById('btn-land').addEventListener('click', () => tryLand(game.state));
document.getElementById('evt-choice-0').addEventListener('click', () => game.resolveEvent(0));
document.getElementById('evt-choice-1').addEventListener('click', () => game.resolveEvent(1));
document.getElementById('station-list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-upgrade]');
  if (btn) game.buy(btn.dataset.upgrade);
});
