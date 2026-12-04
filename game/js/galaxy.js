// galaxy.js — builds one DRIFTLIGHT sector from a seed: star systems, planets
// with traits and hazards, an asteroid belt, a nebula, and Halcyon Starbase.
// Everything is deterministic for a given seed, so a staged screenshot and a
// player's first flight see exactly the same sky.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WORLD = { w: 4200, h: 3000 };

export const PLANET_TYPES = {
  ember:   { label: 'Ember world',   yieldMin: 16, yieldMax: 28, hues: [18, 32],  traits: ['obsidian fields', 'geothermal vents', 'glass dunes'] },
  ocean:   { label: 'Ocean world',   yieldMin: 18, yieldMax: 30, hues: [205, 222], traits: ['biolume reefs', 'deep trenches', 'storm latitudes'] },
  crystal: { label: 'Crystal world', yieldMin: 24, yieldMax: 40, hues: [265, 190], traits: ['resonant spires', 'prism caves', 'singing flats'] },
  verdant: { label: 'Verdant world', yieldMin: 20, yieldMax: 34, hues: [130, 155], traits: ['canopy seas', 'spore meadows', 'ruined orchards'] },
  barren:  { label: 'Barren world',  yieldMin: 8,  yieldMax: 14, hues: [36, 48],  traits: ['impact glass', 'dry seabeds', 'salt pillars'] },
  ice:     { label: 'Ice world',     yieldMin: 14, yieldMax: 24, hues: [190, 205], traits: ['frozen geysers', 'methane lakes', 'aurora fields'] },
  giant:   { label: 'Gas giant',     yieldMin: 0,  yieldMax: 0,  hues: [28, 200], traits: ['hydrogen skimmings', 'storm eye', 'ring shepherds'] },
};

const HAZARDS = ['ion storms', 'razor dust', 'unstable crust', 'solar flares', 'predator blooms', 'static fog'];
const STAR_NAMES = ['Vey', 'Ostra', 'Kelm', 'Thren', 'Aurel'];
const NAME_A = ['Ka', 'Vor', 'Sel', 'Mir', 'Tha', 'Ond', 'Ru', 'Ze', 'Hal', 'Isk'];
const NAME_B = ['ara', 'une', 'ilo', 'essa', 'orn', 'athi', 'ek', 'ova', 'im', 'aste'];

export const RELIC_NAMES = ['The Sunken Choir', 'The Gate of Nine Bells', "The Cartographer's Tomb"];
export const ARTIFACTS = [
  { id: 'lens', name: 'Lens of Vey', effect: 'Scanner reach +50%, exact survey yields on scan.' },
  { id: 'sails', name: 'Ion Sails', effect: 'Thrusters burn half the fuel.' },
  { id: 'aegis', name: 'Aegis Lattice', effect: 'Hull reinforced: +50 maximum hull.' },
];

function planetName(rng) {
  return NAME_A[Math.floor(rng() * NAME_A.length)] + NAME_B[Math.floor(rng() * NAME_B.length)];
}

export function generateSector(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const systems = [];
  const planets = [];

  const anchors = [
    { x: 950, y: 700 }, { x: 2050, y: 480 }, { x: 3250, y: 760 },
    { x: 1450, y: 2050 }, { x: 2950, y: 2150 },
  ];

  anchors.forEach((anchor, si) => {
    const star = {
      name: STAR_NAMES[si],
      x: anchor.x + (rng() - 0.5) * 240,
      y: anchor.y + (rng() - 0.5) * 240,
      r: 34 + rng() * 16,
      hue: [45, 200, 18, 265, 130][si],
    };
    const system = { star, planets: [] };
    const count = 2 + Math.floor(rng() * 3);
    const typePool = ['ember', 'ocean', 'crystal', 'verdant', 'barren', 'ice'];
    for (let i = 0; i < count; i++) {
      const type = si === 1 && i === 0 ? 'giant' : typePool[Math.floor(rng() * typePool.length)];
      const spec = PLANET_TYPES[type];
      const planet = {
        id: `p${planets.length}`,
        name: planetName(rng),
        system: star.name,
        type,
        cx: star.x, cy: star.y,
        orbitR: 170 + i * 118 + rng() * 40,
        angle: rng() * Math.PI * 2,
        speed: (0.008 + rng() * 0.01) * (rng() < 0.5 ? 1 : -1),
        x: 0, y: 0,
        r: type === 'giant' ? 58 + rng() * 12 : 30 + rng() * 16,
        hue: spec.hues[Math.floor(rng() * spec.hues.length)],
        traits: [...spec.traits].sort(() => rng() - 0.5).slice(0, 2),
        hazard: rng() < 0.45 ? HAZARDS[Math.floor(rng() * HAZARDS.length)] : null,
        yieldBase: spec.yieldMin + Math.floor(rng() * (spec.yieldMax - spec.yieldMin + 1)),
        scanned: false, surveyed: false,
        hasRelic: false, relicName: null,
        artifact: null,
      };
      planet.x = planet.cx + Math.cos(planet.angle) * planet.orbitR;
      planet.y = planet.cy + Math.sin(planet.angle) * planet.orbitR;
      system.planets.push(planet);
      planets.push(planet);
    }
    systems.push(system);
  });

  // Relics sleep in the three farthest systems; artifacts hide mid-sector.
  const farSystems = systems.slice(2);
  farSystems.forEach((system, i) => {
    const host = system.planets.find((p) => p.type !== 'giant') ?? system.planets[0];
    host.hasRelic = true;
    host.relicName = RELIC_NAMES[i];
  });
  const midPlanets = planets.filter((p) => !p.hasRelic && p.type !== 'giant').slice(2, 8);
  ARTIFACTS.forEach((artifact, i) => {
    const host = midPlanets[(i * 2) % midPlanets.length];
    if (host && !host.artifact) host.artifact = artifact;
  });

  const belt = [];
  for (let i = 0; i < 110; i++) {
    const t = rng();
    belt.push({
      x: 300 + t * 3600 + (rng() - 0.5) * 130,
      y: 1420 + Math.sin(t * 9) * 120 + (rng() - 0.5) * 150,
      r: 5 + rng() * 13,
      spin: rng() * Math.PI * 2,
    });
  }

  const nebula = { cx: 3560, cy: 420, blobs: [] };
  for (let i = 0; i < 30; i++) {
    nebula.blobs.push({
      x: nebula.cx + (rng() - 0.5) * 760,
      y: nebula.cy + (rng() - 0.5) * 520,
      r: 90 + rng() * 170,
      hue: rng() < 0.5 ? 272 : 186,
    });
  }

  const starfield = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 210; i++) {
      starfield.push({ x: rng() * WORLD.w, y: rng() * WORLD.h, layer, s: 0.6 + rng() * 1.7, tw: rng() * Math.PI * 2 });
    }
  }

  return {
    seed,
    systems,
    planets,
    belt,
    nebula,
    starfield,
    starbase: { name: 'Halcyon Starbase', x: 480, y: 1520, r: 46 },
  };
}

export function stepOrbits(sector, dt) {
  for (const planet of sector.planets) {
    planet.angle += planet.speed * dt;
    planet.x = planet.cx + Math.cos(planet.angle) * planet.orbitR;
    planet.y = planet.cy + Math.sin(planet.angle) * planet.orbitR;
  }
}
