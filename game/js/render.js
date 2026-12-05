// render.js — draws the sector: parallax starfield, nebula, suns, planets that
// read as places, the belt, Halcyon Starbase, scan rings, and the ship with
// its engine plume. Pure canvas, no images.

import { WORLD } from './galaxy.js';

function hashCode(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

export function createCamera() {
  return { x: 0, y: 0 };
}

export function followCamera(cam, ship, view) {
  cam.x += (ship.x - view.w / 2 - cam.x) * 0.12;
  cam.y += (ship.y - view.h / 2 - cam.y) * 0.12;
}

export function drawScene(ctx, game, view, time) {
  const { sector, ship, scanner } = game;
  const cam = game.camera;
  ctx.fillStyle = '#04070d';
  ctx.fillRect(0, 0, view.w, view.h);

  // Parallax starfield: far layers drift slower than the world.
  for (const s of sector.starfield) {
    const par = 0.25 + s.layer * 0.22;
    const x = s.x - cam.x * par;
    const y = s.y - cam.y * par;
    if (x < -4 || y < -4 || x > view.w + 4 || y > view.h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = (0.35 + s.layer * 0.25) * tw;
    ctx.fillStyle = '#cfe4ff';
    ctx.fillRect(x, y, s.s, s.s);
  }
  ctx.globalAlpha = 1;

  const toScreen = (x, y) => [x - cam.x, y - cam.y];
  const visible = (x, y, r) => x > cam.x - r && y > cam.y - r && x < cam.x + view.w + r && y < cam.y + view.h + r;

  // Nebula: soft overlapping veils, drawn under everything world-locked.
  // Each blob is laid down twice — a wide faint halo, then a denser core —
  // so the veils read as weather with depth, not as flat wallpaper.
  for (const b of sector.nebula.blobs) {
    if (!visible(b.x, b.y, b.r * 1.6)) continue;
    const [x, y] = toScreen(b.x, b.y);
    const halo = ctx.createRadialGradient(x, y, 0, x, y, b.r * 1.6);
    halo.addColorStop(0, `hsla(${b.hue}, 80%, 60%, 0.055)`);
    halo.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y, b.r * 1.6, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(x, y, 0, x, y, b.r);
    g.addColorStop(0, `hsla(${b.hue}, 80%, 60%, 0.16)`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, b.r, 0, Math.PI * 2); ctx.fill();
  }

  // Orbit rings.
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.13)';
  ctx.lineWidth = 1;
  for (const system of sector.systems) {
    for (const p of system.planets) {
      const [x, y] = toScreen(p.cx, p.cy);
      ctx.beginPath(); ctx.arc(x, y, p.orbitR, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Suns.
  for (const system of sector.systems) {
    const star = system.star;
    if (!visible(star.x, star.y, star.r * 4)) continue;
    const [x, y] = toScreen(star.x, star.y);
    const g = ctx.createRadialGradient(x, y, 0, x, y, star.r * 4.0);
    g.addColorStop(0, `hsla(${star.hue}, 95%, 72%, 0.9)`);
    g.addColorStop(0.25, `hsla(${star.hue}, 90%, 55%, 0.42)`);
    g.addColorStop(1, 'hsla(0,0%,0%,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, star.r * 4.0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `hsl(${star.hue}, 95%, 78%)`;
    ctx.beginPath(); ctx.arc(x, y, star.r * 0.55, 0, Math.PI * 2); ctx.fill();
    label(ctx, x, y - star.r - 16, star.name.toUpperCase(), '#9fc3e8');
  }

  drawStarbase(ctx, sector.starbase, toScreen, time);
  drawBelt(ctx, sector, toScreen, visible, time);

  for (const planet of sector.planets) {
    if (!visible(planet.x, planet.y, planet.r * 2)) continue;
    drawPlanet(ctx, planet, toScreen, time);
  }

  drawEncounterSites(ctx, sector, toScreen, visible, time);

  // The plotted course: a dashed line across the dark to the target star,
  // with a reticle that breathes. Drawn under the ship, over the sky.
  if (game.course) {
    const [sx, sy] = toScreen(ship.x, ship.y);
    const [tx, ty] = toScreen(game.course.x, game.course.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 207, 110, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -time * 26;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    const rr = 15 + 2.5 * Math.sin(time * 3);
    ctx.strokeStyle = 'rgba(255, 207, 110, 0.95)';
    ctx.beginPath(); ctx.arc(tx, ty, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    label(ctx, tx, ty - rr - 10, `COURSE: ${game.course.name.toUpperCase()}`, '#ffcf6e');
  }

  // Scan pulses: expanding rings that thin as they travel.
  for (const pulse of scanner.pulses) {
    const [x, y] = toScreen(pulse.x, pulse.y);
    const fade = 1 - pulse.r / pulse.max;
    ctx.strokeStyle = `rgba(110, 231, 255, ${0.55 * fade})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, pulse.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(110, 231, 255, ${0.25 * fade})`;
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y, pulse.r - 5, 0, Math.PI * 2); ctx.stroke();
  }

  drawShip(ctx, ship, toScreen, time);

  // Edge arrow home: a small chevron at the screen edge pointing to the base.
  drawHomeArrow(ctx, game, view);

  drawMinimap(ctx, game, view, time);
}

// The chart table in the corner: the whole sector at a glance. Stars and the
// starbase are charted from the start; planets appear once scanned, relic
// sites glint gold once read, and the white frame is what the main view sees.
function drawMinimap(ctx, game, view, time) {
  const { sector, ship } = game;
  const w = 224, h = 158;
  const x0 = 14, y0 = view.h - h - 36;
  const kx = w / WORLD.w, ky = h / WORLD.h;
  const px = (x) => x0 + x * kx;
  const py = (y) => y0 + y * ky;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 22, 0.78)';
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();

  for (const system of sector.systems) {
    ctx.fillStyle = `hsl(${system.star.hue}, 90%, 68%)`;
    ctx.beginPath(); ctx.arc(px(system.star.x), py(system.star.y), 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of sector.planets) {
    if (!p.scanned && !p.surveyed) continue;
    ctx.fillStyle = p.hasRelic ? '#ffcf6e' : 'rgba(210, 228, 245, 0.85)';
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.hasRelic ? 2.6 : 1.8, 0, Math.PI * 2); ctx.fill();
  }
  const b = sector.starbase;
  ctx.fillStyle = '#7fd4e8';
  ctx.fillRect(px(b.x) - 3, py(b.y) - 3, 6, 6);

  // The viewport frame, then the ship as a pulsing blip.
  ctx.strokeStyle = 'rgba(223, 233, 245, 0.4)';
  ctx.strokeRect(px(game.camera.x), py(game.camera.y), view.w * kx, view.h * ky);
  const pulse = 2.2 + Math.sin(time * 3.2) * 0.8;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(ship.x), py(ship.y), pulse, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(143, 166, 189, 0.9)';
  ctx.fillText('SECTOR CHART', x0 + 6, y0 + 14);
}

function label(ctx, x, y, text, color) {
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawEncounterSites(ctx, sector, toScreen, visible, time) {
  // Derelicts: broken grey hulls, tumbling very slowly, running lights dead.
  for (const d of sector.derelicts ?? []) {
    if (d.done || !visible(d.x, d.y, 90)) continue;
    const [x, y] = toScreen(d.x, d.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 0.11 + d.x) * 0.6);
    ctx.fillStyle = '#5d6672';
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(6, -9); ctx.lineTo(-20, -7); ctx.lineTo(-27, 0); ctx.lineTo(-18, 8); ctx.lineTo(8, 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#39424e';
    ctx.fillRect(-6, -14, 10, 8);
    ctx.fillRect(-16, 6, 12, 7);
    ctx.restore();
    if (Math.sin(time * 1.6 + d.x) > 0.86) {
      ctx.fillStyle = 'rgba(255, 120, 90, 0.9)';
      ctx.beginPath(); ctx.arc(x + 20, y - 6, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    label(ctx, x, y + 30, d.name.toUpperCase(), 'rgba(170,185,200,0.75)');
  }

  // The unlicensed trader: a squat tender with a hand-painted price light.
  const t = sector.trader;
  if (t && !t.done && visible(t.x, t.y, 90)) {
    const [x, y] = toScreen(t.x, t.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#8a6f4d';
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(2, -11); ctx.lineTo(-16, -9); ctx.lineTo(-20, 0); ctx.lineTo(-16, 9); ctx.lineTo(2, 11);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255, 207, 110, ${0.45 + 0.4 * Math.sin(time * 4)})`;
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    label(ctx, x, y + 28, 'UNLICENSED CHANDLER', 'rgba(255,207,110,0.8)');
  }

  // The leviathan: a vast translucent silhouette under the nebula's light.
  const lev = sector.leviathan;
  if (lev && !lev.done && visible(lev.x, lev.y, 320)) {
    const [x, y] = toScreen(lev.x, lev.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 0.07) * 0.35);
    const sway = Math.sin(time * 0.9) * 7;
    ctx.fillStyle = 'rgba(150, 200, 235, 0.20)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 118, 26 + sway * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-110, 0); ctx.lineTo(-168, -30 + sway); ctx.lineTo(-160, 6); ctx.lineTo(-168, 34 + sway);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(190, 225, 255, 0.28)';
    ctx.beginPath(); ctx.ellipse(30, -4, 52, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawStarbase(ctx, base, toScreen, time) {
  const [x, y] = toScreen(base.x, base.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.05);
  ctx.strokeStyle = '#7fd4e8';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, base.r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(base.r + 16, 0); ctx.stroke();
    ctx.fillStyle = '#2a4d66';
    ctx.fillRect(base.r + 8, -7, 18, 14);
  }
  ctx.restore();
  ctx.fillStyle = '#bfefff';
  ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 207, 110, ${blink})`;
  ctx.beginPath(); ctx.arc(x, y - base.r - 14, 3.5, 0, Math.PI * 2); ctx.fill();
  label(ctx, x, y + base.r + 30, 'HALCYON STARBASE', '#7fd4e8');
}

function drawBelt(ctx, sector, toScreen, visible, time) {
  for (const rock of sector.belt) {
    if (!visible(rock.x, rock.y, rock.r * 2)) continue;
    const [x, y] = toScreen(rock.x, rock.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.spin + time * 0.05);
    ctx.fillStyle = '#6d6156';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = rock.r * (0.75 + hashCode(`${rock.x}:${i}`) * 0.4);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(-rock.r * 0.25, -rock.r * 0.25, rock.r * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawPlanet(ctx, planet, toScreen, time) {
  const [x, y] = toScreen(planet.x, planet.y);
  const r = planet.r;
  const seed = hashCode(planet.name);
  // Atmosphere: a soft halo in the planet's own hue, so a world looms
  // against the dark instead of merely sitting on it.
  const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 2.1);
  halo.addColorStop(0, `hsla(${planet.hue}, 70%, 55%, 0.16)`);
  halo.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();
  const base = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.15, x, y, r);
  base.addColorStop(0, `hsl(${planet.hue}, 65%, 62%)`);
  base.addColorStop(0.7, `hsl(${planet.hue}, 58%, 40%)`);
  base.addColorStop(1, `hsl(${planet.hue}, 60%, 22%)`);
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  if (planet.type === 'giant') {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `hsla(${planet.hue + i * 14}, 60%, ${34 + i * 6}%, 0.5)`;
      ctx.fillRect(x - r, y - r + (i * r * 2) / 6, r * 2, r / 4.5);
    }
    ctx.fillStyle = 'rgba(255,235,200,0.5)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.28, r * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  } else if (planet.type === 'ember') {
    ctx.strokeStyle = 'rgba(255,120,40,0.85)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const a = seed * 9 + i * 1.7;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2);
      ctx.lineTo(x + Math.cos(a + 0.7) * r * 0.75, y + Math.sin(a + 0.7) * r * 0.75);
      ctx.stroke();
    }
  } else if (planet.type === 'crystal') {
    ctx.fillStyle = 'rgba(230,220,255,0.4)';
    for (let i = 0; i < 6; i++) {
      const a = seed * 12 + i * 1.05;
      const px = x + Math.cos(a) * r * 0.55, py = y + Math.sin(a) * r * 0.55;
      ctx.beginPath();
      ctx.moveTo(px, py - r * 0.3); ctx.lineTo(px + r * 0.16, py + r * 0.2); ctx.lineTo(px - r * 0.16, py + r * 0.2);
      ctx.closePath(); ctx.fill();
    }
  } else if (planet.type === 'verdant' || planet.type === 'ocean') {
    ctx.fillStyle = planet.type === 'verdant' ? 'rgba(30,110,50,0.55)' : 'rgba(140,210,255,0.35)';
    for (let i = 0; i < 5; i++) {
      const a = seed * 7 + i * 1.9;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * (0.2 + hashCode(planet.name + i) * 0.22), r * 0.16, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 6; i++) {
      const a = seed * 11 + i * 1.3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * (0.1 + hashCode(planet.name + 'c' + i) * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Night side shading.
  const shade = ctx.createLinearGradient(x - r, y, x + r, y);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,6,14,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  // Surveyed planets get a quiet ring; relic sites glint gold once scanned.
  if (planet.surveyed) {
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r + 6, 0, Math.PI * 2); ctx.stroke();
  }
  if (planet.hasRelic && planet.scanned) {
    const pulse = 1 + 0.18 * Math.sin(time * 2.4);
    ctx.save();
    ctx.translate(x, y - r - 18);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffcf6e';
    const s = 6 * pulse;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
  label(ctx, x, y + r + 18, planet.scanned || planet.surveyed ? planet.name : '···', planet.scanned ? '#dfe9f5' : 'rgba(160,180,200,0.6)');
}

function drawShip(ctx, ship, toScreen, time) {
  // Exhaust particles first, under the hull.
  for (const p of ship.particles) {
    const [x, y] = toScreen(p.x, p.y);
    const lifeK = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = `rgba(255, ${140 + Math.round(90 * lifeK)}, 60, ${0.65 * lifeK})`;
    ctx.beginPath(); ctx.arc(x, y, p.size * lifeK + 0.6, 0, Math.PI * 2); ctx.fill();
  }
  if (ship.scoopGlow > 0) {
    const [x, y] = toScreen(ship.x, ship.y);
    ctx.strokeStyle = `rgba(255, 190, 90, ${0.5 * ship.scoopGlow})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 26 + 4 * Math.sin(time * 6), 0, Math.PI * 2); ctx.stroke();
  }

  const [x, y] = toScreen(ship.x, ship.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine glow.
  if (ship.thrusting) {
    const flick = 12 + Math.random() * 7;
    const g = ctx.createRadialGradient(-14, 0, 0, -14, 0, flick + 8);
    g.addColorStop(0, 'rgba(160, 230, 255, 0.95)');
    g.addColorStop(1, 'rgba(80, 140, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(-14, 0, flick + 8, 0, Math.PI * 2); ctx.fill();
  }
  // The DRIFTLIGHT silhouette: a long dart with swept fins and a lit canopy.
  ctx.fillStyle = '#d7e6f2';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(4, -6); ctx.lineTo(-10, -16); ctx.lineTo(-13, -5);
  ctx.lineTo(-13, 5); ctx.lineTo(-10, 16); ctx.lineTo(4, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5b7d99';
  ctx.beginPath();
  ctx.moveTo(2, -5); ctx.lineTo(-11, -15); ctx.lineTo(-12, -5); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(2, 5); ctx.lineTo(-11, 15); ctx.lineTo(-12, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6ee7ff';
  ctx.beginPath(); ctx.ellipse(8, 0, 5.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHomeArrow(ctx, game, view) {
  const { ship, sector } = game;
  const cam = game.camera;
  const bx = sector.starbase.x - cam.x, by = sector.starbase.y - cam.y;
  if (bx > 0 && bx < view.w && by > 0 && by < view.h) return;
  const cx = view.w / 2, cy = view.h / 2;
  const ang = Math.atan2(by - cy, bx - cx);
  const ex = cx + Math.cos(ang) * (Math.min(view.w, view.h) / 2 - 44);
  const ey = cy + Math.sin(ang) * (Math.min(view.w, view.h) / 2 - 44);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(127, 212, 232, 0.85)';
  ctx.beginPath();
  ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
