import * as THREE from 'three';
import {
  ALL_RAILWAY_CROSSINGS,
  ALL_RAILWAY_STATIONS,
  RAIL_LOOP,
  RAILWAY_CROSSINGS,
  RAILWAY_STATIONS,
  REGIONAL_RAIL_LOOP,
  REGIONAL_RAIL_STATIONS,
} from '@/constants/gameConstants';
import { createCanvasTexture, createPBRTextures, createSignTexture } from '@/utils/proceduralTextures';

const RN_MAT_CACHE = new Map();
const RN_GEO_CACHE = new Map();
const getRnGeo = (key, factory) => {
  let g = RN_GEO_CACHE.get(key);
  if (!g) {
    g = factory();
    RN_GEO_CACHE.set(key, g);
  }
  return g;
};
const makeMat = (c, opts = {}) => {
  if (!opts.map && opts.emissive === undefined && !opts.transparent) {
    const k = `${c}|${opts.roughness ?? 0.8}|${opts.metalness ?? 0}|${opts.bumpMap ? `b${opts.bumpScale ?? 0}` : ''}`;
    if (RN_MAT_CACHE.has(k)) return RN_MAT_CACHE.get(k);
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...opts });
    RN_MAT_CACHE.set(k, m);
    return m;
  }
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...opts });
};
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

/**
 * Builds an exact closed rounded-rectangle loop path for trackIndex:
 *   0 = Inner track (R = 36), Clockwise
 *   1 = Outer track (R = 44), Counter-Clockwise
 */
export function createLoopTrackSpec(
  trackIndex,
  loopCfg = RAIL_LOOP,
  stationList = RAILWAY_STATIONS,
  isRegional = false
) {
  const localIndex = isRegional ? trackIndex % 2 : trackIndex;
  const off = localIndex * loopCfg.trackOffset;
  const r = loopCfg.innerRadius + off;

  const wx = loopCfg.westX - off;
  const ex = loopCfg.eastX + off;
  const nz = loopCfg.northZ - off;
  const sz = loopCfg.southZ + off;

  // Inner corner centers remain identical so inner & outer tracks stay concentric
  const cNW = { x: loopCfg.westX + loopCfg.innerRadius, z: loopCfg.northZ + loopCfg.innerRadius };
  const cNE = { x: loopCfg.eastX - loopCfg.innerRadius, z: loopCfg.northZ + loopCfg.innerRadius };
  const cSE = { x: loopCfg.eastX - loopCfg.innerRadius, z: loopCfg.southZ - loopCfg.innerRadius };
  const cSW = { x: loopCfg.westX + loopCfg.innerRadius, z: loopCfg.southZ - loopCfg.innerRadius };

  const northLen = cNE.x - cNW.x;
  const eastLen = cSE.z - cNE.z;
  const southLen = cSE.x - cSW.x;
  const westLen = cSW.z - cNW.z;
  const arcLen = (Math.PI / 2) * r;

  // Clockwise segments starting from NW corner top (cNW.x, nz)
  const segments = [
    { type: 'line', x0: cNW.x, z0: nz, x1: cNE.x, z1: nz, len: northLen },
    { type: 'arc', cx: cNE.x, cz: cNE.z, r, a0: -Math.PI / 2, a1: 0, len: arcLen },
    { type: 'line', x0: ex, z0: cNE.z, x1: ex, z1: cSE.z, len: eastLen },
    { type: 'arc', cx: cSE.x, cz: cSE.z, r, a0: 0, a1: Math.PI / 2, len: arcLen },
    { type: 'line', x0: cSE.x, z0: sz, x1: cSW.x, z1: sz, len: southLen },
    { type: 'arc', cx: cSW.x, cz: cSW.z, r, a0: Math.PI / 2, a1: Math.PI, len: arcLen },
    { type: 'line', x0: wx, z0: cSW.z, x1: wx, z1: cNW.z, len: westLen },
    { type: 'arc', cx: cNW.x, cz: cNW.z, r, a0: Math.PI, a1: Math.PI * 1.5, len: arcLen },
  ];

  let totalLength = 0;
  segments.forEach((s) => {
    s.startDist = totalLength;
    totalLength += s.len;
  });

  const sampleClockwise = (distInput) => {
    const d = ((distInput % totalLength) + totalLength) % totalLength;
    let seg = segments[0];
    for (let i = 0; i < segments.length; i++) {
      if (d >= segments[i].startDist) seg = segments[i];
    }
    const t = (d - seg.startDist) / seg.len;
    if (seg.type === 'line') {
      const x = seg.x0 + (seg.x1 - seg.x0) * t;
      const z = seg.z0 + (seg.z1 - seg.z0) * t;
      const dx = seg.x1 - seg.x0;
      const dz = seg.z1 - seg.z0;
      return { x, z, heading: Math.atan2(dx, dz), cwDist: d };
    }
    const ang = seg.a0 + (seg.a1 - seg.a0) * t;
    const x = seg.cx + Math.cos(ang) * seg.r;
    const z = seg.cz + Math.sin(ang) * seg.r;
    // Tangent along increasing angle
    const tx = -Math.sin(ang);
    const tz = Math.cos(ang);
    return { x, z, heading: Math.atan2(tx, tz), cwDist: d };
  };

  // Find clockwise distance along track for each station
  const stationStops = stationList.map((st) => {
    let bestD = 0;
    let bestDist = Infinity;
    const step = isRegional ? 6 : 2;
    for (let d = 0; d < totalLength; d += step) {
      const p = sampleClockwise(d);
      const dist = Math.hypot(p.x - st.x, p.z - st.z);
      if (dist < bestDist) {
        bestDist = dist;
        bestD = d;
      }
    }
    // Refine within +-step
    for (let d = bestD - step; d <= bestD + step; d += 0.25) {
      const p = sampleClockwise(d);
      const dist = Math.hypot(p.x - st.x, p.z - st.z);
      if (dist < bestDist) {
        bestDist = dist;
        bestD = d;
      }
    }
    return { id: st.id, name: st.name, cwDist: ((bestD % totalLength) + totalLength) % totalLength };
  });

  return {
    trackIndex,
    isRegional,
    totalLength,
    segments,
    sampleClockwise,
    stationStops,
    bounds: { wx, ex, nz, sz, r },
  };
}

export function createRegionalTrackSpec(subIndex = 0) {
  const westStop = RAILWAY_STATIONS.find((s) => s.id === 'west');
  const regStations = westStop ? [...REGIONAL_RAIL_STATIONS, westStop] : REGIONAL_RAIL_STATIONS;
  return createLoopTrackSpec(2 + subIndex, REGIONAL_RAIL_LOOP, regStations, true);
}

export function buildRibbonAlongLoop(spec, halfWidth, y, mat, step = 4) {
  const count = Math.ceil(spec.totalLength / step);
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= count; i++) {
    const d = (i / count) * spec.totalLength;
    const p = spec.sampleClockwise(d);
    const nx = Math.cos(p.heading);
    const nz = -Math.sin(p.heading);
    pos.push(p.x - nx * halfWidth, y, p.z - nz * halfWidth);
    pos.push(p.x + nx * halfWidth, y, p.z + nz * halfWidth);
    uv.push(0, i * 0.4, 1, i * 0.4);
    if (i < count) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

export class RailwayNetwork {
  constructor(scene, collisionSystem, npcManager) {
    this.scene = scene;
    this.collisionSystem = collisionSystem;
    this.npcManager = npcManager;
    this.pbr = createPBRTextures();

    this.tracks = [
      createLoopTrackSpec(0),
      createLoopTrackSpec(1),
      createRegionalTrackSpec(0),
      createRegionalTrackSpec(1),
    ];
    this.signals = [[], [], [], []];
    this.crossings = [];
    this.stationPassengers = {};

    this.tracks.forEach((spec) => this.buildTrackGeometry(spec));
    this.buildSwitchesAndElectrification();
    this.buildSignals();
    this.buildCrossings();
    this.buildTrackGuardColliders();
    this.buildStations();
  }

  buildSwitchesAndElectrification() {
    // 1. Visible Turnout Switch Assemblies where Panipat Loop branches into Karnal & Sonipat Mainlines
    const railMat = makeMat(0xb8c2cc, { metalness: 0.85, roughness: 0.25 });
    const leverMat = makeMat(0xeab308, { roughness: 0.5 });
    [
      { x: -154, z: -182, dir: -1 },
      { x: -154, z: 312, dir: 1 },
    ].forEach((sw) => {
      const turnout = new THREE.Group();
      const bladeL = makeMesh(new THREE.BoxGeometry(0.14, 0.16, 10), railMat, -0.78, 0.23, sw.z + sw.dir * 4, false);
      bladeL.rotation.y = sw.dir * 0.08;
      const bladeR = makeMesh(new THREE.BoxGeometry(0.14, 0.16, 10), railMat, 0.78, 0.23, sw.z + sw.dir * 4, false);
      bladeR.rotation.y = sw.dir * 0.08;
      turnout.add(
        bladeL,
        bladeR,
        makeMesh(new THREE.BoxGeometry(3.2, 0.14, 1.4), makeMat(0x272a30), sw.x, 0.16, sw.z, false),
        makeMesh(new THREE.BoxGeometry(0.28, 0.95, 0.28), leverMat, sw.x - 2.6, 0.48, sw.z, false)
      );
      bladeL.position.x = sw.x - 0.72;
      bladeR.position.x = sw.x + 0.72;
      this.scene.add(turnout);
    });

    // 2. Batched Instanced Overhead Electrification (OHE) Masts, Cantilever Arms & Catenary Wires
    const oheSamples = [];
    this.tracks.forEach((spec, ti) => {
      if (ti === 1 || ti === 3) return; // Mount shared double-track portals along inner corridor centerlines
      const step = spec.isRegional ? 68 : 48;
      for (let d = 0; d < spec.totalLength; d += step) {
        const p = spec.sampleClockwise(d);
        if (spec.isRegional && p.x < -130 && p.z > -200 && p.z < 330) continue;
        oheSamples.push({ ...p, isRegional: !!spec.isRegional });
      }
    });
    if (oheSamples.length > 0) {
      const mastMat = makeMat(0x64748b, { metalness: 0.65, roughness: 0.45 });
      const wireMat = makeMat(0x334155, { metalness: 0.8, roughness: 0.35 });
      const masts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 6.4, 0.22), mastMat, oheSamples.length);
      const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.14, 0.14), mastMat, oheSamples.length);
      const wires = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 50), wireMat, oheSamples.length);
      const dm = new THREE.Object3D();
      oheSamples.forEach((p, idx) => {
        const nx = Math.cos(p.heading);
        const nz = -Math.sin(p.heading);
        const mx = p.x - nx * 2.5;
        const mz = p.z - nz * 2.5;
        dm.position.set(mx, 3.2, mz);
        dm.rotation.set(0, p.heading, 0);
        dm.scale.set(1, 1, 1);
        dm.updateMatrix();
        masts.setMatrixAt(idx, dm.matrix);

        dm.position.set(p.x - nx * 0.9, 5.8, p.z - nz * 0.9);
        dm.updateMatrix();
        arms.setMatrixAt(idx, dm.matrix);

        dm.position.set(p.x, 5.65, p.z);
        dm.scale.set(1, 1, p.isRegional ? 1.38 : 0.98);
        dm.updateMatrix();
        wires.setMatrixAt(idx, dm.matrix);
      });
      this.scene.add(masts, arms, wires);
    }
  }

  buildTrackGuardColliders() {
    // Prevent cars/bikes/buses/trucks from driving off-road over raw railway tracks outside crossings
    [1, 3].forEach((ti) => {
      const outerSpec = this.tracks[ti];
      const sampleStep = outerSpec.isRegional ? 14 : 10;
      for (let d = 0; d < outerSpec.totalLength; d += sampleStep) {
        const p = outerSpec.sampleClockwise(d);
        if (outerSpec.isRegional && p.x < -130 && p.z > -195 && p.z < 325) continue;
        const nearCrossing = ALL_RAILWAY_CROSSINGS.some(
          (cr) => Math.hypot(p.x - cr.x, p.z - cr.z) < 13.5
        );
        if (nearCrossing) continue;
        const nearStation = ALL_RAILWAY_STATIONS.some((st) => {
          const dx = Math.abs(p.x - st.x);
          const dz = Math.abs(p.z - st.z);
          return st.orientation === 'horizontal' ? dx < 31 && dz < 16 : dz < 31 && dx < 16;
        });
        if (nearStation) continue;
        const nx = Math.cos(p.heading);
        const nz = -Math.sin(p.heading);
        this.collisionSystem.addBox(p.x - nx * 4, p.z - nz * 4, 12, 12, 3.5, {
          vehicleOnly: true,
          railTrackGuard: true,
        });
      }
    });
  }

  buildTrackGeometry(spec) {
    const isReg = !!spec.isRegional;
    // Ballast foundation (regional sits 2mm beneath overlapping west tangent segment to prevent Z-fighting)
    const ballastMat = new THREE.MeshStandardMaterial({
      map: this.pbr.ballastMap,
      roughness: 0.95,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.scene.add(buildRibbonAlongLoop(spec, 2.3, isReg ? 0.046 : 0.05, ballastMat, isReg ? 12 : 4));

    // Left & Right Steel Rails
    const railMat = makeMat(0x9aa3ae, { metalness: 0.8, roughness: 0.3 });
    [-0.78, 0.78].forEach((offset) => {
      const count = Math.ceil(spec.totalLength / (isReg ? 12 : 4));
      const pos = [];
      const idx = [];
      for (let i = 0; i <= count; i++) {
        const d = (i / count) * spec.totalLength;
        const p = spec.sampleClockwise(d);
        const nx = Math.cos(p.heading);
        const nz = -Math.sin(p.heading);
        const cx = p.x + nx * offset;
        const cz = p.z + nz * offset;
        const yRail = isReg && cx < -130 && cz > -182 && cz < 312 ? 0.214 : 0.22;
        pos.push(cx - nx * 0.07, yRail, cz - nz * 0.07);
        pos.push(cx + nx * 0.07, yRail, cz + nz * 0.07);
        if (i < count) {
          const k = i * 2;
          idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      this.scene.add(new THREE.Mesh(g, railMat));
    });

    // Instanced Sleepers (skipping Panipat west overlapping stretch on regional loop)
    const sleeperStep = isReg ? 2.2 : 1.1;
    const rawCount = Math.floor(spec.totalLength / sleeperStep);
    const sleepers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.4, 0.1, isReg ? 0.45 : 0.34),
      makeMat(0x4a3b2c, { roughness: 0.9 }),
      rawCount
    );
    const dm = new THREE.Object3D();
    let sc = 0;
    for (let i = 0; i < rawCount; i++) {
      const p = spec.sampleClockwise(i * sleeperStep);
      if (isReg && p.x < -130 && p.z > -182 && p.z < 312) continue;
      dm.position.set(p.x, 0.13, p.z);
      dm.rotation.set(0, p.heading, 0);
      dm.scale.setScalar(1);
      dm.updateMatrix();
      sleepers.setMatrixAt(sc++, dm.matrix);
    }
    sleepers.count = sc;
    this.scene.add(sleepers);
  }

  buildSignals() {
    const poleGeo = getRnGeo('sig_pole', () => new THREE.CylinderGeometry(0.1, 0.12, 4.6, 6));
    const boxGeo = getRnGeo('sig_box', () => new THREE.BoxGeometry(0.45, 1.35, 0.36));
    const bulbGeo = getRnGeo('sig_bulb', () => new THREE.SphereGeometry(0.14, 7, 5));
    const poleMat = makeMat(0x2a2f38);
    const boxMat = makeMat(0x111419);

    this.tracks.forEach((spec, ti) => {
      const BLOCKS = spec.isRegional ? 16 : 8;
      const blockLen = spec.totalLength / BLOCKS;
      for (let b = 0; b < BLOCKS; b++) {
        const d = b * blockLen;
        const p = spec.sampleClockwise(d);
        const nx = Math.cos(p.heading);
        const nz = -Math.sin(p.heading);
        const localTi = ti % 2;
        const sx = p.x + nx * (localTi === 0 ? -2.6 : 2.6);
        const sz = p.z + nz * (localTi === 0 ? -2.6 : 2.6);

        this.scene.add(
          makeMesh(poleGeo, poleMat, sx, 2.3, sz, false),
          makeMesh(boxGeo, boxMat, sx, 4.8, sz, false)
        );

        const lights = [0xff2a2a, 0xffc02a, 0x2aff5a].map((col) =>
          makeMat(col, { emissive: col, emissiveIntensity: 0 })
        );
        lights.forEach((mat, i) => {
          const bulb = makeMesh(bulbGeo, mat, sx, 5.2 - i * 0.4, sz, false);
          bulb.userData.dynamic = true;
          this.scene.add(bulb);
        });
        this.signals[ti].push({ blockIndex: b, lights, d });
      }
    });
  }

  addCrossingGate(x, z, rotY, flip, axis) {
    const g = new THREE.Group();
    g.userData.dynamic = true;
    const arm = new THREE.Group();
    const lm = makeMat(0x550000, { emissive: 0xff0000, emissiveIntensity: 0 });
    const barGeo = getRnGeo('gate_bar', () => new THREE.BoxGeometry(0.14, 0.14, 9.2));
    const stripeGeo = getRnGeo('gate_stripe', () => new THREE.BoxGeometry(0.16, 0.16, 0.85));
    const postGeo = getRnGeo('gate_post', () => new THREE.CylinderGeometry(0.18, 0.18, 2.7, 6));
    const lampGeo = getRnGeo('gate_lamp', () => new THREE.SphereGeometry(0.24, 7, 5));

    arm.add(makeMesh(barGeo, makeMat(0xf0f0f0), 0, 0, 4.6, false));
    for (let i = 0; i < 6; i++) {
      arm.add(makeMesh(stripeGeo, makeMat(0xc0392b), 0, 0, 0.8 + i * 1.5, false));
    }
    arm.rotation.x = -1.4;
    g.add(arm);
    g.position.set(x, 1, z);
    g.rotation.y = rotY + (flip ? Math.PI : 0);

    const lampMesh = makeMesh(lampGeo, lm, x, 2.85, z, false);
    lampMesh.userData.dynamic = true;
    this.scene.add(
      g,
      makeMesh(postGeo, makeMat(0x3a3f48), x, 1.35, z, false),
      lampMesh
    );

    const colBounds =
      axis === 'ns'
        ? { x0: x - 0.9, x1: x + 0.9, z0: flip ? z - 11.2 : z, z1: flip ? z : z + 11.2 }
        : { x0: flip ? x - 11.2 : x, x1: flip ? x : x + 11.2, z0: z - 0.9, z1: z + 0.9 };

    const col = this.collisionSystem.addCollider({
      ...colBounds,
      h: -1,
    });
    return { arm, lm, col };
  }

  buildCrossings() {
    ALL_RAILWAY_CROSSINGS.forEach((cr) => {
      const gates = [];
      if (cr.axis === 'ns') {
        // Road runs E-W across N-S tracks
        gates.push(this.addCrossingGate(cr.x - 10, cr.z + 5.2, 0, true, 'ns'));
        gates.push(this.addCrossingGate(cr.x + 10, cr.z - 5.2, 0, false, 'ns'));
      } else {
        // Road runs N-S across E-W tracks
        gates.push(this.addCrossingGate(cr.x - 5.2, cr.z - 10, Math.PI / 2, false, 'ew'));
        gates.push(this.addCrossingGate(cr.x + 5.2, cr.z + 10, Math.PI / 2, true, 'ew'));
      }
      this.crossings.push({ ...cr, gates, closed: false, blinkTimer: 0 });
    });
  }

  addSignBoard(txt, x, y, z, ry, w, h, bg, fg) {
    const tex = createSignTexture(txt, 512, Math.round((512 * h) / w), bg, fg, Math.round(((512 * h) / w) * 0.52));
    const m = makeMesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
      x,
      y,
      z,
      false
    );
    m.rotation.y = ry;
    this.scene.add(m);
    return m;
  }

  buildStations() {
    ALL_RAILWAY_STATIONS.forEach((st) => {
      this.buildSingleStation(st);
    });
  }

  /**
   * Analytic O(1) closest-point projection across all inner & regional railway track loops.
   * Used for drivable rail ballast physics on cars/bikes and approach warnings.
   */
  getNearestTrackPoint(x, z, maxDist = 2.6) {
    let best = null;
    let bestDistSq = maxDist * maxDist;
    for (let ti = 0; ti < this.tracks.length; ti++) {
      const spec = this.tracks[ti];
      const segs = spec.segments;
      for (let si = 0; si < segs.length; si++) {
        const seg = segs[si];
        let px = 0;
        let pz = 0;
        let heading = 0;
        let cwDist = 0;
        if (seg.type === 'line') {
          const dx = seg.x1 - seg.x0;
          const dz = seg.z1 - seg.z0;
          const lenSq = seg.len * seg.len || 1;
          const t = Math.max(0, Math.min(1, ((x - seg.x0) * dx + (z - seg.z0) * dz) / lenSq));
          px = seg.x0 + dx * t;
          pz = seg.z0 + dz * t;
          heading = Math.atan2(dx, dz);
          cwDist = seg.startDist + t * seg.len;
        } else {
          let ang = Math.atan2(z - seg.cz, x - seg.cx);
          // Map angle continuously into [seg.a0, seg.a1]
          while (ang < seg.a0 - Math.PI) ang += Math.PI * 2;
          while (ang > seg.a1 + Math.PI) ang -= Math.PI * 2;
          const clampedAng = Math.max(seg.a0, Math.min(seg.a1, ang));
          px = seg.cx + Math.cos(clampedAng) * seg.r;
          pz = seg.cz + Math.sin(clampedAng) * seg.r;
          const t = (clampedAng - seg.a0) / (seg.a1 - seg.a0 || 1);
          heading = Math.atan2(-Math.sin(clampedAng), Math.cos(clampedAng));
          cwDist = seg.startDist + t * seg.len;
        }
        const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          best = {
            trackIndex: ti,
            dist: Math.sqrt(dSq),
            x: px,
            z: pz,
            heading,
            cwDist,
            track: spec,
          };
        }
      }
    }
    return best;
  }

  buildSingleStation(st) {
    const group = new THREE.Group();
    const isH = st.orientation === 'horizontal';
    group.position.set(st.x, 0, st.z);
    if (!isH) {
      group.rotation.y = st.id === 'west' ? Math.PI / 2 : -Math.PI / 2;
    } else if (st.id === 'south' || st.id === 'sonipat') {
      group.rotation.y = Math.PI;
    }

    // In local station coordinates:
    //   Tracks run along local X axis at local Z = -4 (outer/city-far) and Z = +4 (inner/city-near)
    //   Wait: let's keep building at local Z = -21 (away from city) so platforms sit at Z = -9, 0, +9!
    //   Let's verify rotations:
    //   - North (0, -186): rotY = 0 -> local -Z is world -Z (z = -207)! Building at z=-207!
    //   - South (0, 316): rotY = PI -> local -Z is world +Z (z = 337)! Building at z=337!
    //   - East (260, -22): rotY = -PI/2 -> local (0, 0, -21) maps to world (+21, 0, 0) -> x = 281!
    //   - West (-154, -70): rotY = +PI/2 -> local (0, 0, -21) maps to world (-21, 0, 0) -> x = -175!
    //   That means ONE clean local coordinate system places all 4 stations accurately on their outer forecourts!

    const platLen = 58;
    const platMat = makeMat(0xaba598, { roughness: 0.9 });
    const edgeMat = makeMat(0xe8c32a, { roughness: 0.7 });
    const roofMat = makeMat(st.accentColor, { roughness: 0.5, metalness: 0.25 });
    const steelMat = makeMat(0x3a404a, { metalness: 0.6, roughness: 0.4 });
    const wallMat = makeMat(st.id === 'west' ? 0xd9a86c : st.id === 'east' ? 0xb55a4a : 0xe4e0d6, {
      bumpMap: this.pbr.facadeBump,
      bumpScale: 0.05,
    });

    // 3 Platforms (Z = -9.5, 0, +9.5)
    const pillarGeo = getRnGeo('st_pillar', () => new THREE.CylinderGeometry(0.14, 0.16, 3.7, 7));
    const benchGeo = getRnGeo('st_bench', () => new THREE.BoxGeometry(2.4, 0.45, 0.65));
    const pfBoardGeo = getRnGeo('st_pfboard', () => new THREE.PlaneGeometry(1.6, 0.8));
    [-9.5, 0, 9.5].forEach((pz, pIdx) => {
      const pw = pIdx === 1 ? 4.4 : 5.2;
      group.add(
        makeMesh(getRnGeo(`st_plat_${pw}`, () => new THREE.BoxGeometry(platLen, 1.0, pw)), platMat, 0, 0.5, pz),
        makeMesh(getRnGeo(`st_edge`, () => new THREE.BoxGeometry(platLen, 0.06, 0.28)), edgeMat, 0, 1.02, pz + (pz > 0 ? -pw / 2 + 0.2 : pw / 2 - 0.2), false)
      );
      // Platform canopy roof & pillars
      group.add(makeMesh(getRnGeo(`st_canopy_${pw}`, () => new THREE.BoxGeometry(platLen - 8, 0.22, pw - 0.4)), roofMat, 0, 4.7, pz));
      for (let x = -20; x <= 20; x += 10) {
        group.add(makeMesh(pillarGeo, steelMat, x, 2.85, pz, false));
      }
      // Benches
      [-14, -4, 6, 16].forEach((bx) => {
        group.add(makeMesh(benchGeo, makeMat(0x5a3d22), bx, 1.25, pz + (pIdx === 0 ? -1 : 0.4), false));
      });
      // Platform Number Board
      const pfTex = createSignTexture(`PF ${pIdx + 1}`, 128, 64, '#f5c400', '#111', 36);
      const pfBoard = makeMesh(pfBoardGeo, new THREE.MeshBasicMaterial({ map: pfTex, side: THREE.DoubleSide }), -18, 3.6, pz, false);
      group.add(pfBoard);
      const pfBoard2 = pfBoard.clone();
      pfBoard2.position.x = 18;
      group.add(pfBoard2);
    });

    // Foot Overbridge (FOB) spanning across all 3 platforms & both tracks
    group.add(
      makeMesh(getRnGeo('fob_deck', () => new THREE.BoxGeometry(3.4, 0.35, 25)), steelMat, 12, 6.2, 0),
      makeMesh(getRnGeo('fob_rail', () => new THREE.BoxGeometry(3.4, 1.1, 0.15)), makeMat(0x2a3442), 12, 6.8, -12.4, false),
      makeMesh(getRnGeo('fob_rail', () => new THREE.BoxGeometry(3.4, 1.1, 0.15)), makeMat(0x2a3442), 12, 6.8, 12.4, false)
    );
    // FOB support columns & stairs on outer & city platforms
    const fobColGeo = getRnGeo('fob_col', () => new THREE.BoxGeometry(0.45, 5.2, 0.45));
    const fobStairGeo = getRnGeo('fob_stair', () => new THREE.BoxGeometry(5.5, 0.3, 1.8));
    [-9.5, 0, 9.5].forEach((pz) => {
      group.add(
        makeMesh(fobColGeo, steelMat, 10.5, 3.6, pz),
        makeMesh(fobColGeo, steelMat, 13.5, 3.6, pz)
      );
      const stair = makeMesh(fobStairGeo, makeMat(0x888b92), 15.5, 3.5, pz);
      stair.rotation.z = -0.68;
      group.add(stair);
    });

    // Distinct Main Station Building (at local Z = -20.5)
    const porticoColGeo = getRnGeo('st_portico_col', () => new THREE.CylinderGeometry(0.3, 0.35, 4.4, 8));
    const tvmGeo = getRnGeo('st_tvm', () => new THREE.BoxGeometry(0.9, 1.9, 0.7));
    group.add(
      makeMesh(getRnGeo('st_main', () => new THREE.BoxGeometry(36, 6.8, 11)), wallMat, 0, 3.4, -20.5),
      makeMesh(getRnGeo('st_main_roof', () => new THREE.BoxGeometry(37.4, 0.5, 12.4)), roofMat, 0, 7.0, -20.5),
      // Entrance portico
      makeMesh(getRnGeo('st_portico', () => new THREE.BoxGeometry(12, 0.4, 5)), roofMat, 0, 4.4, -27),
      makeMesh(porticoColGeo, makeMat(0xf0ece0), -5, 2.2, -29),
      makeMesh(porticoColGeo, makeMat(0xf0ece0), 5, 2.2, -29),
      // Glass entrance doors & ticket windows
      makeMesh(getRnGeo('st_doors', () => new THREE.BoxGeometry(6.5, 3.2, 0.25)), makeMat(0x1b344d, { roughness: 0.1, metalness: 0.7 }), 0, 1.7, -26.05, false),
      // Ticket Counter Booth inside portico
      makeMesh(getRnGeo('st_booth', () => new THREE.BoxGeometry(5.5, 2.2, 1.4)), makeMat(0x2d4a6a), -10, 1.1, -14.2),
      // Ticket Vending Machines
      makeMesh(tvmGeo, makeMat(0x1f6feb, { emissive: 0x103a7a, emissiveIntensity: 0.6 }), -5, 1.45, -14.2),
      makeMesh(tvmGeo, makeMat(0x1f6feb, { emissive: 0x103a7a, emissiveIntensity: 0.6 }), -3.6, 1.45, -14.2)
    );

    // Architectural Accent per station
    if (st.id === 'west') {
      // Heritage sandstone dome
      group.add(
        makeMesh(new THREE.CylinderGeometry(3.2, 3.4, 2.2, 16), makeMat(0xd9a86c), 0, 8.2, -20.5),
        makeMesh(new THREE.SphereGeometry(3.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), makeMat(0xb84a2a), 0, 9.2, -20.5)
      );
    } else if (st.id === 'north') {
      // Modern clock tower
      group.add(
        makeMesh(new THREE.BoxGeometry(4.5, 6, 4.5), wallMat, 0, 9.8, -20.5),
        makeMesh(new THREE.CylinderGeometry(1.1, 1.1, 0.2, 16), makeMat(0xfff6d8, { emissive: 0xffd070, emissiveIntensity: 0.9 }), 0, 10.6, -22.8, false)
      );
    } else if (st.id === 'east') {
      // Curved steel arch roof
      const arch = makeMesh(new THREE.CylinderGeometry(7, 7, 22, 16, 1, false, 0, Math.PI), roofMat, 0, 7, -20.5);
      arch.rotation.z = Math.PI / 2;
      group.add(arch);
    } else if (st.id === 'karnal') {
      // Karnal Junction Heritage Emerald Dome + Twin Flag Cupolas
      group.add(
        makeMesh(new THREE.CylinderGeometry(3.6, 4.0, 2.6, 14), makeMat(0xf5efe2), 0, 8.5, -20.5),
        makeMesh(new THREE.SphereGeometry(3.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), makeMat(0x0f766e), 0, 9.8, -20.5),
        makeMesh(new THREE.BoxGeometry(3.4, 3.6, 3.4), makeMat(0x0f766e), -13, 8.8, -20.5),
        makeMesh(new THREE.BoxGeometry(3.4, 3.6, 3.4), makeMat(0x0f766e), 13, 8.8, -20.5)
      );
    } else if (st.id === 'sonipat') {
      // Sonipat Junction Industrial Red-Brick Arch + Sky Atrium
      group.add(
        makeMesh(new THREE.BoxGeometry(16, 3.8, 8.5), makeMat(0x9a3412), 0, 8.8, -20.5),
        makeMesh(new THREE.BoxGeometry(12, 2.2, 8.9), makeMat(0x1f3a52, { roughness: 0.12, metalness: 0.78 }), 0, 9.1, -20.5),
        makeMesh(new THREE.BoxGeometry(38.2, 0.7, 13), makeMat(0xd97706), 0, 7.1, -20.5)
      );
    } else {
      // South glass atrium
      group.add(
        makeMesh(new THREE.BoxGeometry(14, 3.2, 8), makeMat(0x204060, { roughness: 0.1, metalness: 0.8 }), 0, 8.4, -20.5)
      );
    }

    // Station Name Boards (Forecourt + Platform side)
    const signTex = createSignTexture(`${st.hindiName} · ${st.name.toUpperCase()}`, 768, 128, st.accentColor, '#ffffff', 38);
    const nameSignGeo = getRnGeo('st_name_sign', () => new THREE.PlaneGeometry(14, 2.2));
    const nameSignMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
    const frontSign = makeMesh(nameSignGeo, nameSignMat, 0, 5.8, -26.2, false);
    frontSign.rotation.y = Math.PI;
    const platSign = makeMesh(nameSignGeo, nameSignMat, 0, 5.8, -14.8, false);
    group.add(frontSign, platSign);

    // Parking Lot + Taxi/Auto Stand + Bus Stop bay in forecourt (local Z = -33)
    const parkMat = makeMat(0x282c34, { roughness: 0.92 });
    const parkPad = makeMesh(getRnGeo('st_park_pad', () => new THREE.PlaneGeometry(42, 14)), parkMat, 0, 0.04, -33, false);
    parkPad.rotation.x = -Math.PI / 2;
    group.add(parkPad);
    // Parking bay markings
    const bayLineGeo = getRnGeo('st_bay_line', () => new THREE.PlaneGeometry(0.16, 4.5));
    const bayLineMat = makeMat(0xe8d36a);
    for (let px = -16; px <= 16; px += 4) {
      const line = makeMesh(bayLineGeo, bayLineMat, px, 0.05, -31, false);
      line.rotation.x = -Math.PI / 2;
      group.add(line);
    }
    // Bus shelter & Auto stand sign
    const shelterPostGeo = getRnGeo('st_sh_post', () => new THREE.BoxGeometry(0.15, 2.8, 0.15));
    group.add(
      makeMesh(getRnGeo('st_sh_roof', () => new THREE.BoxGeometry(6, 0.25, 2.4)), makeMat(0x1f4e8c), 15, 2.8, -28),
      makeMesh(shelterPostGeo, steelMat, 12.2, 1.4, -28),
      makeMesh(shelterPostGeo, steelMat, 17.8, 1.4, -28)
    );
    const standTex = createSignTexture('TAXI / AUTO / BUS', 256, 64, '#e8b000', '#111', 26);
    const standBoard = makeMesh(
      getRnGeo('st_stand_sign', () => new THREE.PlaneGeometry(3.2, 0.8)),
      new THREE.MeshBasicMaterial({ map: standTex, side: THREE.DoubleSide }),
      15,
      3.3,
      -28,
      false
    );
    group.add(standBoard);

    // Warm canopy lamp fixtures instead of expensive per-station PointLights
    const bulbMat = makeMat(0xfff4d0, { emissive: 0xffd070, emissiveIntensity: 1.2 });
    const bulbGeo = getRnGeo('st_bulb', () => new THREE.SphereGeometry(0.28, 6, 5));
    [-12, 0, 12].forEach((lx) => {
      group.add(makeMesh(bulbGeo, bulbMat, lx, 4.4, -18, false));
    });

    this.scene.add(group);

    // 1. Vehicles blocked from entire pedestrian station platforms & track area (forecourt z < -13 remains open!)
    this.collisionSystem.addStationLocalBox(st, 0, -0.5, 60, 25, 60, { vehicleOnly: true });

    // 2. Main Station Building Wings (leaves wide 6.8m central entrance corridor open for passengers!)
    this.collisionSystem.addStationLocalBox(st, -10.8, -20.5, 14.4, 11, 60);
    this.collisionSystem.addStationLocalBox(st, 10.8, -20.5, 14.4, 11, 60);
    // Entrance Portico Pillars, Ticket Counter Booth & Vending Machines
    this.collisionSystem.addStationLocalBox(st, -5, -29, 0.9, 0.9, 60);
    this.collisionSystem.addStationLocalBox(st, 5, -29, 0.9, 0.9, 60);
    this.collisionSystem.addStationLocalBox(st, -10, -14.2, 5.5, 1.4, 60);
    this.collisionSystem.addStationLocalBox(st, -4.4, -14.2, 2.4, 0.9, 60);

    // 3. Platform Edge & Side Drop Walls (blocks ground-level characters walking sideways into 1m solid platform slabs)
    this.collisionSystem.addStationLocalBox(st, -16.5, -12.1, 25, 0.7, 0.85);
    this.collisionSystem.addStationLocalBox(st, 16.5, -12.1, 25, 0.7, 0.85);
    this.collisionSystem.addStationLocalBox(st, -29.2, 0, 0.8, 25, 60);
    this.collisionSystem.addStationLocalBox(st, 29.2, 0, 0.8, 25, 60);

    // 4. Track Pit Safety Curbs (h = 2.2 keeps ground players off active track pits while FOB at y=6.38 passes overhead)
    this.collisionSystem.addStationLocalBox(st, 0, -4.5, 58, 3.8, 2.2);
    this.collisionSystem.addStationLocalBox(st, 0, 4.5, 58, 3.8, 2.2);
    this.collisionSystem.addStationLocalBox(st, 0, 12.6, 58, 0.9, 60);

    // 5. FOB Support Columns
    [-9.5, 0, 9.5].forEach((pz) => {
      this.collisionSystem.addStationLocalBox(st, 10.5, pz, 0.55, 0.55, 60);
    });

    // Spawn station staff, security, vendors, and waiting passengers on platforms
    group.updateMatrixWorld(true);
    const toWorld = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(group.matrixWorld);
    const baseRot = group.rotation.y;

    this.stationPassengers[st.id] = [];
    // Platform waiting/boarding passengers (Inner track Z=+4 -> PF at +9.5; Outer track Z=-4 -> PF at -9.5)
    for (let i = 0; i < 4; i++) {
      const hx = -12 + i * 7;
      const wHome = toWorld(hx, 1.0, 9.2);
      const wDoor = toWorld(hx, 1.0, 6.2);
      const p1 = this.npcManager.spawnStationPassenger(wHome.x, wHome.z, wDoor.x, wDoor.z, 1.0);
      this.stationPassengers[st.id].push({ ...p1, trackIndex: 0 });

      const wHome2 = toWorld(hx + 2, 1.0, -9.2);
      const wDoor2 = toWorld(hx + 2, 1.0, -6.2);
      const p2 = this.npcManager.spawnStationPassenger(wHome2.x, wHome2.z, wDoor2.x, wDoor2.z, 1.0);
      this.stationPassengers[st.id].push({ ...p2, trackIndex: 1 });
    }

    // Station Master, Security, Ticket Vendor
    const staffPos = toWorld(-10, 1.0, -12.6);
    this.npcManager.spawnRolePerson('railway', staffPos.x, 1.0, staffPos.z, baseRot);
    const secPos = toWorld(4, 0, -25);
    this.npcManager.spawnRolePerson('police', secPos.x, 0, secPos.z, baseRot + Math.PI);
    const vendorPos = toWorld(8, 1.0, 0);
    this.npcManager.spawnRolePerson('shopkeeper', vendorPos.x, 1.0, vendorPos.z, baseRot);
  }
}
