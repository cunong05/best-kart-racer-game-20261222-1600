// Lagoon island circuit: a closed Catmull-Rom ribbon sampled into points
// with cumulative arc length, so race progress, laps and the racing line
// all share one measurement.
export const TRACK_WIDTH = 250;
const CONTROL_POINTS = [
  [0, -720], [620, -790], [1120, -520], [1020, -40], [1280, 430],
  [860, 800], [220, 700], [-300, 920], [-920, 700], [-1160, 140],
  [-940, -420], [-520, -680],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildLagoonCircuit() {
  const samples = [];
  const perSegment = 90;
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i + n - 1) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y, s: 0, angle: 0, curve: 0 });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < samples.length; i++) {
    const a = samples[(i + samples.length - 14) % samples.length];
    const b = samples[(i + 14) % samples.length];
    let d = b.angle - a.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = d;
  }
  return { samples, length, width: TRACK_WIDTH };
}

export function wrapDistance(circuit, s) {
  const L = circuit.length;
  return ((s % L) + L) % L;
}

export function pointOnCircuit(circuit, s, lateralOffset = 0) {
  const samples = circuit.samples;
  const wrapped = wrapDistance(circuit, s);
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const segLen = ((b.s - a.s) + circuit.length) % circuit.length || 1;
  const t = Math.min(1, Math.max(0, (wrapped - a.s) / segLen));
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const nx = -Math.sin(a.angle), ny = Math.cos(a.angle);
  return { x: x + nx * lateralOffset, y: y + ny * lateralOffset, angle: a.angle, curve: a.curve, index: lo };
}

// Nearest centreline sample near a hint index, plus signed lateral distance.
export function nearestOnCircuit(circuit, x, y, hintIndex) {
  const samples = circuit.samples;
  const n = samples.length;
  let best = hintIndex || 0, bestDist = Infinity;
  for (let k = -70; k <= 110; k++) {
    const i = ((hintIndex + k) % n + n) % n;
    const dx = x - samples[i].x, dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  const p = samples[best];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  return { index: best, s: p.s, lateral, distance: Math.sqrt(bestDist), angle: p.angle, curve: p.curve };
}

export function circuitBounds(circuit) {
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of circuit.samples) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}
