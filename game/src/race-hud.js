// Race HUD: lap counter, position, live leaderboard, timer, best lap,
// speedometer, big item slot, centre messages, touch buttons, title and
// results screens. Returns clickable button regions for input-controls.
import { ITEM_DEFS } from './item-crates.js';
import { roundRect } from './scenery.js';

export function formatRaceTime(seconds) {
  if (seconds == null || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = 'rgba(28,20,48,' + alpha + ')';
  ctx.strokeStyle = 'rgba(255,220,160,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.fill(); ctx.stroke();
}

export function drawRaceHud(ctx, view, state) {
  const { width: W, height: H } = view;
  const player = state.karts[0];
  const buttons = [];

  // Lap counter and position, top left, large and readable.
  panel(ctx, 18, 16, 252, 104);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('LAP', 36, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(Math.min(player.lap, 3) + '/3', 92, 22);
  ctx.fillStyle = '#ffcf3f';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(ordinal(player.position), 36, 76);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('of 8 karts', 128, 90);

  // Timer and best lap, top centre.
  panel(ctx, W / 2 - 150, 16, 300, 66);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(formatRaceTime(state.raceTime), W / 2, 24);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Best lap ' + formatRaceTime(player.bestLap), W / 2, 58);

  // Live leaderboard, top right.
  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  panel(ctx, W - 238, 16, 220, 252);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('LEADERBOARD', W - 220, 26);
  sorted.forEach((kart, i) => {
    const y = 52 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.30)';
      roundRect(ctx, W - 228, y - 3, 200, 25, 7); ctx.fill();
    }
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(W - 208, y + 9, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = (kart.isPlayer ? '900 ' : 'bold ') + '19px system-ui, sans-serif';
    ctx.fillText(ordinal(kart.position) + '  ' + kart.def.name, W - 192, y);
    if (kart.finished) {
      ctx.fillStyle = '#7bf1d3';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('FIN', W - 66, y + 2);
    }
  });

  // Item slot, bottom centre left, big.
  const slotX = W / 2 - 330, slotY = H - 128;
  panel(ctx, slotX, slotY, 150, 108, 0.86);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('ITEM  [E]', slotX + 75, slotY + 9);
  if (player.item) {
    const def = ITEM_DEFS[player.item];
    ctx.fillStyle = def.color;
    roundRect(ctx, slotX + 22, slotY + 32, 106, 52, 12); ctx.fill();
    ctx.fillStyle = '#2b2033';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(def.glyph + ' ' + def.short, slotX + 75, slotY + 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(def.label, slotX + 75, slotY + 88);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.setLineDash([7, 7]); ctx.lineWidth = 3;
    roundRect(ctx, slotX + 22, slotY + 32, 106, 52, 12); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('drive through', slotX + 75, slotY + 42);
    ctx.fillText('a ? crate', slotX + 75, slotY + 63);
  }
  buttons.push({ id: 'item', x: slotX, y: slotY, w: 150, h: 108 });

  // Speedometer, bottom right.
  const speedKmh = Math.round(Math.hypot(player.vx, player.vy) * 0.32);
  panel(ctx, W - 238, H - 128, 220, 108, 0.86);
  ctx.textAlign = 'center';
  ctx.fillStyle = player.boostTime > 0 || player.starTime > 0 ? '#ffb347' : '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(String(speedKmh), W - 148, H - 116);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('km/h', W - 62, H - 72);
  // Drift charge bar.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, W - 218, H - 48, 180, 13, 6); ctx.fill();
  ctx.fillStyle = player.driftCharge > 0.55 ? '#7bf1d3' : '#ffcf3f';
  roundRect(ctx, W - 218, H - 48, 180 * Math.min(1, player.driftCharge / 1.2), 13, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('DRIFT BOOST', W - 128, H - 33);

  // Touch buttons: steer left/right bottom left, gas/brake bottom right area.
  const touchDefs = [
    { id: 'left', hold: 'left', label: '<', x: 20, y: H - 118, w: 76, h: 92 },
    { id: 'right', hold: 'right', label: '>', x: 108, y: H - 118, w: 76, h: 92 },
    { id: 'brake', hold: 'brake', label: 'BRAKE', x: W / 2 + 120, y: H - 118, w: 92, h: 92 },
    { id: 'gas', hold: 'gas', label: 'GAS', x: W / 2 + 224, y: H - 118, w: 92, h: 92 },
  ];
  for (const b of touchDefs) {
    ctx.fillStyle = 'rgba(28,20,48,0.62)';
    ctx.strokeStyle = 'rgba(255,220,160,0.6)'; ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + (b.label.length > 1 ? 20 : 40) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
    buttons.push(b);
  }
  ctx.textBaseline = 'top';

  // Centre message.
  if (state.centreMessage) {
    ctx.textAlign = 'center';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(43,32,51,0.85)';
    ctx.strokeText(state.centreMessage, W / 2, H * 0.30);
    ctx.fillStyle = state.centreColor || '#ffcf3f';
    ctx.fillText(state.centreMessage, W / 2, H * 0.30);
    if (state.centreSub) {
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeText(state.centreSub, W / 2, H * 0.30 + 96);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(state.centreSub, W / 2, H * 0.30 + 96);
    }
  }
  if (state.muted) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Muted [M]', W - 24, H - 152);
  }
  return buttons;
}

export function drawTitleScreen(ctx, view, state) {
  const { width: W, height: H } = view;
  const buttons = [];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(42,26,62,0.30)');
  grad.addColorStop(1, 'rgba(42,26,62,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(43,32,51,0.9)';
  ctx.strokeText('Lantern Lagoon Kart', W / 2, 58);
  const titleGrad = ctx.createLinearGradient(W / 2 - 420, 0, W / 2 + 420, 0);
  titleGrad.addColorStop(0, '#ffe14d'); titleGrad.addColorStop(0.55, '#ffb347'); titleGrad.addColorStop(1, '#ff6b81');
  ctx.fillStyle = titleGrad;
  ctx.fillText('Lantern Lagoon Kart', W / 2, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillText('8 karts, 3 laps, item crates and drift boosts at golden hour', W / 2, 152);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  const lines = [
    'Drive: Arrow keys or WASD      Drift: hold Shift or Space, release for boost',
    'Item: E, Enter or click the item slot      Pause: P      Restart: R      Mute: M',
    'Grab glowing ? crates for Spark Boost, Bubble Shield, Syrup Slick and Magnet Star.',
    'Cross the checkered finish first after Lap 3/3. Grass and sand slow you down.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 198 + i * 30));

  // Kart colour picker.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Pick your kart colour', W / 2, 338);
  state.colorChoices.forEach((choice, i) => {
    const x = W / 2 - 210 + i * 70, y = 372;
    ctx.fillStyle = choice.color;
    ctx.strokeStyle = i === state.colorIndex ? '#ffffff' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = i === state.colorIndex ? 5 : 2;
    roundRect(ctx, x, y, 56, 44, 12); ctx.fill(); ctx.stroke();
    buttons.push({ id: 'color:' + i, x, y, w: 56, h: 44 });
  });

  const bx = W / 2 - 170, by = 452;
  const btnGrad = ctx.createLinearGradient(bx, by, bx, by + 76);
  btnGrad.addColorStop(0, '#7bf1d3'); btnGrad.addColorStop(1, '#2ec4b6');
  ctx.fillStyle = btnGrad;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  roundRect(ctx, bx, by, 340, 76, 20); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0b3d3a';
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText('START RACE', W / 2, by + 18);
  buttons.push({ id: 'start', x: bx, y: by, w: 340, h: 76 });
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('or press Enter', W / 2, by + 88);
  return buttons;
}

export function drawResultsScreen(ctx, view, state) {
  const { width: W, height: H } = view;
  const buttons = [];
  ctx.fillStyle = 'rgba(28,18,44,0.55)';
  ctx.fillRect(0, 0, W, H);
  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  const player = state.karts[0];
  const pw = 560, ph = 584, px = W / 2 - pw / 2, py = Math.max(16, H / 2 - ph / 2);
  panel(ctx, px, py, pw, ph, 0.94);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  if (player.position === 1) {
    // Trophy.
    ctx.save(); ctx.translate(W / 2, py + 62);
    ctx.fillStyle = '#ffcf3f'; ctx.strokeStyle = '#b97e10'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, -34); ctx.lineTo(34, -34); ctx.lineTo(26, 8);
    ctx.quadraticCurveTo(0, 30, -26, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-40, -16, 16, 1.2, 4.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(40, -16, 16, -1.3, 1.9); ctx.stroke();
    ctx.fillRect(-7, 24, 14, 20);
    ctx.fillRect(-26, 44, 52, 10);
    ctx.fillStyle = '#b97e10';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('1', 0, -24);
    ctx.restore();
  }
  ctx.fillStyle = '#ffcf3f';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(player.position === 1 ? 'You win the Lagoon Cup!' : 'Finished ' + ordinal(player.position), W / 2, py + (player.position === 1 ? 128 : 34));
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Your time ' + formatRaceTime(player.finishTime) + '    Best lap ' + formatRaceTime(player.bestLap), W / 2, py + (player.position === 1 ? 184 : 92));

  const tableY = py + (player.position === 1 ? 226 : 134);
  sorted.forEach((kart, i) => {
    const y = tableY + i * 34;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.32)';
      roundRect(ctx, px + 36, y - 3, pw - 72, 31, 8); ctx.fill();
    }
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(px + 74, y + 12, 10, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = (kart.isPlayer ? '900 ' : 'bold ') + '22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ordinal(kart.position), px + 100, y);
    ctx.fillText(kart.def.name, px + 170, y);
    ctx.textAlign = 'right';
    ctx.fillText(kart.finishTime != null ? formatRaceTime(kart.finishTime) : 'Lap ' + Math.min(kart.lap, 3) + '/3', px + pw - 56, y);
    ctx.textAlign = 'center';
  });

  const bx = W / 2 - 150, by = py + ph - 76;
  ctx.fillStyle = '#2ec4b6';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  roundRect(ctx, bx, by, 300, 56, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0b3d3a';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('RACE AGAIN', W / 2, by + 13);
  buttons.push({ id: 'again', x: bx, y: by, w: 300, h: 56 });
  return buttons;
}
