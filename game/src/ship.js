// Ship physics: thrust, drift and fuel burn for the survey ship Kestrel.
// Pure fixed-step math — the same inputs always give the same motion.
export const SHIP_THRUST = 300;      // acceleration, world units / s^2
export const SHIP_MAX_SPEED = 430;
export const SHIP_DRAG = 0.1;        // gentle drift damping, per second
export const FUEL_BURN_PER_SEC = 2.0;
export const FUEL_MAX = 100;

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    thrusting: false, thrustX: 0, thrustY: 0,
    flame: 0, // engine flame flicker, 0..1 (visual only)
  };
}

// input: {x, y} thrust direction, already normalised or zero. dt is a fixed step.
export function stepShip(ship, input, dt, fuel) {
  const mag = Math.hypot(input.x, input.y);
  ship.thrusting = mag > 0.05 && fuel > 0;
  if (ship.thrusting) {
    const nx = input.x / mag;
    const ny = input.y / mag;
    ship.vx += nx * SHIP_THRUST * dt;
    ship.vy += ny * SHIP_THRUST * dt;
    ship.thrustX = nx;
    ship.thrustY = ny;
    ship.angle = Math.atan2(ny, nx);
  } else {
    ship.thrustX = 0;
    ship.thrustY = 0;
  }
  // gentle drag keeps drift controllable without killing the feel of inertia
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.flame = ship.thrusting ? 0.65 + 0.35 * Math.sin(ship.x * 0.05 + ship.y * 0.05) : 0;
  return ship.thrusting ? FUEL_BURN_PER_SEC * dt : 0;
}

// Keep the ship inside the chart and bounce it softly off planet surfaces.
export function collideWorld(ship, planets, worldW, worldH) {
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > worldW - 40) { ship.x = worldW - 40; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > worldH - 40) { ship.y = worldH - 40; ship.vy = -Math.abs(ship.vy) * 0.4; }
  for (const p of planets) {
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = p.r + 14;
    if (d < min && d > 0.01) {
      ship.x = p.x + (dx / d) * min;
      ship.y = p.y + (dy / d) * min;
      const push = (dx / d) * ship.vx + (dy / d) * ship.vy;
      if (push < 0) {
        ship.vx -= (dx / d) * push * 1.6;
        ship.vy -= (dy / d) * push * 1.6;
      }
    }
  }
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
