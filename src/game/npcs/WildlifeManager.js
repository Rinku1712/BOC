import * as THREE from 'three';
import { createSeededRandom } from '@/utils/math';

const WL_MAT_CACHE = new Map();
const makeMat = (c, opts = {}) => {
  const k = `${c}|${opts.roughness ?? 0.85}`;
  if (WL_MAT_CACHE.has(k)) return WL_MAT_CACHE.get(k);
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
  WL_MAT_CACHE.set(k, m);
  return m;
};
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

export class WildlifeManager {
  constructor(scene) {
    this.scene = scene;
    this.rnd = createSeededRandom(123);
    this.birds = [];
    this.cows = [];
    this.birdDensity = 1;
    this.cullDist = 200;

    // Birds
    const bm = makeMat(0x222222);
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Group();
      b.userData.isWildlife = true;
      const w1 = makeMesh(new THREE.BoxGeometry(0.5, 0.04, 0.3), bm, -0.25, 0, 0, false);
      const w2 = makeMesh(new THREE.BoxGeometry(0.5, 0.04, 0.3), bm, 0.25, 0, 0, false);
      b.add(w1, w2);
      scene.add(b);
      this.birds.push({
        b,
        w1,
        w2,
        r: 30 + this.rnd() * 90,
        s: 0.15 + this.rnd() * 0.2,
        a: this.rnd() * 6,
        y: 22 + this.rnd() * 20,
        cx: (this.rnd() - 0.5) * 160,
        cz: (this.rnd() - 0.5) * 160,
      });
    }

    // High-altitude ambient airplane
    this.ambientPlane = new THREE.Group();
    this.ambientPlane.userData.isWildlife = true;
    this.ambientPlane.add(
      makeMesh(new THREE.BoxGeometry(2, 2, 16), makeMat(0xeeeeee), 0, 0, 0, false),
      makeMesh(new THREE.BoxGeometry(18, 0.3, 3), makeMat(0xdddddd), 0, 0, 0, false),
      makeMesh(new THREE.BoxGeometry(6, 0.3, 2), makeMat(0xdddddd), 0, 0.5, -7, false)
    );
    this.ambientPlane.position.set(0, 110, -60);
    this.ambientPlane.rotation.y = Math.PI / 2;
    scene.add(this.ambientPlane);

    // Village & regional cows (Panipat Old Village + Karnal & Sonipat rural outskirts, strictly distance-culled)
    const cowSpots = [
      [-195, 198],
      [-186, 206],
      [-177, 198],
      [-168, 206],
      [-235, -820],
      [-220, -830],
      [220, -815],
      [-240, 880],
      [215, 815],
    ];
    cowSpots.forEach(([hx, hz], i) => {
      const g = new THREE.Group();
      g.userData.isWildlife = true;
      const h = makeMesh(new THREE.BoxGeometry(0.5, 0.5, 0.6), makeMat(0xe0c8b0), 0, 1.3, 1.1);
      g.add(makeMesh(new THREE.BoxGeometry(0.9, 0.8, 1.8), makeMat(i % 2 ? 0xf2efe8 : 0x3a2a22), 0, 1, 0), h);
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].forEach(([a, b]) =>
        g.add(makeMesh(new THREE.BoxGeometry(0.18, 0.7, 0.18), makeMat(0x444444), a * 0.32, 0.35, b * 0.65))
      );
      g.position.set(hx, 0, hz);
      scene.add(g);
      this.cows.push({ g, h, hx, hz, tx: hx, tz: hz, w: this.rnd() * 5 });
    });

    // Authentic Indian street dogs across Panipat, Karnal & Sonipat streets
    this.dogs = [];
    const dogSpots = [
      [-26, -32, 0xc9965b],
      [62, -142, 0x7c5338],
      [350, -14, 0xd8c3a5],
      [-76, -948, 0xb8804a],
      [182, -1156, 0x5c4033],
      [-48, 928, 0xd6bfa3],
      [62, 822, 0x8d5b3c],
    ];
    const dogLegGeo = new THREE.BoxGeometry(0.1, 0.32, 0.1);
    const dogBodyGeo = new THREE.BoxGeometry(0.32, 0.32, 0.78);
    const dogHeadGeo = new THREE.BoxGeometry(0.24, 0.24, 0.28);
    dogSpots.forEach(([dx, dz, col]) => {
      const dg = new THREE.Group();
      dg.userData.isWildlife = true;
      const coatMat = makeMat(col);
      dg.add(
        makeMesh(dogBodyGeo, coatMat, 0, 0.42, 0, false),
        makeMesh(dogHeadGeo, coatMat, 0, 0.6, 0.42, false),
        makeMesh(new THREE.BoxGeometry(0.07, 0.07, 0.26), coatMat, 0, 0.62, -0.45, false)
      );
      [
        [-0.1, 0.26],
        [0.1, 0.26],
        [-0.1, -0.26],
        [0.1, -0.26],
      ].forEach(([lx, lz]) => {
        dg.add(makeMesh(dogLegGeo, coatMat, lx, 0.16, lz, false));
      });
      dg.position.set(dx, 0, dz);
      scene.add(dg);
      this.dogs.push({ g: dg, hx: dx, hz: dz, tx: dx, tz: dz, wait: this.rnd() * 4 });
    });
  }

  setQualityProfile({ density = 1, cullDist = 180 } = {}) {
    this.birdDensity = Math.max(0.25, Math.min(1, density));
    this.cullDist = Math.max(60, cullDist);
  }

  update(dt, playerX, playerZ) {
    const t = performance.now() / 1000;
    const cullSq = this.cullDist * this.cullDist;
    const birdCount = this.birds.length || 1;
    this.birds.forEach((o, i) => {
      if (i / birdCount > this.birdDensity) {
        o.b.visible = false;
        return;
      }
      o.a += o.s * dt;
      const bx = o.cx + Math.cos(o.a) * o.r;
      const bz = o.cz + Math.sin(o.a) * o.r;
      o.b.visible = (bx - playerX) ** 2 + (bz - playerZ) ** 2 <= cullSq;
      if (!o.b.visible) return;
      o.b.position.set(bx, o.y + Math.sin(t + o.r) * 2, bz);
      o.b.rotation.y = -o.a;
      const flap = Math.sin(t * 9 + o.r) * 0.6;
      o.w1.rotation.z = flap;
      o.w2.rotation.z = -flap;
    });

    this.ambientPlane.position.x = ((t * 16) % 700) - 350;

    this.cows.forEach((c) => {
      const p = c.g.position;
      const dSq = (p.x - playerX) ** 2 + (p.z - playerZ) ** 2;
      c.g.visible = dSq <= cullSq;
      if (!c.g.visible) return;
      const dP = Math.sqrt(dSq);
      const run = dP < 9;
      c.w -= dt;
      if (run) {
        c.tx = p.x + (p.x - playerX);
        c.tz = p.z + (p.z - playerZ);
      } else if (c.w < 0) {
        c.w = 3 + this.rnd() * 6;
        c.tx = c.hx + (this.rnd() - 0.5) * 14;
        c.tz = c.hz + (this.rnd() - 0.5) * 14;
      }
      const dx = c.tx - p.x;
      const dz = c.tz - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.5) {
        const sp = (run ? 4 : 0.8) * dt;
        p.x += (dx / d) * sp;
        p.z += (dz / d) * sp;
        c.g.rotation.y = Math.atan2(dx, dz);
      }
      c.h.rotation.x = d < 0.5 && !run ? 0.9 : 0;
    });

    for (let di = 0; di < this.dogs.length; di++) {
      const dObj = this.dogs[di];
      const p = dObj.g.position;
      const dSq = (p.x - playerX) ** 2 + (p.z - playerZ) ** 2;
      dObj.g.visible = dSq <= cullSq;
      if (!dObj.g.visible) continue;
      dObj.wait -= dt;
      if (Math.sqrt(dSq) < 5) {
        dObj.tx = p.x + (p.x - playerX) * 0.9;
        dObj.tz = p.z + (p.z - playerZ) * 0.9;
      } else if (dObj.wait <= 0) {
        dObj.wait = 2.5 + this.rnd() * 5;
        dObj.tx = dObj.hx + (this.rnd() - 0.5) * 12;
        dObj.tz = dObj.hz + (this.rnd() - 0.5) * 12;
      }
      const dx = dObj.tx - p.x;
      const dz = dObj.tz - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.4) {
        const sp = (Math.sqrt(dSq) < 5 ? 3.2 : 1.1) * dt;
        p.x += (dx / dist) * sp;
        p.z += (dz / dist) * sp;
        dObj.g.rotation.y = Math.atan2(dx, dz);
      }
    }
  }
}
