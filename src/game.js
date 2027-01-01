import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  GRID_W, GRID_D, ENTRANCE_TILES, SEAT_Y, BULLDOZE, ITEMS, ITEM_ORDER, GOALS, UNLOCK_TIERS,
} from './catalog.js';
import {
  createModel, prepareGhost, setGhostValid, disposeModel, makeGateSign, canvasTex,
  rbox, cyl, cone, sphere, rod, group, makeMat, torus, beam, ico, addSign, signMesh,
} from './models.js';
import { Guest } from './guest.js';

const W = GRID_W;
const D = GRID_D;
const PI = Math.PI;
const TAU = PI * 2;
const clamp = THREE.MathUtils.clamp;
const SAVE_KEY = 'parkpilot.save.v1';
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DAY_LENGTH = 150; // real seconds (at 1x) for one 8:00 -> 22:00 day
const DEFAULT_CAM = { az: 0.62, pol: 0.93, zoom: 0.7, tx: -1.9, tz: -1.2 };

const key = (x, z) => `${x},${z}`;
const parseKey = (k) => {
  const i = k.indexOf(',');
  return { x: Number(k.slice(0, i)), z: Number(k.slice(i + 1)) };
};
const smooth = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

// All grid tiles on the line between two tiles, so fast path drags never skip tiles.
function gridLine(a, b) {
  let x0 = a.x;
  let z0 = a.z;
  const x1 = b.x;
  const z1 = b.z;
  const dx = Math.abs(x1 - x0);
  const dz = Math.abs(z1 - z0);
  const sx = x0 < x1 ? 1 : -1;
  const sz = z0 < z1 ? 1 : -1;
  let err = dx - dz;
  const out = [];
  let guard = 0;
  while (guard++ < 200) {
    out.push({ x: x0, z: z0 });
    if (x0 === x1 && z0 === z1) break;
    const e2 = 2 * err;
    if (e2 > -dz) {
      err -= dz;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      z0 += sz;
    }
  }
  return out;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class ParkGame {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.cb = callbacks;
    this.isInputBlocked = callbacks.isInputBlocked ?? (() => false);
    this.canvas = null;

    // park state
    this.cash = 2500;
    this.day = 1;
    this.clock = 9 * 60;
    this.speed = 1;
    this.lastSpeed = 1;
    this.elapsed = 0;
    this.realTime = 0;
    this.rating = 0.5;
    this.ratingTarget = 0.5;
    this.maxUnlockTier = 0;
    this.paths = new Map();
    this.objects = new Map();
    this.tileMap = new Map();
    this.guests = [];
    this.playingRides = new Set();
    this.connectedPaths = new Set();
    this.connectedCandidates = [];
    this.pathAura = new Map();
    this.guestCap = 20;
    this.stats = { pathsPlaced: 0, rewardsClaimed: [] };
    this.nextId = 1;
    this.spawnTimer = 0.5;
    this.ratingClock = 0.2;
    this.saveClock = 0;
    this.uiClock = 0;
    this.daylightClock = 0;
    this.unsaved = false;
    this.lastWarn = 0;

    // build / interaction state
    this.tool = null;
    this.rotation = 0;
    this.selected = null;
    this.hoverTile = null;
    this.lastPointer = { x: 0, y: 0, inside: false };
    this.ghost = null;
    this.ghostKey = null;
    this.pointer = { id: null, button: null, mode: null, lastX: 0, lastY: 0, startX: 0, startY: 0, moved: false };
    this.keys = new Set();
    this._hit = new THREE.Vector3();

    this.cam = {
      az: DEFAULT_CAM.az, pol: DEFAULT_CAM.pol, zoom: DEFAULT_CAM.zoom, tx: DEFAULT_CAM.tx, tz: DEFAULT_CAM.tz,
      daz: DEFAULT_CAM.az, dpol: DEFAULT_CAM.pol, dzoom: DEFAULT_CAM.zoom, dtx: DEFAULT_CAM.tx, dtz: DEFAULT_CAM.tz,
    };

    this.initRenderer();
    this.initScene();
    this.initEnvironment();
    this.initInput();
    this.loadFromStorageOrStartFresh();
    this.applyDaylight(true);
    this.cb.onDirty?.();
  }

  /* ================================================================== */
  /*  Callback helpers                                                   */
  /* ================================================================== */

  toast(title, detail = '', variant = 'info') {
    this.cb.toast?.(title, detail, variant);
  }

  emitSfx(name) {
    this.cb.sfx?.(name);
  }

  /* ================================================================== */
  /*  Setup                                                              */
  /* ================================================================== */

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', 'ParkPilot 3D park. Build rides, stalls, paths and scenery.');
    this.container.appendChild(this.canvas);
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.aspect = w / h;
    this.orthoSize = 19;
    this.camera.left = (-this.orthoSize * this.aspect) / 2;
    this.camera.right = (this.orthoSize * this.aspect) / 2;
    this.camera.top = this.orthoSize / 2;
    this.camera.bottom = -this.orthoSize / 2;
    this.camera.updateProjectionMatrix();
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 140);
    this.resize();

    this.hemi = new THREE.HemisphereLight('#e8f8ff', '#8c9e6e', 1.35);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff1d4', 2.3);
    this.sun.position.set(15, 27, 16);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -19;
    this.sun.shadow.camera.right = 19;
    this.sun.shadow.camera.top = 19;
    this.sun.shadow.camera.bottom = -19;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 70;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    const fill = new THREE.DirectionalLight('#bfe6ff', 0.35);
    fill.position.set(-12, 9, -12);
    this.scene.add(fill);

    this.ambient = new THREE.AmbientLight('#ffffff', 0.24);
    this.scene.add(this.ambient);

    this.worldLayer = group(this.scene);
    this.pathLayer = group(this.scene);
    this.objectLayer = group(this.scene);
    this.guestLayer = group(this.scene);
    this.effectLayer = group(this.scene);

    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SEAT_Y);

    // sky palette
    this.sky = {
      day: [new THREE.Color('#8fd6f4'), new THREE.Color('#d3f0ef'), new THREE.Color('#f8eed9'), new THREE.Color('#fff1d4'), 2.3, 1.35],
      dawn: [new THREE.Color('#a9ddf1'), new THREE.Color('#dcefeb'), new THREE.Color('#fbe8cf'), new THREE.Color('#ffe3bf'), 2.05, 1.25],
      dusk: [new THREE.Color('#818fd8'), new THREE.Color('#f0b3a7'), new THREE.Color('#ffe3bc'), new THREE.Color('#ffb37a'), 1.85, 1.12],
      night: [new THREE.Color('#5564ad'), new THREE.Color('#9786c0'), new THREE.Color('#f3c2a4'), new THREE.Color('#ffd0a0'), 1.45, 0.96],
    };
  }

  initEnvironment() {
    const env = group(this.scene);
    this.envLayer = env;
    this.envAnimated = [];
    this.ripples = [];

    // water
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(95, 64),
      new THREE.MeshStandardMaterial({ color: '#66c6dd', roughness: 0.32, metalness: 0.06 })
    );
    water.rotation.x = -PI / 2;
    water.position.y = -0.86;
    env.add(water);

    // water ripples
    const rnd = seededRandom(4242);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + rnd() * 0.3;
      const r = 15.5 + rnd() * 16;
      let x = Math.cos(a) * r;
      let z = Math.sin(a) * r;
      if (Math.abs(x) < 3.2 && z > 10) x += x < 0 ? -4 : 4;
      const base = 0.8 + rnd() * 1.7;
      const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 30), mat);
      ring.rotation.x = -PI / 2;
      ring.position.set(x, -0.85, z);
      ring.scale.setScalar(base);
      env.add(ring);
      this.ripples.push({ mesh: ring, base, phase: rnd(), speed: 0.1 + rnd() * 0.07 });
    }

    // island: cliff, shelf, grass
    const cliff = new THREE.Mesh(
      new RoundedBoxGeometry(27.2, 1.5, 27.2, 4, 0.8),
      makeMat('#be8f60', { roughness: 0.95 })
    );
    cliff.position.y = -0.86;
    cliff.castShadow = true;
    cliff.receiveShadow = true;
    env.add(cliff);

    const shelf = new THREE.Mesh(
      new RoundedBoxGeometry(28.4, 0.7, 28.4, 4, 1.0),
      makeMat('#e3bd8b', { roughness: 0.95 })
    );
    shelf.position.y = -1.12;
    shelf.receiveShadow = true;
    env.add(shelf);

    // rocks around the cliff edge
    const rockMat = makeMat('#b39a7f', { roughness: 0.95, flat: true });
    for (const [x, z, s] of [[-13.55, 3.4, 0.55], [13.65, -4.4, 0.62], [4.4, 13.6, 0.5], [-9.2, -13.5, 0.58], [-13.6, -9.4, 0.48], [8.3, 13.55, 0.46]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
      rock.position.set(x, -0.42, z);
      rock.scale.set(s * 1.25, s * 0.8, s);
      rock.rotation.set(0.3, x, 0.15);
      rock.castShadow = true;
      rock.receiveShadow = true;
      env.add(rock);
    }

    const grassTex = canvasTex('grass', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#90d56d';
      ctx.fillRect(0, 0, w, h);
      const rr = seededRandom(731);
      for (let i = 0; i < 820; i++) {
        const x = rr() * w;
        const y = rr() * h;
        ctx.fillStyle = rr() > 0.5 ? 'rgba(108,191,88,0.42)' : 'rgba(170,228,130,0.4)';
        ctx.fillRect(x, y, 1.5 + rr() * 2, 2.5 + rr() * 4);
      }
      for (let i = 0; i < 26; i++) {
        const x = rr() * w;
        const y = rr() * h;
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(x, y, 1.4, 0, TAU);
        ctx.fill();
      }
    });
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(13, 13);
    const grass = new THREE.Mesh(
      new RoundedBoxGeometry(26.4, 0.3, 26.4, 4, 0.6),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })
    );
    grass.position.y = -0.09;
    grass.receiveShadow = true;
    env.add(grass);

    // outer border trees
    const treeSpots = [
      [-12.3, -11.8, 1.5], [-12.4, -7.9, 1.68], [-12.2, -3.4, 1.32], [-12.5, 1.4, 1.78], [-12.2, 6.2, 1.42], [-12.4, 10.7, 1.6],
      [12.3, -11.6, 1.64], [12.5, -6.8, 1.38], [12.1, -2.2, 1.74], [12.4, 3.2, 1.48], [12.2, 7.8, 1.64], [12.4, 11.3, 1.34],
      [-8.8, -12.3, 1.54], [-4.2, -12.4, 1.78], [0.4, -12.2, 1.44], [4.9, -12.4, 1.64], [9.2, -12.2, 1.5],
      [-9.5, 12.4, 1.44], [-6.2, 12.3, 1.32], [6.2, 12.4, 1.6], [9.4, 12.2, 1.38],
    ];
    treeSpots.forEach(([x, z, s], i) => {
      const tree = createModel('tree', { variant: i });
      tree.position.set(x, 0.06, z);
      tree.scale.setScalar(s);
      tree.rotation.y = (i * 1.7) % TAU;
      env.add(tree);
      this.envAnimated.push(tree);
    });

    // bushes, flowers and stones on the border
    const bushCols = ['#5cc17a', '#6ecd89', '#49ad6c', '#7fd08f'];
    const bushSpots = [
      [-11.7, -9.6, 0.38], [11.75, -9.4, 0.34], [-11.7, 4.0, 0.32], [11.7, 0.6, 0.36], [11.75, 9.6, 0.3],
      [-2.4, -11.8, 0.34], [2.7, -11.75, 0.38], [-7.2, -11.7, 0.28], [7.0, -11.7, 0.32],
      [-11.8, 8.8, 0.3], [-11.7, -1.2, 0.26], [11.8, 5.6, 0.3], [3.2, 12.55, 0.27], [-3.1, 12.6, 0.3], [7.8, 12.6, 0.28], [-7.8, 12.55, 0.26],
    ];
    bushSpots.forEach(([x, z, s], i) => {
      ico(env, s, bushCols[i % bushCols.length], x, 0.06 + s * 0.7, z, { detail: 1, s: [1.15, 0.8, 1.1] });
    });
    const stoneMat = makeMat('#b9aa96', { roughness: 0.95, flat: true });
    for (const [x, z, s] of [[11.8, 4.1, 0.26], [-11.85, 10.2, 0.22], [7.4, -11.9, 0.24], [-7.5, 12.55, 0.24], [4.0, -12.0, 0.2]]) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), stoneMat);
      st.position.set(x, 0.12, z);
      st.scale.set(s * 1.2, s * 0.7, s);
      env.add(st);
    }

    // entrance walkway from the gate to the pier
    const outerDef = ITEMS['path-cobble'];
    for (const [x, z] of [[-0.5, 11.5], [0.5, 11.5], [-0.5, 12.5], [0.5, 12.5]]) {
      const tile = createModel('path', { style: 'cobble' });
      tile.position.set(x, 0.038, z);
      tile.scale.set(1.04, 1, 1.04);
      env.add(tile);
    }
    // pier
    const woodA = '#c99763';
    const woodB = '#bd8958';
    const pier = group(env);
    for (let i = 0; i < 11; i++) {
      rbox(pier, 2.2, 0.085, 0.285, 0.03, i % 2 ? woodA : woodB, 0, 0.0, 13.32 + i * 0.32);
    }
    for (const sx of [-1, 1]) {
      rbox(pier, 0.14, 0.16, 3.55, 0.04, '#9b6b42', sx * 0.92, -0.14, 14.92);
      for (const z of [13.45, 14.95, 16.45]) {
        cyl(pier, 0.085, 0.095, 1.5, '#8e603c', sx * 1.02, -0.72, z, 9);
        cyl(pier, 0.07, 0.08, 0.46, '#a1744b', sx * 1.02, 0.22, z, 9);
        sphere(pier, 0.08, '#d8b57a', sx * 1.02, 0.46, z, { w: 9, h: 7, cast: false });
      }
      beam(pier, new THREE.Vector3(sx * 1.02, 0.38, 13.45), new THREE.Vector3(sx * 1.02, 0.38, 16.45), 0.032, '#d8b57a');
    }

    // entrance gate
    const gate = group(env);
    gate.position.set(0, 0.06, 11.34);
    const gateCol = '#ff7a45';
    const gateCream = '#fff3e0';
    const gateGold = '#ffd166';
    for (const sx of [-1, 1]) {
      rbox(gate, 0.46, 0.24, 0.46, 0.08, gateCol, sx * 1.35, 0.12, 0);
      rbox(gate, 0.34, 2.3, 0.34, 0.1, gateCream, sx * 1.35, 1.25, 0);
      rbox(gate, 0.37, 0.1, 0.37, 0.035, gateGold, sx * 1.35, 2.2, 0);
      rbox(gate, 0.37, 0.09, 0.37, 0.035, gateCol, sx * 1.35, 0.55, 0);
      sphere(gate, 0.13, gateGold, sx * 1.35, 2.48, 0, { w: 14, h: 10 });
      rod(gate, 0.022, 0.5, '#c8922d', sx * 1.35, 2.86, 0);
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 3), makeMat(sx < 0 ? gateGold : '#3ec2a3'));
      flag.rotation.z = sx < 0 ? PI / 2 : -PI / 2;
      flag.position.set(sx * 1.35 + sx * 0.2, 3.04, 0);
      flag.castShadow = true;
      gate.add(flag);
    }
    rbox(gate, 3.3, 0.46, 0.44, 0.14, gateCol, 0, 2.47, 0);
    rbox(gate, 2.9, 0.12, 0.3, 0.05, gateGold, 0, 2.75, 0);
    const gateSign = makeGateSign('MAPLE MEADOWS');
    gateSign.position.set(0, 2.47, 0.235);
    gate.add(gateSign);

    // ticket booth on the right of the gate
    const booth = group(env);
    booth.position.set(2.08, 0.06, 11.48);
    rbox(booth, 0.66, 0.82, 0.62, 0.075, '#fff2de', 0, 0.48, 0);
    rbox(booth, 0.76, 0.14, 0.72, 0.06, '#2f8fa3', 0, 0.93, 0);
    rbox(booth, 0.5, 0.3, 0.045, 0.03, '#3b5968', 0, 0.62, 0.315, { cast: false });
    rbox(booth, 0.42, 0.2, 0.02, 0.015, '#bfe7f4', 0, 0.62, 0.342, { cast: false });
    rbox(booth, 0.56, 0.3, 0.035, 0.025, '#ff7a45', 0, 0.3, 0.315, { cast: false });
    sphere(booth, 0.055, '#ffd166', 0, 1.06, 0, { w: 10, h: 8 });
    // planter + balloons on the left
    const planter = group(env);
    planter.position.set(-2.08, 0.06, 11.46);
    rbox(planter, 0.5, 0.38, 0.5, 0.07, '#c98d5b', 0, 0.19, 0);
    ico(planter, 0.28, '#5fc17b', 0, 0.55, 0, { detail: 1, s: [1, 0.9, 1] });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      sphere(planter, 0.065, i % 2 ? '#ff7eb6' : '#ffd166', Math.cos(a) * 0.2, 0.72 + (i % 2 ? 0.05 : 0), Math.sin(a) * 0.2, { w: 8, h: 6, cast: false });
    }
    const gateBalloons = createModel('balloons');
    gateBalloons.position.set(-2.08, 0.06, 11.46);
    gateBalloons.scale.setScalar(0.72);
    env.add(gateBalloons);
    this.envAnimated.push(gateBalloons);

    // build grid overlay
    const grid = new THREE.GridHelper(W, W, '#ffffff', '#ffffff');
    grid.position.y = 0.078;
    grid.material.transparent = true;
    grid.material.opacity = 0.34;
    grid.material.depthWrite = false;
    grid.visible = false;
    grid.renderOrder = 1;
    this.effectLayer.add(grid);
    this.grid = grid;

    // hover / selection highlight
    const hlMat = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.24, depthWrite: false, depthTest: false });
    this.highlightPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hlMat);
    this.highlightPlane.rotation.x = -PI / 2;
    this.highlightPlane.renderOrder = 3;
    this.highlightPlane.visible = false;
    this.effectLayer.add(this.highlightPlane);

    const points = [new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 0, -0.5), new THREE.Vector3(0.5, 0, 0.5), new THREE.Vector3(-0.5, 0, 0.5)];
    const outlineGeo = new THREE.BufferGeometry().setFromPoints(points);
    const outlineMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthTest: false });
    this.highlightOutline = new THREE.LineLoop(outlineGeo, outlineMat);
    this.highlightOutline.renderOrder = 6;
    this.highlightOutline.visible = false;
    this.effectLayer.add(this.highlightOutline);
  }

  /* ================================================================== */
  /*  Input                                                              */
  /* ================================================================== */

  initInput() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    el.addEventListener('pointermove', (e) => this.onPointerMove(e));
    el.addEventListener('pointerup', (e) => this.onPointerUp(e));
    el.addEventListener('pointercancel', (e) => this.onPointerCancel(e));
    el.addEventListener('pointerleave', () => {
      if (this.pointer.id === null) this.clearHover();
    });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      this.cam.dzoom = clamp(this.cam.dzoom * Math.exp(-d * 0.0011), 0.6, 2.5);
    }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => this.keys.clear());
  }

  onKeyDown(e) {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (this.isInputBlocked()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      this.keys.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
      return;
    }
    if (k === 'r') this.rotateTool();
    else if (k === 'b') this.toggleBulldoze();
    else if (k === 'c') this.resetView();
    else if (k === ' ') {
      e.preventDefault();
      this.togglePause();
    } else if (k === 'escape') {
      if (this.tool) this.setTool(null);
      else if (this.selected) this.select(null);
    }
  }

  onKeyUp(e) {
    this.keys.delete(e.key.toLowerCase());
  }

  getNdc(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((clientY - rect.top) / rect.height) * 2 - 1),
    };
  }

  updatePointerPosition(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.lastPointer.x = e.clientX;
    this.lastPointer.y = e.clientY;
    this.lastPointer.inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
  }

  onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    this.updatePointerPosition(e);
    this.updateHoverFromPointer();
    const p = this.pointer;
    p.id = e.pointerId;
    p.button = e.button;
    p.startX = p.lastX = e.clientX;
    p.startY = p.lastY = e.clientY;
    p.moved = false;
    p.paintKey = null;
    p.paintCell = null;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch (err) { /* ignore */ }

    if (e.button === 2) {
      p.mode = 'pan-candidate';
      return;
    }
    if (e.button === 1) {
      p.mode = 'orbit';
      e.preventDefault();
      return;
    }

    // left click / touch
    if (this.tool) {
      p.mode = 'build';
      if (this.tool === BULLDOZE || ITEMS[this.tool]?.kind === 'path') {
        p.mode = 'paint';
        this.applyToolAtHover();
      } else {
        this.tryPlaceAtHover();
      }
    } else {
      p.mode = 'inspect-candidate';
    }
  }

  onPointerMove(e) {
    const p = this.pointer;
    this.updatePointerPosition(e);
    this.updateHoverFromPointer();
    if (p.id === e.pointerId) {
      const dx = e.clientX - p.lastX;
      const dy = e.clientY - p.lastY;
      if (p.mode === 'pan-candidate' || p.mode === 'pan') {
        if (p.mode === 'pan-candidate' && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 4) {
          p.mode = 'pan';
          this.canvas.classList.add('is-dragging');
        }
        if (p.mode === 'pan') {
          p.moved = true;
          this.panBy(dx, dy);
        }
      } else if (p.mode === 'orbit') {
        if (e.button === 0 || p.moved) {
          p.moved = true;
          this.orbitBy(dx, dy);
        } else if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 2) {
          p.moved = true;
          this.orbitBy(e.clientX - p.startX, e.clientY - p.startY);
        }
      } else if (p.mode === 'inspect-candidate') {
        if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 5) {
          p.mode = 'orbit';
          p.moved = true;
          this.canvas.classList.add('is-dragging');
          this.orbitBy(e.clientX - p.startX, e.clientY - p.startY);
        }
      } else if (p.mode === 'paint') {
        if (this.hoverTile) {
          const cells = gridLine(p.paintCell || this.hoverTile, this.hoverTile);
          for (const c of cells) {
            const k = key(c.x, c.z);
            if (k !== p.paintKey) {
              p.paintKey = k;
              this.applyToolTile(c.x, c.z, true);
            }
          }
          p.paintCell = { x: this.hoverTile.x, z: this.hoverTile.z };
          this.updateHoverFromPointer();
        }
      }
      p.lastX = e.clientX;
      p.lastY = e.clientY;
    }
  }

  onPointerUp(e) {
    const p = this.pointer;
    if (p.id !== e.pointerId) return;
    this.updatePointerPosition(e);
    this.updateHoverFromPointer();
    const wasButton = p.button;
    const wasMode = p.mode;
    const moved = p.moved;
    p.id = null;
    p.button = null;
    p.mode = null;
    this.canvas.classList.remove('is-dragging');
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch (err) { /* ignore */ }

    if (wasButton === 2 || wasMode === 'pan-candidate' || wasMode === 'pan') {
      if (!moved) {
        if (this.tool) this.setTool(null);
        else if (this.selected) this.select(null);
      }
      return;
    }
    if (wasMode === 'inspect-candidate' && !moved) {
      this.handleInspectClick();
    }
  }

  onPointerCancel(e) {
    if (this.pointer.id !== e.pointerId) return;
    this.pointer.id = null;
    this.pointer.button = null;
    this.pointer.mode = null;
    this.canvas.classList.remove('is-dragging');
  }

  orbitBy(dx, dy) {
    this.cam.daz -= dx * 0.006;
    this.cam.dpol = clamp(this.cam.dpol - dy * 0.004, 0.58, 1.11);
  }

  panBy(dx, dy) {
    const worldPerPx = (this.orthoSize / this.cam.dzoom) / (this.canvas.clientHeight || 900);
    const az = this.cam.daz;
    const rx = Math.cos(az);
    const rz = -Math.sin(az);
    const fx = -Math.sin(az);
    const fz = -Math.cos(az);
    this.cam.dtx = clamp(this.cam.dtx - rx * dx * worldPerPx + fx * dy * worldPerPx, -10, 10);
    this.cam.dtz = clamp(this.cam.dtz - rz * dx * worldPerPx + fz * dy * worldPerPx, -10, 10);
  }

  updateCamera(dt) {
    const c = this.cam;
    const k = Math.min(1, dt * 11);
    let moved = false;
    for (const prop of ['az', 'pol', 'zoom', 'tx', 'tz']) {
      const dprop = 'd' + prop;
      const diff = c[dprop] - c[prop];
      if (Math.abs(diff) > 0.0002) {
        c[prop] += diff * k;
        moved = true;
      } else {
        c[prop] = c[dprop];
      }
    }
    const dist = 44;
    const sinP = Math.sin(c.pol);
    const px = c.tx + Math.sin(c.az) * sinP * dist;
    const py = 0.4 + Math.cos(c.pol) * dist;
    const pz = c.tz + Math.cos(c.az) * sinP * dist;
    this.camera.position.set(px, py, pz);
    this.camera.lookAt(c.tx, 0.4, c.tz);
    this.camera.zoom = c.zoom;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    return moved;
  }

  updateKeyboardCamera(dt) {
    if (this.keys.size === 0) return;
    const c = this.cam;
    const spd = (this.orthoSize / c.dzoom) * 0.62 * dt;
    const az = c.daz;
    const rx = Math.cos(az);
    const rz = -Math.sin(az);
    const fx = -Math.sin(az);
    const fz = -Math.cos(az);
    let mx = 0;
    let mz = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) {
      mx += fx;
      mz += fz;
    }
    if (this.keys.has('s') || this.keys.has('arrowdown')) {
      mx -= fx;
      mz -= fz;
    }
    if (this.keys.has('d') || this.keys.has('arrowright')) {
      mx += rx;
      mz += rz;
    }
    if (this.keys.has('a') || this.keys.has('arrowleft')) {
      mx -= rx;
      mz -= rz;
    }
    if (mx || mz) {
      const len = Math.hypot(mx, mz) || 1;
      c.dtx = clamp(c.dtx + (mx / len) * spd, -10, 10);
      c.dtz = clamp(c.dtz + (mz / len) * spd, -10, 10);
    }
    if (this.keys.has('q')) c.daz += dt * 1.25;
    if (this.keys.has('e')) c.daz -= dt * 1.25;
  }

  resetView() {
    const d = DEFAULT_CAM;
    this.cam.daz = d.az;
    this.cam.dpol = d.pol;
    this.cam.dzoom = d.zoom;
    this.cam.dtx = d.tx;
    this.cam.dtz = d.tz;
    this.emitSfx('click');
  }

  /* ================================================================== */
  /*  Hover, ghost & highlight                                           */
  /* ================================================================== */

  computeHoverTile() {
    const ndc = this.getNdc(this.lastPointer.x, this.lastPointer.y);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this._hit);
    if (!hit) return null;
    const x = Math.floor(hit.x + W / 2);
    const z = Math.floor(hit.z + D / 2);
    if (x < 0 || z < 0 || x >= W || z >= D) return null;
    return { x, z };
  }

  updateHoverFromPointer() {
    if (!this.lastPointer.inside) {
      this.hoverTile = null;
    } else {
      this.hoverTile = this.computeHoverTile();
    }
    this.updateHoverVisuals();
  }

  clearHover() {
    this.hoverTile = null;
    this.lastPointer.inside = false;
    this.updateHoverVisuals();
  }

  footprintFor(def, rot, cx, cz) {
    const fw = rot % 2 === 0 ? def.w : def.d;
    const fd = rot % 2 === 0 ? def.d : def.w;
    const ax = cx - Math.floor(fw / 2);
    const az = cz - Math.floor(fd / 2);
    let valid = ax >= 0 && az >= 0 && ax + fw <= W && az + fd <= D;
    const tiles = [];
    for (let x = ax; x < ax + fw; x++) {
      for (let z = az; z < az + fd; z++) {
        if (x < 0 || z < 0 || x >= W || z >= D) {
          valid = false;
          continue;
        }
        const k = key(x, z);
        tiles.push(k);
        if (this.tileMap.has(k)) valid = false;
      }
    }
    return { fw, fd, ax, az, valid, tiles };
  }

  updateGhost(def, info) {
    const gk = `${this.tool}_${this.rotation}`;
    if (this.ghostKey !== gk || !this.ghost) {
      this.destroyGhost();
      const g = createModel(def.model, { style: def.style, variant: 0 });
      prepareGhost(g);
      g.traverse((o) => {
        if (o.isMesh) o.renderOrder = 4;
      });
      this.effectLayer.add(g);
      this.ghost = g;
      this.ghostKey = gk;
    }
    const valid = info.valid && this.cash >= def.cost;
    if (this.ghost.userData.valid !== valid) setGhostValid(this.ghost, valid);
    const cx = info.ax + info.fw / 2 - W / 2;
    const cz = info.az + info.fd / 2 - D / 2;
    this.ghost.position.set(cx, SEAT_Y, cz);
    this.ghost.rotation.y = (this.rotation * PI) / 2;
    this.ghost.visible = true;
  }

  hideGhost() {
    if (this.ghost) this.ghost.visible = false;
  }

  destroyGhost() {
    if (this.ghost) {
      this.effectLayer.remove(this.ghost);
      disposeModel(this.ghost);
      this.ghost = null;
    }
    this.ghostKey = null;
  }

  showHighlight(ax, az, fw, fd, color, opacity) {
    const cx = ax + fw / 2 - W / 2;
    const cz = az + fd / 2 - D / 2;
    this.highlightPlane.position.set(cx, SEAT_Y + 0.012, cz);
    this.highlightPlane.scale.set(fw * 0.96, fd * 0.96, 1);
    this.highlightPlane.material.color.set(color);
    this.highlightPlane.material.opacity = opacity;
    this.highlightPlane.visible = true;
    this.highlightOutline.position.set(cx, SEAT_Y + 0.02, cz);
    this.highlightOutline.scale.set(fw, 1, fd);
    this.highlightOutline.material.color.set(color === '#ffd166' ? '#fff7dc' : color);
    this.highlightOutline.visible = true;
  }

  hideHighlight() {
    this.highlightPlane.visible = false;
    this.highlightOutline.visible = false;
  }

  showSelectedHighlight() {
    const obj = this.selected;
    if (!obj || !this.objects.has(obj.id)) {
      this.selected = null;
      this.hideHighlight();
      return;
    }
    this.showHighlight(obj.x, obj.z, obj.fw, obj.fd, '#ffd166', 0.16);
  }

  updateHoverVisuals() {
    const ht = this.hoverTile;
    if (this.tool) {
      this.canvas.classList.remove('is-hovering-object');
      if (!ht) {
        this.hideGhost();
        this.hideHighlight();
        return;
      }
      if (this.tool === BULLDOZE) {
        this.hideGhost();
        const cell = this.tileMap.get(key(ht.x, ht.z));
        this.showHighlight(ht.x, ht.z, 1, 1, cell ? '#ff6b6b' : '#ffffff', cell ? 0.32 : 0.1);
        return;
      }
      const def = ITEMS[this.tool];
      if (!def) {
        this.hideGhost();
        this.hideHighlight();
        return;
      }
      if (def.kind === 'path') {
        this.hideGhost();
        const free = !this.tileMap.has(key(ht.x, ht.z));
        const canAfford = this.cash >= def.cost;
        this.showHighlight(ht.x, ht.z, 1, 1, free && canAfford ? '#5fe08f' : '#ff6b6b', 0.3);
        return;
      }
      const info = this.footprintFor(def, this.rotation, ht.x, ht.z);
      const valid = info.valid && this.cash >= def.cost;
      this.updateGhost(def, info);
      this.showHighlight(info.ax, info.az, info.fw, info.fd, valid ? '#5fe08f' : '#ff6b6b', 0.27);
      return;
    }

    // inspect mode
    this.hideGhost();
    if (ht) {
      const cell = this.tileMap.get(key(ht.x, ht.z));
      const obj = cell && cell.type === 'object' ? cell.obj : null;
      if (obj) {
        this.canvas.classList.add('is-hovering-object');
        this.showHighlight(obj.x, obj.z, obj.fw, obj.fd, '#ffd166', 0.25);
        return;
      }
    }
    this.canvas.classList.remove('is-hovering-object');
    if (this.selected) this.showSelectedHighlight();
    else this.hideHighlight();
  }

  /* ================================================================== */
  /*  Tools & building                                                   */
  /* ================================================================== */

  isUnlocked(defOrId) {
    const def = typeof defOrId === 'string' ? ITEMS[defOrId] : defOrId;
    if (!def) return false;
    return def.unlock <= this.maxUnlockTier + 1e-6;
  }

  setTool(toolId) {
    if (toolId && toolId !== BULLDOZE) {
      const def = ITEMS[toolId];
      if (!def) return;
      if (!this.isUnlocked(def)) {
        this.toast('Still locked', `${def.name} unlocks at ${def.unlock.toFixed(1)} stars. Raise your park rating first.`, 'warn');
        this.emitSfx('error');
        this.cb.onDirty?.();
        return;
      }
    }
    if (this.tool === toolId) return;
    this.tool = toolId;
    this.rotation = 0;
    this.destroyGhost();
    if (toolId) {
      if (this.selected) this.select(null, true);
    }
    this.grid.visible = !!toolId;
    this.updateHoverFromPointer();
    this.cb.onDirty?.();
  }

  toggleBulldoze() {
    this.setTool(this.tool === BULLDOZE ? null : BULLDOZE);
  }

  rotateTool() {
    if (!this.tool || this.tool === BULLDOZE) return;
    const def = ITEMS[this.tool];
    if (!def || def.kind === 'path') return;
    this.rotation = (this.rotation + 1) % 4;
    this.destroyGhost();
    this.updateHoverFromPointer();
    this.emitSfx('tick');
    this.cb.onDirty?.();
  }

  applyToolAtHover() {
    if (!this.hoverTile) return;
    this.pointer.paintKey = key(this.hoverTile.x, this.hoverTile.z);
    this.pointer.paintCell = { x: this.hoverTile.x, z: this.hoverTile.z };
    this.applyToolTile(this.hoverTile.x, this.hoverTile.z);
  }

  applyToolTile(x, z, skipHover = false) {
    if (this.tool === BULLDOZE) {
      this.bulldozeAt(x, z);
    } else if (this.tool && ITEMS[this.tool]?.kind === 'path') {
      const def = ITEMS[this.tool];
      this.placePath(x, z, def);
    }
    if (!skipHover) this.updateHoverFromPointer();
  }

  tryPlaceAtHover() {
    if (!this.tool || this.tool === BULLDOZE) return false;
    const def = ITEMS[this.tool];
    if (!def || def.kind === 'path') return false;
    const ht = this.hoverTile;
    if (!ht) {
      this.warnBlocked();
      return false;
    }
    if (this.cash < def.cost) {
      this.warnNoCash(def.cost, def.name);
      return false;
    }
    const info = this.footprintFor(def, this.rotation, ht.x, ht.z);
    if (!info.valid) {
      this.warnBlocked();
      return false;
    }
    this.cash -= def.cost;
    this.unsaved = true;
    const variant = def.kind === 'decor' ? Math.floor(Math.random() * 4) : 0;
    const obj = this.createObject(def.id, info.ax, info.az, this.rotation, { variant });
    this.refreshConnectivity();
    this.checkGoals(false);
    this.emitSfx('place');
    if (def.kind === 'ride') {
      if (obj.connected) this.toast(`${def.name} is open!`, `-$${def.cost} · Guests can reach it`, 'success');
      else this.toast(`${def.name} placed`, `-$${def.cost} · Add a path beside it to open`, 'info');
    } else if (def.kind === 'stall') {
      if (obj.connected) this.toast(`${def.name} is open!`, `-$${def.cost} · Guests can reach it`, 'success');
      else this.toast(`${def.name} placed`, `-$${def.cost} · Add a path beside it to open`, 'info');
    } else {
      if (obj.active) this.toast(`${def.name} added`, `-$${def.cost}`, 'success');
      else this.toast(`${def.name} added`, `-$${def.cost} · Place it near a connected path for full charm`, 'info');
    }
    this.updateHoverFromPointer();
    this.cb.onDirty?.();
    return true;
  }

  warnNoCash(cost, name) {
    const now = performance.now();
    if (now - this.lastWarn < 900) return;
    this.lastWarn = now;
    this.toast('Not enough cash', `${name} costs $${cost}. You have $${Math.floor(this.cash)}.`, 'warn');
    this.emitSfx('error');
  }

  warnBlocked() {
    const now = performance.now();
    if (now - this.lastWarn < 900) return;
    this.lastWarn = now;
    this.toast("Can't build there", 'That spot is blocked or off the park edge.', 'warn');
    this.emitSfx('error');
  }

  _addPathTile(x, z, def, initial = false) {
    const k = key(x, z);
    const model = createModel('path', { style: def.style });
    model.position.set(x - W / 2 + 0.5, SEAT_Y - 0.07, z - D / 2 + 0.5);
    this.pathLayer.add(model);
    const p = { x, z, style: def.style, key: k, mesh: model, initial };
    this.paths.set(k, p);
    this.tileMap.set(k, { type: 'path', path: p });
    return p;
  }

  placePath(x, z, def) {
    if (x < 0 || z < 0 || x >= W || z >= D) return false;
    const k = key(x, z);
    if (this.tileMap.has(k)) return false;
    if (this.cash < def.cost) {
      this.warnNoCash(def.cost, def.name);
      return false;
    }
    this.cash -= def.cost;
    this.stats.pathsPlaced += 1;
    this.unsaved = true;
    this._addPathTile(x, z, def, false);
    this.refreshConnectivity();
    this.checkGoals(false);
    this.emitSfx('path');
    this.cb.onDirty?.();
    return true;
  }

  createObject(defId, ax, az, rot, data = {}) {
    const def = ITEMS[defId];
    const fw = rot % 2 === 0 ? def.w : def.d;
    const fd = rot % 2 === 0 ? def.d : def.w;
    const variant = data.variant ?? (def.kind === 'decor' ? Math.floor(Math.random() * 4) : 0);
    const model = createModel(def.model, { style: def.style, variant });
    model.rotation.y = (rot * PI) / 2;
    const cx = ax + fw / 2 - W / 2;
    const cz = az + fd / 2 - D / 2;
    model.position.set(cx, SEAT_Y, cz);
    this.objectLayer.add(model);
    const tiles = [];
    for (let x = ax; x < ax + fw; x++) {
      for (let z = az; z < az + fd; z++) tiles.push(key(x, z));
    }
    const obj = {
      id: data.id ?? this.nextId++,
      defId,
      def,
      x: ax,
      z: az,
      rot,
      fw,
      fd,
      tiles,
      group: model,
      price: data.price ?? def.price ?? 0,
      revenue: data.revenue ?? 0,
      visits: data.visits ?? 0,
      activeTimer: 0,
      spinning: false,
      entryTiles: [],
      connected: false,
      active: false,
      variant,
    };
    if (obj.id >= this.nextId) this.nextId = obj.id + 1;
    this.objects.set(obj.id, obj);
    for (const k of tiles) this.tileMap.set(k, { type: 'object', obj });
    return obj;
  }

  handleInspectClick() {
    if (this.hoverTile) {
      const cell = this.tileMap.get(key(this.hoverTile.x, this.hoverTile.z));
      if (cell && cell.type === 'object') {
        this.select(cell.obj);
        return;
      }
    }
    if (this.selected) this.select(null);
    else this.emitSfx('click');
  }

  select(obj, silent = false) {
    if (this.selected === obj) return;
    this.selected = obj || null;
    if (!silent) this.emitSfx('click');
    this.updateHoverVisuals();
    this.cb.onDirty?.();
  }

  adjustPrice(id, delta) {
    const obj = this.objects.get(id);
    if (!obj || obj.def.price === null || obj.def.price === undefined) return;
    const next = clamp(Math.round(obj.price + delta), 0, 25);
    if (next === obj.price) return;
    obj.price = next;
    this.unsaved = true;
    this.emitSfx('tick');
    this.cb.onDirty?.();
  }

  sellObject(id, opts = {}) {
    const obj = this.objects.get(id);
    if (!obj) return;
    const refund = Math.floor(obj.def.cost * 0.5);
    this.objects.delete(id);
    for (const k of obj.tiles) {
      const cell = this.tileMap.get(k);
      if (cell && cell.obj === obj) this.tileMap.delete(k);
    }
    this.objectLayer.remove(obj.group);
    disposeModel(obj.group);
    this.playingRides.delete(obj);
    obj.spinning = false;
    this.cash += refund;
    this.unsaved = true;
    if (this.selected === obj) this.select(null, true);
    this.refreshConnectivity();
    this.checkGoals(false);
    if (!opts.silent) {
      this.toast(`${obj.def.name} removed`, `+$${refund} refund`, 'info');
      this.emitSfx('sell');
    }
    this.cb.onDirty?.();
  }

  bulldozeAt(x, z) {
    if (x < 0 || z < 0 || x >= W || z >= D) return false;
    const k = key(x, z);
    const cell = this.tileMap.get(k);
    if (!cell) return false;
    if (cell.type === 'path') {
      const p = cell.path;
      const def = ITEMS[p.style === 'plaza' ? 'path-plaza' : 'path-cobble'];
      const refund = Math.floor(def.cost * 0.5);
      this.pathLayer.remove(p.mesh);
      disposeModel(p.mesh);
      this.paths.delete(k);
      this.tileMap.delete(k);
      this.cash += refund;
      this.unsaved = true;
      this.refreshConnectivity();
      this.emitSfx('remove');
      this.cb.onDirty?.();
      return true;
    }
    if (cell.type === 'object') {
      this.sellObject(cell.obj.id);
      return true;
    }
    return false;
  }

  /* ================================================================== */
  /*  Connectivity, pathfinding & aura                                   */
  /* ================================================================== */

  recalcGuestCap(decorCount) {
    if (decorCount === undefined) {
      decorCount = 0;
      for (const o of this.objects.values()) {
        if (o.connected && o.def.kind === 'decor') decorCount++;
      }
    }
    this.guestCap = Math.min(68, Math.round(9 + this.rating * 11 + Math.min(10, decorCount * 0.45)));
  }

  refreshConnectivity() {
    // Connected walkable paths (4-neighbour flood from working entrance tiles)
    const connected = new Set();
    const q = [];
    for (const e of ENTRANCE_TILES) {
      const k = key(e.x, e.z);
      if (this.paths.has(k) && !connected.has(k)) {
        connected.add(k);
        q.push(e);
      }
    }
    let head = 0;
    while (head < q.length) {
      const c = q[head++];
      for (const [dx, dz] of DIRS) {
        const nx = c.x + dx;
        const nz = c.z + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        const nk = key(nx, nz);
        if (connected.has(nk) || !this.paths.has(nk)) continue;
        connected.add(nk);
        q.push({ x: nx, z: nz });
      }
    }
    this.connectedPaths = connected;

    // Objects: entry tiles, connectivity and decor activation
    const activeDecor = [];
    let rideCount = 0;
    let stallCount = 0;
    for (const obj of this.objects.values()) {
      if (obj.def.kind === 'decor') {
        let active = false;
        for (let x = obj.x - 2; x < obj.x + obj.fw + 2 && !active; x++) {
          for (let z = obj.z - 2; z < obj.z + obj.fd + 2; z++) {
            if (connected.has(key(x, z))) {
              active = true;
              break;
            }
          }
        }
        obj.active = active;
        obj.connected = active;
        obj.entryTiles = [];
        if (active) activeDecor.push(obj);
      } else {
        const set = new Set();
        for (let x = obj.x; x < obj.x + obj.fw; x++) {
          for (let z = obj.z; z < obj.z + obj.fd; z++) {
            for (const [dx, dz] of DIRS) {
              const nk = key(x + dx, z + dz);
              if (this.paths.has(nk)) set.add(nk);
            }
          }
        }
        obj.entryTiles = [...set];
        obj.connected = obj.entryTiles.some((k) => connected.has(k));
        obj.active = obj.connected;
        if (obj.connected && obj.def.kind === 'ride') rideCount++;
        if (obj.connected && obj.def.kind === 'stall') stallCount++;
      }
    }

    this.connectedRideCount = rideCount;
    this.connectedStallCount = stallCount;
    this.decorActiveCount = activeDecor.length;
    this.connectedCandidates = [];
    for (const obj of this.objects.values()) {
      if (obj.connected && (obj.def.kind === 'ride' || obj.def.kind === 'stall')) this.connectedCandidates.push(obj);
    }

    // Scenery aura per path tile
    const aura = new Map();
    if (activeDecor.length) {
      for (const pk of connected) {
        const t = parseKey(pk);
        let sum = 0;
        for (const d of activeDecor) {
          const cx = d.x + (d.fw - 1) / 2;
          const cz = d.z + (d.fd - 1) / 2;
          const dx = Math.max(Math.abs(t.x - cx) - (d.fw - 1) / 2, 0);
          const dz = Math.max(Math.abs(t.z - cz) - (d.fd - 1) / 2, 0);
          const dist = Math.hypot(dx, dz);
          if (dist <= 2.6) sum += d.def.appeal * (1 - dist / 3.4);
        }
        if (sum > 0.01) aura.set(pk, Math.min(14, sum));
      }
    }
    this.pathAura = aura;

    // Guest capacity from rating and scenery
    this.recalcGuestCap(activeDecor.length);

    for (const g of this.guests) g.onNetworkChanged();
  }

  getAuraAt(x, z) {
    return this.pathAura.get(key(x, z)) ?? 0;
  }

  bfsFrom(sx, sz) {
    const sk = key(sx, sz);
    if (!this.connectedPaths.has(sk)) return null;
    const dist = new Map([[sk, 0]]);
    const prev = new Map();
    const q = [[sx, sz]];
    let head = 0;
    while (head < q.length) {
      const [cx, cz] = q[head++];
      const d = dist.get(key(cx, cz));
      for (const [dx, dz] of DIRS) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        const nk = key(nx, nz);
        if (dist.has(nk) || !this.connectedPaths.has(nk)) continue;
        dist.set(nk, d + 1);
        prev.set(nk, key(cx, cz));
        q.push([nx, nz]);
      }
    }
    return { dist, prev };
  }

  buildRoute(bfs, sx, sz, goalKey) {
    const startKey = key(sx, sz);
    if (!bfs.dist.has(goalKey)) return null;
    const rev = [];
    let k = goalKey;
    let guard = 0;
    while (k !== startKey && guard++ < 1200) {
      rev.push(parseKey(k));
      k = bfs.prev.get(k);
      if (!k) return null;
    }
    if (k !== startKey) return null;
    rev.push({ x: sx, z: sz });
    rev.reverse();
    return rev;
  }

  findNearestConnectedPath(x, z) {
    let best = null;
    let bd = Infinity;
    for (const pk of this.connectedPaths) {
      const t = parseKey(pk);
      const d = Math.abs(t.x - x) + Math.abs(t.z - z);
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best;
  }

  /* ================================================================== */
  /*  Economy, guests & rating                                           */
  /* ================================================================== */

  getMaxPay(obj) {
    const def = obj.def;
    if (!def || !def.value) return 0;
    return Math.min(25, Math.max(1, Math.floor(def.value * (0.70 + Math.max(0, this.rating - 0.5) * 0.13))));
  }

  recordSale(obj) {
    if (!this.objects.has(obj.id)) return;
    obj.revenue += obj.price;
    obj.visits += 1;
    this.cash += obj.price;
    this.unsaved = true;
    this.emitSfx('coin');
    this.cb.onDirty?.();
  }

  removeGuest(guest) {
    if (!guest || guest.dead) return;
    guest.dead = true;
    this.guestLayer.remove(guest.mesh);
    const i = this.guests.indexOf(guest);
    if (i >= 0) this.guests.splice(i, 1);
    this.cb.onDirty?.();
  }

  updateSpawning(dt) {
    const entrances = ENTRANCE_TILES.filter((e) => this.connectedPaths.has(key(e.x, e.z)));
    if (entrances.length === 0 || this.connectedRideCount === 0) {
      this.spawnTimer = Math.min(this.spawnTimer, 0.5);
      return;
    }
    if (this.guests.length >= this.guestCap) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const tile = entrances[Math.floor(Math.random() * entrances.length)];
      this.guests.push(new Guest(this, tile));
      const interval = (1.9 - Math.min(1.25, this.rating * 0.25)) * (0.75 + Math.random() * 0.5);
      this.spawnTimer = Math.max(0.55, interval);
      this.cb.onDirty?.();
    }
  }

  computeRatingTarget() {
    let rides = 0;
    let stalls = 0;
    let decorAppeal = 0;
    const rideModels = new Set();
    for (const o of this.objects.values()) {
      if (!o.connected) continue;
      if (o.def.kind === 'ride') {
        rides++;
        rideModels.add(o.def.model);
      } else if (o.def.kind === 'stall') {
        stalls++;
      } else if (o.def.kind === 'decor') {
        decorAppeal += o.def.appeal ?? 0;
      }
    }
    const rideScore = Math.min(rides, 6) / 6;
    const varietyScore = Math.min(rideModels.size, 6) / 6;
    const serviceScore = Math.min(stalls, 4) / 4;
    const decorScore = Math.min(decorAppeal, 65) / 65;
    let avgHappy = null;
    if (this.guests.length >= 3) {
      let sum = 0;
      for (const g of this.guests) sum += g.happiness;
      avgHappy = sum / this.guests.length;
    }
    const happinessScore = avgHappy === null ? 0 : clamp((avgHappy - 45) / 48, 0, 1);
    const footfall = Math.min(this.guests.length, 28) / 28;
    const r = 0.5 + 1.15 * rideScore + 0.85 * varietyScore + 0.75 * serviceScore + 0.95 * decorScore + 0.55 * happinessScore + 0.25 * footfall;
    return clamp(r, 0.5, 5);
  }

  checkUnlocks(target, silent = false) {
    let newTier = 0;
    for (const t of UNLOCK_TIERS) {
      if (target >= t - 1e-6) newTier = t;
    }
    if (newTier <= this.maxUnlockTier + 1e-6) return;
    const prev = this.maxUnlockTier;
    this.maxUnlockTier = newTier;
    this.unsaved = true;
    if (silent) return;
    const unlocked = ITEM_ORDER.map((id) => ITEMS[id]).filter((d) => d.unlock > prev && d.unlock <= newTier);
    if (unlocked.length) {
      const names = unlocked.map((d) => d.name);
      const title = names.length <= 2 ? `Unlocked: ${names.join(' + ')}` : `Unlocked: ${names.slice(0, 2).join(', ')} + ${names.length - 2} more`;
      this.toast(title, 'New items are ready in the build menu.', 'unlock');
      this.emitSfx('unlock');
    } else {
      this.toast(`A ${newTier.toFixed(1)}-star park!`, 'Word is spreading about Maple Meadows.', 'unlock');
      this.emitSfx('unlock');
    }
    this.cb.onDirty?.();
  }

  updateRating(dt) {
    this.rating += (this.ratingTarget - this.rating) * Math.min(1, dt * 1.6);
    this.ratingClock -= dt;
    if (this.ratingClock <= 0) {
      this.ratingClock = 0.4;
      const target = this.computeRatingTarget();
      if (Math.abs(target - this.ratingTarget) > 0.0005) {
        this.ratingTarget = target;
        this.checkUnlocks(target, false);
        this.cb.onDirty?.();
      }
      if (this.checkGoals(false)) {
        this.ratingTarget = this.computeRatingTarget();
      }
      // More guests arrive as the park rating and scenery grow.
      this.recalcGuestCap();
    }
  }

  goalValues() {
    let rides = 0;
    let stalls = 0;
    let decor = 0;
    for (const o of this.objects.values()) {
      if (o.def.kind === 'ride' && o.connected) rides++;
      else if (o.def.kind === 'stall' && o.connected) stalls++;
      else if (o.def.kind === 'decor') decor++;
    }
    return { rides, stalls, decor, paths: this.stats.pathsPlaced, stars: this.rating };
  }

  checkGoals(silent = false) {
    const v = this.goalValues();
    const valueFor = (id) => {
      if (id === 'first-ride') return v.rides;
      if (id === 'snack-stall') return v.stalls;
      if (id === 'paths') return v.paths;
      if (id === 'decor') return v.decor;
      if (id === 'two-stars') return v.stars;
      return 0;
    };
    let changed = false;
    for (const g of GOALS) {
      if (this.stats.rewardsClaimed.includes(g.id)) continue;
      let done = false;
      if (g.id === 'two-stars') done = this.rating >= g.target - 1e-6;
      else done = valueFor(g.id) >= g.target;
      if (!done) continue;
      this.stats.rewardsClaimed.push(g.id);
      this.cash += g.reward;
      changed = true;
      this.unsaved = true;
      if (!silent) {
        const allDone = GOALS.every((gg) => this.stats.rewardsClaimed.includes(gg.id));
        if (allDone) {
          this.toast('Opening day complete!', `${g.label} · +$${g.reward} reward`, 'unlock');
          this.emitSfx('fanfare');
        } else {
          this.toast('Goal complete!', `${g.label} · +$${g.reward} reward`, 'success');
          this.emitSfx('goal');
        }
      }
    }
    if (changed) {
      this.cb.onDirty?.();
    }
    return changed;
  }

  goalSnapshot() {
    const v = this.goalValues();
    const valueFor = (id) => {
      if (id === 'first-ride') return v.rides;
      if (id === 'snack-stall') return v.stalls;
      if (id === 'paths') return v.paths;
      if (id === 'decor') return v.decor;
      if (id === 'two-stars') return v.stars;
      return 0;
    };
    return GOALS.map((g) => {
      const done = this.stats.rewardsClaimed.includes(g.id);
      const raw = valueFor(g.id);
      const shown = Math.min(raw, g.target);
      let sub;
      if (g.id === 'two-stars') sub = done ? '2.0 ★ reached' : `${Math.min(raw, g.target).toFixed(1)} of 2.0 ★`;
      else if (g.id === 'first-ride') sub = done ? 'Open and running' : `${Math.min(raw, 1)} of 1 open`;
      else if (g.id === 'snack-stall') sub = done ? 'Open and serving' : `${Math.min(raw, 1)} of 1 open`;
      else if (g.id === 'paths') sub = done ? 'All 6 laid' : `${Math.min(raw, g.target)} of ${g.target} laid`;
      else sub = done ? `${g.target} of ${g.target} placed` : `${Math.min(raw, g.target)} of ${g.target} placed`;
      return {
        id: g.id,
        label: g.label,
        icon: g.icon,
        reward: g.reward,
        done,
        progress: shown,
        target: g.target,
        sub,
      };
    });
  }

  /* ================================================================== */
  /*  Time, daylight & animation                                         */
  /* ================================================================== */

  clockProgress() {
    return clamp((this.clock - 480) / 840, 0, 1);
  }

  formatClock() {
    const total = Math.floor(this.clock);
    const h = Math.floor(total / 60);
    const m = total % 60;
    const h12 = ((h + 11) % 12) + 1;
    return `${h12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  }

  updateTime(simDt) {
    this.clock += simDt * (840 / DAY_LENGTH);
    if (this.clock >= 22 * 60) {
      this.clock -= 840;
      this.day += 1;
      this.toast(`Day ${this.day}`, 'A fresh morning in Maple Meadows.', 'info');
      this.emitSfx('ding');
      this.cb.onDirty?.();
    }
    this.unsaved = true;
  }

  applyDaylight(force = false) {
    const p = this.clockProgress();
    if (!force && Math.abs(p - (this._lastSkyP ?? -99)) < 0.003) return;
    this._lastSkyP = p;
    const s = this.sky;
    let top;
    let mid;
    let bot;
    let sunCol;
    let sunInt;
    let hemiInt;
    if (p < 0.12) {
      const k = smooth(p / 0.12);
      top = s.dawn[0].clone().lerp(s.day[0], k);
      mid = s.dawn[1].clone().lerp(s.day[1], k);
      bot = s.dawn[2].clone().lerp(s.day[2], k);
      sunCol = s.dawn[3].clone().lerp(s.day[3], k);
      sunInt = THREE.MathUtils.lerp(s.dawn[4], s.day[4], k);
      hemiInt = THREE.MathUtils.lerp(s.dawn[5], s.day[5], k);
    } else if (p < 0.78) {
      top = s.day[0].clone();
      mid = s.day[1].clone();
      bot = s.day[2].clone();
      sunCol = s.day[3].clone();
      sunInt = s.day[4];
      hemiInt = s.day[5];
    } else if (p < 0.93) {
      const k = smooth((p - 0.78) / 0.15);
      top = s.day[0].clone().lerp(s.dusk[0], k);
      mid = s.day[1].clone().lerp(s.dusk[1], k);
      bot = s.day[2].clone().lerp(s.dusk[2], k);
      sunCol = s.day[3].clone().lerp(s.dusk[3], k);
      sunInt = THREE.MathUtils.lerp(s.day[4], s.dusk[4], k);
      hemiInt = THREE.MathUtils.lerp(s.day[5], s.dusk[5], k);
    } else {
      const k = smooth((p - 0.93) / 0.07);
      top = s.dusk[0].clone().lerp(s.night[0], k);
      mid = s.dusk[1].clone().lerp(s.night[1], k);
      bot = s.dusk[2].clone().lerp(s.night[2], k);
      sunCol = s.dusk[3].clone().lerp(s.night[3], k);
      sunInt = THREE.MathUtils.lerp(s.dusk[4], s.night[4], k);
      hemiInt = THREE.MathUtils.lerp(s.dusk[5], s.night[5], k);
    }
    const root = document.documentElement.style;
    root.setProperty('--sky-top', `#${top.getHexString()}`);
    root.setProperty('--sky-mid', `#${mid.getHexString()}`);
    root.setProperty('--sky-bot', `#${bot.getHexString()}`);
    this.sun.color.copy(sunCol);
    this.sun.intensity = sunInt;
    this.hemi.intensity = hemiInt;
  }

  updateEnvironment(dtRaw) {
    const time = this.realTime;
    for (const m of this.envAnimated) {
      if (m.userData.tick) m.userData.tick(dtRaw, true, time);
    }
    for (const r of this.ripples) {
      const p = (time * r.speed + r.phase) % 1;
      r.mesh.scale.setScalar(r.base * (0.45 + p * 1.8));
      r.mesh.material.opacity = (1 - p) * 0.3;
    }
  }

  updateObjects(simDt) {
    for (const obj of [...this.playingRides]) {
      obj.activeTimer -= simDt;
      if (obj.activeTimer <= 0) {
        obj.activeTimer = 0;
        obj.spinning = false;
        this.playingRides.delete(obj);
      }
    }
    for (const obj of this.objects.values()) {
      const tick = obj.group.userData.tick;
      if (!tick) continue;
      const active = obj.def.kind === 'ride' ? obj.activeTimer > 0 : true;
      tick(simDt, active, this.elapsed);
    }
  }

  update(dtRaw) {
    const dt = Math.min(Math.max(dtRaw, 0), 0.05);
    this.realTime += dt;

    this.updateKeyboardCamera(dt);
    const camMoved = this.updateCamera(dt);
    if (camMoved && this.lastPointer.inside) {
      this.updateHoverFromPointer();
    }
    this.updateEnvironment(dt);

    const simDt = dt * this.speed;
    if (simDt > 0) {
      this.elapsed += simDt;
      this.updateTime(simDt);
      this.updateObjects(simDt);
      this.updateRating(simDt);
      this.updateSpawning(simDt);
      const snapshot = this.guests.slice();
      for (const g of snapshot) {
        if (!g.dead) g.update(simDt);
      }
      this.uiClock += dt;
      if (this.uiClock > 0.22) {
        this.uiClock = 0;
        this.cb.onDirty?.();
      }
      this.saveClock += dt;
      if (this.saveClock > 10) {
        this.saveClock = 0;
        if (this.unsaved) this.save(false);
      }
    }

    this.daylightClock += dt;
    if (this.daylightClock > 0.25) {
      this.daylightClock = 0;
      this.applyDaylight(false);
    }

    this.renderer.render(this.scene, this.camera);
  }

  /* ================================================================== */
  /*  Speed                                                              */
  /* ================================================================== */

  setSpeed(n) {
    if (n === 0) {
      if (this.speed !== 0) this.lastSpeed = this.speed;
      this.speed = 0;
    } else {
      this.speed = n;
      this.lastSpeed = n;
    }
    this.emitSfx('click');
    this.cb.onDirty?.();
  }

  togglePause() {
    if (this.speed === 0) this.setSpeed(this.lastSpeed || 1);
    else this.setSpeed(0);
  }

  /* ================================================================== */
  /*  Save / load / reset                                                */
  /* ================================================================== */

  serialize() {
    return {
      version: 1,
      cash: Math.round(this.cash * 100) / 100,
      day: this.day,
      clock: this.clock,
      elapsed: this.elapsed,
      paths: [...this.paths.values()].map((p) => ({ x: p.x, z: p.z, style: p.style, initial: p.initial })),
      objects: [...this.objects.values()].map((o) => ({
        id: o.id, defId: o.defId, x: o.x, z: o.z, rot: o.rot,
        price: o.price, revenue: o.revenue, visits: o.visits, variant: o.variant,
      })),
      stats: { pathsPlaced: this.stats.pathsPlaced, rewardsClaimed: [...this.stats.rewardsClaimed] },
      maxUnlockTier: this.maxUnlockTier,
      nextId: this.nextId,
    };
  }

  save(showToast = false) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.serialize()));
      this.unsaved = false;
      if (showToast) this.toast('Park saved', 'Your progress is safe in this browser.', 'success');
      return true;
    } catch (err) {
      if (showToast) this.toast("Couldn't save", 'Browser storage is not available here.', 'warn');
      return false;
    }
  }

  loadFromStorageOrStartFresh() {
    let data = null;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) data = JSON.parse(raw);
    } catch (err) {
      data = null;
    }
    if (data && data.version === 1 && Array.isArray(data.paths) && Array.isArray(data.objects)) {
      this.applySaveData(data);
    } else {
      this.initFreshPark(false);
    }
  }

  clearWorld() {
    for (const g of this.guests.slice()) {
      g.dead = true;
      this.guestLayer.remove(g.mesh);
    }
    this.guests = [];
    this.playingRides.clear();
    for (const obj of this.objects.values()) {
      this.objectLayer.remove(obj.group);
      disposeModel(obj.group);
    }
    this.objects.clear();
    for (const p of this.paths.values()) {
      this.pathLayer.remove(p.mesh);
      disposeModel(p.mesh);
    }
    this.paths.clear();
    this.tileMap.clear();
    this.connectedPaths = new Set();
    this.connectedCandidates = [];
    this.pathAura = new Map();
    this.selected = null;
    this.destroyGhost();
  }

  initFreshPark(notify = false) {
    this.clearWorld();
    this.cash = 2500;
    this.day = 1;
    this.clock = 9 * 60;
    this.elapsed = 0;
    this.rating = 0.5;
    this.ratingTarget = 0.5;
    this.maxUnlockTier = 0;
    this.stats = { pathsPlaced: 0, rewardsClaimed: [] };
    this.nextId = 1;
    this.spawnTimer = 0.5;
    this.ratingClock = 0.2;
    this.saveClock = 0;
    this.tool = null;
    this.rotation = 0;
    this.selected = null;
    this.grid.visible = false;
    this.speed = 1;
    this.lastSpeed = 1;

    const starterDef = ITEMS['path-cobble'];
    for (let z = 16; z <= 21; z++) {
      for (const x of [10, 11]) this._addPathTile(x, z, starterDef, true);
    }
    this.refreshConnectivity();
    this.ratingTarget = this.computeRatingTarget();
    this.rating = this.ratingTarget;
    this.checkGoals(true);
    this.unsaved = false;

    if (notify) {
      this.resetView();
      this.save(false);
      this.toast('Fresh start!', 'A new Maple Meadows is ready for you.', 'success');
      this.emitSfx('fanfare');
    }
    this.cb.onDirty?.();
  }

  applySaveData(data) {
    this.clearWorld();
    this.cash = Number.isFinite(data.cash) ? data.cash : 2500;
    this.day = Number.isFinite(data.day) ? data.day : 1;
    this.clock = clamp(Number.isFinite(data.clock) ? data.clock : 9 * 60, 480, 1320);
    this.elapsed = Number.isFinite(data.elapsed) ? data.elapsed : 0;
    this.maxUnlockTier = Number.isFinite(data.maxUnlockTier) ? data.maxUnlockTier : 0;
    this.nextId = Number.isFinite(data.nextId) ? data.nextId : 1;
    this.stats = {
      pathsPlaced: Number.isFinite(data.stats?.pathsPlaced) ? data.stats.pathsPlaced : 0,
      rewardsClaimed: Array.isArray(data.stats?.rewardsClaimed) ? [...data.stats.rewardsClaimed] : [],
    };
    this.speed = 1;
    this.lastSpeed = 1;

    for (const p of data.paths) {
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
      if (p.x < 0 || p.z < 0 || p.x >= W || p.z >= D) continue;
      const k = key(p.x, p.z);
      if (this.tileMap.has(k)) continue;
      const def = p.style === 'plaza' ? ITEMS['path-plaza'] : ITEMS['path-cobble'];
      this._addPathTile(p.x, p.z, def, !!p.initial);
    }

    for (const o of data.objects) {
      if (!o || !ITEMS[o.defId]) continue;
      const def = ITEMS[o.defId];
      if (def.kind === 'path') continue;
      const rot = clamp(Math.round(o.rot || 0) % 4, 0, 3);
      const fw = rot % 2 === 0 ? def.w : def.d;
      const fd = rot % 2 === 0 ? def.d : def.w;
      const ax = Math.round(o.x);
      const az = Math.round(o.z);
      if (ax < 0 || az < 0 || ax + fw > W || az + fd > D) continue;
      let free = true;
      for (let x = ax; x < ax + fw && free; x++) {
        for (let z = az; z < az + fd; z++) {
          if (this.tileMap.has(key(x, z))) {
            free = false;
            break;
          }
        }
      }
      if (!free) continue;
      this.createObject(o.defId, ax, az, rot, {
        id: Number.isFinite(o.id) ? o.id : undefined,
        price: Number.isFinite(o.price) ? o.price : def.price,
        revenue: Number.isFinite(o.revenue) ? o.revenue : 0,
        visits: Number.isFinite(o.visits) ? o.visits : 0,
        variant: Number.isFinite(o.variant) ? o.variant : 0,
      });
    }

    this.refreshConnectivity();
    this.ratingTarget = this.computeRatingTarget();
    this.rating = this.ratingTarget;
    this.checkUnlocks(this.ratingTarget, true);
    this.checkGoals(true);
    this.unsaved = false;
    this.cb.onDirty?.();
  }

  resetPark() {
    this.initFreshPark(true);
  }

  /* ================================================================== */
  /*  Snapshots for the UI                                               */
  /* ================================================================== */

  selectedSnapshot() {
    const obj = this.selected;
    if (!obj || !this.objects.has(obj.id)) return null;
    const def = obj.def;
    return {
      id: obj.id,
      defId: obj.defId,
      name: def.name,
      eyebrow: def.kind === 'ride' ? 'Ride' : def.kind === 'stall' ? 'Shop' : 'Scenery',
      kind: def.kind,
      icon: def.icon,
      accent: def.accent,
      connected: !!obj.connected,
      active: !!obj.active,
      canPrice: def.price !== null && def.price !== undefined,
      price: obj.price,
      maxPrice: 25,
      maxPay: def.price !== null && def.price !== undefined ? this.getMaxPay(obj) : 0,
      visits: obj.visits,
      revenue: Math.floor(obj.revenue),
      sellValue: Math.floor(def.cost * 0.5),
      description: def.tagline,
      appeal: def.appeal ?? 0,
    };
  }

  getSnapshot() {
    const p = this.clockProgress();
    let avgHappiness = null;
    if (this.guests.length) {
      let sum = 0;
      for (const g of this.guests) sum += g.happiness;
      avgHappiness = Math.round(sum / this.guests.length);
    }
    const goals = this.goalSnapshot();
    const completed = goals.filter((g) => g.done).length;
    return {
      cash: Math.floor(this.cash),
      guests: this.guests.length,
      avgHappiness,
      day: this.day,
      clockText: this.formatClock(),
      clockProgress: p,
      isNight: p > 0.88,
      rating: Math.round(this.rating * 10) / 10,
      ratingTarget: this.ratingTarget,
      maxUnlockTier: this.maxUnlockTier,
      speed: this.speed,
      lastSpeed: this.lastSpeed,
      paused: this.speed === 0,
      toolId: this.tool,
      bulldozing: this.tool === BULLDOZE,
      rotation: this.rotation,
      selected: this.selectedSnapshot(),
      goals,
      goalsDone: completed === goals.length,
      goalsCompleted: completed,
      connectedRides: this.connectedRideCount ?? 0,
      connectedStalls: this.connectedStallCount ?? 0,
    };
  }
}
