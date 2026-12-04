// ship.js — the survey ship: inertia flight, fuel burn, engine particles.
// The ship always drifts; thrust is a decision because every burn costs fuel.

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: 100, fuelMax: 100,
    hull: 100, hullMax: 100,
    data: 0, dataBanked: 0, dataEarned: 0,
    relics: 0,
    lifeforms: [],
    upgrades: { lens: false, sails: false, aegis: false },
    thrusting: false,
    particles: [],
    scoopGlow: 0,
  };
}

const THRUST = 165;          // units per second squared
const BURN = 3.1;            // fuel per second at full thrust
const DRAG = 0.14;           // gentle space drag so flights settle

export function stepShip(ship, input, dt) {
  const burnRate = ship.upgrades.sails ? BURN / 2 : BURN;
  let ax = 0, ay = 0;
  ship.thrusting = false;

  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;

  const mag = Math.hypot(ax, ay);
  if (mag > 0 && ship.fuel > 0) {
    ax = (ax / mag) * THRUST;
    ay = (ay / mag) * THRUST;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    ship.fuel = Math.max(0, ship.fuel - burnRate * dt);
    ship.thrusting = true;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    spawnExhaust(ship, dt);
  } else if (Math.hypot(ship.vx, ship.vy) > 4) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }

  const dragK = Math.max(0, 1 - DRAG * dt);
  ship.vx *= dragK;
  ship.vy *= dragK;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  for (const p of ship.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.life -= dt;
  }
  ship.particles = ship.particles.filter((p) => p.life > 0);
  if (ship.scoopGlow > 0) ship.scoopGlow = Math.max(0, ship.scoopGlow - dt * 2);
}

function spawnExhaust(ship, dt) {
  // A few particles a frame, born at the tail, living just long enough to read
  // as a bright plume that stretches when the ship accelerates.
  const back = ship.angle + Math.PI;
  const n = Math.round(90 * dt) + 1;
  for (let i = 0; i < n; i++) {
    const spread = (Math.random() - 0.5) * 0.5;
    const speed = 60 + Math.random() * 70;
    ship.particles.push({
      x: ship.x + Math.cos(back) * 14,
      y: ship.y + Math.sin(back) * 14,
      vx: ship.vx * 0.35 + Math.cos(back + spread) * speed,
      vy: ship.vy * 0.35 + Math.sin(back + spread) * speed,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
      size: 2 + Math.random() * 3.2,
    });
  }
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function damageHull(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
  return ship.hull <= 0;
}
