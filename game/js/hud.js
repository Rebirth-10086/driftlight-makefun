// hud.js — everything the player reads: the top gauges, the scan panel, the
// discovery log, toasts, and the starbase exchange. DOM, not canvas, so the
// numbers and the log stay crisp at any size.

import { PLANET_TYPES } from './galaxy.js';
import { describePlanet, } from './discoveries.js';
import { yieldEstimate } from './scanner.js';

export const DATA_GOAL = 300;
export const SURVEY_RANGE = 120;

export function grabHud() {
  const byId = (id) => document.getElementById(id);
  return {
    fuelFill: byId('fuel-fill'), fuelNum: byId('fuel-num'),
    dataNum: byId('data-num'), hullNum: byId('hull-num'),
    dayNum: byId('day-num'), relicNum: byId('relic-num'), lifeNum: byId('life-num'),
    courseLine: byId('course-line'), signalLine: byId('signal-line'),
    eventPanel: byId('eventpanel'), eventTitle: byId('event-title'),
    eventBody: byId('event-body'), eventChoices: byId('event-choices'),
    objective: byId('objective'), scanBody: byId('scan-body'),
    log: byId('log'), toast: byId('toast'),
    basePanel: byId('basepanel'), baseStatus: byId('base-status'),
    status: byId('status'),
  };
}

export function updateHud(hud, game) {
  const { ship } = game;
  hud.fuelFill.style.width = `${Math.max(0, (ship.fuel / ship.fuelMax) * 100)}%`;
  hud.fuelFill.style.background = ship.fuel < 22 ? '#ff7a5c' : '';
  hud.fuelNum.textContent = String(Math.ceil(ship.fuel));
  hud.dataNum.textContent = String(ship.data);
  hud.hullNum.textContent = String(Math.ceil(ship.hull));
  hud.dayNum.textContent = String(Math.floor(game.day));
  hud.relicNum.textContent = `${ship.relics} / 3`;
  hud.lifeNum.textContent = `${ship.lifeforms.length} / ${game.sector.lifeTotal}`;
  hud.objective.textContent = objectiveText(game);
  renderSignal(hud, game);
}

// The deep-signal readout: the ship's long-range ear, pointed at the nearest
// relic that has not been charted yet. Strength and bearing only — the
// hunting stays the player's, but it is no longer blind.
const BEARINGS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
function renderSignal(hud, game) {
  const { ship, sector } = game;
  let best = null, bestD = Infinity;
  for (const p of sector.planets) {
    if (!p.hasRelic || p.surveyed) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (!best) { hud.signalLine.classList.add('hidden'); return; }
  const strength = bestD < 1000 ? 'STRONG' : bestD < 1700 ? 'STEADY' : bestD < 2600 ? 'WEAK' : 'FAINT';
  const idx = ((Math.round(Math.atan2(best.y - ship.y, best.x - ship.x) / (Math.PI / 4)) % 8) + 8) % 8;
  hud.signalLine.textContent = `DEEP SIGNAL · ${strength} ${BEARINGS[idx]} — a relic sleeps that way`;
  hud.signalLine.classList.remove('hidden');
}

export function renderCourse(hud, game, text) {
  hud.courseLine.textContent = text;
  hud.courseLine.classList.toggle('hidden', !text);
}

// The encounter modal: title, the fiction, and one button per choice. A
// choice the ship cannot pay for is shown disabled with its reason.
export function renderEvent(hud, game, def, onChoose) {
  hud.eventTitle.textContent = def.title;
  hud.eventBody.textContent = def.body;
  hud.eventChoices.innerHTML = '';
  def.choices.forEach((choice, i) => {
    const row = document.createElement('div');
    row.className = 'event-row';
    const btn = document.createElement('button');
    btn.textContent = choice.label;
    const ok = choice.can(game);
    btn.disabled = !ok;
    if (!ok && choice.denied) btn.title = choice.denied;
    btn.addEventListener('click', () => onChoose(i));
    const hint = document.createElement('span');
    hint.className = 'event-hint';
    hint.textContent = ok ? (choice.hint ?? '') : (choice.denied ?? choice.hint ?? '');
    row.append(btn, hint);
    hud.eventChoices.append(row);
  });
  hud.eventPanel.classList.remove('hidden');
}

export function hideEvent(hud) {
  hud.eventPanel.classList.add('hidden');
}

function objectiveText(game) {
  const { ship } = game;
  if (game.won) return 'Survey complete — the sector is charted.';
  if (ship.relics < 3) return `Chart the relic sites (${ship.relics}/3) · bank ${DATA_GOAL} DATA at Halcyon (${ship.dataBanked}/${DATA_GOAL})`;
  if (ship.dataBanked < DATA_GOAL) return `Relics charted. Bank ${DATA_GOAL} DATA at Halcyon Starbase (${ship.dataBanked}/${DATA_GOAL})`;
  return 'All goals met — dock at Halcyon Starbase to complete the survey.';
}

export function addLog(hud, game, kind, html) {
  const li = document.createElement('li');
  li.className = `kind-${kind} fresh`;
  li.innerHTML = `<span class="day">DAY ${Math.floor(game.day)}</span> ${html}`;
  hud.log.prepend(li);
  while (hud.log.children.length > 40) hud.log.lastChild.remove();
  hud.status.textContent = li.textContent;
}

let toastTimer = 0;
export function showToast(hud, title, sub = '') {
  hud.toast.innerHTML = `${title}${sub ? `<span class="sub">${sub}</span>` : ''}`;
  hud.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hud.toast.classList.add('hidden'), 3600);
}

export function renderScanPanel(hud, game, onSurvey) {
  const contact = game.scanner.contact;
  if (!contact) {
    hud.scanBody.innerHTML = 'No contact. Fly close to a planet and press <b>SPACE</b> to pulse a scan.';
    return;
  }
  const spec = PLANET_TYPES[contact.type];
  const inRange = game.scanner.contactDist <= SURVEY_RANGE + contact.r;
  const rows = [
    ['Star', contact.system],
    ['Traits', contact.traits.join(' · ')],
    contact.hazard ? ['Hazard', `<span class="warn">${contact.hazard}</span>`] : ['Hazard', 'none read'],
    ['Signal', yieldEstimate(contact, game.ship)],
  ];
  if (contact.hasRelic) rows.push(['Deep signal', '<b style="color:#ffcf6e">RELIC SITE</b>']);
  if (contact.artifact && !contact.surveyed) rows.push(['Buried signal', 'something made, not grown']);

  let action = '';
  if (contact.type === 'giant') {
    action = '<p>Hold station inside the scoop ring (F) to skim fuel — mind the gravity well.</p>';
  } else if (contact.surveyed) {
    action = '<p>Surveyed. Its chart is filed in the log.</p>';
  } else if (inRange) {
    action = `<button id="survey-btn">SURVEY ${contact.name.toUpperCase()} — F</button>`;
  } else {
    action = '<p>Scanned. Close to survey distance to land a survey (F).</p>';
  }

  hud.scanBody.innerHTML = `
    <div class="pname">${contact.name}</div>
    <div class="ptype">${spec.label}</div>
    <p style="margin:6px 0 0">${describePlanet(contact)}</p>
    <table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
    ${action}`;
  const btn = document.getElementById('survey-btn');
  if (btn) btn.addEventListener('click', onSurvey);
}

export function renderBasePanel(hud, game) {
  const { ship } = game;
  hud.baseStatus.textContent =
    `Docked at Halcyon. You hold ${ship.data} DATA (${ship.dataBanked} banked toward the ${DATA_GOAL} goal). ` +
    `Fuel ${Math.ceil(ship.fuel)}/${ship.fuelMax} · Hull ${Math.ceil(ship.hull)}/${ship.hullMax}.`;
  document.getElementById('buy-fuel').disabled = ship.data < 4 || ship.fuel >= ship.fuelMax;
  document.getElementById('buy-hull').disabled = ship.data < 5 || ship.hull >= ship.hullMax;
  document.getElementById('bank-data').disabled = ship.data <= 0;
}
