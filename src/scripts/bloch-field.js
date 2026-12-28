// Bloch-sphere backdrop. Canvas 2D, no dependencies.
//
// Body frame: x, y, z are the usual Bloch axes, with |0> at +z.
// View frame: X right, Y up, Z toward the viewer.
// `focus` is the point everything reacts to: the cursor when there is one,
// otherwise the tip of the state arrow.
//
// The state arrow follows the cursor. Measuring it collapses it to |0> or |1>
// with the Born rule probabilities and sends a ripple over the sphere.

const TAU = Math.PI * 2;
const CAMERA = 4.2; // Camera distance, in sphere radii.
const HUES = 12;
const LEVELS = 10;

const PALETTES = {
  dark: {
    cool: [146, 118, 255],
    hot: [255, 82, 90],
    lit: [255, 226, 214],
    halo: 0.2,
    blend: 'lighter',
    gain: 1,
  },
  light: {
    cool: [90, 58, 214],
    hot: [208, 30, 48],
    lit: [104, 12, 88],
    halo: 0.16,
    blend: 'source-over',
    gain: 1.25,
  },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(lerp(a[i], b[i], t)));
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(3)})`;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function normalize(v) {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
}

function multiply(a, b) {
  const out = new Array(9);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r * 3 + c] =
        a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6];
    }
  }
  return out;
}

const apply = (m, v) => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
const applyInverse = (m, v) => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
];

function rotateAbout(v, axis, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const d = dot(v, axis) * (1 - c);
  return [
    v[0] * c + (axis[1] * v[2] - axis[2] * v[1]) * s + axis[0] * d,
    v[1] * c + (axis[2] * v[0] - axis[0] * v[2]) * s + axis[1] * d,
    v[2] * c + (axis[0] * v[1] - axis[1] * v[0]) * s + axis[2] * d,
  ];
}

// Moves `from` along the great circle toward `to` by fraction `f`.
function slerp(from, to, f) {
  let d = clamp(dot(from, to), -1, 1);
  if (d > 0.999999) return to.slice();
  if (d < -0.9995) {
    // Opposite points have no unique great circle, so pick one.
    to = normalize([to[0] + 0.05, to[1] + 0.05, to[2]]);
    d = clamp(dot(from, to), -1, 1);
  }
  const angle = Math.acos(d);
  const s = Math.sin(angle);
  const a = Math.sin((1 - f) * angle) / s;
  const b = Math.sin(f * angle) / s;
  return normalize([
    from[0] * a + to[0] * b,
    from[1] * a + to[1] * b,
    from[2] * a + to[2] * b,
  ]);
}

function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSphere() {
  const curves = [];
  const add = (count, weight, point) => {
    const pts = new Float32Array((count + 1) * 3);
    for (let i = 0; i <= count; i++) pts.set(point((i / count) * TAU), i * 3);
    curves.push({ pts, count: count + 1, weight });
  };
  for (let deg = 15; deg < 180; deg += 15) {
    const theta = (deg * Math.PI) / 180;
    const r = Math.sin(theta);
    const z = Math.cos(theta);
    add(84, deg === 90 ? 1.9 : 1, (a) => [Math.cos(a) * r, Math.sin(a) * r, z]);
  }
  for (let deg = 0; deg < 180; deg += 15) {
    const phi = (deg * Math.PI) / 180;
    add(96, deg % 90 === 0 ? 1.35 : 0.85, (a) => [
      Math.sin(a) * Math.cos(phi),
      Math.sin(a) * Math.sin(phi),
      Math.cos(a),
    ]);
  }
  return curves;
}

function orthonormalPair(axis) {
  const helper = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const e1 = normalize([
    axis[1] * helper[2] - axis[2] * helper[1],
    axis[2] * helper[0] - axis[0] * helper[2],
    axis[0] * helper[1] - axis[1] * helper[0],
  ]);
  const e2 = [
    axis[1] * e1[2] - axis[2] * e1[1],
    axis[2] * e1[0] - axis[0] * e1[2],
    axis[0] * e1[1] - axis[1] * e1[0],
  ];
  return [e1, e2];
}

const LABELS = [
  { text: '0', at: [0, 0, 1] },
  { text: '1', at: [0, 0, -1] },
  { text: '+', at: [1, 0, 0] },
  { text: '\u2212', at: [-1, 0, 0] },
  { text: '+i', at: [0, 1, 0] },
  { text: '\u2212i', at: [0, -1, 0] },
];

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{
 *   theme: 'light' | 'dark',
 *   still: boolean,           Draw one frame instead of animating.
 *   center: [number, number], Sphere center, as fractions of the canvas.
 *   onFrame: Function,
 * }} options
 */
export function createBlochField(canvas, options) {
  const ctx = canvas.getContext('2d');
  const random = seededRandom(23);
  const sphere = buildSphere();
  const buckets = Array.from({ length: HUES * LEVELS }, () => []);

  const orbits = [
    { r: 1.34, axis: normalize([0.32, 1, 0.42]), dash: 0, drift: 0.05 },
    { r: 1.74, axis: normalize([-0.46, 1, 0.3]), dash: 3, drift: -0.035 },
    { r: 2.22, axis: normalize([0.2, 1, -0.5]), dash: 0, drift: 0.022 },
    { r: 2.8, axis: normalize([-0.14, 1, 0.62]), dash: 0, drift: -0.016 },
  ];

  const sparks = Array.from({ length: 84 }, () => {
    const axis = normalize([random() - 0.5, 0.35 + random(), random() - 0.5]);
    const [e1, e2] = orthonormalPair(axis);
    return {
      e1,
      e2,
      r: 1.1 + Math.pow(random(), 0.8) * 1.75,
      angle: random() * TAU,
      speed: (0.03 + random() * 0.07) * (random() < 0.5 ? -1 : 1),
      size: 0.9 + random() * 1.3,
      hue: random(),
      lit: 0,
    };
  });

  let palette = PALETTES[options.theme];
  let strokes = [];
  let still = options.still;
  let width = 0;
  let height = 0;
  let cx = 0;
  let cy = 0;
  let radius = 1;
  let clock = 0;
  let spin = 0.5;
  let frameId = 0;
  let last = 0;

  let state = normalize([0.62, 0.5, 0.42]);
  let idlePhase = Math.atan2(state[1], state[0]);
  let collapse = null;
  const trail = [];
  const waves = [];
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, nx: 0, ny: 0, on: 0, target: 0 };
  const focus = { x: 0, y: 0 };

  function buildStrokes() {
    strokes = buckets.map((_, i) => {
      const hue = Math.floor(i / LEVELS) / (HUES - 1);
      const level = ((i % LEVELS) + 0.5) / LEVELS;
      const color = mix(palette.cool, palette.hot, hue);
      const lift = clamp((level - 0.5) * 1.2, 0, 0.62);
      return {
        style: rgba(mix(color, palette.lit, lift), Math.min(1, level * palette.gain)),
        width: 0.75 + level * level * 1.7,
      };
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = width * options.center[0];
    cy = height * options.center[1];
    // Phones let the sphere run off both sides so that it still frames the name.
    radius = Math.min(height * 0.385, width * (width < 640 ? 0.6 : 0.43));
    if (!pointer.on) {
      pointer.sx = pointer.x = cx;
      pointer.sy = pointer.y = cy;
    }
    if (still) draw(0);
  }

  function project(v) {
    const scale = CAMERA / (CAMERA - v[2]);
    return [cx + v[0] * radius * scale, cy - v[1] * radius * scale, v[2], scale];
  }

  // The point on the sphere under a screen position. Positions outside the
  // sphere map to the nearest point on its rim.
  function pick(x, y) {
    const u = (x - cx) / radius;
    const v = (cy - y) / radius;
    const a = u * u + v * v + CAMERA * CAMERA;
    const b = -2 * CAMERA * CAMERA;
    const c = CAMERA * CAMERA - 1;
    const disc = b * b - 4 * a * c;
    const s = (-b - Math.sqrt(Math.max(0, disc))) / (2 * a);
    return normalize([u * s, v * s, CAMERA - CAMERA * s]);
  }

  function push(ax, ay, bx, by, hue, intensity) {
    if (intensity < 0.02) return;
    const h = clamp(Math.round(hue * (HUES - 1)), 0, HUES - 1);
    const l = clamp(Math.floor(intensity * LEVELS), 0, LEVELS - 1);
    buckets[h * LEVELS + l].push(ax, ay, bx, by);
  }

  function flush() {
    for (let i = 0; i < buckets.length; i++) {
      const list = buckets[i];
      if (!list.length) continue;
      ctx.beginPath();
      for (let j = 0; j < list.length; j += 4) {
        ctx.moveTo(list[j], list[j + 1]);
        ctx.lineTo(list[j + 2], list[j + 3]);
      }
      ctx.strokeStyle = strokes[i].style;
      ctx.lineWidth = strokes[i].width;
      ctx.stroke();
      list.length = 0;
    }
  }

  function near(x, y, spread) {
    const dx = x - focus.x;
    const dy = y - focus.y;
    return Math.exp(-(dx * dx + dy * dy) / (2 * spread * spread));
  }

  function advanceState(dt, body) {
    if (collapse) {
      state = slerp(state, collapse.pole, 1 - Math.exp(-15 * dt));
      const moved = Math.hypot(pointer.x - collapse.x, pointer.y - collapse.y) > 28;
      const done = pointer.target
        ? clock > collapse.until && moved
        : clock > collapse.until + 1.1;
      if (done) {
        collapse = null;
        idlePhase = Math.atan2(state[1], state[0]);
      }
      return;
    }
    if (pointer.target) {
      const target = applyInverse(body, pick(pointer.sx, pointer.sy));
      state = slerp(state, target, 1 - Math.exp(-9 * dt));
      idlePhase = Math.atan2(state[1], state[0]);
      return;
    }
    // With no cursor, the state precesses around the vertical axis.
    idlePhase += dt * 0.62;
    const theta = 1.12 + 0.34 * Math.sin(clock * 0.23);
    const target = [
      Math.sin(theta) * Math.cos(idlePhase),
      Math.sin(theta) * Math.sin(idlePhase),
      Math.cos(theta),
    ];
    state = slerp(state, target, 1 - Math.exp(-2.4 * dt));
  }

  function drawSphere(body) {
    for (const curve of sphere) {
      const { pts, count, weight } = curve;
      let px = 0;
      let py = 0;
      let pGlow = 0;
      let pz = 0;
      for (let i = 0; i < count; i++) {
        const x = pts[i * 3];
        const y = pts[i * 3 + 1];
        const z = pts[i * 3 + 2];
        let wave = 0;
        for (const w of waves) {
          const angle = Math.acos(clamp(x * w.at[0] + y * w.at[1] + z * w.at[2], -1, 1));
          const gap = (angle - w.front) / 0.15;
          wave += Math.exp(-gap * gap) * w.fade;
        }
        const lift = 1 + wave * 0.055;
        const X = (body[0] * x + body[1] * y + body[2] * z) * lift;
        const Y = (body[3] * x + body[4] * y + body[5] * z) * lift;
        const Z = (body[6] * x + body[7] * y + body[8] * z) * lift;
        const scale = CAMERA / (CAMERA - Z);
        let sx = cx + X * radius * scale;
        let sy = cy - Y * radius * scale;
        const g = near(sx, sy, radius * 0.3);
        // The mesh swells away from the focus, like a lens passing over it.
        const swell = g * 0.13 * (0.6 + 0.4 * Z);
        sx += (sx - focus.x) * swell;
        sy += (sy - focus.y) * swell;
        const glow = g * (Z > -0.15 ? 0.62 : 0.2) + wave * 0.85;
        if (i) {
          const depth = ((Z + pz) / 2 + 1) / 2;
          const base = lerp(0.055, 0.235, depth) * weight;
          push(px, py, sx, sy, (z + 1) / 2, base + (glow + pGlow) / 2);
        }
        px = sx;
        py = sy;
        pz = Z;
        pGlow = glow;
      }
    }
  }

  function drawOrbits(sway) {
    const steps = 200;
    for (const o of orbits) {
      const axis = rotateAbout(o.axis, [0, 1, 0], clock * o.drift);
      const [e1, e2] = orthonormalPair(axis);
      let prev = null;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * TAU;
        const c = Math.cos(a) * o.r;
        const s = Math.sin(a) * o.r;
        const v = apply(sway, [
          e1[0] * c + e2[0] * s,
          e1[1] * c + e2[1] * s,
          e1[2] * c + e2[2] * s,
        ]);
        const p = project(v);
        if (prev && !(o.dash && i % o.dash === 0)) {
          let intensity = lerp(0.05, 0.2, clamp((v[2] / o.r + 1) / 2, 0, 1));
          intensity += near(p[0], p[1], 150) * 0.5;
          for (const w of waves) {
            const gap = (Math.hypot(p[0] - cx, p[1] - cy) - w.reach * radius) / 46;
            intensity += Math.exp(-gap * gap) * w.fade * 0.8;
          }
          push(prev[0], prev[1], p[0], p[1], clamp(0.5 + v[1] / 1.6, 0, 1), intensity);
        }
        prev = p;
      }
    }
  }

  function drawSparks(dt, sway) {
    const linked = [];
    const reach = Math.max(170, radius * 0.62);
    for (const s of sparks) {
      s.angle += s.speed * dt * (1 + s.lit * 1.5);
      const c = Math.cos(s.angle) * s.r;
      const n = Math.sin(s.angle) * s.r;
      const v = apply(sway, [
        s.e1[0] * c + s.e2[0] * n,
        s.e1[1] * c + s.e2[1] * n,
        s.e1[2] * c + s.e2[2] * n,
      ]);
      const [x, y, z, scale] = project(v);
      const d = Math.hypot(x - focus.x, y - focus.y);
      let target = d < reach ? 1 - d / reach : 0;
      for (const w of waves) {
        const gap = (Math.hypot(x - cx, y - cy) - w.reach * radius) / 40;
        target = Math.max(target, Math.exp(-gap * gap) * w.fade);
      }
      s.lit += (target - s.lit) * (1 - Math.exp(-7 * dt));
      const color = mix(palette.cool, palette.hot, s.hue);
      const alpha = clamp(0.22 + (z / s.r) * 0.2, 0.1, 0.5) + s.lit * 0.55;
      const size = s.size * scale + s.lit * 1.5;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, TAU);
      ctx.fillStyle = rgba(mix(color, palette.lit, s.lit * 0.4), alpha);
      ctx.fill();
      if (d < reach && s.lit > 0.08) linked.push({ x, y, d, lit: s.lit, color });
    }
    linked.sort((a, b) => a.d - b.d);
    for (const l of linked.slice(0, 11)) {
      const grad = ctx.createLinearGradient(l.x, l.y, focus.x, focus.y);
      grad.addColorStop(0, rgba(l.color, l.lit * 0.75));
      grad.addColorStop(1, rgba(palette.lit, l.lit * 0.18));
      const mx = lerp((l.x + focus.x) / 2, cx, 0.12);
      const my = lerp((l.y + focus.y) / 2, cy, 0.12);
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.quadraticCurveTo(mx, my, focus.x, focus.y);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawState(body, tip) {
    const hue = (state[2] + 1) / 2;
    const color = mix(palette.cool, palette.hot, hue);
    const origin = project([0, 0, 0]);
    const foot = project(apply(body, [state[0], state[1], 0]));

    ctx.setLineDash([2, 6]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(color, 0.42);
    ctx.beginPath();
    ctx.moveTo(tip[0], tip[1]);
    ctx.lineTo(foot[0], foot[1]);
    ctx.lineTo(origin[0], origin[1]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const a = project(apply(body, trail[i - 1]));
      const b = project(apply(body, trail[i]));
      const t = i / trail.length;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.strokeStyle = rgba(color, t * t * 0.7);
      ctx.lineWidth = 0.6 + t * 2.8;
      ctx.stroke();
    }

    const shaft = ctx.createLinearGradient(origin[0], origin[1], tip[0], tip[1]);
    shaft.addColorStop(0, rgba(color, 0.12));
    shaft.addColorStop(1, rgba(color, 0.95));
    ctx.beginPath();
    ctx.moveTo(origin[0], origin[1]);
    ctx.lineTo(tip[0], tip[1]);
    ctx.strokeStyle = shaft;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.lineCap = 'butt';

    const glow = ctx.createRadialGradient(tip[0], tip[1], 0, tip[0], tip[1], 34);
    glow.addColorStop(0, rgba(color, 0.6));
    glow.addColorStop(0.35, rgba(color, 0.2));
    glow.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], 34, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(mix(color, [255, 255, 255], 0.72), 1);
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], 4.4, 0, TAU);
    ctx.fill();
  }

  // Kets are drawn by hand because many fonts lack the angle bracket.
  function drawLabels(body) {
    const size = clamp(radius * 0.05, 13, 18);
    ctx.font = `500 ${size}px "Source Code Pro Variable", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1.4;
    for (const label of LABELS) {
      const v = apply(body, label.at.map((c) => c * 1.12));
      const [x, y, z] = project(v);
      const overlap = (1 + dot(label.at, state)) / 2;
      const alpha = clamp(0.34 + z * 0.24, 0.12, 0.6) + Math.pow(overlap, 6) * 0.5;
      const color = rgba(
        mix(mix(palette.cool, palette.hot, (label.at[2] + 1) / 2), palette.lit, overlap ** 6 * 0.5),
        alpha,
      );
      const half = (ctx.measureText(label.text).width + size * 0.34) / 2;
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.fillText(label.text, x, y + 1);
      ctx.beginPath();
      ctx.moveTo(x - half, y - size * 0.62);
      ctx.lineTo(x - half, y + size * 0.62);
      ctx.moveTo(x + half, y - size * 0.62);
      ctx.lineTo(x + half + size * 0.3, y);
      ctx.lineTo(x + half, y + size * 0.62);
      ctx.stroke();
    }
  }

  function draw(dt) {
    if (!width) return;
    clock += dt;
    const settle = 1 - Math.exp(-8 * dt);
    pointer.on += (pointer.target - pointer.on) * (1 - Math.exp(-(pointer.target ? 7 : 2.4) * dt));
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-14 * dt));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-14 * dt));
    const wantX = pointer.target ? pointer.x / width - 0.5 : 0;
    const wantY = pointer.target ? pointer.y / height - 0.5 : 0;
    pointer.nx += (wantX - pointer.nx) * settle * 0.6;
    pointer.ny += (wantY - pointer.ny) * settle * 0.6;
    spin += dt * lerp(0.17, 0.05, pointer.on);

    const yaw = pointer.nx * 0.42;
    const pitch = pointer.ny * 0.3;
    const rotY = [Math.cos(yaw), 0, Math.sin(yaw), 0, 1, 0, -Math.sin(yaw), 0, Math.cos(yaw)];
    const rotX = (a) => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
    const c = Math.cos(spin);
    const s = Math.sin(spin);
    const upright = [s, c, 0, 0, 0, 1, c, -s, 0];
    const sway = multiply(rotX(pitch), rotY);
    const body = multiply(multiply(rotX(0.34 + pitch), rotY), upright);

    advanceState(dt, body);
    if (dt) {
      trail.push(state.slice());
      if (trail.length > 46) trail.shift();
    }
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.t += dt / 1.7;
      if (w.t >= 1) {
        waves.splice(i, 1);
        continue;
      }
      const out = 1 - Math.pow(1 - w.t, 2.2);
      w.front = out * Math.PI * 1.08;
      w.reach = 0.2 + out * 3.1;
      w.fade = Math.pow(1 - w.t, 1.3);
    }

    const tip = project(apply(body, state));
    focus.x = lerp(tip[0], pointer.sx, pointer.on);
    focus.y = lerp(tip[1], pointer.sy, pointer.on);

    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = palette.blend;

    const color = mix(palette.cool, palette.hot, (state[2] + 1) / 2);
    const haloSize = radius * 0.72;
    const halo = ctx.createRadialGradient(focus.x, focus.y, 0, focus.x, focus.y, haloSize);
    halo.addColorStop(0, rgba(color, palette.halo));
    halo.addColorStop(0.5, rgba(color, palette.halo * 0.36));
    halo.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(focus.x - haloSize, focus.y - haloSize, haloSize * 2, haloSize * 2);

    drawOrbits(sway);
    drawSphere(body);
    flush();
    drawSparks(dt, sway);
    drawState(body, tip);
    drawLabels(body);
    ctx.globalCompositeOperation = 'source-over';

    options.onFrame({ state, focus, width, height, clock });
  }

  function loop(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    draw(dt);
    frameId = requestAnimationFrame(loop);
  }

  function start() {
    if (frameId || still || document.hidden) return;
    last = 0;
    frameId = requestAnimationFrame(loop);
  }

  function stop() {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }

  // Born rule: P(0) = (1 + z) / 2.
  function measure() {
    const outcome = Math.random() < (1 + state[2]) / 2 ? 0 : 1;
    collapse = {
      pole: [0, 0, outcome ? -1 : 1],
      until: clock + 1,
      x: pointer.x,
      y: pointer.y,
    };
    if (still) {
      state = collapse.pole.slice();
      draw(0);
    } else {
      waves.push({ at: state.slice(), t: 0, front: 0, reach: 0, fade: 1 });
      if (waves.length > 4) waves.shift();
    }
  }

  function movePointer(x, y) {
    pointer.x = x;
    pointer.y = y;
    if (pointer.on < 0.02) {
      pointer.sx = focus.x || x;
      pointer.sy = focus.y || y;
    }
    pointer.target = 1;
  }

  function releasePointer() {
    pointer.target = 0;
  }

  function setTheme(theme) {
    palette = PALETTES[theme];
    buildStrokes();
    if (still) draw(0);
  }

  function setStill(value) {
    still = value;
    if (still) {
      stop();
      draw(0);
    } else {
      start();
    }
  }

  buildStrokes();
  resize();
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();

  return { measure, movePointer, releasePointer, setTheme, setStill };
}
