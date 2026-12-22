// Glowing item crates in rows across the track and the four items they
// hand out: Spark Boost, Bubble Shield, Syrup Slick and Magnet Star.
import { pointOnCircuit } from './track-circuit.js';

export const ITEM_DEFS = {
  boost: { label: 'Spark Boost', short: 'BOOST', color: '#ff8a3d', glyph: '>>' },
  shield: { label: 'Bubble Shield', short: 'SHIELD', color: '#5fd4ff', glyph: 'O' },
  slick: { label: 'Syrup Slick', short: 'SLICK', color: '#c86bff', glyph: '~' },
  star: { label: 'Magnet Star', short: 'STAR', color: '#ffe14d', glyph: '*' },
};

export function placeItemCrates(circuit) {
  const crates = [];
  const rows = [0.07, 0.24, 0.42, 0.62, 0.82];
  for (const frac of rows) {
    for (const offset of [-72, 0, 72]) {
      const p = pointOnCircuit(circuit, circuit.length * frac, offset);
      crates.push({ x: p.x, y: p.y, s: circuit.length * frac, offset, active: true, respawn: 0, spin: frac * 20 + offset });
    }
  }
  return crates;
}

export function rollItem(position, random) {
  const r = random();
  // Racers further back draw stronger items more often.
  const starChance = position >= 6 ? 0.16 : position >= 4 ? 0.07 : 0.02;
  if (r < starChance) return 'star';
  if (r < starChance + 0.38) return 'boost';
  if (r < starChance + 0.68) return 'shield';
  return 'slick';
}

export function updateItemCrates(crates, karts, dt, random, events) {
  for (const crate of crates) {
    crate.spin += dt * 2.4;
    if (!crate.active) {
      crate.respawn -= dt;
      if (crate.respawn <= 0) crate.active = true;
      continue;
    }
    for (const kart of karts) {
      if (kart.item || kart.finished) continue;
      const d = Math.hypot(kart.x - crate.x, kart.y - crate.y);
      if (d < 52) {
        kart.item = rollItem(kart.position, random);
        crate.active = false;
        crate.respawn = 6;
        events.push({ type: 'pickup', kart, item: kart.item });
        break;
      }
    }
  }
}

export function useItem(kart, slicks, events) {
  if (!kart.item || kart.spinTime > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'boost') kart.boostTime = Math.max(kart.boostTime, 1.5);
  else if (item === 'shield') kart.shield = true;
  else if (item === 'star') kart.starTime = Math.max(kart.starTime, 3.2);
  else if (item === 'slick') {
    slicks.push({
      x: kart.x - Math.cos(kart.angle) * 52,
      y: kart.y - Math.sin(kart.angle) * 52,
      life: 16, owner: kart, grace: 1.2,
    });
  }
  events.push({ type: 'useItem', kart, item });
  return true;
}

export function updateSyrupSlicks(slicks, karts, dt, events) {
  for (const slick of slicks) {
    slick.life -= dt;
    if (slick.grace > 0) slick.grace -= dt;
    for (const kart of karts) {
      if (kart.spinTime > 0 || kart.starTime > 0) continue;
      if (kart === slick.owner && slick.grace > 0) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 42) {
        slick.life = 0;
        if (kart.shield) {
          kart.shield = false;
          events.push({ type: 'shieldBlock', kart });
        } else {
          kart.spinTime = 1.5;
          kart.drifting = false;
          events.push({ type: 'spinOut', kart });
        }
        break;
      }
    }
  }
  return slicks.filter((s) => s.life > 0);
}
