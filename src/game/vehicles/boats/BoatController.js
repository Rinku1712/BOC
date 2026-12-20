import * as THREE from 'three';
import { BOAT_TYPES } from '@/game/data/vehicles/vehicleSpecs';
import { LAKE_CENTER } from '@/constants/gameConstants';
import { riverCenterX, riverHalfWidth } from '@/constants/worldLocations';
import { PEDESTRIAN_COLORS, SKIN_TONES } from '@/game/data/characters/npcsData';
import { createSeededRandom, normalizeAngle } from '@/utils/math';

const makeMat = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

function makeSeatedPassenger(shirtColor, pantsColor, skinColor) {
  const g = new THREE.Group();
  g.add(
    makeMesh(new THREE.BoxGeometry(0.6, 0.7, 0.3), makeMat(shirtColor), 0, 1.25, 0),
    makeMesh(new THREE.SphereGeometry(0.2, 12, 10), makeMat(skinColor), 0, 1.82, 0),
    makeMesh(new THREE.SphereGeometry(0.21, 12, 8, 0, 6.3, 0, 1.5), makeMat(0x111111), 0, 1.85, 0)
  );
  const legGeo = new THREE.BoxGeometry(0.21, 0.85, 0.21);
  [-0.15, 0.15].forEach((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.9, 0);
    leg.add(makeMesh(legGeo, makeMat(pantsColor), 0, -0.425, 0));
    leg.rotation.x = -1.5;
    g.add(leg);
  });
  return g;
}

const WAKE_COUNT = 80;

export class BoatController {
  constructor(scene) {
    this.scene = scene;
    this.boats = [];
    this.rnd = createSeededRandom(313);

    // Wake particle system
    this.wpA = new Float32Array(WAKE_COUNT * 3).fill(-50);
    this.wcA = new Float32Array(WAKE_COUNT * 3);
    this.waA = new Float32Array(WAKE_COUNT).fill(9);
    this.wi = 0;

    this.wakeGeo = new THREE.BufferGeometry();
    this.wakeGeo.setAttribute('position', new THREE.BufferAttribute(this.wpA, 3));
    this.wakeGeo.setAttribute('color', new THREE.BufferAttribute(this.wcA, 3));
    this.wake = new THREE.Points(
      this.wakeGeo,
      new THREE.PointsMaterial({
        size: 1.4,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    this.wake.frustumCulled = false;
    scene.add(this.wake);

    // Lake boats
    [
      ['motor', 121, 128, 1.5],
      ['wood', 121, 140, 1.7],
      ['pass', 123, 154, 1.4],
      ['fish', 136, 118, 0.8],
      ['speed', 138, 162, 2.2],
    ].forEach(([t, x, z, p]) => this.spawnBoat(t, x, z, p, false));

    // River boats
    [
      ['motor', -247, 196, 0],
      ['wood', -250, 214, 0.2],
      ['pass', -246, 236, 0],
    ].forEach(([t, x, z, p]) => this.spawnBoat(t, x, z, p, true));
  }

  spawnBoat(type, x, z, psi, riv) {
    const D = BOAT_TYPES[type];
    const g = new THREE.Group();
    g.userData.isVehicle = true;
    const hm = makeMat(D.c, { roughness: 0.4, metalness: 0.2 });
    const sm = makeMat(D.s);
    const dk = makeMat(0x14233a, { roughness: 0.1, metalness: 0.6 });
    let prop = null;

    g.add(
      makeMesh(new THREE.BoxGeometry(D.W, 0.55, D.L * 0.72), hm, 0, 0.1, -D.L * 0.1),
      makeMesh(new THREE.BoxGeometry(D.W + 0.04, 0.14, D.L * 0.72), sm, 0, 0.42, -D.L * 0.1, false)
    );

    const bow = makeMesh(new THREE.ConeGeometry(D.W * 0.5, D.L * 0.3, 8), hm, 0, 0.1, D.L * 0.26 + D.L * 0.12);
    bow.rotation.x = Math.PI / 2;
    bow.scale.set(1.15, 1, 0.45);
    g.add(bow);

    [
      [-0.45, 0.5],
      [0.45, 0.5],
      [-0.45, -0.9],
      [0.45, -0.9],
    ].forEach(([a, b], i) => {
      if (type === 'pass' || i < 2 + (type === 'wood' ? 2 : 0)) {
        g.add(
          makeMesh(new THREE.BoxGeometry(D.W * 0.35, 0.12, 0.5), makeMat(0x5a3d22), a * D.W * 0.9, 0.55, b * D.L * 0.25, false)
        );
      }
    });

    if (type !== 'wood') {
      g.add(makeMesh(new THREE.BoxGeometry(0.5, 0.7, 0.4), makeMat(0x222222), 0, 0.6, -D.L * 0.46));
      prop = makeMesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), makeMat(0x9a9a9a), 0, -0.2, -D.L * 0.5 - 0.2, false);
      g.add(prop);
    }

    if (type === 'motor' || type === 'speed') {
      const w = makeMesh(new THREE.BoxGeometry(D.W * 0.8, 0.55, 0.06), dk, 0, 0.95, D.L * 0.12, false);
      w.rotation.x = -0.5;
      g.add(w);
    }

    if (type === 'pass') {
      g.add(makeMesh(new THREE.BoxGeometry(D.W, 0.1, D.L * 0.55), sm, 0, 2.2, -D.L * 0.08));
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].forEach(([a, b]) => {
        g.add(
          makeMesh(
            new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6),
            makeMat(0x888888),
            a * D.W * 0.46,
            1.4,
            -D.L * 0.08 + b * D.L * 0.25,
            false
          )
        );
      });
      [
        [-0.8, -1],
        [0.8, -1],
        [0, 0.5],
      ].forEach(([a, b], idx) => {
        const pax = makeSeatedPassenger(
          PEDESTRIAN_COLORS[(idx + 1) % PEDESTRIAN_COLORS.length],
          0x333a4a,
          SKIN_TONES[idx % SKIN_TONES.length]
        );
        pax.position.set(a, 0.45, b * 1.5);
        g.add(pax);
      });
    }

    if (type === 'fish') {
      g.add(
        makeMesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), makeMat(0x5a3d22), 0, 1.6, D.L * 0.2, false),
        makeMesh(new THREE.BoxGeometry(2.2, 1.2, 0.04), makeMat(0x6a8a6a), 0, 1.4, D.L * 0.2 - 0.4, false)
      );
    }

    if (type === 'wood') {
      [-1, 1].forEach((a) => {
        const oar = makeMesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), makeMat(0x5a3d22), a * (D.W * 0.5 + 0.4), 0.9, -0.2, false);
        oar.rotation.z = a * 0.9;
        g.add(oar);
      });
    }

    g.position.set(x, 0.1, z);
    g.rotation.y = psi;
    this.scene.add(g);

    const boat = {
      g,
      type,
      x,
      z,
      psi,
      v: 0,
      D,
      y: 0.1,
      name: D.n,
      prop,
      riv,
      fuel: D.hasFuel ? 100 : null,
      eng: false,
      home: { x, z, psi },
    };
    this.boats.push(boat);
    return boat;
  }

  findNearest(x, z) {
    return this.boats.find((b) => Math.hypot(b.x - x, b.z - z) < 7) || null;
  }

  addWake(x, y, z) {
    this.wpA[this.wi * 3] = x;
    this.wpA[this.wi * 3 + 1] = y;
    this.wpA[this.wi * 3 + 2] = z;
    this.waA[this.wi] = 0;
    this.wi = (this.wi + 1) % WAKE_COUNT;
  }

  stepWake(dt) {
    for (let i = 0; i < WAKE_COUNT; i++) {
      this.waA[i] += dt;
      const a = Math.min(1, this.waA[i] / 2.5);
      this.wcA[i * 3] = 1 - a * 0.8;
      this.wcA[i * 3 + 1] = 1 - a * 0.55;
      this.wcA[i * 3 + 2] = 1 - a * 0.4;
      if (this.waA[i] > 2.5) this.wpA[i * 3 + 1] = -50;
    }
    this.wakeGeo.attributes.color.needsUpdate = true;
    this.wakeGeo.attributes.position.needsUpdate = true;
  }

  stepIdleBobbing(activeBoat) {
    const t = performance.now() / 1000;
    this.boats.forEach((b) => {
      if (b !== activeBoat) {
        b.g.position.y = 0.1 + 0.07 * Math.sin(t + b.x * 0.2);
      }
    });
  }

  stepSailing(b, dt, { keys, player, cameraSystem, audioSystem, toast }) {
    const D = b.D;
    const k = keys;
    const th = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
    const turn = (k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0);

    if (b.fuel !== null) {
      b.eng = b.fuel > 0;
      if (b.fuel > 0 && th !== 0) {
        b.fuel = Math.max(0, b.fuel - dt * 0.08);
      }
    } else {
      b.eng = true;
    }

    if (th > 0 && (b.fuel === null || b.fuel > 0)) {
      b.v += D.v * 0.25 * dt * (1 - Math.max(0, b.v) / D.v);
    } else if (th < 0 && (b.fuel === null || b.fuel > 0)) {
      b.v -= (b.v > 0 ? D.v * 0.5 : D.v * 0.15) * dt;
    }

    b.v -= b.v * 0.18 * dt;
    if (k.Space) b.v -= Math.sign(b.v) * Math.min(Math.abs(b.v), D.v * 0.6 * dt);
    if (!th) b.v -= Math.sign(b.v) * Math.min(Math.abs(b.v), 0.8 * dt);
    b.v = Math.max(-D.v * 0.3, Math.min(D.v, b.v));

    b.psi +=
      turn *
      (0.4 + 0.5 * Math.min(1, Math.abs(b.v) / 6)) *
      (b.v < -0.3 ? -1 : 1) *
      dt *
      (Math.abs(b.v) > 0.3 ? 1 : 0.25);
    b.x += Math.sin(b.psi) * b.v * dt;
    b.z += Math.cos(b.psi) * b.v * dt;

    if (b.riv) {
      const dxr = b.x - riverCenterX(b.z);
      const lim = riverHalfWidth(b.z) - 2;
      if (Math.abs(dxr) > lim) {
        b.x = riverCenterX(b.z) + Math.sign(dxr) * lim;
        b.v *= -0.25;
        if (Math.abs(b.v) > 1.5) toast('Riverbank!');
      }
      if (b.z < -95 || b.z > 335) {
        b.z = Math.max(-95, Math.min(335, b.z));
        b.v *= -0.25;
      }
      for (const bz of [44, 132]) {
        if (Math.abs(b.z - bz) < 7) {
          b.z = bz + Math.sign(b.z - bz || 1) * 7;
          b.v *= -0.25;
          toast('Low bridge: boats cannot pass');
        }
      }
    } else {
      const r = Math.hypot(b.x - LAKE_CENTER.x, b.z - LAKE_CENTER.z);
      if (r > 53) {
        b.x = LAKE_CENTER.x + ((b.x - LAKE_CENTER.x) / r) * 53;
        b.z = LAKE_CENTER.z + ((b.z - LAKE_CENTER.z) / r) * 53;
        if (Math.abs(b.v) > 4) toast('Riverbank!');
        b.v *= -0.25;
      }
    }

    this.boats.forEach((o) => {
      if (o === b) return;
      const dx = b.x - o.x;
      const dz = b.z - o.z;
      const d = Math.hypot(dx, dz);
      if (d < 4.5 && d > 0.01) {
        b.x += (dx / d) * (4.5 - d);
        b.z += (dz / d) * (4.5 - d);
        b.v *= 0.5;
      }
    });

    const t = performance.now() / 1000;
    b.y = 0.1 + 0.07 * Math.sin(t * 1.3 + b.x * 0.2) + 0.04 * Math.sin(t * 2.1 + b.z * 0.3);
    b.g.position.set(b.x, b.y, b.z);
    b.g.rotation.order = 'YXZ';
    b.g.rotation.set(
      -(Math.sin(t * 1.1) * 0.03 + (th > 0 ? (0.05 * b.v) / D.v : 0)),
      b.psi,
      -turn * Math.min(0.12, Math.abs(b.v) * 0.012) + Math.sin(t * 1.7) * 0.02
    );
    if (b.prop) b.prop.rotation.z += Math.abs(b.v) * 0.6 + (th ? 4 * dt * 10 : 0);

    player.x = b.x - Math.sin(b.psi) * D.L * 0.12;
    player.z = b.z - Math.cos(b.psi) * D.L * 0.12;
    player.y = b.y + 0.4;
    player.vy = 0;
    player.face = b.psi;

    const d = normalizeAngle(b.psi + Math.PI - cameraSystem.yaw);
    cameraSystem.yaw += d * Math.min(1, dt * 2.2);
    cameraSystem.pitch = 0.3;

    if (Math.abs(b.v) > 1.2) {
      const sx = b.x - Math.sin(b.psi) * D.L * 0.5;
      const sz = b.z - Math.cos(b.psi) * D.L * 0.5;
      this.addWake(sx + (this.rnd() - 0.5) * 0.8, 0.12, sz + (this.rnd() - 0.5) * 0.8);
      if (Math.abs(b.v) > 8) {
        this.addWake(b.x + Math.sin(b.psi) * D.L * 0.4, 0.35, b.z + Math.cos(b.psi) * D.L * 0.4);
      }
    }

    audioSystem.setCraftSound(true, 45 + Math.abs(b.v) * 5);
  }

  canExit(b) {
    if (b.riv) {
      const dxr = b.x - riverCenterX(b.z);
      return riverHalfWidth(b.z) - Math.abs(dxr) <= 6;
    }
    return Math.hypot(b.x - LAKE_CENTER.x, b.z - LAKE_CENTER.z) >= 41;
  }

  exitPosition(b) {
    if (b.riv) {
      const dxr = b.x - riverCenterX(b.z);
      return {
        x: riverCenterX(b.z) + Math.sign(dxr || 1) * (riverHalfWidth(b.z) + 3),
        z: b.z,
      };
    }
    const r = Math.hypot(b.x - LAKE_CENTER.x, b.z - LAKE_CENTER.z);
    const a = Math.atan2(b.z - LAKE_CENTER.z, b.x - LAKE_CENTER.x);
    return {
      x: LAKE_CENTER.x + Math.cos(a) * Math.max(r + 3, 58),
      z: LAKE_CENTER.z + Math.sin(a) * Math.max(r + 3, 58),
    };
  }

  resetAll() {
    this.boats.forEach((b) => {
      b.x = b.home.x;
      b.z = b.home.z;
      b.psi = b.home.psi;
      b.v = 0;
      b.eng = false;
      if (b.fuel !== null) b.fuel = 100;
      b.g.position.set(b.x, 0.1, b.z);
      b.g.rotation.set(0, b.psi, 0);
    });
  }
}
