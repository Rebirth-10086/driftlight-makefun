// discoveries.js — what a survey finds. Resolves a planet survey into an
// outcome: DATA earned, hazard damage suffered, and the relic or artifact the
// planet was hiding. The catalog of finds lives here; the log that records
// them lives in hud.js.

const FIND_TEXT = {
  ember: ['A river of black glass, still warm, mapped end to end.', 'Geothermal vents chiming like struck bells.', 'Obsidian shards arranged in a spiral no lava made.'],
  ocean: ['Reefs glowing in grammar-school patterns.', 'A trench choir: whale-song at forty hertz.', 'Tide-locked lagoons full of silver plankton.'],
  crystal: ['Spires that ring when the wind crosses them.', 'A prism cave splitting sunlight into weather.', 'Flats that hum the same note at dawn and dusk.'],
  verdant: ['Canopy seas rolling green to the horizon.', 'Spores that spell out the wind direction.', 'An orchard planted in rows, older than the star charts.'],
  barren: ['Impact glass pooled like a frozen sea.', 'A dry seabed scored with anchor drags.', 'Salt pillars standing in a perfect ring.'],
  ice: ['Geysers frozen mid-breath under the ice.', 'Methane lakes burning blue at their rims.', 'Aurora light trapped in a glacier, still moving.'],
  giant: ['Storm bands braided like rope.', 'A calm eye wide enough to hide a fleet.'],
};

const HAZARD_TEXT = {
  'ion storms': 'An ion storm clawed the landing frame.',
  'razor dust': 'Razor dust scoured the hull on descent.',
  'unstable crust': 'The crust shifted under the survey rig.',
  'solar flares': 'A flare burst caught the ship at perigee.',
  'predator blooms': 'Something in the bloom objected to being sampled.',
  'static fog': 'Static fog blinded the descent sensors.',
};

export function surveyOutcome(planet, rng) {
  const outcome = {
    kind: 'survey',
    planet,
    dataGain: 0,
    hullLoss: 0,
    text: '',
    artifact: null,
    relic: false,
    lifeform: null,
  };

  // A living world may give up the species the sector has been hiding.
  if (planet.lifeform && !planet.lifeformFound) {
    outcome.lifeform = planet.lifeform;
  }

  const finds = FIND_TEXT[planet.type] ?? FIND_TEXT.barren;
  outcome.text = finds[Math.floor(rng() * finds.length)];

  let gain = Math.round(planet.yieldBase * (0.85 + rng() * 0.35));

  if (planet.hazard && rng() < 0.55) {
    outcome.hullLoss = 6 + Math.floor(rng() * 9);
    gain = Math.max(2, Math.round(gain / 2));
    outcome.kind = 'hazard';
    outcome.text = `${HAZARD_TEXT[planet.hazard]} Half the samples were lost.`;
  }
  outcome.dataGain = gain;

  if (planet.hasRelic) {
    outcome.relic = true;
    outcome.kind = 'relic';
    outcome.dataGain += 60;
    outcome.text = `${planet.relicName} — surveyed, recorded, and left sleeping. Its chart alone is worth a fortune.`;
  }

  if (planet.artifact) {
    outcome.artifact = planet.artifact;
    outcome.kind = outcome.relic ? 'relic' : 'artifact';
    outcome.text += ` Beneath the survey site: ${planet.artifact.name}, intact and humming.`;
  }

  return outcome;
}

export function describePlanet(planet) {
  const spec = {
    ember: 'A world of cooled lava seas and live vents.',
    ocean: 'A world with no land worth naming.',
    crystal: 'A world grown, not formed.',
    verdant: 'A world breathing green.',
    barren: 'A world the light forgot.',
    ice: 'A world holding its breath under ice.',
    giant: 'A giant of hydrogen and weather.',
  };
  return spec[planet.type] ?? '';
}
