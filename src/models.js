import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const PI = Math.PI;
const TAU = Math.PI * 2;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = THREE.MathUtils.lerp;

/* ------------------------------------------------------------------ */
/*  Small building helpers                                             */
/* ------------------------------------------------------------------ */

function makeMat(color, opts = {}) {
  if (color && color.isMaterial) return color;
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0,
    flatShading: opts.flat ?? false,
    transparent: opts.opacity !== undefined && opts.opacity < 1,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
  if (opts.glow) {
    m.emissive = new THREE.Color(opts.emissive ?? color);
    m.emissiveIntensity = opts.glow;
  }
  return m;
}

function put(parent, geometry, color, x = 0, y = 0, z = 0, opts = {}) {
  const mesh = new THREE.Mesh(geometry, makeMat(color, opts));
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  if (opts.s) mesh.scale.set(opts.s[0], opts.s[1], opts.s[2]);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive === true;
  parent.add(mesh);
  return mesh;
}

function rbox(parent, w, h, d, r, color, x, y, z, opts = {}) {
  const limit = Math.min(w, h, d) / 2 - 0.002;
  const rr = Math.max(0.004, Math.min(r, limit));
  const geo = new RoundedBoxGeometry(w, h, d, opts.seg ?? 2, rr);
  return put(parent, geo, color, x, y, z, opts);
}

function box(parent, w, h, d, color, x, y, z, opts = {}) {
  return put(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z, opts);
}

function cyl(parent, rt, rb, h, color, x, y, z, seg = 16, opts = {}) {
  return put(parent, new THREE.CylinderGeometry(rt, rb, h, seg, 1, opts.open ?? false), color, x, y, z, opts);
}

function cone(parent, r, h, color, x, y, z, seg = 16, opts = {}) {
  return put(parent, new THREE.ConeGeometry(r, h, seg, 1, opts.open ?? false), color, x, y, z, opts);
}

function sphere(parent, r, color, x, y, z, opts = {}) {
  return put(parent, new THREE.SphereGeometry(r, opts.w ?? 16, opts.h ?? 12), color, x, y, z, opts);
}

function ico(parent, r, color, x, y, z, opts = {}) {
  return put(parent, new THREE.IcosahedronGeometry(r, opts.detail ?? 1), color, x, y, z, { flat: true, ...opts });
}

function torus(parent, R, tube, color, x, y, z, opts = {}) {
  const geo = new THREE.TorusGeometry(R, tube, opts.radialSeg ?? 9, opts.tubularSeg ?? 28, opts.arc ?? TAU);
  return put(parent, geo, color, x, y, z, opts);
}

function rod(parent, radius, height, color, x, y, z, opts = {}) {
  return put(parent, new THREE.CylinderGeometry(radius, radius, height, opts.seg ?? 8), color, x, y, z, opts);
}

const BEAM_GEO = new THREE.CylinderGeometry(1, 1, 1, 8);
function beam(parent, a, b, radius, color, opts = {}) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(BEAM_GEO, makeMat(color, opts));
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
  mesh.scale.set(radius, len, radius);
  mesh.castShadow = opts.cast !== false;
  parent.add(mesh);
  return mesh;
}

function group(parent = null) {
  const g = new THREE.Group();
  if (parent) parent.add(g);
  return g;
}

/* ------------------------------------------------------------------ */
/*  Canvas textures                                                    */
/* ------------------------------------------------------------------ */

const textures = new Map();

function canvasTex(key, w, h, draw) {
  if (textures.has(key)) return textures.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  textures.set(key, tex);
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function pathTexture(style) {
  return canvasTex(`path-${style}`, 128, 128, (ctx, w, h) => {
    if (style === 'plaza') {
      ctx.fillStyle = '#c97d52';
      ctx.fillRect(0, 0, w, h);
      roundRect(ctx, 5, 5, w - 10, h - 10, 12);
      ctx.fillStyle = '#f5b97f';
      ctx.fill();
      ctx.strokeStyle = '#ffe9cd';
      ctx.lineWidth = 5;
      roundRect(ctx, 15, 15, w - 30, h - 30, 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(64, 30);
      ctx.lineTo(98, 64);
      ctx.lineTo(64, 98);
      ctx.lineTo(30, 64);
      ctx.closePath();
      ctx.fillStyle = '#e58a60';
      ctx.fill();
      ctx.strokeStyle = '#ffe9cd';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(64, 64, 8, 0, TAU);
      ctx.fillStyle = '#ffe9cd';
      ctx.fill();
      // corner accents
      ctx.fillStyle = '#ffe9cd';
      for (const [x, y] of [[24, 24], [104, 24], [24, 104], [104, 104]]) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, TAU);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#d8c3a5';
      ctx.fillRect(0, 0, w, h);
      const cols = 4;
      const rows = 4;
      const gap = 4;
      const cw = w / cols;
      const ch = h / rows;
      const tones = ['#fbf1de', '#f6e8d0', '#fdf6e9', '#f1e1c8'];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const off = r % 2 === 0 ? 0 : cw * 0.5;
          let x = c * cw - off + gap / 2;
          let y = r * ch + gap / 2;
          ctx.fillStyle = tones[(r * 3 + c * 2 + (c > 1 ? 1 : 0)) % tones.length];
          roundRect(ctx, x, y, cw - gap, ch - gap, 6);
          ctx.fill();
          if (x + cw - gap > w) {
            roundRect(ctx, x - w, y, cw - gap, ch - gap, 6);
            ctx.fill();
          }
          if (x < 0) {
            roundRect(ctx, x + w, y, cw - gap, ch - gap, 6);
            ctx.fill();
          }
        }
      }
      // a few stone speckles
      ctx.fillStyle = 'rgba(160, 125, 85, 0.18)';
      for (const [x, y] of [[22, 36], [81, 24], [58, 82], [108, 94], [36, 110], [96, 58]]) {
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, TAU);
        ctx.fill();
      }
    }
  });
}

function stripeTexture(key, colors, stripes = 16) {
  return canvasTex(`stripe-${key}`, 512, 48, (ctx, w, h) => {
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(i * sw, 0, sw + 1, h);
    }
  });
}

function signTexture(text, bg, fg = '#fffaf2') {
  const key = `sign-${text}-${bg}-${fg}`;
  return canvasTex(key, 512, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    roundRect(ctx, 5, 8, w - 10, h - 16, 26);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 4;
    roundRect(ctx, 14, 17, w - 28, h - 34, 20);
    ctx.stroke();
    let size = 68;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    do {
      ctx.font = `800 ${size}px "Arial Rounded MT Bold", "Trebuchet MS", "Nunito", sans-serif`;
      if (ctx.measureText(text).width <= w - 64) break;
      size -= 3;
    } while (size > 26);
    ctx.fillStyle = fg;
    ctx.fillText(text, w / 2, h / 2 + 3);
  });
}

function signMesh(text, bg, fg, width) {
  const height = width / 4;
  const mat = new THREE.MeshBasicMaterial({
    map: signTexture(text, bg, fg),
    transparent: true,
    alphaTest: 0.06,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.castShadow = false;
  return mesh;
}

function addSign(parent, text, bg, fg, width, x, y, z) {
  const mesh = signMesh(text, bg, fg, width);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------ */
/*  Paths                                                              */
/* ------------------------------------------------------------------ */

function buildPath(style) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: pathTexture(style), roughness: 0.92, metalness: 0 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.985, 0.07, 0.985), mat);
  m.position.y = 0.035;
  m.receiveShadow = true;
  m.castShadow = false;
  g.add(m);
  return g;
}

/* ------------------------------------------------------------------ */
/*  Shops                                                              */
/* ------------------------------------------------------------------ */

const SHOP_STYLE = {
  burger: { accent: '#ff7a45', dark: '#c9532c', secondary: '#ffd166', fg: '#fffaf2', label: 'BURGERS', cart: '#fff3e0' },
  lemonade: { accent: '#ffc64a', dark: '#b88012', secondary: '#3fbf9b', fg: '#5a3c08', label: 'LEMONADE', cart: '#f1fbf6' },
  icecream: { accent: '#ff7eb6', dark: '#c94f8b', secondary: '#70cdf2', fg: '#fffaf2', label: 'ICE CREAM', cart: '#f4faff' },
  gift: { accent: '#8b72ea', dark: '#604bc2', secondary: '#ffc64a', fg: '#fffaf2', label: 'GIFTS', cart: '#fff4e3' },
};

function buildVendor(g, cfg, opts = {}) {
  const skin = opts.skin ?? '#f3bf92';
  const hair = opts.hair ?? '#4b3328';
  const v = group(g);
  v.position.set(0.09, 0, -0.1);
  // torso
  rbox(v, 0.27, 0.34, 0.2, 0.08, '#fffdf8', 0, 0.86, 0);
  rbox(v, 0.25, 0.2, 0.045, 0.02, cfg.accent, 0, 0.82, 0.1, { cast: false });
  // head + hair
  sphere(v, 0.105, skin, 0, 1.125, 0, { w: 14, h: 10 });
  sphere(v, 0.11, hair, 0, 1.17, -0.012, { w: 14, h: 8, s: [1.02, 0.62, 1.04] });
  sphere(v, 0.014, '#2a2523', -0.036, 1.13, 0.096, { w: 8, h: 6, cast: false });
  sphere(v, 0.014, '#2a2523', 0.036, 1.13, 0.096, { w: 8, h: 6, cast: false });
  // smile
  torus(v, 0.035, 0.009, '#8d4d3e', 0, 1.085, 0.1, { arc: PI, rz: PI, radialSeg: 5, tubularSeg: 10, cast: false });
  if (opts.hat === 'chef') {
    cyl(v, 0.1, 0.085, 0.1, '#fffdf8', 0, 1.27, -0.005, 14);
    sphere(v, 0.105, '#fffdf8', 0, 1.335, -0.005, { w: 14, h: 8, s: [1.1, 0.72, 1.1] });
  } else if (opts.hat === 'cap') {
    sphere(v, 0.112, cfg.accent, 0, 1.18, -0.005, { w: 14, h: 8, s: [1.02, 0.62, 1.04] });
    rbox(v, 0.17, 0.03, 0.11, 0.015, cfg.dark, 0, 1.18, 0.09, { cast: false });
  } else if (opts.hat === 'sun') {
    cyl(v, 0.16, 0.16, 0.022, '#ffe9b8', 0, 1.21, 0, 16);
    cyl(v, 0.09, 0.1, 0.07, '#ffe9b8', 0, 1.245, 0, 14);
  }
  return v;
}

function addAwning(g, cfg) {
  const strips = 6;
  const stripW = 0.88 / strips;
  for (let i = 0; i < strips; i++) {
    const x = -0.44 + stripW * (i + 0.5);
    const c = i % 2 === 0 ? cfg.accent : '#fff6e8';
    rbox(g, stripW + 0.018, 0.045, 0.68, 0.02, c, x, 1.31, 0.07, { rx: 0.34 });
    // scalloped lip
    rbox(g, stripW - 0.006, 0.075, 0.045, 0.02, c, x, 1.175, 0.385, { cast: false });
  }
}

function buildStall(id) {
  const cfg = SHOP_STYLE[id];
  const g = new THREE.Group();

  // cart body & feet
  rbox(g, 0.84, 0.44, 0.58, 0.08, cfg.cart, 0, 0.33, -0.02);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cyl(g, 0.045, 0.05, 0.12, '#5e4a3e', sx * 0.31, 0.08, sz * 0.19 + 0.01, 10);
    }
  }
  // front panel + plate
  rbox(g, 0.7, 0.25, 0.05, 0.035, cfg.accent, 0, 0.33, 0.278, { cast: false });
  cyl(g, 0.075, 0.075, 0.025, '#fff8ec', 0, 0.33, 0.307, 18, { rx: PI / 2, cast: false });
  rbox(g, 0.56, 0.035, 0.02, 0.01, '#fff6e8', 0, 0.455, 0.298, { cast: false });
  // counter top
  rbox(g, 0.94, 0.075, 0.7, 0.04, '#dba871', 0, 0.585, 0.03);
  rbox(g, 0.96, 0.025, 0.72, 0.012, '#c18a54', 0, 0.548, 0.03, { cast: false });

  // poles
  rod(g, 0.028, 0.86, cfg.dark, -0.4, 1.0, -0.22);
  rod(g, 0.028, 0.86, cfg.dark, 0.4, 1.0, -0.22);
  rod(g, 0.028, 0.66, cfg.dark, -0.4, 0.9, 0.3);
  rod(g, 0.028, 0.66, cfg.dark, 0.4, 0.9, 0.3);

  addAwning(g, cfg);

  // roof sign
  rod(g, 0.024, 0.36, cfg.dark, -0.3, 1.46, -0.04);
  rod(g, 0.024, 0.36, cfg.dark, 0.3, 1.46, -0.04);
  addSign(g, cfg.label, cfg.accent, cfg.fg, 0.84, 0, 1.64, -0.01);
  rbox(g, 0.86, 0.225, 0.035, 0.04, cfg.dark, 0, 1.64, -0.035);

  // vendor
  if (id === 'burger') buildVendor(g, cfg, { hat: 'chef', skin: '#f3bf92', hair: '#5b3b2a' });
  if (id === 'lemonade') buildVendor(g, cfg, { hat: 'sun', skin: '#c98a5c', hair: '#2f2724' });
  if (id === 'icecream') buildVendor(g, cfg, { hat: 'chef', skin: '#ffd2a8', hair: '#d6a14f' });
  if (id === 'gift') buildVendor(g, cfg, { hat: 'cap', skin: '#a86a44', hair: '#2b2423' });

  // goods on the counter
  const topY = 0.625;
  if (id === 'burger') {
    for (const x of [-0.26, 0, 0.26]) {
      const z = 0.19;
      cyl(g, 0.095, 0.09, 0.04, '#f0a64e', x, topY + 0.02, z, 14);
      cyl(g, 0.1, 0.1, 0.03, '#75452f', x, topY + 0.055, z, 14);
      box(g, 0.16, 0.02, 0.16, '#ffd24c', x, topY + 0.078, z, { ry: 0.4, rz: 0.1, cast: false });
      sphere(g, 0.095, '#f4ae55', x, topY + 0.085, z, { w: 14, h: 8, s: [1, 0.52, 1] });
      sphere(g, 0.012, '#fff5dc', x - 0.03, topY + 0.13, z, { w: 6, h: 4, cast: false });
      sphere(g, 0.012, '#fff5dc', x + 0.035, topY + 0.13, z + 0.02, { w: 6, h: 4, cast: false });
    }
  } else if (id === 'lemonade') {
    for (const x of [-0.24, 0, 0.24]) {
      cyl(g, 0.075, 0.055, 0.16, '#ffe06a', x, topY + 0.08, 0.2, 14);
      cyl(g, 0.08, 0.08, 0.025, '#fffaf0', x, topY + 0.165, 0.2, 14, { cast: false });
      rod(g, 0.012, 0.2, cfg.secondary, x + 0.025, topY + 0.25, 0.2, { rz: -0.2 });
      cyl(g, 0.062, 0.062, 0.045, '#ffe06a', x - 0.03, topY + 0.08, 0.26, 14);
      cyl(g, 0.06, 0.06, 0.015, '#fff2b8', x - 0.03, topY + 0.105, 0.26, 14, { cast: false });
    }
  } else if (id === 'icecream') {
    const flavors = ['#ff8fbd', '#8fe0d0', '#ffe38b'];
    for (let i = 0; i < 3; i++) {
      const x = -0.24 + i * 0.24;
      const z = 0.2;
      cyl(g, 0.085, 0.018, 0.17, '#e2a65e', x, topY + 0.085, z, 12);
      sphere(g, 0.083, flavors[i], x, topY + 0.2, z, { w: 14, h: 10 });
      sphere(g, 0.026, '#e8475c', x, topY + 0.28, z, { w: 8, h: 6, cast: false });
    }
  } else if (id === 'gift') {
    const cols = ['#ff8197', '#66c6ee', '#ffd05a'];
    for (let i = 0; i < 3; i++) {
      const x = -0.25 + i * 0.25;
      const z = 0.2;
      const s = i === 1 ? 0.17 : 0.145;
      rbox(g, s, s, s, 0.02, cols[i], x, topY + s / 2, z);
      box(g, s + 0.012, s + 0.012, 0.035, '#fff6e8', x, topY + s / 2, z, { cast: false });
      box(g, 0.035, s + 0.012, s + 0.012, '#fff6e8', x, topY + s / 2, z, { cast: false });
      sphere(g, 0.045, '#fff6e8', x, topY + s + 0.015, z, { w: 8, h: 6, cast: false });
    }
  }

  return g;
}

function buildRestroom() {
  const g = new THREE.Group();
  const accent = '#2ea1a8';
  rbox(g, 0.96, 0.08, 0.96, 0.04, '#f5ecdd', 0, 0.04, 0);
  // main booth
  rbox(g, 0.82, 1.02, 0.72, 0.075, '#f8eedc', 0, 0.63, -0.02);
  rbox(g, 0.86, 0.16, 0.76, 0.05, accent, 0, 1.06, -0.02);
  // roof
  rbox(g, 0.94, 0.13, 0.84, 0.065, '#2f8f97', 0, 1.2, -0.02);
  rbox(g, 0.84, 0.045, 0.76, 0.02, '#66c5ca', 0, 1.275, -0.02, { cast: false });
  // door
  rbox(g, 0.48, 0.72, 0.055, 0.045, '#348f96', 0, 0.48, 0.35);
  rbox(g, 0.36, 0.5, 0.02, 0.03, '#4aa8ae', 0, 0.5, 0.382, { cast: false });
  sphere(g, 0.035, '#ffd166', 0.155, 0.48, 0.395, { w: 10, h: 8, cast: false });
  // door top vent
  for (let i = 0; i < 3; i++) rbox(g, 0.24, 0.02, 0.02, 0.008, '#276f76', 0, 0.68 - i * 0.06, 0.39, { cast: false });
  // sign band
  addSign(g, 'RESTROOM', accent, '#fffaf2', 0.78, 0, 1.06, 0.385);
  // planters
  for (const sx of [-1, 1]) {
    rbox(g, 0.16, 0.16, 0.16, 0.04, '#d9a36c', sx * 0.38, 0.16, 0.35);
    ico(g, 0.14, '#5ec37f', sx * 0.38, 0.32, 0.35, { mid: true, detail: 0 });
  }
  return g;
}

/* ------------------------------------------------------------------ */
/*  Scenery                                                            */
/* ------------------------------------------------------------------ */

function seeded(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function buildTree(variant = 0) {
  const g = new THREE.Group();
  const rnd = seeded((variant + 3) * 17);
  const sets = [
    ['#3fae6d', '#5ac67d', '#2f9860'],
    ['#4fb85f', '#73cf7b', '#3a9d54'],
    ['#2fa78a', '#52c4a5', '#248b74'],
    ['#7cbd52', '#9ad46c', '#5f9d45'],
  ];
  const palette = sets[variant % sets.length];
  const trunk = cyl(g, 0.085, 0.14, 0.64, '#9d6a43', 0, 0.32, 0, 9);
  trunk.castShadow = true;
  // tiny root flare
  cyl(g, 0.17, 0.2, 0.09, '#8e5e3c', 0, 0.045, 0, 10);
  const sway = group(g);
  sway.position.y = 0.58;
  const h = 0.92 + rnd() * 0.25;
  const f1 = ico(sway, 0.46, palette[0], 0, h * 0.34, 0, { detail: 1 });
  f1.scale.set(1.04, 0.95, 1.04);
  const f2 = ico(sway, 0.37, palette[1], 0.09, h * 0.72, -0.04, { detail: 1 });
  f2.scale.set(1.02, 0.96, 1.02);
  const f3 = ico(sway, 0.26, palette[2], -0.08, h * 1.03, 0.05, { detail: 1 });
  f3.scale.set(1.05, 0.98, 1.05);
  const phase = rnd() * TAU;
  g.userData.tick = (dt, active, time) => {
    sway.rotation.z = Math.sin(time * 1.05 + phase) * 0.026;
    sway.rotation.x = Math.cos(time * 0.8 + phase) * 0.015;
  };
  return g;
}

function buildFlowers() {
  const g = new THREE.Group();
  rbox(g, 0.64, 0.16, 0.44, 0.055, '#bd7d4a', 0, 0.1, 0);
  rbox(g, 0.56, 0.045, 0.36, 0.02, '#73513a', 0, 0.175, 0, { cast: false });
  rbox(g, 0.68, 0.035, 0.48, 0.015, '#d9a06a', 0, 0.16, 0, { cast: false });
  const sway = group(g);
  sway.position.y = 0.18;
  const colors = ['#ff789f', '#ffd24a', '#b58af4', '#ff9670', '#fff6e8', '#ff789f'];
  const xs = [-0.22, -0.1, 0.02, 0.14, 0.25, -0.04];
  const zs = [0.02, -0.07, 0.06, -0.05, 0.03, 0.1];
  for (let i = 0; i < 6; i++) {
    const h = 0.2 + (i % 3) * 0.055;
    rod(sway, 0.014, h, '#59ae67', xs[i], h / 2, zs[i], { seg: 6 });
    const fx = xs[i];
    const fz = zs[i];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      sphere(sway, 0.058, colors[i], fx + Math.cos(a) * 0.046, h + 0.03 + Math.sin(a) * 0.046, fz, { w: 8, h: 6, cast: false, s: [1, 0.7, 1] });
    }
    sphere(sway, 0.038, '#ffd24a', fx, h + 0.048, fz, { w: 8, h: 6, cast: false });
    // leaf
    const leaf = sphere(sway, 0.055, '#6ec078', fx + (i % 2 ? 0.06 : -0.06), h * 0.45, fz, { w: 8, h: 5, cast: false });
    leaf.scale.set(1.3, 0.35, 0.7);
  }
  const phase = Math.random() * TAU;
  g.userData.tick = (dt, active, time) => {
    sway.rotation.z = Math.sin(time * 1.5 + phase) * 0.035;
  };
  return g;
}

function buildBench() {
  const g = new THREE.Group();
  const wood = '#d89a5f';
  const woodDark = '#bd7e47';
  const metal = '#3c5561';
  // legs/frames
  for (const sx of [-1, 1]) {
    rbox(g, 0.07, 0.34, 0.07, 0.025, metal, sx * 0.33, 0.18, 0.1);
    rbox(g, 0.07, 0.34, 0.07, 0.025, metal, sx * 0.33, 0.18, -0.1);
    rbox(g, 0.07, 0.08, 0.32, 0.025, metal, sx * 0.33, 0.36, 0);
    rbox(g, 0.065, 0.44, 0.065, 0.025, metal, sx * 0.33, 0.54, -0.19, { rx: -0.14 });
    rbox(g, 0.07, 0.055, 0.38, 0.025, metal, sx * 0.35, 0.5, -0.02);
  }
  // seat slats
  rbox(g, 0.82, 0.055, 0.13, 0.025, wood, 0, 0.38, 0.08);
  rbox(g, 0.82, 0.055, 0.13, 0.025, wood, 0, 0.38, -0.075);
  // back slats
  rbox(g, 0.82, 0.1, 0.055, 0.025, wood, 0, 0.56, -0.2, { rx: -0.14 });
  rbox(g, 0.82, 0.1, 0.055, 0.025, woodDark, 0, 0.69, -0.22, { rx: -0.14 });
  // little bolts
  for (const sx of [-1, 1]) {
    sphere(g, 0.022, '#f2d28a', sx * 0.33, 0.5, 0.165, { w: 6, h: 5, cast: false });
  }
  return g;
}

function buildLamp() {
  const g = new THREE.Group();
  const metal = '#3b5562';
  cyl(g, 0.17, 0.22, 0.08, metal, 0, 0.04, 0, 14);
  cyl(g, 0.1, 0.13, 0.14, '#4a6775', 0, 0.15, 0, 12);
  rod(g, 0.043, 1.48, metal, 0, 0.9, 0, { seg: 10 });
  cyl(g, 0.075, 0.075, 0.07, '#e8b347', 0, 1.63, 0, 12);
  sphere(g, 0.175, '#fff1c0', 0, 1.82, 0, { w: 16, h: 12, glow: 0.7, emissive: '#ffd070', roughness: 0.4 });
  cone(g, 0.235, 0.16, metal, 0, 2.01, 0, 14);
  sphere(g, 0.045, '#e8b347', 0, 2.11, 0, { w: 10, h: 8, cast: false });
  return g;
}

function buildBalloons() {
  const g = new THREE.Group();
  rbox(g, 0.32, 0.14, 0.32, 0.055, '#7e5d47', 0, 0.07, 0);
  rbox(g, 0.22, 0.055, 0.22, 0.02, '#e8b347', 0, 0.155, 0, { cast: false });
  const sway = group(g);
  sway.position.y = 0.17;
  const specs = [
    { x: -0.19, y: 1.04, z: 0.03, r: 0.185, c: '#ff6f91' },
    { x: 0.17, y: 1.26, z: -0.02, r: 0.2, c: '#ffc64a' },
    { x: 0.02, y: 1.0, z: -0.17, r: 0.165, c: '#5cb7ee' },
    { x: -0.04, y: 1.4, z: 0.08, r: 0.15, c: '#8d79ea' },
  ];
  const bobs = [];
  for (const s of specs) {
    beam(sway, V3(s.x * 0.25, 0, s.z * 0.25), V3(s.x, s.y - s.r * 1.12, s.z), 0.008, '#f3dfc2', { seg: 5, cast: false });
    const b = sphere(sway, s.r, s.c, s.x, s.y, s.z, { w: 18, h: 14 });
    b.scale.set(1, 1.14, 1);
    cone(sway, 0.035, 0.055, s.c, s.x, s.y - s.r * 1.14 - 0.02, s.z, 8, { cast: false, rx: PI });
    sphere(sway, s.r * 0.24, '#ffffff', s.x - s.r * 0.34, s.y + s.r * 0.42, s.z + s.r * 0.62, { w: 8, h: 6, cast: false, s: [1, 1.5, 0.4] });
    bobs.push({ mesh: b, baseY: s.y, phase: Math.random() * TAU });
  }
  const phase = Math.random() * TAU;
  g.userData.tick = (dt, active, time) => {
    sway.rotation.z = Math.sin(time * 0.85 + phase) * 0.055;
    sway.rotation.x = Math.cos(time * 0.7 + phase) * 0.035;
    for (const b of bobs) b.mesh.position.y = b.baseY + Math.sin(time * 1.3 + b.phase) * 0.035;
  };
  return g;
}

function buildFountain() {
  const g = new THREE.Group();
  const stone = '#f3e5cf';
  const stoneDark = '#e4d0b3';
  // basin
  cyl(g, 0.9, 0.82, 0.28, stoneDark, 0, 0.14, 0, 32);
  torus(g, 0.86, 0.075, stone, 0, 0.29, 0, { rx: PI / 2, tubularSeg: 36 });
  const water = put(g, new THREE.CylinderGeometry(0.76, 0.76, 0.05, 32), new THREE.MeshStandardMaterial({
    color: '#63cdeb', roughness: 0.22, metalness: 0.05, transparent: true, opacity: 0.88,
  }), 0, 0.255, 0, { cast: false });
  // rim tiles
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    rbox(g, 0.18, 0.06, 0.2, 0.025, i % 2 ? '#66c7cb' : '#fff4e4', Math.cos(a) * 0.86, 0.3, Math.sin(a) * 0.86, { ry: -a + PI / 2, cast: false });
  }
  // center pedestal
  cyl(g, 0.2, 0.27, 0.26, stone, 0, 0.39, 0, 18);
  cyl(g, 0.11, 0.15, 0.46, stoneDark, 0, 0.72, 0, 16);
  // lower bowl
  cyl(g, 0.46, 0.17, 0.17, stone, 0, 0.95, 0, 24);
  torus(g, 0.455, 0.04, '#fff4e4', 0, 1.03, 0, { rx: PI / 2, tubularSeg: 28 });
  cyl(g, 0.39, 0.39, 0.03, '#7bd9f0', 0, 1.02, 0, 24, { cast: false, roughness: 0.2 });
  // upper stem + bowl
  cyl(g, 0.07, 0.1, 0.36, stoneDark, 0, 1.22, 0, 14);
  cyl(g, 0.24, 0.08, 0.11, stone, 0, 1.42, 0, 20);
  torus(g, 0.235, 0.03, '#fff4e4', 0, 1.47, 0, { rx: PI / 2, tubularSeg: 22 });
  cyl(g, 0.185, 0.185, 0.025, '#7bd9f0', 0, 1.46, 0, 20, { cast: false });
  // spout
  cyl(g, 0.055, 0.085, 0.2, stone, 0, 1.57, 0, 12);
  sphere(g, 0.07, '#ffe7b8', 0, 1.69, 0, { w: 12, h: 8 });
  // water droplets
  const droplets = [];
  const dropMat = new THREE.MeshStandardMaterial({
    color: '#b8f0ff', roughness: 0.2, transparent: true, opacity: 0.86, emissive: '#5cc8e8', emissiveIntensity: 0.25,
  });
  const dropGeo = new THREE.SphereGeometry(0.048, 8, 6);
  for (let i = 0; i < 10; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    d.castShadow = false;
    g.add(d);
    droplets.push({ mesh: d, phase: i / 10, a: (i / 10) * TAU });
  }
  // small shimmer rings on the basin
  const rings = [];
  for (let i = 0; i < 2; i++) {
    const ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 5, 28), ringMat);
    ring.rotation.x = PI / 2;
    ring.position.y = 0.295;
    g.add(ring);
    rings.push({ mesh: ring, phase: i * 0.5 });
  }
  g.userData.tick = (dt, active, time) => {
    for (const d of droplets) {
      const p = (time * 0.62 + d.phase) % 1;
      const rad = 0.06 + p * 0.4;
      const y = 1.74 + Math.sin(p * PI) * 0.36 - p * 0.76;
      d.mesh.position.set(Math.cos(d.a) * rad, y, Math.sin(d.a) * rad);
      const s = 1 - p * 0.45;
      d.mesh.scale.setScalar(s);
    }
    for (const r of rings) {
      const p = (time * 0.26 + r.phase) % 1;
      r.mesh.scale.setScalar(0.5 + p * 3.0);
      r.mesh.material.opacity = (1 - p) * 0.42;
    }
  };
  return g;
}

/* ------------------------------------------------------------------ */
/*  Rides                                                              */
/* ------------------------------------------------------------------ */

function buildTeacups() {
  const g = new THREE.Group();
  const pink = '#ff7eb6';
  const pastel = ['#ff9dc2', '#7ddcc0', '#ffe07a'];

  // static platform
  cyl(g, 0.82, 0.9, 0.12, '#fff2e2', 0, 0.06, 0, 36);
  torus(g, 0.8, 0.05, '#ff8db1', 0, 0.12, 0, { rx: PI / 2, tubularSeg: 36 });
  // candy dots around the rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    sphere(g, 0.045, i % 2 ? '#7ddcc0' : '#ffe07a', Math.cos(a) * 0.84, 0.1, Math.sin(a) * 0.84, { w: 8, h: 6, cast: false });
  }
  // entry step
  rbox(g, 0.5, 0.075, 0.2, 0.03, '#ffe9f1', 0, 0.04, 0.58);

  const spin = group(g);
  spin.position.y = 0.12;
  cyl(spin, 0.71, 0.71, 0.06, '#ffe3ee', 0, 0.03, 0, 32);
  // center pedestal + teapot
  cyl(spin, 0.19, 0.25, 0.14, '#fff8ef', 0, 0.12, 0, 20);
  const teapot = group(spin);
  teapot.position.y = 0.18;
  const pot = sphere(teapot, 0.175, pink, 0, 0.22, 0, { w: 20, h: 14 });
  pot.scale.set(1, 0.92, 1);
  sphere(teapot, 0.075, '#ffd166', 0, 0.39, 0, { w: 12, h: 8 });
  sphere(teapot, 0.035, '#ffd166', 0, 0.46, 0, { w: 10, h: 6, cast: false });
  // spout
  rod(teapot, 0.042, 0.25, pink, 0.2, 0.27, 0, { rz: -0.8 });
  sphere(teapot, 0.042, '#ff9dc2', 0.29, 0.36, 0, { w: 8, h: 6, cast: false });
  // handle
  torus(teapot, 0.105, 0.033, pink, -0.2, 0.23, 0, { arc: PI * 1.35, rz: 1.0, tubularSeg: 16 });
  // painted dots on the pot
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    sphere(teapot, 0.025, '#fff7ea', Math.cos(a) * 0.165, 0.22 + (i % 2 ? 0.045 : -0.03), Math.sin(a) * 0.165, { w: 6, h: 5, cast: false });
  }

  const cups = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + PI / 2;
    const c = pastel[i];
    const cg = group(spin);
    cg.position.set(Math.cos(a) * 0.46, 0.05, Math.sin(a) * 0.46);
    cg.rotation.y = -a;
    // saucer
    cyl(cg, 0.29, 0.31, 0.045, '#fffaf0', 0, 0.022, 0, 24);
    torus(cg, 0.27, 0.02, c, 0, 0.045, 0, { rx: PI / 2, tubularSeg: 22, cast: false });
    // cup
    cyl(cg, 0.245, 0.165, 0.29, c, 0, 0.19, 0, 24);
    torus(cg, 0.235, 0.02, '#fffaf0', 0, 0.335, 0, { rx: PI / 2, tubularSeg: 24, cast: false });
    cyl(cg, 0.21, 0.21, 0.02, '#8b5a3b', 0, 0.332, 0, 24, { cast: false });
    // handle
    torus(cg, 0.095, 0.036, c, 0.26, 0.21, 0, { tubularSeg: 16 });
    // little stripe
    torus(cg, 0.225, 0.02, '#fffaf0', 0, 0.14, 0, { rx: PI / 2, tubularSeg: 22, cast: false });
    cups.push({ g: cg, baseY: 0.05, phase: i * 2.1 });
  }

  let mix = 0;
  g.userData.tick = (dt, active, time) => {
    mix += ((active ? 1 : 0) - mix) * Math.min(1, dt * 2.3);
    spin.rotation.y += dt * 1.3 * mix;
    teapot.rotation.y -= dt * 0.7 * mix;
    for (const c of cups) {
      c.g.rotation.y += dt * 2.0 * mix;
      c.g.position.y = c.baseY + Math.sin(time * 4.2 + c.phase) * 0.012 * mix;
    }
  };
  return g;
}

function buildHorse(color, saddle, mane) {
  const h = new THREE.Group();
  // body
  rbox(h, 0.46, 0.21, 0.165, 0.09, color, 0, 0, 0);
  // neck
  rbox(h, 0.13, 0.32, 0.135, 0.06, color, 0.18, 0.16, 0, { rz: -0.5 });
  // head + muzzle
  rbox(h, 0.26, 0.13, 0.14, 0.06, color, 0.31, 0.275, 0);
  sphere(h, 0.065, '#f4c9a6', 0.425, 0.255, 0, { w: 10, h: 8, cast: false, s: [1.1, 0.9, 0.95] });
  // ears
  cone(h, 0.035, 0.09, color, 0.26, 0.365, 0.05, 7, { cast: false });
  cone(h, 0.035, 0.09, color, 0.26, 0.365, -0.05, 7, { cast: false });
  // mane
  rbox(h, 0.065, 0.28, 0.065, 0.03, mane, 0.115, 0.2, 0, { rz: -0.5 });
  rbox(h, 0.08, 0.1, 0.14, 0.035, mane, 0.2, 0.335, 0);
  // legs (stylized, reaching forward/back)
  rbox(h, 0.07, 0.33, 0.07, 0.032, color, 0.18, -0.17, 0.052, { rz: 0.34 });
  rbox(h, 0.07, 0.33, 0.07, 0.032, color, 0.18, -0.17, -0.052, { rz: 0.34 });
  rbox(h, 0.07, 0.33, 0.07, 0.032, color, -0.17, -0.17, 0.052, { rz: -0.34 });
  rbox(h, 0.07, 0.33, 0.07, 0.032, color, -0.17, -0.17, -0.052, { rz: -0.34 });
  // hooves
  for (const [lx, lz, ang] of [[0.235, 0.052, 0.34], [0.235, -0.052, 0.34], [-0.225, 0.052, -0.34], [-0.225, -0.052, -0.34]]) {
    rbox(h, 0.085, 0.055, 0.08, 0.02, '#6d5446', lx, -0.325, lz, { rz: ang, cast: false });
  }
  // saddle + blanket
  rbox(h, 0.22, 0.045, 0.2, 0.02, saddle, -0.01, 0.115, 0);
  rbox(h, 0.1, 0.055, 0.205, 0.02, saddle, -0.08, 0.15, 0, { rz: 0.25 });
  // tail
  rod(h, 0.036, 0.28, mane, -0.25, -0.01, 0, { rz: 1.05 });
  sphere(h, 0.055, mane, -0.36, -0.11, 0, { w: 8, h: 6, cast: false });
  // eyes
  sphere(h, 0.018, '#2b2523', 0.335, 0.305, 0.071, { w: 6, h: 5, cast: false });
  sphere(h, 0.018, '#2b2523', 0.335, 0.305, -0.071, { w: 6, h: 5, cast: false });
  return h;
}

function buildCarousel() {
  const g = new THREE.Group();
  const coral = '#ff6f61';
  const gold = '#ffd166';
  const cream = '#fff2de';

  // base
  cyl(g, 1.3, 1.36, 0.07, '#f5ead8', 0, 0.035, 0, 40);
  cyl(g, 1.22, 1.26, 0.13, '#fff5e6', 0, 0.13, 0, 40);
  torus(g, 1.22, 0.045, gold, 0, 0.2, 0, { rx: PI / 2, tubularSeg: 40 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    sphere(g, 0.05, i % 2 ? '#56c7bf' : '#ff8d84', Math.cos(a) * 1.265, 0.13, Math.sin(a) * 1.265, { w: 8, h: 6, cast: false });
  }

  const spin = group(g);
  spin.position.y = 0.2;
  cyl(spin, 0.99, 0.99, 0.045, '#ffe7d2', 0, 0.025, 0, 36);
  // center pole
  cyl(spin, 0.115, 0.14, 1.62, '#e7ae40', 0, 0.86, 0, 16);
  torus(spin, 0.125, 0.035, gold, 0, 0.95, 0, { rx: PI / 2, tubularSeg: 20, cast: false });

  // canopy (striped cone)
  const canopyMat = new THREE.MeshStandardMaterial({
    map: stripeTexture('carousel', ['#ff6f61', '#fff2de'], 16),
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.66, 32, 1, true), canopyMat);
  roof.position.y = 2.03;
  roof.castShadow = true;
  spin.add(roof);
  cyl(spin, 1.345, 1.345, 0.045, '#fff0da', 0, 1.7, 0, 36);
  torus(spin, 1.345, 0.058, gold, 0, 1.7, 0, { rx: PI / 2, tubularSeg: 40 });
  // scalloped valance
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const c = i % 2 === 0 ? coral : gold;
    rbox(spin, 0.26, 0.14, 0.06, 0.035, c, Math.cos(a) * 1.32, 1.63, Math.sin(a) * 1.32, { ry: -(a + PI / 2), cast: false });
  }
  // finial + flag
  sphere(spin, 0.105, gold, 0, 2.39, 0, { w: 14, h: 10 });
  rod(spin, 0.022, 0.34, '#b78020', 0, 2.55, 0);
  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 3), makeMat(coral));
  flag.rotation.z = -PI / 2;
  flag.position.set(0.17, 2.66, 0);
  flag.castShadow = true;
  spin.add(flag);

  const horses = [];
  const horseColors = ['#fffaf2', '#ffe3ec', '#e4f4ff', '#fff0c9', '#ece2ff', '#ffdacc'];
  const saddles = ['#ff6f61', '#3ea9b8', '#f0b12b', '#ff7eb6', '#4a8fe7', '#2fbf8f'];
  const manes = ['#d6a25c', '#8a5a3a', '#e9c27a', '#6f4a36', '#c58a52', '#e7d9c5'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.25;
    const px = Math.cos(a) * 0.93;
    const pz = Math.sin(a) * 0.93;
    rod(spin, 0.025, 1.52, '#e0b24b', px, 0.96, pz, { seg: 8 });
    sphere(spin, 0.04, gold, px, 1.71, pz, { w: 8, h: 6, cast: false });
    const bob = group(spin);
    bob.position.set(px, 0.9, pz);
    bob.rotation.y = -(a + PI / 2);
    const horse = buildHorse(horseColors[i], saddles[i], manes[i]);
    bob.add(horse);
    horses.push({ bob, baseY: 0.9, phase: i * 1.05 });
  }

  let mix = 0;
  g.userData.tick = (dt, active, time) => {
    mix += ((active ? 1 : 0) - mix) * Math.min(1, dt * 2.2);
    spin.rotation.y += dt * 0.64 * mix;
    for (const h of horses) {
      h.bob.position.y = h.baseY + Math.sin(time * 3.1 + h.phase) * 0.075 * mix;
      h.bob.rotation.z = Math.sin(time * 3.1 + h.phase) * 0.045 * mix;
    }
    flag.rotation.x = Math.sin(time * 2.2) * 0.1 * mix;
  };
  return g;
}

function buildFerris() {
  const g = new THREE.Group();
  const teal = '#2f8fa3';
  const coral = '#ff6f61';
  const gold = '#ffd166';
  const cream = '#fff2df';

  // base
  rbox(g, 2.5, 0.14, 1.35, 0.08, '#fdf3e3', 0, 0.08, 0);
  rbox(g, 2.3, 0.06, 1.05, 0.035, '#ffe6b6', 0, 0.165, 0, { cast: false });
  rbox(g, 1.25, 0.18, 0.45, 0.06, teal, 0, 0.22, 0.6);
  rbox(g, 1.05, 0.035, 0.3, 0.02, '#66c5ca', 0, 0.32, 0.6, { cast: false });

  // A-frame legs
  for (const z of [-0.28, 0.28]) {
    for (const sx of [-1, 1]) {
      beam(g, V3(sx * 1.04, 0.16, z), V3(sx * 0.15, 1.96, z), 0.066, teal);
      rbox(g, 0.28, 0.09, 0.26, 0.04, cream, sx * 1.04, 0.19, z);
      sphere(g, 0.05, gold, sx * 0.6, 1.1, z, { w: 8, h: 6, cast: false });
    }
    beam(g, V3(-0.62, 0.75, z), V3(0.62, 0.75, z), 0.04, cream);
    beam(g, V3(-0.38, 1.35, z), V3(0.38, 1.35, z), 0.035, gold);
  }
  // axle housing (along z)
  rod(g, 0.095, 0.84, '#c8922d', 0, 1.96, 0, { rx: PI / 2, seg: 12 });

  const wheel = group(g);
  wheel.position.set(0, 1.96, 0);

  for (const z of [-0.18, 0.18]) {
    torus(wheel, 0.98, 0.052, coral, 0, 0, z, { tubularSeg: 40, radialSeg: 10 });
    torus(wheel, 0.36, 0.032, gold, 0, 0, z, { tubularSeg: 26, radialSeg: 8 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + PI / 8;
      beam(wheel, V3(Math.cos(a) * 0.34, Math.sin(a) * 0.34, z), V3(Math.cos(a) * 0.95, Math.sin(a) * 0.95, z), 0.026, cream);
      beam(wheel, V3(Math.cos(a) * 0.94, Math.sin(a) * 0.94, -0.18), V3(Math.cos(a) * 0.94, Math.sin(a) * 0.94, 0.18), 0.032, '#e5c15a');
    }
  }
  // hub
  cyl(wheel, 0.16, 0.16, 0.44, gold, 0, 0, 0, 18, { rx: PI / 2 });
  sphere(wheel, 0.115, coral, 0, 0, 0.23, { w: 14, h: 10 });
  sphere(wheel, 0.115, coral, 0, 0, -0.23, { w: 14, h: 10 });

  const gondolaCols = ['#ff6f61', '#ffc64a', '#3ec2a3', '#58b4ee', '#927bea', '#ff84b4', '#ff9e4d', '#4fc5c9'];
  const gondolas = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + PI / 8;
    const c = gondolaCols[i % gondolaCols.length];
    const gon = group(wheel);
    gon.position.set(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0);
    rod(gon, 0.025, 0.22, '#d8b04c', 0, -0.11, 0, { seg: 6 });
    sphere(gon, 0.042, gold, 0, 0.0, 0, { w: 8, h: 6, cast: false });
    rbox(gon, 0.35, 0.31, 0.31, 0.095, c, 0, -0.39, 0);
    rbox(gon, 0.39, 0.07, 0.34, 0.035, '#fff6e8', 0, -0.215, 0);
    rbox(gon, 0.29, 0.055, 0.27, 0.03, '#8a653f', 0, -0.558, 0, { cast: false });
    rbox(gon, 0.25, 0.095, 0.025, 0.02, '#d9f2fb', 0, -0.37, 0.156, { cast: false });
    rbox(gon, 0.25, 0.095, 0.025, 0.02, '#d9f2fb', 0, -0.37, -0.156, { cast: false });
    rbox(gon, 0.1, 0.04, 0.02, 0.015, gold, 0, -0.47, 0.158, { cast: false });
    gondolas.push(gon);
  }

  // marquee sign at the front
  rod(g, 0.035, 0.98, teal, -0.72, 0.66, 0.5);
  rod(g, 0.035, 0.98, teal, 0.72, 0.66, 0.5);
  addSign(g, 'FERRIS WHEEL', '#2f8fa3', '#fffaf2', 1.62, 0, 1.16, 0.52);
  rbox(g, 1.62, 0.4, 0.04, 0.045, '#216c7c', 0, 1.16, 0.484, { cast: false });
  // flags on top legs
  for (const sx of [-1, 1]) {
    rod(g, 0.022, 0.34, '#d8b04c', sx * 1.04, 2.05, 0.28);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 3), makeMat(sx < 0 ? coral : gold));
    f.rotation.z = -PI / 2 * sx;
    f.position.set(sx * 1.04 + sx * 0.13, 2.16, 0.28);
    f.castShadow = true;
    g.add(f);
  }

  let mix = 0;
  g.userData.tick = (dt, active) => {
    mix += ((active ? 1 : 0) - mix) * Math.min(1, dt * 2.0);
    wheel.rotation.z -= dt * 0.48 * mix;
    for (const gon of gondolas) gon.rotation.z = -wheel.rotation.z;
  };
  return g;
}

function buildSwinger() {
  const g = new THREE.Group();
  const gold = '#f0ad2c';
  const cream = '#fff2df';

  cyl(g, 1.24, 1.31, 0.1, '#fff1df', 0, 0.05, 0, 36);
  torus(g, 1.21, 0.048, gold, 0, 0.11, 0, { rx: PI / 2, tubularSeg: 36 });
  cyl(g, 1.06, 1.06, 0.045, '#ffe5bf', 0, 0.125, 0, 32);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    sphere(g, 0.048, i % 2 ? '#3ec2a3' : '#ff8d84', Math.cos(a) * 1.2, 0.105, Math.sin(a) * 1.2, { w: 8, h: 6, cast: false });
  }

  // tower
  cyl(g, 0.18, 0.3, 2.16, gold, 0, 1.25, 0, 18);
  for (const y of [0.42, 1.25, 2.05]) {
    torus(g, 0.23, 0.04, cream, 0, y, 0, { rx: PI / 2, tubularSeg: 20, cast: false });
  }
  cyl(g, 0.3, 0.38, 0.26, '#e59a22', 0, 0.25, 0, 20);

  const rotor = group(g);
  rotor.position.y = 2.34;
  cyl(rotor, 1.0, 1.1, 0.17, '#fff2df', 0, 0.0, 0, 32);
  torus(rotor, 1.1, 0.052, '#ff9938', 0, 0.07, 0, { rx: PI / 2, tubularSeg: 36 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: stripeTexture('swinger', ['#ffc64a', '#fff2de'], 18),
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.13, 0.36, 32, 1, true), roofMat);
  roof.position.y = 0.27;
  roof.castShadow = true;
  rotor.add(roof);
  cyl(rotor, 1.11, 1.11, 0.04, '#fff2df', 0, 0.085, 0, 32, { cast: false });
  sphere(rotor, 0.12, '#ffd166', 0, 0.5, 0, { w: 14, h: 10 });
  // little bulbs around the canopy edge
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    sphere(rotor, 0.036, i % 2 ? '#fff6e8' : '#ff7a45', Math.cos(a) * 1.105, 0.07, Math.sin(a) * 1.105, { w: 8, h: 6, cast: false });
  }

  const seatCols = ['#ff6f61', '#3ec2a3', '#58b4ee', '#ffc64a', '#927bea', '#ff84b4', '#ff9e4d', '#4fc5c9'];
  const swings = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const holder = group(rotor);
    holder.position.set(Math.cos(a) * 0.93, 0.02, Math.sin(a) * 0.93);
    holder.rotation.y = -a;
    const pivot = group(holder);
    sphere(pivot, 0.04, gold, 0, 0, 0, { w: 8, h: 6, cast: false });
    // chain made of two segments so the chair reads clearly
    rod(pivot, 0.018, 0.72, '#d9ad4b', 0, -0.36, 0, { seg: 6 });
    rod(pivot, 0.016, 0.34, '#d9ad4b', 0, -0.88, 0.06, { rx: -0.35, seg: 6 });
    const c = seatCols[i];
    rbox(pivot, 0.28, 0.055, 0.28, 0.035, c, 0, -1.06, 0.04);
    rbox(pivot, 0.28, 0.3, 0.06, 0.04, c, 0, -0.93, -0.1, { rx: 0.12 });
    rbox(pivot, 0.24, 0.045, 0.2, 0.02, '#f0ad2c', 0, -1.025, 0.04, { cast: false });
    swings.push({ pivot, phase: i * 0.85 });
  }

  let mix = 0;
  g.userData.tick = (dt, active, time) => {
    mix += ((active ? 1 : 0) - mix) * Math.min(1, dt * 2.0);
    rotor.rotation.y += dt * 1.45 * mix;
    for (const s of swings) {
      s.pivot.rotation.z = mix * (0.4 + Math.sin(time * 2.2 + s.phase) * 0.035);
      s.pivot.rotation.x = mix * Math.sin(time * 1.7 + s.phase) * 0.03;
    }
  };
  return g;
}

function buildDropTower() {
  const g = new THREE.Group();
  const teal = '#2f8fa3';
  const cream = '#fff2df';

  // base
  rbox(g, 1.74, 0.12, 1.74, 0.08, '#f5ecdf', 0, 0.06, 0);
  rbox(g, 1.5, 0.055, 1.5, 0.035, '#3c9eaa', 0, 0.14, 0, { cast: false });
  // corner shrubs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cyl(g, 0.11, 0.13, 0.2, '#fff5e8', sx * 0.72, 0.23, sz * 0.72, 10);
      ico(g, 0.18, sx === sz ? '#62c37b' : '#77cf8d', sx * 0.72, 0.43, sz * 0.72, { detail: 0, s: [1, 0.85, 1] });
    }
  }
  // tower shaft
  rbox(g, 0.4, 2.72, 0.4, 0.07, teal, 0, 1.52, 0);
  for (let y = 0.45; y < 2.8; y += 0.42) {
    rbox(g, 0.44, 0.04, 0.44, 0.016, cream, 0, y, 0, { cast: false });
  }
  // guide rails
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      rod(g, 0.018, 2.76, '#d7e4e6', sx * 0.25, 1.55, sz * 0.25, { seg: 6 });
    }
  }
  // crown
  cyl(g, 0.34, 0.34, 0.09, '#ffd166', 0, 2.9, 0, 20);
  rbox(g, 0.58, 0.16, 0.58, 0.07, '#ff7a45', 0, 2.94, 0);
  sphere(g, 0.105, '#ff5e5e', 0, 3.08, 0, { w: 14, h: 10, glow: 0.65, emissive: '#ff4a4a' });
  rod(g, 0.02, 0.3, '#c8922d', 0, 3.25, 0);
  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.28, 3), makeMat('#ffd166'));
  flag.rotation.z = -PI / 2;
  flag.position.set(0.14, 3.34, 0);
  flag.castShadow = true;
  g.add(flag);

  // carriage
  const car = group(g);
  car.position.y = 0.55;
  cyl(car, 0.55, 0.55, 0.13, '#fff0d4', 0, 0, 0, 28);
  torus(car, 0.55, 0.042, '#f0a72a', 0, 0.06, 0, { rx: PI / 2, tubularSeg: 32 });
  cyl(car, 0.36, 0.36, 0.08, teal, 0, 0.0, 0, 20, { cast: false });
  const seatCols = ['#ff6f61', '#3ec2a3', '#58b4ee', '#ffc64a', '#927bea', '#ff84b4'];
  const skinTones = ['#f3bf92', '#c98a5c', '#ffd2a8', '#a86a44', '#f2b784', '#7c4d32'];
  const hairCols = ['#4b3328', '#2b2423', '#d6a14f', '#6b442e', '#262b3d', '#a55c38'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    const holder = group(car);
    holder.position.set(Math.cos(a) * 0.5, 0.0, Math.sin(a) * 0.5);
    holder.rotation.y = -a;
    // pod faces outward (local +x is outward)
    rbox(holder, 0.25, 0.24, 0.25, 0.075, seatCols[i], 0.02, 0.13, 0);
    rbox(holder, 0.08, 0.34, 0.25, 0.045, seatCols[i], -0.09, 0.27, 0);
    // rider
    rbox(holder, 0.15, 0.18, 0.16, 0.06, i % 2 ? '#fff6e8' : '#ffd166', 0.02, 0.3, 0);
    sphere(holder, 0.09, skinTones[i], 0.02, 0.45, 0, { w: 12, h: 9 });
    sphere(holder, 0.095, hairCols[i], 0.02, 0.49, -0.01, { w: 12, h: 8, s: [1.02, 0.6, 1.03] });
  }

  let mix = 0;
  let t = 0;
  g.userData.tick = (dt, active) => {
    mix += ((active ? 1 : 0) - mix) * Math.min(1, dt * 2.4);
    if (active) t += dt;
    else if (mix < 0.035) t = 0;
    const cyc = 4.4;
    const p = t % cyc;
    let target = 0;
    if (t > 0) {
      if (p < 1.9) {
        const q = p / 1.9;
        target = 1.7 * (1 - Math.pow(1 - q, 2.2));
      } else if (p < 2.55) {
        target = 1.7;
      } else if (p < 2.9) {
        const q = (p - 2.55) / 0.35;
        target = 1.7 * (1 - q * q);
      } else if (p < 3.25) {
        const q = (p - 2.9) / 0.35;
        target = 0.28 * Math.sin(q * PI);
      }
    }
    car.position.y = 0.55 + target * mix;
  };
  return g;
}

/* ------------------------------------------------------------------ */
/*  Coasters                                                           */
/* ------------------------------------------------------------------ */

function makeFrames(curve, N = 260) {
  const frames = [];
  const t0 = curve.getTangentAt(0).normalize();
  let up = V3(0, 1, 0);
  up.addScaledVector(t0, -up.dot(t0)).normalize();
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    const un = up.clone().addScaledVector(t, -up.dot(t)).normalize();
    const r = new THREE.Vector3().crossVectors(t, un).normalize();
    frames.push({ p, t, u: un, r });
    up = un;
  }
  return frames;
}

function sampleFrame(frames, u) {
  const N = frames.length;
  const f = (((u % 1) + 1) % 1) * N;
  const i0 = Math.floor(f) % N;
  const i1 = (i0 + 1) % N;
  const k = f - Math.floor(f);
  const a = frames[i0];
  const b = frames[i1];
  const p = a.p.clone().lerp(b.p, k);
  const t = a.t.clone().lerp(b.t, k).normalize();
  const u2 = a.u.clone().lerp(b.u, k).normalize();
  u2.addScaledVector(t, -u2.dot(t)).normalize();
  const r = new THREE.Vector3().crossVectors(t, u2).normalize();
  return { p, t, u: u2, r };
}

function buildCoaster(kind) {
  const isLoop = kind === 'loop';
  const g = new THREE.Group();
  const N = 280;

  const pts = isLoop
    ? [
        [-0.9, 0.66, 1.22],
        [0.25, 0.66, 1.28],
        [1.35, 0.82, 1.05],
        [2.25, 1.22, 0.35],
        [2.15, 1.62, -0.65],
        [1.2, 1.45, -1.3],
        [0.55, 1.12, -1.0],
        [-0.55, 0.92, -0.8],
        [-1.13, 1.27, -0.78],
        [-1.31, 2.08, -0.74],
        [-0.91, 2.64, -0.71],
        [-0.19, 2.64, -0.68],
        [0.21, 2.08, -0.65],
        [0.03, 1.27, -0.62],
        [-0.45, 0.89, -0.68],
        [-1.45, 0.88, -1.05],
        [-2.35, 0.92, -0.85],
        [-2.65, 0.8, -0.1],
        [-2.45, 0.65, 0.75],
        [-1.65, 0.65, 1.2],
      ]
    : [
        [-0.2, 0.6, 1.25],
        [-1.15, 0.62, 1.1],
        [-1.9, 0.72, 0.45],
        [-1.55, 1.25, -0.75],
        [-0.25, 1.4, -1.3],
        [1.05, 0.95, -1.25],
        [1.95, 0.72, -0.45],
        [1.75, 0.62, 0.65],
        [0.9, 0.58, 1.25],
      ];

  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V3(p[0], p[1], p[2])), true, 'catmullrom', isLoop ? 0.32 : 0.3);
  curve.arcLengthDivisions = 700;
  curve.updateArcLengths();
  const frames = makeFrames(curve, N);

  const trackCol = isLoop ? '#2f8fd8' : '#ff6a5c';
  const trackDark = isLoop ? '#1e5f99' : '#ba4438';
  const tieCol = isLoop ? '#ffd166' : '#fff1dc';
  const supportCol = isLoop ? '#f0a72a' : '#3e7d89';
  const accent = isLoop ? '#ff6a5c' : '#ffd166';
  const label = isLoop ? 'THUNDER LOOP' : 'MINI COASTER';
  const signFg = '#fffaf2';

  // track
  const trackMat = new THREE.MeshStandardMaterial({ color: trackCol, roughness: 0.55, metalness: 0.14 });
  const track = new THREE.Mesh(new THREE.TubeGeometry(curve, 320, 0.088, 9, true), trackMat);
  track.castShadow = true;
  g.add(track);

  // ties
  const tieGeo = new THREE.BoxGeometry(0.115, 0.05, 0.33);
  const tieMat = makeMat(tieCol, { roughness: 0.7 });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 5; i < N; i += 7) {
    const f = sampleFrame(frames, i / N);
    const tie = new THREE.Mesh(tieGeo, tieMat);
    m4.makeBasis(f.t, f.u, f.r);
    q.setFromRotationMatrix(m4);
    tie.quaternion.copy(q);
    tie.position.copy(f.p).addScaledVector(f.u, 0.02);
    tie.castShadow = false;
    g.add(tie);
  }

  // supports
  const supportGeo = new THREE.CylinderGeometry(0.045, 0.055, 1, 8);
  const supportMat = makeMat(supportCol, { roughness: 0.6, metalness: 0.1 });
  const supportTs = isLoop ? [0.07, 0.16, 0.24, 0.33, 0.41, 0.5, 0.58, 0.66, 0.73, 0.82, 0.91] : [0.09, 0.2, 0.31, 0.42, 0.52, 0.62, 0.72, 0.83, 0.93];
  for (const t of supportTs) {
    const f = sampleFrame(frames, t);
    const x = f.p.x;
    const z = f.p.z;
    const station = z > 0.78 && x > (isLoop ? -1.32 : -0.9) && x < (isLoop ? 0.72 : 1.2);
    if (station || f.p.y < 0.46) continue;
    const top = f.p.y - 0.07;
    const h = top - 0.1;
    const post = new THREE.Mesh(supportGeo, supportMat);
    post.scale.y = h;
    post.position.set(x, 0.1 + h / 2, z);
    post.castShadow = true;
    g.add(post);
    rbox(g, 0.18, 0.08, 0.18, 0.03, '#d9c8ae', x, 0.05, z, { cast: false });
  }

  // station
  const stationX = isLoop ? -0.32 : 0.22;
  const stationZ = 1.2;
  rbox(g, 1.98, 0.34, 1.12, 0.07, '#f8ead6', stationX, 0.17, stationZ + 0.2);
  rbox(g, 1.86, 0.05, 0.98, 0.025, '#e4b982', stationX, 0.36, stationZ + 0.2, { cast: false });
  // little steps at front
  rbox(g, 0.6, 0.12, 0.22, 0.035, '#e4b982', stationX, 0.12, stationZ + 0.82, { cast: false });
  // striped roof
  const roofStrips = 6;
  const stripW = 2.02 / roofStrips;
  for (let i = 0; i < roofStrips; i++) {
    const c = i % 2 === 0 ? accent : '#fff5e5';
    rbox(g, stripW + 0.012, 0.075, 1.22, 0.03, c, stationX - 1.0 + stripW * (i + 0.5), 1.75, stationZ + 0.08, { rx: 0.06 });
  }
  // fascia + posts
  rbox(g, 2.08, 0.1, 0.08, 0.035, isLoop ? trackDark : '#c6523d', stationX, 1.73, stationZ + 0.7);
  const postXs = [stationX - 0.94, stationX + 0.94];
  for (const px of postXs) {
    for (const pz of [stationZ - 0.38, stationZ + 0.7]) {
      rod(g, 0.04, 1.62, isLoop ? trackDark : '#3e7d89', px, 0.83, pz, { seg: 8 });
      sphere(g, 0.055, tieCol, px, 1.66, pz, { w: 8, h: 6, cast: false });
    }
  }
  // station sign on the roof
  addSign(g, label, isLoop ? '#246fae' : '#e85647', '#fffaf2', isLoop ? 1.48 : 1.32, stationX, 1.92, stationZ + 0.72);
  rbox(g, isLoop ? 1.5 : 1.34, isLoop ? 0.375 : 0.335, 0.04, 0.04, isLoop ? '#1d5a90' : '#c44739', stationX, 1.92, stationZ + 0.69, { cast: false });

  // queue railings
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      rod(g, 0.025, 0.5, '#d4b177', stationX + sx * 0.74, 0.32, stationZ + 0.55 + k * 0.2, { seg: 6 });
    }
    rod(g, 0.022, 0.94, '#d4b177', stationX + sx * 0.74, 0.55, stationZ + 0.76, { rx: PI / 2, seg: 6 });
  }

  // train
  const spacing = 0.56 / Math.max(6, curve.getLength());
  const carCols = isLoop ? ['#ff6f61', '#ffd166', '#3ec2a3', '#58b4ee'] : ['#ffd166', '#ff6f61', '#4fc5c9'];
  const shirtCols = ['#ff6f61', '#3ec2a3', '#58b4ee', '#ffc64a', '#927bea', '#ff84b4'];
  const skinCols = ['#f3bf92', '#c98a5c', '#ffd2a8', '#a86a44', '#f2b784'];
  const hairCols = ['#4b3328', '#2b2423', '#d6a14f', '#6b442e', '#262b3d'];
  const cars = [];
  for (let ci = 0; ci < carCols.length; ci++) {
    const car = group(g);
    const col = carCols[ci];
    rbox(car, 0.44, 0.2, 0.3, 0.085, col, 0, 0, 0);
    rbox(car, 0.1, 0.11, 0.31, 0.045, trackDark, -0.19, 0.04, 0);
    rbox(car, 0.22, 0.045, 0.32, 0.02, '#fff6e8', 0.0, 0.105, 0, { cast: false });
    rbox(car, 0.2, 0.045, 0.08, 0.025, '#ffd166', 0.09, 0.12, 0, { cast: false });
    // wheels
    for (const wx of [-0.13, 0.13]) {
      for (const wz of [-0.15, 0.15]) {
        cyl(car, 0.045, 0.045, 0.045, '#28343c', wx, -0.12, wz, 10, { rx: PI / 2, cast: false });
      }
    }
    // riders side by side
    for (const rz of [-0.07, 0.07]) {
      rbox(car, 0.14, 0.17, 0.12, 0.055, shirtCols[(ci * 2 + (rz > 0 ? 1 : 0)) % shirtCols.length], -0.02, 0.23, rz);
      sphere(car, 0.083, skinCols[(ci + (rz > 0 ? 2 : 0)) % skinCols.length], -0.02, 0.37, rz, { w: 12, h: 9 });
      sphere(car, 0.087, hairCols[(ci + (rz > 0 ? 1 : 0)) % hairCols.length], -0.02, 0.405, rz - 0.008, { w: 12, h: 7, s: [1.02, 0.6, 1.03] });
    }
    cars.push(car);
  }

  const startProgress = spacing * (cars.length - 1) + 0.012;
  let progress = startProgress;
  let mix = 0;
  const speed = isLoop ? 0.165 : 0.2;
  const basis = new THREE.Matrix4();
  const placeTrain = () => {
    for (let i = 0; i < cars.length; i++) {
      const f = sampleFrame(frames, progress - i * spacing);
      basis.makeBasis(f.t, f.u, f.r);
      cars[i].quaternion.setFromRotationMatrix(basis);
      cars[i].position.copy(f.p).addScaledVector(f.u, 0.145);
    }
  };
  placeTrain();

  g.userData.tick = (dt, active) => {
    mix += ((active ? 1 : 0) - mix) * Math.min(1, dt * 2.4);
    if (mix > 0.025) {
      progress = (progress + dt * speed * mix) % 1;
      if (progress < 0) progress += 1;
      placeTrain();
    } else if (progress !== startProgress) {
      progress = startProgress;
      placeTrain();
    }
  };

  return g;
}

/* ------------------------------------------------------------------ */
/*  Guests                                                             */
/* ------------------------------------------------------------------ */

const guestGeo = {};
const guestMats = new Map();

function guestMat(color) {
  if (!guestMats.has(color)) {
    guestMats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.82 }));
  }
  return guestMats.get(color);
}

function initGuestGeo() {
  if (guestGeo.body) return;
  guestGeo.body = new THREE.CapsuleGeometry(0.1, 0.2, 4, 10);
  guestGeo.head = new THREE.SphereGeometry(0.102, 14, 10);
  guestGeo.hair = new THREE.SphereGeometry(0.107, 14, 8, 0, TAU, 0, PI * 0.58);
  guestGeo.leg = new RoundedBoxGeometry(0.062, 0.16, 0.072, 2, 0.026);
  guestGeo.arm = new THREE.CapsuleGeometry(0.034, 0.13, 3, 7);
  guestGeo.eye = new THREE.SphereGeometry(0.012, 6, 5);
  guestGeo.shadow = new THREE.CircleGeometry(0.19, 18);
  guestGeo.hatCrown = new THREE.SphereGeometry(0.109, 14, 8, 0, TAU, 0, PI * 0.5);
  guestGeo.hatBrim = new RoundedBoxGeometry(0.17, 0.026, 0.1, 2, 0.012);
}

export function createGuestMesh(look) {
  initGuestGeo();
  const g = new THREE.Group();
  const { shirt, pants, skin, hair, hat } = look;
  const body = new THREE.Mesh(guestGeo.body, guestMat(shirt));
  body.position.y = 0.29;
  body.castShadow = false;
  g.add(body);
  const legs = new THREE.Group();
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(guestGeo.leg, guestMat(pants));
    leg.position.set(sx * 0.053, 0.085, 0);
    legs.add(leg);
  }
  g.add(legs);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(guestGeo.arm, guestMat(shirt));
    arm.position.set(sx * 0.135, 0.31, 0.01);
    arm.rotation.z = sx * 0.16;
    g.add(arm);
  }
  const head = new THREE.Mesh(guestGeo.head, guestMat(skin));
  head.position.y = 0.555;
  g.add(head);
  if (hat) {
    const crown = new THREE.Mesh(guestGeo.hatCrown, guestMat(hat));
    crown.position.y = 0.585;
    g.add(crown);
    const brim = new THREE.Mesh(guestGeo.hatBrim, guestMat(hat));
    brim.position.set(0, 0.605, 0.088);
    g.add(brim);
  } else {
    const h = new THREE.Mesh(guestGeo.hair, guestMat(hair));
    h.position.y = 0.59;
    h.scale.set(1.015, 0.95, 1.03);
    g.add(h);
  }
  // tiny eyes
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(guestGeo.eye, guestMat('#2b2523'));
    eye.position.set(sx * 0.036, 0.565, 0.092);
    g.add(eye);
  }
  // soft contact shadow
  const shadow = new THREE.Mesh(
    guestGeo.shadow,
    new THREE.MeshBasicMaterial({ color: '#1c2c32', transparent: true, opacity: 0.17, depthWrite: false })
  );
  shadow.rotation.x = -PI / 2;
  shadow.position.y = 0.012;
  shadow.renderOrder = 1;
  g.add(shadow);
  g.userData.legs = legs;
  return g;
}

/* ------------------------------------------------------------------ */
/*  Public factory                                                     */
/* ------------------------------------------------------------------ */

export function createModel(id, opts = {}) {
  let g;
  switch (id) {
    case 'path':
      g = buildPath(opts.style ?? 'cobble');
      break;
    case 'teacups':
      g = buildTeacups();
      break;
    case 'carousel':
      g = buildCarousel();
      break;
    case 'coaster-mini':
      g = buildCoaster('mini');
      break;
    case 'ferris':
      g = buildFerris();
      break;
    case 'swinger':
      g = buildSwinger();
      break;
    case 'coaster-loop':
      g = buildCoaster('loop');
      break;
    case 'droptower':
      g = buildDropTower();
      break;
    case 'burger':
    case 'lemonade':
    case 'icecream':
    case 'gift':
      g = buildStall(id);
      break;
    case 'restroom':
      g = buildRestroom();
      break;
    case 'tree':
      g = buildTree(opts.variant ?? 0);
      break;
    case 'flowers':
      g = buildFlowers();
      break;
    case 'bench':
      g = buildBench();
      break;
    case 'lamp':
      g = buildLamp();
      break;
    case 'balloons':
      g = buildBalloons();
      break;
    case 'fountain':
      g = buildFountain();
      break;
    default:
      g = new THREE.Group();
  }
  return g;
}

export function prepareGhost(group) {
  const entries = [];
  group.traverse((o) => {
    if (!o.isMesh && !o.isSprite) return;
    o.castShadow = false;
    o.receiveShadow = false;
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
      const c = m.clone();
      c.transparent = true;
      c.depthWrite = false;
      return c;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
    mats.forEach((c) => entries.push({ mat: c, baseOpacity: c.opacity ?? 1, hasMap: !!c.map }));
  });
  group.userData.ghostEntries = entries;
  setGhostValid(group, true);
}

export function setGhostValid(group, valid) {
  for (const e of group.userData.ghostEntries ?? []) {
    const c = e.mat;
    if (c.isMeshStandardMaterial) {
      c.emissive.set(valid ? '#2fbf7c' : '#ff4d4d');
      c.emissiveIntensity = valid ? 0.5 : 0.62;
      c.opacity = e.baseOpacity * (valid ? 0.86 : 0.76);
    } else if (c.isMeshBasicMaterial) {
      c.color.set(valid ? '#ffffff' : '#ffb3b3');
      c.opacity = e.baseOpacity * 0.94;
    }
  }
  group.userData.valid = valid;
}

export function disposeModel(group) {
  if (!group) return;
  group.traverse((o) => {
    if (o.isMesh) {
      if (o.geometry && o.geometry !== BEAM_GEO) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m && m !== BEAM_GEO) m.dispose();
      });
    }
  });
}

export function makeGateSign(text) {
  return signMesh(text, '#ff7545', '#fffaf2', 2.55);
}

export function makeStripeMaterial(key, colors, stripes) {
  return new THREE.MeshStandardMaterial({ map: stripeTexture(key, colors, stripes), roughness: 0.82, side: THREE.DoubleSide });
}

export { group, rbox, box, cyl, cone, sphere, ico, torus, rod, beam, addSign, signMesh, put, makeMat, roundRect, canvasTex };
