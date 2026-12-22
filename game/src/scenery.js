// Golden hour lagoon scenery and kart artwork, all drawn with canvas
// shapes: water sparkles, sand, grass, palms, paper lanterns, grandstand,
// tire stacks, banners, kerbs and the checkered start line.
import { pointOnCircuit, TRACK_WIDTH } from './track-circuit.js';

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function plantScenery(circuit) {
  const random = seededRandom(20261222);
  const palms = [], flowers = [], lanterns = [], tires = [], sparkles = [];
  for (let i = 0; i < 90; i++) {
    const s = random() * circuit.length;
    const side = random() < 0.5 ? -1 : 1;
    const offset = side * (TRACK_WIDTH / 2 + 90 + random() * 330);
    const p = pointOnCircuit(circuit, s, offset);
    palms.push({ x: p.x, y: p.y, size: 34 + random() * 30, lean: (random() - 0.5) * 0.7, hue: random() });
  }
  for (let i = 0; i < 260; i++) {
    const s = random() * circuit.length;
    const side = random() < 0.5 ? -1 : 1;
    const offset = side * (TRACK_WIDTH / 2 + 45 + random() * 300);
    const p = pointOnCircuit(circuit, s, offset);
    flowers.push({ x: p.x, y: p.y, color: ['#ffd166', '#ff8fab', '#ffffff', '#c86bff'][i % 4], r: 3 + random() * 3 });
  }
  for (let i = 0; i < 44; i++) {
    const s = (i / 44) * circuit.length;
    const side = i % 2 === 0 ? -1 : 1;
    const p = pointOnCircuit(circuit, s, side * (TRACK_WIDTH / 2 + 42));
    lanterns.push({ x: p.x, y: p.y, color: ['#ffb347', '#ff6b81', '#ffe14d', '#7bf1d3'][i % 4], phase: i * 1.7 });
  }
  for (let i = 0; i < 26; i++) {
    const s = (i / 26) * circuit.length + 120;
    const p = pointOnCircuit(circuit, s, (i % 2 ? 1 : -1) * (TRACK_WIDTH / 2 + 30));
    tires.push({ x: p.x, y: p.y, color: i % 2 ? '#e2492f' : '#f4f1e8' });
  }
  for (let i = 0; i < 320; i++) {
    sparkles.push({ x: -2100 + random() * 4200, y: -1500 + random() * 3000, r: 2 + random() * 5, phase: random() * 6.28 });
  }
  return { palms, flowers, lanterns, tires, sparkles };
}

function strokeCircuit(ctx, circuit, width, style, dash = null, dashOffset = 0) {
  ctx.beginPath();
  const samples = circuit.samples;
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 4; i < samples.length; i += 4) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.lineDashOffset = dashOffset;
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawLagoonAndTrack(ctx, circuit, scenery, time, camera) {
  // Water with a sunset tint, in screen space handled by caller transform:
  // here we are in world space, so paint a generous lagoon rectangle.
  const grad = ctx.createLinearGradient(camera.x - 1400, camera.y - 1000, camera.x + 1400, camera.y + 1000);
  grad.addColorStop(0, '#1d7f9e');
  grad.addColorStop(0.55, '#27a6b8');
  grad.addColorStop(1, '#f2a65a');
  ctx.fillStyle = grad;
  ctx.fillRect(camera.x - 1900, camera.y - 1500, 3800, 3000);
  ctx.fillStyle = 'rgba(255,240,200,0.75)';
  for (const sp of scenery.sparkles) {
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.6 + sp.phase));
    ctx.globalAlpha = tw * 0.8;
    ctx.beginPath(); ctx.ellipse(sp.x, sp.y, sp.r * 2.4, sp.r * 0.55, 0.4, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  strokeCircuit(ctx, circuit, TRACK_WIDTH + 560, '#eed9a4'); // sand island
  strokeCircuit(ctx, circuit, TRACK_WIDTH + 430, '#58b368'); // grass
  strokeCircuit(ctx, circuit, TRACK_WIDTH + 430, 'rgba(255,190,90,0.20)');
  // Mowing stripes on the grass ring.
  strokeCircuit(ctx, circuit, TRACK_WIDTH + 300, 'rgba(255,255,255,0.07)', [90, 90]);

  for (const f of scenery.flowers) {
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.29); ctx.fill();
  }

  // Red and white kerbs, then asphalt.
  strokeCircuit(ctx, circuit, TRACK_WIDTH + 30, '#f4f1e8');
  strokeCircuit(ctx, circuit, TRACK_WIDTH + 30, '#d63a2f', [64, 64]);
  strokeCircuit(ctx, circuit, TRACK_WIDTH, '#4a4a58');
  strokeCircuit(ctx, circuit, TRACK_WIDTH - 26, '#555564');
  strokeCircuit(ctx, circuit, 7, 'rgba(255,255,255,0.55)', [46, 58]);

  // Painted direction arrows.
  ctx.fillStyle = 'rgba(255,220,120,0.85)';
  for (let i = 0; i < 12; i++) {
    const p = pointOnCircuit(circuit, (i / 12) * circuit.length + 260, 0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.moveTo(34, 0); ctx.lineTo(-14, -30); ctx.lineTo(-4, 0); ctx.lineTo(-14, 30);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  drawStartFinishAndGrid(ctx, circuit);
  drawGrandstandAndBanners(ctx, circuit, time);

  for (const t of scenery.tires) {
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = k % 2 ? '#33333d' : t.color;
      ctx.beginPath(); ctx.arc(t.x, t.y - k * 7, 17 - k * 2, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#22222b';
      ctx.beginPath(); ctx.arc(t.x, t.y - k * 7, 7, 0, 6.29); ctx.fill();
    }
  }
  for (const palm of scenery.palms) drawPalmTree(ctx, palm, time);
  for (const lantern of scenery.lanterns) drawPaperLantern(ctx, lantern, time);
}

function drawStartFinishAndGrid(ctx, circuit) {
  const start = pointOnCircuit(circuit, 0, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const rows = 4, cols = 10, cell = TRACK_WIDTH / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#191922' : '#ffffff';
      ctx.fillRect(-cell * 1.6 + r * cell * 0.8, -TRACK_WIDTH / 2 + c * cell, cell * 0.8, cell);
    }
  }
  // Eight grid slots in two columns behind the line.
  for (let i = 0; i < 8; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    const gx = -120 - row * 105, gy = col === 0 ? -58 : 58;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 5;
    ctx.strokeRect(gx - 42, gy - 30, 84, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), gx - 58, gy);
  }
  ctx.restore();
}

function drawGrandstandAndBanners(ctx, circuit, time) {
  const p = pointOnCircuit(circuit, 60, -(TRACK_WIDTH / 2 + 190));
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  ctx.fillStyle = 'rgba(60,30,60,0.35)';
  ctx.fillRect(-230, -58, 470, 150);
  ctx.fillStyle = '#7a4a8e';
  ctx.fillRect(-240, -78, 470, 150);
  const crowd = ['#ffd166', '#ff8fab', '#7bf1d3', '#ffffff', '#ffb347'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = crowd[(i + row * 3) % crowd.length];
      const bob = Math.sin(time * 5 + i * 1.3 + row) * 2.5;
      ctx.beginPath(); ctx.arc(-215 + i * 13, -48 + row * 30 + bob, 5.5, 0, 6.29); ctx.fill();
    }
  }
  ctx.fillStyle = '#ffcf3f';
  ctx.fillRect(-240, -108, 470, 34);
  ctx.fillStyle = '#5e2d12';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LANTERN LAGOON GRAND PRIX', -5, -90);
  ctx.restore();

  // Banner arch over the start line.
  const s = pointOnCircuit(circuit, 0, 0);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = '#5e2d12';
  ctx.fillRect(-9, -TRACK_WIDTH / 2 - 46, 18, 52);
  ctx.fillRect(-9, TRACK_WIDTH / 2 - 6, 18, 52);
  ctx.fillStyle = '#e2492f';
  ctx.fillRect(-16, -TRACK_WIDTH / 2 - 40, 32, TRACK_WIDTH + 80);
  ctx.save(); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('START / FINISH', 0, 0);
  ctx.restore(); ctx.restore();
}

function drawPalmTree(ctx, palm, time) {
  ctx.save(); ctx.translate(palm.x, palm.y);
  ctx.fillStyle = 'rgba(70,40,20,0.30)';
  ctx.beginPath(); ctx.ellipse(16, 14, palm.size * 0.95, palm.size * 0.34, 0.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(palm.lean * 30, -palm.size * 0.6, palm.lean * 52, -palm.size);
  ctx.stroke();
  const topX = palm.lean * 52, topY = -palm.size;
  ctx.strokeStyle = palm.hue > 0.5 ? '#2f9e4f' : '#37b24d';
  ctx.lineWidth = 8;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.sin(time + palm.x) * 0.05;
    ctx.beginPath(); ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(a) * palm.size * 0.75, topY + Math.sin(a) * palm.size * 0.45 - 12,
      topX + Math.cos(a) * palm.size * 1.15, topY + Math.sin(a) * palm.size * 0.8 + 16);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b4423';
  ctx.beginPath(); ctx.arc(topX - 7, topY + 6, 7, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(topX + 8, topY + 8, 6, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawPaperLantern(ctx, lantern, time) {
  ctx.save(); ctx.translate(lantern.x, lantern.y);
  ctx.strokeStyle = '#4a2c3a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -34); ctx.stroke();
  const glow = 0.75 + 0.25 * Math.sin(time * 3 + lantern.phase);
  const grad = ctx.createRadialGradient(0, -48, 2, 0, -48, 42);
  grad.addColorStop(0, lantern.color);
  grad.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.globalAlpha = glow;
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, -48, 42, 0, 6.29); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = lantern.color;
  ctx.beginPath(); ctx.ellipse(0, -48, 15, 19, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(120,50,20,0.55)'; ctx.lineWidth = 2;
  for (const dy of [-9, 0, 9]) {
    ctx.beginPath(); ctx.ellipse(0, -48 + dy, 15, 5, 0, 0, 6.29); ctx.stroke();
  }
  ctx.restore();
}

// The lagoon, track and scenery never move, so they are painted once into
// an offscreen layer and blitted each frame. That keeps the race at a
// smooth frame rate even on software rendering.
export function paintStaticLagoonLayer(circuit, scenery) {
  const layer = document.createElement('canvas');
  layer.width = 4100;
  layer.height = 3000;
  const lctx = layer.getContext('2d');
  lctx.translate(2050, 1500);
  drawLagoonAndTrack(lctx, circuit, scenery, 0.8, { x: 0, y: 0 });
  return { canvas: layer, originX: 2050, originY: 1500 };
}

export function drawItemCrate(ctx, crate, time) {
  if (!crate.active) return;
  ctx.save(); ctx.translate(crate.x, crate.y);
  const bob = Math.sin(time * 3 + crate.spin) * 5;
  const grad = ctx.createRadialGradient(0, bob, 4, 0, bob, 58);
  grad.addColorStop(0, 'rgba(255,225,120,0.95)');
  grad.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, bob, 58, 0, 6.29); ctx.fill();
  ctx.rotate(Math.sin(crate.spin) * 0.35);
  ctx.fillStyle = 'rgba(60,30,60,0.35)';
  ctx.fillRect(-24, 18, 52, 12);
  const boxGrad = ctx.createLinearGradient(-26, -26 + bob, 26, 26 + bob);
  boxGrad.addColorStop(0, '#ffe14d'); boxGrad.addColorStop(1, '#ff8a3d');
  ctx.fillStyle = boxGrad;
  ctx.strokeStyle = '#fff7dd'; ctx.lineWidth = 4;
  roundRect(ctx, -27, -27 + bob, 54, 54, 11); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a2d12';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, bob + 2);
  ctx.restore();
}

export function drawSyrupSlick(ctx, slick, time) {
  ctx.save(); ctx.translate(slick.x, slick.y);
  ctx.fillStyle = 'rgba(120,50,180,0.82)';
  ctx.beginPath(); ctx.ellipse(0, 0, 40, 28, 0.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(220,170,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-10, -7, 17, 8, 0.4, 0, 6.29); ctx.fill();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawKart(ctx, kart, time, isLeader) {
  // Tire smoke and skid marks first, under the kart.
  for (const mark of kart.skid) {
    ctx.fillStyle = 'rgba(25,25,32,' + Math.min(0.5, mark.life * 0.12) + ')';
    ctx.beginPath(); ctx.arc(mark.x, mark.y, 7, 0, 6.29); ctx.fill();
  }
  for (const puff of kart.smoke) {
    ctx.fillStyle = puff.boost ? 'rgba(255,150,60,' + puff.life * 0.9 + ')' : 'rgba(240,240,240,' + puff.life * 0.75 + ')';
    ctx.beginPath(); ctx.arc(puff.x, puff.y, 12 + (0.55 - puff.life) * 36, 0, 6.29); ctx.fill();
  }
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(50,25,40,0.38)';
  ctx.beginPath(); ctx.ellipse(7, 13, 40, 24, 0, 0, 6.29); ctx.fill();
  ctx.rotate(kart.angle);

  const boosting = kart.boostTime > 0 || kart.starTime > 0;
  if (boosting) {
    const flicker = 34 + Math.sin(time * 42 + kart.x) * 13;
    const flame = ctx.createLinearGradient(-34, 0, -34 - flicker - 44, 0);
    flame.addColorStop(0, '#fff3b0'); flame.addColorStop(0.45, '#ff8a3d'); flame.addColorStop(1, 'rgba(226,73,47,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-32, -13); ctx.lineTo(-38 - flicker - 44, 0); ctx.lineTo(-32, 13);
    ctx.closePath(); ctx.fill();
  }

  // Wheels.
  ctx.fillStyle = '#1d1d26';
  const steer = kart.steerVisual * 0.45;
  for (const [wx, wy, front] of [[24, -25, 1], [24, 25, 1], [-24, -27, 0], [-24, 27, 0]]) {
    ctx.save(); ctx.translate(wx, wy); if (front) ctx.rotate(steer);
    roundRect(ctx, -13, -8, 26, 16, 6); ctx.fill();
    ctx.fillStyle = '#c9ccd6';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1d1d26';
    ctx.restore();
  }
  // Body, nose, seat, spoiler.
  const bodyGrad = ctx.createLinearGradient(-36, -24, 40, 24);
  bodyGrad.addColorStop(0, kart.def.trim); bodyGrad.addColorStop(0.35, kart.def.color); bodyGrad.addColorStop(1, kart.def.color);
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = 'rgba(40,20,30,0.55)'; ctx.lineWidth = 3;
  roundRect(ctx, -36, -23, 74, 46, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kart.def.trim;
  ctx.beginPath();
  ctx.moveTo(38, -15); ctx.lineTo(58, 0); ctx.lineTo(38, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
  roundRect(ctx, -42, -27, 13, 54, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath(); ctx.arc(16, 0, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2b2033';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.position || 1), 16, 1);
  // Driver.
  ctx.fillStyle = kart.def.trim;
  ctx.beginPath(); ctx.arc(-10, 0, 15, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.def.helmet;
  ctx.beginPath(); ctx.arc(-8, 0, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.def.color;
  ctx.beginPath(); ctx.arc(-8, 0, 13, -0.9, 0.9); ctx.fill();
  ctx.fillStyle = '#22304a';
  roundRect(ctx, -2, -9, 10, 18, 4); ctx.fill();

  if (kart.shield) {
    ctx.strokeStyle = 'rgba(120,220,255,0.95)'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(120,220,255,0.18)';
    ctx.beginPath(); ctx.arc(2, 0, 52 + Math.sin(time * 5) * 3, 0, 6.29); ctx.fill(); ctx.stroke();
  }
  if (kart.starTime > 0) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('*', 0, -44 + Math.sin(time * 8) * 4);
  }
  ctx.restore();

  // Name plate, upright in world space.
  ctx.save(); ctx.translate(kart.x, kart.y - 52);
  ctx.font = 'bold 19px system-ui, sans-serif';
  const label = kart.def.name;
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,207,63,0.94)' : 'rgba(35,22,48,0.78)';
  roundRect(ctx, -w / 2, -14, w, 27, 9); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#4a2c08' : '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  if (isLeader) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('1st', 0, -30);
  }
  ctx.restore();
}
