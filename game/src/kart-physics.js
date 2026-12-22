// Arcade kart driving model: forward and lateral velocity split, grip,
// drift with a charge that pays out as a mini boost, off track slowdown,
// boost flames, spin outs and soft kart to kart bumps.
export const RACER_DEFS = [
  { name: 'You', color: '#ffcf3f', trim: '#e2492f', helmet: '#fff3d6' },
  { name: 'Mango', color: '#ff7a45', trim: '#7a2d12', helmet: '#ffe3c2' },
  { name: 'Lagoon', color: '#2ec4b6', trim: '#0b5e57', helmet: '#d9fff8' },
  { name: 'Coral', color: '#ff5d8f', trim: '#8e2148', helmet: '#ffe0ec' },
  { name: 'Violet', color: '#8b6ff0', trim: '#3d2680', helmet: '#e9e2ff' },
  { name: 'Palm', color: '#57c84b', trim: '#1e5c1a', helmet: '#e4ffd9' },
  { name: 'Sky', color: '#4da3ff', trim: '#174a86', helmet: '#e0f0ff' },
  { name: 'Ember', color: '#e2492f', trim: '#5e1508', helmet: '#ffd9c9' },
];

export function createKart(def, isPlayer) {
  return {
    def, isPlayer, x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    steerVisual: 0, drifting: false, driftCharge: 0, driftDir: 0,
    boostTime: 0, spinTime: 0, shield: false, starTime: 0,
    item: null, progress: 0, trackIndex: 0, lateral: 0, onTrack: true,
    lap: 1, lapStart: 0, bestLap: null, finished: false, finishTime: null,
    position: 1, wrongWay: false, smoke: [], skid: [], skill: 1, lane: 0,
    bumpCooldown: 0,
  };
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

const BASE_TOP_SPEED = 580;

export function driveKart(kart, controls, dt, events) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;
  const speed = Math.abs(fwd);

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += 11 * dt;
    fwd *= Math.max(0, 1 - 3.2 * dt);
    lat *= Math.max(0, 1 - 3.2 * dt);
    kart.vx = fx * fwd - fy * lat;
    kart.vy = fy * fwd + fx * lat;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    return;
  }

  const boosting = kart.boostTime > 0 || kart.starTime > 0;
  if (kart.boostTime > 0) kart.boostTime -= dt;
  if (kart.starTime > 0) kart.starTime -= dt;
  let topSpeed = BASE_TOP_SPEED * kart.skill;
  if (kart.boostTime > 0) topSpeed = 840;
  if (kart.starTime > 0) topSpeed = 800;
  if (!kart.onTrack && !boosting) topSpeed = Math.min(topSpeed, 265);

  if (controls.gas) {
    const accel = boosting ? 780 : 520;
    fwd += accel * dt * Math.max(0.12, 1 - Math.max(0, fwd) / (topSpeed * 1.25));
  }
  if (controls.brake) {
    if (fwd > 30) fwd -= 760 * dt;
    else fwd = Math.max(-190, fwd - 330 * dt);
  }
  // Rolling drag toward the surface top speed.
  if (fwd > topSpeed) fwd = Math.max(topSpeed, fwd - 420 * dt);
  fwd -= fwd * (kart.onTrack ? 0.22 : 0.85) * dt;
  if (!controls.gas && !controls.brake) fwd -= fwd * 0.55 * dt;

  const wantDrift = controls.drift && speed > 230 && controls.steer !== 0;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = controls.steer;
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!controls.drift || speed < 150) {
      kart.drifting = false;
      if (kart.driftCharge > 0.55) {
        kart.boostTime = Math.max(kart.boostTime, 0.45 + kart.driftCharge * 0.35);
        if (events) events.push({ type: 'driftBoost', kart });
      }
      kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
    }
  }

  const steerAuthority = 2.55 / (1 + speed / 620);
  let turn = controls.steer * steerAuthority;
  if (kart.drifting) turn = kart.driftDir * 2.9 / (1 + speed / 900) + controls.steer * 0.55;
  if (fwd < -5) turn = -turn;
  const moving = Math.min(1, speed / 90);
  kart.angle += turn * moving * dt;
  kart.steerVisual += ((controls.steer) - kart.steerVisual) * Math.min(1, dt * 12);

  const grip = kart.drifting ? 1.7 : 8.5;
  lat *= Math.exp(-grip * dt);
  if (kart.drifting) lat += kart.driftDir * 130 * dt;

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  if (kart.drifting || boosting) {
    kart.smoke.push({ x: kart.x - nfx * 26, y: kart.y - nfy * 26, life: 0.55, boost: boosting });
    if (kart.smoke.length > 90) kart.smoke.shift();
  }
  if (kart.drifting) {
    kart.skid.push({ x: kart.x, y: kart.y, life: 7 });
    if (kart.skid.length > 240) kart.skid.shift();
  }
}

export function ageKartEffects(kart, dt) {
  for (const p of kart.smoke) p.life -= dt;
  kart.smoke = kart.smoke.filter((p) => p.life > 0);
  for (const p of kart.skid) p.life -= dt;
  kart.skid = kart.skid.filter((p) => p.life > 0);
  if (kart.bumpCooldown > 0) kart.bumpCooldown -= dt;
}

// Soft circle bumps between karts; a star kart shrugs rivals aside.
export function bumpKarts(karts, events) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 54;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const impulse = -rel * 0.55;
          a.vx -= nx * impulse; a.vy -= ny * impulse;
          b.vx += nx * impulse; b.vy += ny * impulse;
          if ((a.isPlayer || b.isPlayer) && events && a.bumpCooldown <= 0) {
            events.push({ type: 'bump', kart: a.isPlayer ? a : b });
            a.bumpCooldown = 0.35; b.bumpCooldown = 0.35;
          }
        }
        if (a.starTime > 0 && b.spinTime <= 0 && !b.shield) b.spinTime = 1.1;
        if (b.starTime > 0 && a.spinTime <= 0 && !a.shield) a.spinTime = 1.1;
      }
    }
  }
}
