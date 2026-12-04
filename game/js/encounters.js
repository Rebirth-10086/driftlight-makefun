// encounters.js — the sector talks back. Hand-written events that pause the
// flight with a choice: every one of them costs something, pays something, or
// changes what the ship does next, and every outcome is written to the
// discovery log. Definitions live here; main.js opens them and applies them.

function beaconEvent(planet) {
  return {
    id: 'beacon',
    title: 'DISTRESS BEACON',
    body: `A weak beacon pulses from the dark side of ${planet.name}: a prospector's skiff, `
      + 'holed and venting, its crew of two down to their last day of air. Your ship is the '
      + 'only hull in range. The tow will cost fuel you may want later.',
    choices: [
      {
        label: 'Burn 6 FUEL and take them aboard',
        hint: 'They pay in survey charts: +26 DATA',
        can: (game) => game.ship.fuel > 6,
        denied: 'Not enough fuel to tow.',
        apply(game, fx) {
          game.ship.fuel -= 6;
          game.ship.data += 26; game.ship.dataEarned += 26;
          fx.log('event', '<b>Rescue at the beacon.</b> Two prospectors, half-frozen and wholly grateful, pay in charts: +26 DATA, -6 FUEL.');
          fx.toast('RESCUED', '+26 DATA · −6 FUEL');
          fx.sound('trade');
        },
      },
      {
        label: 'Mark the beacon and fly on',
        hint: 'Halcyon will send a slower ship. Eventually.',
        can: () => true,
        apply(game, fx) {
          planet.beaconDone = true;
          fx.log('event', '<b>The beacon, marked.</b> You file its position with Halcyon and fly on. The log does not say what you were thinking.');
          fx.sound('denied');
        },
      },
    ],
  };
}

function derelictEvent(site) {
  return {
    id: 'derelict',
    title: 'THE QUIET HULL',
    body: `${site.name} turns slowly against the stars: a colony tender, dark for forty years, `
      + 'her holds sealed and her beacon long dead. Whatever she carries has waited this long. '
      + 'It can wait for a careful approach — or a brave one.',
    choices: [
      {
        label: 'Board her',
        hint: 'Her holds may be rich. Her decks may not be safe.',
        can: () => true,
        apply(game, fx, rng) {
          if (rng() < 0.62) {
            game.ship.data += 32; game.ship.dataEarned += 32;
            fx.log('event', `<b>Boarded ${site.name}.</b> Seed vaults and a captain's strongbox, untouched: +32 DATA.`);
            fx.toast('SALVAGE', '+32 DATA');
            fx.sound('discovery');
          } else {
            const dead = fx.damage(13);
            fx.log('event', `<b>${site.name} bit back.</b> A hold door gave way to hard vacuum and old ice: <b>-13 HULL</b>, +9 DATA in loose charts.`);
            game.ship.data += 9; game.ship.dataEarned += 9;
            fx.toast('HULL BREACH', '−13 HULL · +9 DATA');
            fx.sound('hazard');
            return dead;
          }
        },
      },
      {
        label: 'Strip her running lights from a distance',
        hint: 'Safe, slow, and worth less: +11 DATA',
        can: () => true,
        apply(game, fx) {
          game.ship.data += 11; game.ship.dataEarned += 11;
          fx.log('event', `<b>${site.name}, respected.</b> You take only what reaches out of the dark: charts and light-metal, +11 DATA.`);
          fx.sound('trade');
        },
      },
    ],
  };
}

function leviathanEvent(creature) {
  return {
    id: 'leviathan',
    title: 'SOMETHING VAST',
    body: 'It comes out of the nebula the way weather comes over a ridge: slowly, and then all '
      + 'at once. A mirrorback leviathan, longer than the ship, its hide catching starlight in '
      + 'slow waves. It has matched your course. It appears to be curious.',
    choices: [
      {
        label: 'Kill the engines and observe',
        hint: 'Let it come to you. Cataloguers dream of this.',
        can: () => true,
        apply(game, fx) {
          const found = fx.grantLifeform(creature.species);
          fx.log('life', `<b>LIFEFORM CATALOGUED — ${creature.species.name}.</b> ${creature.species.note} It watched the ship for an hour, then folded itself back into the nebula.`);
          fx.toast('LIFEFORM CATALOGUED', found);
          fx.sound('relic');
        },
      },
      {
        label: 'Give it a wide, respectful berth',
        hint: 'Some entries are not worth writing.',
        can: () => true,
        apply(game, fx) {
          fx.log('event', '<b>The vast thing, avoided.</b> You change course and do not look at the scanner for a while.');
          fx.sound('denied');
        },
      },
    ],
  };
}

function traderEvent(trader) {
  return {
    id: 'trader',
    title: 'THE UNLICENSED CHANDLER',
    body: 'A patched tender rides the belt\'s edge with its transponder off and its prices '
      + 'hand-painted on the hull. The chandler\'s fuel is "starbase grade, near enough", '
      + 'and starbase fuel has never been this cheap. There may be a reason for that.',
    choices: [
      {
        label: 'Buy 30 FUEL for 5 DATA — the painted price',
        hint: 'Cheap. Possibly too cheap.',
        can: (game) => game.ship.data >= 5 && game.ship.fuel < game.ship.fuelMax,
        denied: 'You cannot pay, or the tank is already full.',
        apply(game, fx, rng) {
          game.ship.data -= 5;
          if (rng() < 0.7) {
            game.ship.fuel = Math.min(game.ship.fuelMax, game.ship.fuel + 30);
            fx.log('event', '<b>The chandler\'s fuel burns clean.</b> +30 FUEL for 5 DATA. Sometimes the painted price is just a price.');
            fx.toast('REFUELLED', '+30 FUEL · −5 DATA');
          } else {
            game.ship.fuel = Math.min(game.ship.fuelMax, game.ship.fuel + 14);
            fx.log('event', '<b>The chandler\'s fuel was cut with coolant.</b> +14 FUEL for 5 DATA, and a lesson filed under prices.');
            fx.toast('CUT FUEL', '+14 FUEL · −5 DATA');
          }
          fx.sound('trade');
        },
      },
      {
        label: 'Pay the honest price: 30 FUEL for 9 DATA',
        hint: 'Sealed starbase stock, papers in order.',
        can: (game) => game.ship.data >= 9 && game.ship.fuel < game.ship.fuelMax,
        denied: 'You cannot pay, or the tank is already full.',
        apply(game, fx) {
          game.ship.data -= 9;
          game.ship.fuel = Math.min(game.ship.fuelMax, game.ship.fuel + 30);
          fx.log('event', '<b>Honest fuel from a dishonest postcode.</b> +30 FUEL for 9 DATA, seals unbroken.');
          fx.toast('REFUELLED', '+30 FUEL · −9 DATA');
          fx.sound('trade');
        },
      },
      {
        label: 'Decline, politely',
        hint: 'The belt provides. Probably.',
        can: () => true,
        apply(game, fx) {
          fx.log('event', '<b>The chandler, declined.</b> She doffs a helmet you cannot see and is gone into the belt.');
          fx.sound('denied');
        },
      },
    ],
  };
}

export function buildEncounter(kind, ref) {
  if (kind === 'beacon') return beaconEvent(ref);
  if (kind === 'derelict') return derelictEvent(ref);
  if (kind === 'leviathan') return leviathanEvent(ref);
  if (kind === 'trader') return traderEvent(ref);
  return null;
}
