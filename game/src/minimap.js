// Corner minimap: whole lagoon circuit outline with one dot per kart.
import { circuitBounds } from './track-circuit.js';
import { roundRect } from './scenery.js';

export function drawMinimap(ctx, circuit, karts, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(28,20,48,0.78)';
  ctx.strokeStyle = 'rgba(255,220,160,0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.fill(); ctx.stroke();
  const b = circuitBounds(circuit);
  const pad = 16;
  const scale = Math.min((w - pad * 2) / (b.maxX - b.minX), (h - pad * 2 - 18) / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 + 10 - ((b.minY + b.maxY) / 2) * scale;
  ctx.beginPath();
  circuit.samples.forEach((p, i) => {
    if (i % 6) return;
    const px = ox + p.x * scale, py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = '#f4f1e8'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#555564'; ctx.lineWidth = 5; ctx.stroke();
  const start = circuit.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + start.x * scale - 4, oy + start.y * scale - 4, 8, 8);
  for (const kart of karts) {
    ctx.fillStyle = kart.def.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart.isPlayer ? 7 : 5.5, 0, 6.29);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('LAGOON CIRCUIT', x + 12, y + 8);
  ctx.restore();
}
