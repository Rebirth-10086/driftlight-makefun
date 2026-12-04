// scanner.js — the scan pulse: an expanding ring fired from the ship that
// answers with a planet's traits, hazards and survey yield when it washes over
// it. A deeper lens (an artifact upgrade) reaches further and reads exactly.

export const SCAN_COST = 2;
export const SCAN_COOLDOWN = 1.1;

export function scanRange(ship) {
  return ship.upgrades.lens ? 400 : 265;
}

export function createScanner() {
  return { pulses: [], cooldown: 0, contact: null };
}

export function fireScan(scanner, ship) {
  if (scanner.cooldown > 0 || ship.fuel < SCAN_COST) return false;
  ship.fuel -= SCAN_COST;
  scanner.cooldown = SCAN_COOLDOWN;
  scanner.pulses.push({ x: ship.x, y: ship.y, r: 12, max: scanRange(ship), hit: new Set() });
  return true;
}

export function stepScanner(scanner, sector, ship, dt, onReveal) {
  if (scanner.cooldown > 0) scanner.cooldown -= dt;
  const speed = 340;
  for (const pulse of scanner.pulses) {
    pulse.r += speed * dt;
    for (const planet of sector.planets) {
      if (pulse.hit.has(planet.id)) continue;
      const d = Math.hypot(planet.x - pulse.x, planet.y - pulse.y);
      if (d <= pulse.r + planet.r && d >= pulse.r - planet.r - 30) {
        pulse.hit.add(planet.id);
        if (!planet.scanned) {
          planet.scanned = true;
          onReveal(planet);
        }
        scanner.contact = planet;
      }
    }
  }
  scanner.pulses = scanner.pulses.filter((p) => p.r < p.max);

  // The contact is whatever scanned planet is nearest right now; the survey
  // button and panel both key off it.
  let best = null, bestD = Infinity;
  for (const planet of sector.planets) {
    if (!planet.scanned) continue;
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (d < bestD) { bestD = d; best = planet; }
  }
  scanner.contact = best;
  scanner.contactDist = bestD;
  return scanner.contact;
}

export function yieldEstimate(planet, ship) {
  if (planet.type === 'giant') return 'Scoop fuel from the upper atmosphere';
  if (ship.upgrades.lens) return `Survey yield: ${planet.yieldBase} DATA`;
  const low = Math.max(1, Math.round(planet.yieldBase * 0.7));
  const high = Math.round(planet.yieldBase * 1.3);
  return `Survey yield: roughly ${low}–${high} DATA`;
}
