// course.js — plotting a course. Click a star and the ship's computer lays a
// dashed line across the dark and prices the trip before you commit to it:
// the fuel the burn will take and the days it will eat, at the ship's current
// burn rate — Ion Sails halve both numbers, and the readout says so.

export const CRUISE_SPEED = 150; // units per second, a planning figure
const DAY_SECONDS = 12;          // one survey day per 12 seconds of flight

export function plotCourse(ship, target) {
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const seconds = dist / CRUISE_SPEED;
  const burnRate = ship.upgrades.sails ? 3.1 / 2 : 3.1;
  const fuel = Math.min(ship.fuelMax, Math.round(seconds * burnRate * 0.55));
  return {
    x: target.x, y: target.y,
    name: target.name,
    dist: Math.round(dist),
    fuel,
    days: Math.max(1, Math.round(seconds / DAY_SECONDS)),
    enough: ship.fuel >= fuel,
  };
}

export function courseText(course) {
  if (!course) return '';
  const fuelPart = course.enough
    ? `≈${course.fuel} FUEL`
    : `≈${course.fuel} FUEL — MORE THAN THE TANK HOLDS IN REACH`;
  return `COURSE → ${course.name.toUpperCase()} · ${course.dist} · ${fuelPart} · ≈${course.days} DAY${course.days === 1 ? '' : 'S'}`;
}
