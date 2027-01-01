import * as THREE from 'three';
import { createGuestMesh } from './models.js';
import { GRID_W, GRID_D, ENTRANCE_TILES, SEAT_Y } from './catalog.js';

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;

const SHIRTS = ['#ff6b5e', '#ffb238', '#3cbf9a', '#4a9be8', '#957df0', '#ff7eb0', '#2faeb8', '#f47c48', '#67c15e', '#e9b83f', '#f05d8c', '#57b9d9'];
const PANTS = ['#3f537a', '#4b5c78', '#5a4a7a', '#3e6b7a', '#454f60', '#6b4d3b'];
const SKINS = ['#ffd2a8', '#f2b784', '#c98a5c', '#a86a44', '#7c4d32', '#f7c49b'];
const HAIRS = ['#3b2c2a', '#6b442e', '#c58b4e', '#262b3d', '#d9b16a', '#a55c38', '#7b4a2f'];
const HATS = [null, null, null, null, null, '#ff6b5e', '#4a9be8', '#ffc64a', '#3cbf9a'];

const THOUGHTS = {
  ride: ['Wheee!', 'Again!', 'So fun!', 'Best ride!', 'Woohoo!'],
  scenic: ['So pretty!', 'Love the flowers!', 'What a view!', 'This park is cute!', 'Ooh, lovely!'],
};

const bubbleMats = new Map();

function bubbleMaterial(text) {
  if (bubbleMats.has(text)) return bubbleMats.get(text);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 112);
  // bubble
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#26353f';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  const x = 8;
  const y = 6;
  const w = 240;
  const h = 72;
  const r = 28;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.lineTo(144, y + h - 2);
  ctx.lineTo(128, y + h + 22);
  ctx.lineTo(112, y + h - 2);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // text
  let size = 40;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  do {
    ctx.font = `800 ${size}px "Nunito", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
    if (ctx.measureText(text).width <= 206) break;
    size -= 2;
  } while (size > 20);
  ctx.fillStyle = '#26353f';
  ctx.fillText(text, 128, 45);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  bubbleMats.set(text, mat);
  return mat;
}

function tileKey(x, z) {
  return `${x},${z}`;
}

function tileVec(x, z) {
  return new THREE.Vector3(x - GRID_W / 2 + 0.5, SEAT_Y, z - GRID_D / 2 + 0.5);
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickWeighted(options) {
  let total = 0;
  for (const o of options) total += o.w;
  let roll = Math.random() * total;
  for (const o of options) {
    roll -= o.w;
    if (roll <= 0) return o.o;
  }
  return options[options.length - 1].o;
}

export class Guest {
  constructor(game, tile) {
    this.game = game;
    this.dead = false;
    this.state = 'entering';
    this.timer = 0;

    this.tile = { x: tile.x, z: tile.z };
    this.fromTile = { x: tile.x, z: tile.z };
    this.toTile = { x: tile.x, z: tile.z };
    this.route = null;
    this.routeIndex = 0;
    this.stepT = 0;
    this.stepDur = 0.5;
    this.leaving = false;
    this.target = null;

    this.hunger = 8 + Math.random() * 20;
    this.thirst = 8 + Math.random() * 20;
    this.bathroom = 4 + Math.random() * 16;
    this.fun = 14 + Math.random() * 18;
    this.happiness = 62 + Math.random() * 14;
    this.cash = 26 + game.rating * 11 + Math.random() * 22;
    this.maxStay = 72 + Math.random() * 65 + game.rating * 4;
    this.timeInPark = 0;
    this.rejected = new Map();
    this.thoughtCooldown = 3 + Math.random() * 6;

    this.rideTimer = 0;
    this.rideHome = null;
    this.enterT = 0;
    this.exitT = 0;
    this.exitFrom = new THREE.Vector3();
    this.exitTo = new THREE.Vector3();

    this.bubbleTime = 0;
    this.scenicAura = 0;

    const look = {
      shirt: pick(SHIRTS),
      pants: pick(PANTS),
      skin: pick(SKINS),
      hair: pick(HAIRS),
      hat: pick(HATS),
    };
    this.look = look;
    this.mesh = createGuestMesh(look);
    game.guestLayer.add(this.mesh);

    const center = tileVec(tile.x, tile.z);
    // walk in from just outside the entrance gate
    const offset = tile.x === 10 ? -0.14 : tile.x === 11 ? 0.14 : (Math.random() - 0.5) * 0.3;
    this.enterFrom = new THREE.Vector3(center.x + offset, SEAT_Y, 11.9 + Math.random() * 0.25);
    this.enterTo = center.clone();
    this.mesh.position.copy(this.enterFrom);
    this.mesh.rotation.y = PI;

    // speech bubble
    this.bubble = new THREE.Sprite(bubbleMaterial('Hi!'));
    this.bubble.scale.set(0.9, 0.394, 1);
    this.bubble.position.set(0, 1.04, 0);
    this.bubble.visible = false;
    this.bubble.renderOrder = 20;
    this.mesh.add(this.bubble);
  }

  get legs() {
    return this.mesh.userData.legs;
  }

  showBubble(text, duration = 1.5) {
    if (!this.bubble) return;
    this.bubble.material = bubbleMaterial(text);
    this.bubble.visible = true;
    this.bubbleTime = duration;
  }

  hideBubble() {
    this.bubble.visible = false;
    this.bubbleTime = 0;
  }

  update(dt) {
    if (this.dead || dt <= 0) return;

    this.timeInPark += dt;
    this.hunger = Math.min(100, this.hunger + 0.55 * dt);
    this.thirst = Math.min(100, this.thirst + 0.82 * dt);
    this.bathroom = Math.min(100, this.bathroom + 0.37 * dt);
    this.fun = Math.min(100, this.fun + 0.36 * dt);

    // unmet needs slowly wear down happiness
    let drain = 0;
    if (this.hunger > 80) drain += (this.hunger - 80) * 0.026;
    if (this.thirst > 80) drain += (this.thirst - 80) * 0.03;
    if (this.bathroom > 82) drain += (this.bathroom - 82) * 0.035;
    if (this.fun > 85) drain += (this.fun - 85) * 0.022;
    this.happiness = clamp(this.happiness - drain * dt + (drain === 0 ? 0.025 * dt : 0), 0, 100);

    if (this.bubbleTime > 0) {
      this.bubbleTime -= dt;
      if (this.bubbleTime <= 0) this.bubble.visible = false;
    }
    if (this.thoughtCooldown > 0) this.thoughtCooldown -= dt;

    switch (this.state) {
      case 'entering':
        this.updateEntering(dt);
        break;
      case 'idle':
        this.timer -= dt;
        if (this.timer <= 0) this.chooseNext();
        break;
      case 'walking':
        this.updateWalking(dt);
        break;
      case 'riding':
        this.rideTimer -= dt;
        if (this.rideTimer <= 0) this.finishRide();
        break;
      case 'pausing':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = 'idle';
          this.timer = 0.12;
        }
        break;
      case 'exiting':
        this.updateExiting(dt);
        break;
      default:
        break;
    }
  }

  updateEntering(dt) {
    this.enterT += dt / 0.85;
    const t = Math.min(1, this.enterT);
    this.mesh.position.lerpVectors(this.enterFrom, this.enterTo, t);
    this.mesh.position.y = SEAT_Y + Math.sin(t * PI) * 0.035;
    this.legs.rotation.x = Math.sin(t * PI * 5) * 0.55;
    if (t >= 1) {
      this.mesh.position.copy(this.enterTo);
      this.legs.rotation.x = 0;
      this.mesh.rotation.y = 0;
      this.state = 'idle';
      this.timer = 0.12 + Math.random() * 0.3;
    }
  }

  beginStep() {
    const a = this.route[this.routeIndex];
    const b = this.route[this.routeIndex + 1];
    this.fromTile = a;
    this.toTile = b;
    this.stepT = 0;
    const ax = a.x - GRID_W / 2 + 0.5;
    const az = a.z - GRID_D / 2 + 0.5;
    const bx = b.x - GRID_W / 2 + 0.5;
    const bz = b.z - GRID_D / 2 + 0.5;
    this.mesh.rotation.y = Math.atan2(bx - ax, bz - az);
  }

  updateWalking(dt) {
    this.stepT += dt / this.stepDur;
    const t = Math.min(1, this.stepT);
    const a = this.fromTile;
    const b = this.toTile;
    const ax = a.x - GRID_W / 2 + 0.5;
    const az = a.z - GRID_D / 2 + 0.5;
    const bx = b.x - GRID_W / 2 + 0.5;
    const bz = b.z - GRID_D / 2 + 0.5;
    this.mesh.position.set(
      ax + (bx - ax) * t,
      SEAT_Y + Math.abs(Math.sin(t * PI)) * 0.035,
      az + (bz - az) * t
    );
    this.legs.rotation.x = Math.sin(t * PI * 2) * 0.62;

    // scenery around the path makes guests happier
    const aura = this.game.getAuraAt(a.x, a.z);
    if (aura > 0.2) {
      this.happiness = Math.min(100, this.happiness + aura * 0.075 * dt);
      this.fun = Math.max(0, this.fun - aura * 0.024 * dt);
      if (aura > 2 && this.thoughtCooldown <= 0 && Math.random() < dt * 0.5) {
        this.showBubble(pick(THOUGHTS.scenic), 1.45);
        this.thoughtCooldown = 9 + Math.random() * 9;
      }
    }

    if (t >= 1) {
      this.tile = { x: b.x, z: b.z };
      this.routeIndex += 1;
      this.legs.rotation.x = 0;
      this.mesh.position.y = SEAT_Y;
      if (this.routeIndex >= this.route.length - 1) {
        this.arrive();
      } else {
        this.stepT = 0;
        this.stepDur = 0.46 + Math.random() * 0.08;
        this.beginStep();
      }
    }
  }

  arrive() {
    this.route = null;
    if (this.leaving) {
      this.beginExitStep();
      return;
    }
    if (!this.target) {
      this.state = 'idle';
      this.timer = 0.2;
      return;
    }
    if (this.target.def.kind === 'ride') this.arriveAtRide();
    else this.arriveAtStall();
  }

  /* ------------------------- Decision making ------------------------- */

  shouldLeave() {
    if (this.happiness < 20) return true;
    if (this.timeInPark > this.maxStay) return true;
    return false;
  }

  chooseNext() {
    this.target = null;
    this.route = null;
    this.leaving = false;

    if (this.shouldLeave()) {
      this.startExit();
      return;
    }

    const bfs = this.game.bfsFrom(this.tile.x, this.tile.z);
    if (!bfs) {
      this.rescue();
      return;
    }

    const now = this.game.elapsed;
    const available = this.game.connectedCandidates.filter((o) => !(this.rejected.get(o.id) > now));
    if (available.length === 0) {
      this.startExit();
      return;
    }

    const pickObj = this.pickTarget(available, bfs);
    if (!pickObj) {
      this.startExit();
      return;
    }

    // Choose the reachable entry tile closest to this guest.
    let best = null;
    for (const k of pickObj.entryTiles) {
      if (!bfs.dist.has(k)) continue;
      const d = bfs.dist.get(k) + Math.random() * 0.15;
      if (!best || d < best.d) best = { k, d };
    }
    if (!best) {
      this.startExit();
      return;
    }

    this.target = pickObj;
    const route = this.game.buildRoute(bfs, this.tile.x, this.tile.z, best.k);
    if (!route || route.length === 0) {
      this.startExit();
      return;
    }
    if (route.length === 1) {
      // Already standing beside the entrance of the attraction.
      this.arrive();
      return;
    }
    this.route = route;
    this.routeIndex = 0;
    this.state = 'walking';
    this.stepT = 0;
    this.stepDur = 0.46 + Math.random() * 0.08;
    this.beginStep();
  }

  pickTarget(available, bfs) {
    const nearDist = (o) => {
      let m = Infinity;
      for (const k of o.entryTiles) {
        if (bfs.dist.has(k)) m = Math.min(m, bfs.dist.get(k));
      }
      return m;
    };

    const rides = available.filter((o) => o.def.kind === 'ride');
    const stalls = available.filter((o) => o.def.kind === 'stall');

    // Urgent needs come first.
    const urgent = [];
    if (this.hunger > 38) urgent.push({ need: 'food', w: this.hunger });
    if (this.thirst > 44) urgent.push({ need: 'drink', w: this.thirst + 4 });
    if (this.bathroom > 52) urgent.push({ need: 'bathroom', w: this.bathroom + 8 });
    urgent.sort((a, b) => b.w - a.w);
    if (urgent.length) {
      const need = urgent[0].need;
      const options = [];
      for (const o of stalls) {
        if (o.def.serves !== need) continue;
        const d = nearDist(o);
        if (!isFinite(d)) continue;
        options.push({ o, w: 20 + urgent[0].w - d * 1.1 });
      }
      if (options.length) return pickWeighted(options);
    }

    const options = [];
    for (const o of rides) {
      const d = nearDist(o);
      if (!isFinite(d)) continue;
      let score = 11 + o.def.appeal * 0.55 - d * 0.7 + Math.random() * 5;
      if (this.fun > 42) score += 9;
      options.push({ o, w: Math.max(1, score) });
    }
    for (const o of stalls) {
      const d = nearDist(o);
      if (!isFinite(d)) continue;
      let score = 0;
      if (o.def.serves === 'food') score = Math.max(0, this.hunger - 22) * 0.44 - d * 0.45 + 2;
      else if (o.def.serves === 'drink') score = Math.max(0, this.thirst - 22) * 0.44 - d * 0.45 + 2;
      else if (o.def.serves === 'bathroom') score = Math.max(0, this.bathroom - 34) * 0.56 - d * 0.45 + 1;
      else if (o.def.serves === 'gift') score = 6 - d * 0.4 + Math.random() * 3;
      if (score > 0.5) options.push({ o, w: score });
    }
    if (options.length === 0) {
      // No rides and no needs worth a stop: maybe browse a gift shop, else go home.
      const gifts = stalls.filter((o) => o.def.serves === 'gift' && isFinite(nearDist(o)));
      if (gifts.length && Math.random() < 0.5) return pick(gifts);
      return null;
    }
    return pickWeighted(options);
  }

  /* --------------------------- Attractions --------------------------- */

  canBuy(obj, isRide) {
    if (this.cash < obj.price) {
      this.reject(obj, "Can't afford it!");
      return false;
    }
    const maxPay = this.game.getMaxPay(obj);
    if (obj.price > maxPay) {
      this.showBubble(isRide ? (obj.price - maxPay > 2 ? 'Way too pricey!' : 'Too pricey!') : 'Too expensive!');
      this.happiness = clamp(this.happiness - 3, 0, 100);
      this.game.emitSfx('nope');
      this.reject(obj);
      return false;
    }
    return true;
  }

  reject(obj, bubbleText) {
    if (bubbleText) this.showBubble(bubbleText, 1.6);
    this.rejected.set(obj.id, this.game.elapsed + 14);
    this.target = null;
    this.route = null;
    this.state = 'idle';
    this.timer = 0.45 + Math.random() * 0.25;
  }

  pay(obj) {
    this.cash -= obj.price;
    this.game.recordSale(obj);
  }

  arriveAtRide() {
    const obj = this.target;
    if (!obj || !this.game.objects.has(obj.id) || !obj.connected) {
      this.target = null;
      this.state = 'idle';
      this.timer = 0.2;
      return;
    }
    if (!this.canBuy(obj, true)) return;
    this.pay(obj);
    this.rideHome = { x: this.tile.x, z: this.tile.z };
    this.rideTimer = obj.def.duration;
    this.state = 'riding';
    this.route = null;
    this.mesh.visible = false;
    this.hideBubble();
    obj.activeTimer = Math.max(obj.activeTimer, obj.def.duration + 0.8);
    if (!obj.spinning) {
      obj.spinning = true;
      this.game.playingRides.add(obj);
    }
  }

  finishRide() {
    const obj = this.target;
    this.mesh.visible = true;
    const home = this.rideHome ?? { x: this.tile.x, z: this.tile.z };
    this.tile = { x: home.x, z: home.z };
    this.mesh.position.copy(tileVec(home.x, home.z));
    this.mesh.position.y = SEAT_Y;
    if (obj) {
      this.fun = Math.max(0, this.fun - (obj.def.fun ?? 15));
      this.happiness = clamp(this.happiness + (obj.def.happiness ?? 10), 0, 100);
    }
    this.hunger = Math.min(100, this.hunger + 1.5);
    this.thirst = Math.min(100, this.thirst + 5.5);
    this.target = null;
    this.rideHome = null;
    this.rideTimer = 0;

    if (!this.game.connectedPaths.has(tileKey(this.tile.x, this.tile.z))) {
      this.rescue();
      return;
    }
    this.state = 'idle';
    this.timer = 0.22 + Math.random() * 0.12;
    this.showBubble(pick(THOUGHTS.ride), 1.4);
  }

  arriveAtStall() {
    const obj = this.target;
    if (!obj || !this.game.objects.has(obj.id) || !obj.connected) {
      this.target = null;
      this.state = 'idle';
      this.timer = 0.2;
      return;
    }
    if (!this.canBuy(obj, false)) return;
    this.pay(obj);

    const serves = obj.def.serves;
    if (serves === 'food') {
      const sweet = obj.def.extra === 'sweet';
      this.hunger = Math.max(4, this.hunger - (sweet ? 46 : 64));
      this.happiness = clamp(this.happiness + (obj.def.happiness ?? 9), 0, 100);
      if (sweet) {
        this.thirst = Math.min(100, this.thirst + 8);
        this.fun = Math.max(0, this.fun - 8);
        this.showBubble(pick(['So sweet!', 'Yum!', 'Brain freeze!']), 1.45);
      } else {
        this.showBubble(pick(['Yum!', 'Tasty!', 'Best burger!']), 1.45);
      }
    } else if (serves === 'drink') {
      this.thirst = Math.max(3, this.thirst - 68);
      this.fun = Math.max(0, this.fun - 3);
      this.happiness = clamp(this.happiness + (obj.def.happiness ?? 7), 0, 100);
      this.showBubble(pick(['Refreshing!', 'Ahh, lemony!', 'So cold!']), 1.45);
    } else if (serves === 'bathroom') {
      this.bathroom = Math.max(2, this.bathroom - 88);
      this.happiness = clamp(this.happiness + (obj.def.happiness ?? 4), 0, 100);
      this.showBubble(pick(['Phew!', 'Much better!']), 1.4);
    } else if (serves === 'gift') {
      this.happiness = clamp(this.happiness + (obj.def.happiness ?? 12), 0, 100);
      this.fun = Math.max(0, this.fun - 18);
      this.showBubble(pick(['For me?!', 'A souvenir!', 'I love it!']), 1.45);
    }
    this.target = null;
    this.route = null;
    this.state = 'pausing';
    this.timer = 0.95;
  }

  /* ----------------------------- Leaving ----------------------------- */

  startExit() {
    this.target = null;
    this.route = null;
    this.leaving = false;
    const bfs = this.game.bfsFrom(this.tile.x, this.tile.z);
    if (!bfs) {
      this.game.removeGuest(this);
      return;
    }
    let best = null;
    for (const e of ENTRANCE_TILES) {
      const k = tileKey(e.x, e.z);
      if (!this.game.connectedPaths.has(k) || !bfs.dist.has(k)) continue;
      const d = bfs.dist.get(k);
      if (!best || d < best.d) best = { k, d };
    }
    if (!best) {
      this.rescue();
      return;
    }
    const route = this.game.buildRoute(bfs, this.tile.x, this.tile.z, best.k);
    if (!route || route.length <= 1) {
      this.beginExitStep();
      return;
    }
    this.leaving = true;
    this.route = route;
    this.routeIndex = 0;
    this.state = 'walking';
    this.stepT = 0;
    this.stepDur = 0.46;
    this.beginStep();
  }

  beginExitStep() {
    this.leaving = false;
    this.route = null;
    this.state = 'exiting';
    this.exitT = 0;
    this.exitFrom = this.mesh.position.clone();
    this.exitTo = new THREE.Vector3(this.tile.x - GRID_W / 2 + 0.5 + (this.tile.x === 10 ? -0.18 : 0.18), SEAT_Y, 12.55);
    this.mesh.rotation.y = 0;
  }

  updateExiting(dt) {
    this.exitT += dt / 0.85;
    const t = Math.min(1, this.exitT);
    const e = t * t * (3 - 2 * t);
    this.mesh.position.lerpVectors(this.exitFrom, this.exitTo, e);
    this.mesh.position.y = SEAT_Y + Math.abs(Math.sin(t * PI * 4)) * 0.025;
    this.legs.rotation.x = Math.sin(t * PI * 6) * 0.5;
    if (t >= 1) {
      this.game.removeGuest(this);
    }
  }

  /* --------------------------- Network repair -------------------------- */

  onNetworkChanged() {
    if (this.dead || this.state === 'riding' || this.state === 'entering' || this.state === 'exiting') return;
    const cp = this.game.connectedPaths;

    if (this.state === 'walking') {
      let ok = this.route && cp.has(tileKey(this.tile.x, this.tile.z));
      if (ok) {
        for (let i = this.routeIndex; i < this.route.length; i++) {
          if (!cp.has(tileKey(this.route[i].x, this.route[i].z))) {
            ok = false;
            break;
          }
        }
      }
      if (ok && this.target) {
        const obj = this.game.objects.get(this.target.id);
        if (!obj || !obj.connected) ok = false;
      }
      if (!ok) {
        if (this.route && this.route[this.routeIndex]) {
          const cur = this.route[this.routeIndex];
          this.tile = { x: cur.x, z: cur.z };
        }
        this.rescue();
      }
      return;
    }

    if (this.state === 'idle' || this.state === 'pausing') {
      if (!cp.has(tileKey(this.tile.x, this.tile.z))) {
        this.rescue();
        return;
      }
      if (this.target) {
        const obj = this.game.objects.get(this.target.id);
        if (!obj || !obj.connected) this.target = null;
      }
    }
  }

  rescue() {
    if (this.dead) return;
    const spot = this.game.findNearestConnectedPath(this.tile.x, this.tile.z);
    if (!spot) {
      this.game.removeGuest(this);
      return;
    }
    this.tile = { x: spot.x, z: spot.z };
    this.mesh.visible = true;
    this.hideBubble();
    this.mesh.position.copy(tileVec(spot.x, spot.z));
    this.mesh.position.y = SEAT_Y;
    this.legs.rotation.x = 0;
    this.route = null;
    this.target = null;
    this.leaving = false;
    this.rideHome = null;
    this.rideTimer = 0;
    this.state = 'idle';
    this.timer = 0.25 + Math.random() * 0.35;
  }
}
