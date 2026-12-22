// Rival drivers: each follows a personal racing line offset from the
// centreline, brakes for the curve ahead, drifts through fast bends and
// uses items. Rubber banding is gentle so first place stays winnable.
import { pointOnCircuit } from './track-circuit.js';
import { forwardSpeed } from './kart-physics.js';

export const RIVAL_STYLES = [
  { skill: 0.94, lane: -55, aggression: 0.8 },
  { skill: 0.925, lane: 48, aggression: 0.5 },
  { skill: 0.91, lane: -30, aggression: 0.65 },
  { skill: 0.9, lane: 62, aggression: 0.4 },
  { skill: 0.885, lane: -68, aggression: 0.55 },
  { skill: 0.87, lane: 25, aggression: 0.35 },
  { skill: 0.855, lane: -12, aggression: 0.45 },
];

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function rivalControls(kart, circuit, playerProgress, time) {
  const speed = Math.max(0, forwardSpeed(kart));
  const lookAhead = 150 + speed * 0.55;
  const wobble = Math.sin(time * 0.35 + kart.lane) * 16;
  const target = pointOnCircuit(circuit, kart.progress + lookAhead, kart.lane + wobble);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleDelta(desired, kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const ahead = pointOnCircuit(circuit, kart.progress + 340 + speed * 0.35, 0);
  const curve = Math.abs(ahead.curve);
  let targetSpeed = 580 * kart.skill;
  if (curve > 0.55) targetSpeed = Math.min(targetSpeed, 405);
  if (curve > 0.95) targetSpeed = Math.min(targetSpeed, 325);
  if (curve > 1.35) targetSpeed = Math.min(targetSpeed, 270);

  // Gentle rubber banding around the player.
  const gap = kart.progress - playerProgress;
  let band = 1;
  if (gap < -900) band = 1.045;
  else if (gap < -350) band = 1.02;
  else if (gap > 1100) band = 0.955;
  else if (gap > 500) band = 0.978;
  targetSpeed *= band;

  const gas = speed < targetSpeed;
  const brake = speed > targetSpeed + 85 && curve > 0.7;
  const drift = Math.abs(diff) > 0.42 && speed > 330 && curve > 0.5;
  return { gas, brake, steer, drift };
}

export function rivalWantsItem(kart, time) {
  if (!kart.item) return false;
  if (kart.item === 'shield') return true;
  if (kart.item === 'slick') return kart.position <= 4;
  // Boosts and stars get used on straights, not mid spin.
  return kart.spinTime <= 0 && Math.sin(time * 0.7 + kart.lane * 3) > 0.25;
}
