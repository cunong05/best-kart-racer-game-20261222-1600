// Lantern Lagoon Kart: race orchestration. Title screen, countdown on the
// starting grid, 3 laps against 7 AI rivals, item crates, drift boosts,
// live positions from total race progress and a results podium.
import { buildLagoonCircuit, pointOnCircuit, nearestOnCircuit, TRACK_WIDTH } from './track-circuit.js';
import { RACER_DEFS, createKart, driveKart, bumpKarts, ageKartEffects, forwardSpeed } from './kart-physics.js';
import { RIVAL_STYLES, rivalControls, rivalWantsItem } from './ai-rivals.js';
import { placeItemCrates, updateItemCrates, useItem, updateSyrupSlicks, ITEM_DEFS } from './item-crates.js';
import { plantScenery, seededRandom, paintStaticLagoonLayer, drawItemCrate, drawSyrupSlick, drawKart } from './scenery.js';
import { drawRaceHud, drawTitleScreen, drawResultsScreen, ordinal } from './race-hud.js';
import { drawMinimap } from './minimap.js';
import { createInput } from './input-controls.js';
import { createKartAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);
const audio = createKartAudio();
const circuit = buildLagoonCircuit();
const scenery = plantScenery(circuit);
const lagoonLayer = paintStaticLagoonLayer(circuit, scenery);
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const random = seededRandom(987654321);

const COLOR_CHOICES = [
  { color: '#ffcf3f', trim: '#e2492f', helmet: '#fff3d6' },
  { color: '#2ec4b6', trim: '#0b5e57', helmet: '#d9fff8' },
  { color: '#ff5d8f', trim: '#8e2148', helmet: '#ffe0ec' },
  { color: '#4da3ff', trim: '#174a86', helmet: '#e0f0ff' },
  { color: '#57c84b', trim: '#1e5c1a', helmet: '#e4ffd9' },
  { color: '#c86bff', trim: '#5b21b6', helmet: '#f3e8ff' },
];

const state = {
  phase: 'title', // title, countdown, racing, paused, finished
  karts: [], crates: [], slicks: [], events: [],
  raceTime: 0, countdown: 0, lastCountdownBeep: 9,
  centreMessage: '', centreSub: '', centreColor: '#ffcf3f', centreUntil: 0,
  colorChoices: COLOR_CHOICES, colorIndex: 0, muted: false,
  camera: { x: 0, y: -720 }, time: 0, autopilot: false, zoom: 1,
};

function placeKartOnGrid(kart, gridIndex) {
  const col = gridIndex % 2, row = Math.floor(gridIndex / 2);
  const s = -120 - row * 105 - col * 22;
  const p = pointOnCircuit(circuit, s, col === 0 ? -58 : 58);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = 0; kart.vy = 0;
  kart.progress = s;
  kart.gridLane = col === 0 ? -58 : 58;
  kart.trackIndex = p.index;
  kart.lap = 1; kart.lapStart = 0; kart.bestLap = null;
  kart.finished = false; kart.finishTime = null;
  kart.item = null; kart.shield = false; kart.boostTime = 0; kart.starTime = 0;
  kart.spinTime = 0; kart.drifting = false; kart.driftCharge = 0;
  kart.smoke = []; kart.skid = [];
  kart.position = gridIndex + 1;
}

function resetRace() {
  state.karts = RACER_DEFS.map((def, i) => {
    const kart = createKart(i === 0 ? { ...def, ...COLOR_CHOICES[state.colorIndex] } : def, i === 0);
    if (i > 0) {
      kart.skill = RIVAL_STYLES[i - 1].skill;
      kart.lane = RIVAL_STYLES[i - 1].lane;
    }
    return kart;
  });
  // Player starts 4th on the grid so the win has to be earned.
  const gridOrder = [1, 2, 3, 0, 4, 5, 6, 7];
  gridOrder.forEach((kartIndex, gridIndex) => placeKartOnGrid(state.karts[kartIndex], gridIndex));
  state.crates = placeItemCrates(circuit);
  state.slicks = [];
  state.raceTime = 0;
  updatePositions();
  snapCameraToPlayer();
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.lastCountdownBeep = 9;
  audio.unlock();
  setStatus('On the starting grid. Countdown started.');
}

function setStatus(text) { statusEl.textContent = text; }

function showCentre(message, sub, seconds, color = '#ffcf3f') {
  state.centreMessage = message;
  state.centreSub = sub || '';
  state.centreColor = color;
  state.centreUntil = state.time + seconds;
}

function updatePositions() {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
}

function updateKartProgress(kart) {
  const near = nearestOnCircuit(circuit, kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  kart.lateral = near.lateral;
  kart.onTrack = Math.abs(near.lateral) <= TRACK_WIDTH / 2 + 6;
  const L = circuit.length;
  let delta = near.s - ((kart.progress % L) + L) % L;
  if (delta > L / 2) delta -= L;
  if (delta < -L / 2) delta += L;
  // Ignore wild jumps from cutting across the lagoon.
  if (Math.abs(delta) < 260) kart.progress += delta;
  kart.wrongWay = forwardSpeed(kart) > 60 && Math.cos(kart.angle - near.angle) < -0.35;

  const lapNow = Math.floor(kart.progress / L) + 1;
  if (lapNow > kart.lap && state.phase === 'racing') {
    const lapTime = state.raceTime - kart.lapStart;
    if (kart.lap >= 1 && lapTime > 8) {
      if (kart.bestLap == null || lapTime < kart.bestLap) kart.bestLap = lapTime;
    }
    kart.lapStart = state.raceTime;
    kart.lap = lapNow;
    if (kart.isPlayer) {
      if (lapNow === 2) { showCentre('Lap 2/3', 'Keep pushing', 1.8); audio.lap(); }
      if (lapNow === 3) { showCentre('Final Lap!', 'Lap 3/3, bring it home', 2.2, '#ff8fab'); audio.lap(); }
    }
    if (lapNow > 3 && !kart.finished) {
      kart.lap = 3;
      kart.finished = true;
      kart.finishTime = state.raceTime;
      if (kart.isPlayer) finishRace();
    }
  } else if (lapNow >= 1) {
    kart.lap = Math.max(kart.lap, Math.min(lapNow, 3));
  }
}

function finishRace() {
  updatePositions();
  state.phase = 'finished';
  const player = state.karts[0];
  showCentre(player.position === 1 ? '1st Place!' : ordinal(player.position) + ' Place', 'You crossed the finish line', 3, '#7bf1d3');
  audio.fanfare();
  setStatus('Finished ' + ordinal(player.position) + ' of 8.');
}

function handleEvents() {
  for (const event of state.events) {
    if (event.type === 'pickup' && event.kart.isPlayer) {
      showCentre(ITEM_DEFS[event.item].label + '!', 'Press E to use it', 1.4, ITEM_DEFS[event.item].color);
      audio.pickup();
    } else if (event.type === 'useItem' && event.kart.isPlayer) {
      if (event.item === 'boost' || event.item === 'star') audio.boost();
      if (event.item === 'shield') audio.shield();
    } else if (event.type === 'driftBoost' && event.kart.isPlayer) {
      audio.boost();
    } else if (event.type === 'bump') {
      audio.bump();
    } else if (event.type === 'spinOut' && event.kart.isPlayer) {
      showCentre('Spun out!', 'Syrup slick got you', 1.4, '#c86bff');
      audio.spin();
    } else if (event.type === 'shieldBlock' && event.kart.isPlayer) {
      showCentre('Shield blocked it!', '', 1.2, '#5fd4ff');
      audio.shield();
    }
  }
  state.events = [];
}

function stepRace(dt) {
  state.raceTime += dt;
  const player = state.karts[0];
  for (const kart of state.karts) {
    let controls;
    if (kart.finished) {
      controls = rivalControls(kart, circuit, player.progress, state.raceTime);
      controls.gas = forwardSpeed(kart) < 300;
    } else if (kart.isPlayer && !state.autopilot) {
      controls = input.drivingControls();
      if (input.itemPressed()) useItem(kart, state.slicks, state.events);
    } else {
      controls = rivalControls(kart, circuit, player.progress, state.raceTime);
      if (rivalWantsItem(kart, state.raceTime) && random() < dt * 0.9) {
        useItem(kart, state.slicks, state.events);
      }
    }
    driveKart(kart, controls, dt, state.events);
    ageKartEffects(kart, dt);
    updateKartProgress(kart);
  }
  bumpKarts(state.karts, state.events);
  updateItemCrates(state.crates, state.karts, dt, random, state.events);
  state.slicks = updateSyrupSlicks(state.slicks, state.karts, dt, state.events);
  updatePositions();
  handleEvents();
  if (player.wrongWay && state.phase === 'racing') {
    showCentre('Wrong Way!', 'Turn around', 0.4, '#ff5d5d');
  }
}

function snapCameraToPlayer() {
  const player = state.karts[0];
  if (player) { state.camera.x = player.x; state.camera.y = player.y; }
}

function updateCamera(dt) {
  const player = state.karts[0];
  const lookX = player.x + player.vx * 0.42;
  const lookY = player.y + player.vy * 0.42;
  const k = Math.min(1, dt * 4.2);
  state.camera.x += (lookX - state.camera.x) * k;
  state.camera.y += (lookY - state.camera.y) * k;
}

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function draw() {
  const W = canvas.width, H = canvas.height;
  const scale = Math.max(W / 1280, H / 720) * (1280 / 1280);
  const viewScale = Math.min(W, H * (16 / 9)) / 1280;
  const zoom = viewScale * 1.02 * state.zoom;
  void scale;
  // Sunset sky band at the edges behind the lagoon.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#3b2a63');
  sky.addColorStop(0.45, '#b5536e');
  sky.addColorStop(0.75, '#f2a65a');
  sky.addColorStop(1, '#ffd98a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,236,190,0.9)';
  ctx.beginPath(); ctx.arc(W * 0.82, H * 0.16, 54 * viewScale + 20, 0, 6.29); ctx.fill();

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-state.camera.x, -state.camera.y);
  // Blit only the visible slice of the pre-painted lagoon layer.
  const viewWorldW = W / zoom, viewWorldH = H / zoom;
  const srcX = Math.max(0, state.camera.x - viewWorldW / 2 + lagoonLayer.originX);
  const srcY = Math.max(0, state.camera.y - viewWorldH / 2 + lagoonLayer.originY);
  const srcW = Math.min(lagoonLayer.canvas.width - srcX, viewWorldW + 80);
  const srcH = Math.min(lagoonLayer.canvas.height - srcY, viewWorldH + 80);
  ctx.drawImage(lagoonLayer.canvas, srcX, srcY, srcW, srcH,
    srcX - lagoonLayer.originX, srcY - lagoonLayer.originY, srcW, srcH);
  for (const slick of state.slicks) drawSyrupSlick(ctx, slick, state.time);
  for (const crate of state.crates) drawItemCrate(ctx, crate, state.time);
  const leader = state.karts.find((k) => k.position === 1);
  const drawOrder = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of drawOrder) drawKart(ctx, kart, state.time, kart === leader && state.phase !== 'title');
  ctx.restore();

  // Warm vignette, cached per canvas size.
  if (!draw.vignette || draw.vignette.width !== W || draw.vignette.height !== H) {
    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    const lctx = layer.getContext('2d');
    const vignette = lctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
    vignette.addColorStop(0, 'rgba(255,170,80,0)');
    vignette.addColorStop(1, 'rgba(70,30,70,0.34)');
    lctx.fillStyle = vignette;
    lctx.fillRect(0, 0, W, H);
    draw.vignette = layer;
  }
  ctx.drawImage(draw.vignette, 0, 0);

  // HUD is authored in a 1280x720 space and scaled to the canvas.
  ctx.save();
  ctx.scale(viewScale, viewScale);
  const view = { width: W / viewScale, height: H / viewScale };
  let buttons = [];
  if (state.phase === 'title') {
    buttons = drawTitleScreen(ctx, view, state);
  } else {
    drawMinimap(ctx, circuit, state.karts, 18, view.height - 262, 252, 138);
    buttons = drawRaceHud(ctx, view, state);
    if (state.phase === 'paused') {
      ctx.fillStyle = 'rgba(28,18,44,0.62)';
      ctx.fillRect(0, 0, view.width, view.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 64px system-ui, sans-serif';
      ctx.fillText('Paused', view.width / 2, view.height / 2 - 60);
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('P or Esc to resume, R to restart', view.width / 2, view.height / 2 + 6);
    }
    if (state.phase === 'finished') {
      buttons = buttons.concat(drawResultsScreen(ctx, view, state));
    }
  }
  ctx.restore();
  // Convert HUD-space button regions to canvas pixels for input.
  input.setButtons(buttons.map((b) => ({
    ...b, x: b.x * viewScale, y: b.y * viewScale, w: b.w * viewScale, h: b.h * viewScale,
  })));
}

function handleButtonsAndKeys() {
  if (input.wasPressed('m')) { state.muted = audio.toggleMute(); }
  if (state.phase === 'title') {
    if (input.wasPressed('enter') || input.wasPressed('button:start')) startCountdown();
    for (let i = 0; i < COLOR_CHOICES.length; i++) {
      if (input.wasPressed('button:color:' + i)) {
        state.colorIndex = i;
        resetRace();
      }
    }
  } else if (state.phase === 'racing' || state.phase === 'countdown') {
    if (input.wasPressed('p') || input.wasPressed('escape')) state.phase = 'paused';
    if (input.wasPressed('r')) startCountdown();
  } else if (state.phase === 'paused') {
    if (input.wasPressed('p') || input.wasPressed('escape')) state.phase = 'racing';
    if (input.wasPressed('r')) startCountdown();
  } else if (state.phase === 'finished') {
    if (input.wasPressed('enter') || input.wasPressed('r') || input.wasPressed('button:again')) startCountdown();
  }
  input.clearPressed();
}

// Deterministic screenshot staging through ?shot=grid|race|boost|finish.
function stageShot(name) {
  resetRace();
  const player = state.karts[0];
  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdown = 0.4;
    showCentre('GO!', 'Lap 1/3, 8 karts on the grid', 99, '#7bf1d3');
    // Nudge the whole grid just past the line so the checkers show, and
    // pull the camera back so all 8 karts, the grandstand and the lagoon
    // water fit in frame under the GO message.
    for (const kart of state.karts) {
      const p = pointOnCircuit(circuit, kart.progress + 46, kart.gridLane);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    }
    state.zoom = 0.74;
    state.camera.x = player.x + 150;
    state.camera.y = player.y - 90;
  } else if (name === 'race') {
    state.phase = 'racing';
    state.raceTime = 47.3;
    const base = circuit.length * 0.565;
    const offsets = [0, -260, -140, 150, -420, 300, -560, 470];
    const lanes = [0, -62, 58, -40, 66, -70, 30, 72];
    state.karts.forEach((kart, i) => {
      const s = base + offsets[i];
      const p = pointOnCircuit(circuit, s, lanes[i]);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
      kart.vx = Math.cos(p.angle) * 430; kart.vy = Math.sin(p.angle) * 430;
      kart.progress = circuit.length + s;
      kart.lap = 2; kart.lapStart = 18.2; kart.bestLap = 29.1;
      kart.trackIndex = p.index;
    });
    player.item = 'boost';
    // A fresh row of crates right ahead of the player.
    state.crates = state.crates.concat([-72, 0, 72].map((offset) => {
      const p = pointOnCircuit(circuit, base + 300, offset);
      return { x: p.x, y: p.y, active: true, respawn: 0, spin: offset };
    }));
    updatePositions();
    showCentre('', '', 0);
    state.camera.x = player.x; state.camera.y = player.y;
  } else if (name === 'boost') {
    state.phase = 'racing';
    state.raceTime = 96.8;
    const base = circuit.length * 0.30;
    const offsets = [0, -300, -150, 180, -500, 360, -680, 560];
    const lanes = [-20, 55, -65, 40, -30, 70, 0, -72];
    state.karts.forEach((kart, i) => {
      const s = base + offsets[i];
      const p = pointOnCircuit(circuit, s, lanes[i]);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
      kart.vx = Math.cos(p.angle) * 520; kart.vy = Math.sin(p.angle) * 520;
      kart.progress = circuit.length * 2 + s;
      kart.lap = 3; kart.lapStart = 71.4; kart.bestLap = 28.6;
      kart.trackIndex = p.index;
    });
    player.boostTime = 1.2;
    player.drifting = true;
    player.driftCharge = 1.1;
    player.vx = Math.cos(player.angle) * 790;
    player.vy = Math.sin(player.angle) * 790;
    for (let i = 0; i < 26; i++) {
      player.smoke.push({ x: player.x - Math.cos(player.angle) * i * 9, y: player.y - Math.sin(player.angle) * i * 9 + i * 1.6, life: 0.55 - i * 0.014, boost: true });
      player.skid.push({ x: player.x - Math.cos(player.angle) * i * 11, y: player.y - Math.sin(player.angle) * i * 11 + i * 2.2, life: 6 });
    }
    updatePositions();
    showCentre('Final Lap!', 'Lap 3/3, drift boost lit', 99, '#ff8fab');
    state.camera.x = player.x + 40; state.camera.y = player.y - 150;
  } else if (name === 'finish') {
    state.phase = 'finished';
    state.raceTime = 128.4;
    const offsets = [30, -240, -430, -610, -820, -1040, -1280, -1520];
    const lanes = [0, -58, 58, -40, 62, -66, 30, -20];
    state.karts.forEach((kart, i) => {
      const s = offsets[i];
      const p = pointOnCircuit(circuit, s, lanes[i]);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
      kart.progress = circuit.length * 3 + s;
      kart.lap = 3; kart.bestLap = 28.4 + i * 0.7;
      kart.trackIndex = p.index;
      kart.finished = i < 3;
      kart.finishTime = i < 3 ? 128.4 + i * 2.3 : null;
    });
    player.bestLap = 28.4;
    updatePositions();
    showCentre('', '', 0);
    state.camera.x = player.x; state.camera.y = player.y;
  }
}

resetRace();
if (shotMode) stageShot(shotMode);

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  state.time += dt;
  if (state.centreMessage && state.time > state.centreUntil) state.centreMessage = '';

  handleButtonsAndKeys();

  if (state.phase === 'countdown' && !shotMode) {
    state.countdown -= dt;
    const beep = Math.ceil(state.countdown - 0.6);
    if (beep !== state.lastCountdownBeep && beep >= 0) {
      state.lastCountdownBeep = beep;
      audio.countdown(beep === 0);
    }
    if (state.countdown > 0.6) showCentre(String(Math.ceil(state.countdown - 0.6)), 'Get ready on the grid', 0.3);
    else if (state.countdown > 0) showCentre('GO!', 'Lap 1/3', 0.3, '#7bf1d3');
    else {
      state.phase = 'racing';
      showCentre('GO!', 'Lap 1/3', 1.1, '#7bf1d3');
      for (const kart of state.karts) kart.lapStart = 0;
    }
    updateCamera(dt);
  } else if (state.phase === 'racing' && !shotMode) {
    // Fixed substeps keep kart physics stable at any refresh rate.
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 120);
      stepRace(step);
      remaining -= step;
      if (state.phase !== 'racing') break;
    }
    updateCamera(dt);
  } else if (state.phase === 'finished' && !shotMode) {
    // Rivals keep cruising behind the results podium.
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 120);
      state.raceTime += step;
      for (const kart of state.karts) {
        if (kart.isPlayer) continue;
        driveKart(kart, rivalControls(kart, circuit, state.karts[0].progress, state.raceTime), step, state.events);
        ageKartEffects(kart, step);
        updateKartProgress(kart);
      }
      state.events = [];
      remaining -= step;
    }
    updatePositions();
  }

  const player = state.karts[0];
  audio.engine(Math.min(1, Math.hypot(player.vx, player.vy) / 800), state.phase === 'racing');
  draw();
}
requestAnimationFrame(frame);

// Test hook for headless playtests: drive the player with the rival brain,
// use items, and report race state. Not used in normal play.
window.__kart = {
  state, circuit,
  startRace() { startCountdown(); state.countdown = 0.01; },
  setAutopilot(on) { state.autopilot = !!on; },
  usePlayerItem() { return useItem(state.karts[0], state.slicks, state.events); },
  snapshot() {
    const p = state.karts[0];
    return {
      phase: state.phase, raceTime: state.raceTime, lap: p.lap,
      position: p.position, progress: p.progress, item: p.item,
      bestLap: p.bestLap, finishTime: p.finishTime,
      speed: Math.round(Math.hypot(p.vx, p.vy)), spin: p.spinTime, onTrack: p.onTrack,
      standings: [...state.karts].sort((a, b) => a.position - b.position).map((k) => k.def.name),
    };
  },
  fastForward(seconds) {
    if (state.phase === 'countdown') { state.phase = 'racing'; }
    let remaining = seconds;
    while (remaining > 0 && state.phase === 'racing') {
      const step = Math.min(remaining, 1 / 60);
      stepRace(step);
      remaining -= step;
    }
    updateCamera(1);
    draw();
    return this.snapshot();
  },
};
