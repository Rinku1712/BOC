import * as THREE from 'three';
import { ALL_RAILWAY_STATIONS } from '@/constants/gameConstants';
import { RailwayNetwork } from './RailwayNetwork';
import { createSignTexture } from '@/utils/proceduralTextures';

const RS_MAT_CACHE = new Map();
const TRAIN_GEO_CACHE = new Map();
const getTrainGeo = (key, factory) => {
  let g = TRAIN_GEO_CACHE.get(key);
  if (!g) {
    g = factory();
    TRAIN_GEO_CACHE.set(key, g);
  }
  return g;
};
const makeMat = (c, opts = {}) => {
  if (opts.emissive === undefined) {
    const k = `${c}|${opts.roughness ?? 0.7}|${opts.metalness ?? 0}`;
    if (RS_MAT_CACHE.has(k)) return RS_MAT_CACHE.get(k);
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...opts });
    RS_MAT_CACHE.set(k, m);
    return m;
  }
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...opts });
};
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = false) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = false;
  o.matrixAutoUpdate = false;
  o.updateMatrix();
  return o;
};

const TRAIN_DEFS = [
  {
    id: 'shatabdi',
    name: 'Panipat Shatabdi Express',
    trackIndex: 0,
    dir: 1, // Clockwise
    startFrac: 0.02,
    locoColor: 0x1e4d8c,
    coachColor: 0xd9e1eb,
    stripeColor: 0xc0392b,
    maxSpeed: 28,
  },
  {
    id: 'passenger_cw',
    name: 'Panipat Ring Local',
    trackIndex: 0,
    dir: 1,
    startFrac: 0.52,
    locoColor: 0x8a2828,
    coachColor: 0x7c2929,
    stripeColor: 0xe8d36a,
    maxSpeed: 22,
  },
  {
    id: 'haryana_exp',
    name: 'Haryana Superfast',
    trackIndex: 1,
    dir: -1, // Counter-Clockwise
    startFrac: 0.27,
    locoColor: 0x1b6b4a,
    coachColor: 0xe8e2d0,
    stripeColor: 0xe5a93c,
    maxSpeed: 28,
  },
  {
    id: 'janata_exp',
    name: 'Janata Express',
    trackIndex: 1,
    dir: -1,
    startFrac: 0.77,
    locoColor: 0xc95a1e,
    coachColor: 0x264470,
    stripeColor: 0xf2efe8,
    maxSpeed: 24,
  },
  {
    id: 'kalka_karnal_exp',
    name: 'Kalka–Karnal–Sonipat Shatabdi',
    trackIndex: 2,
    dir: 1,
    startFrac: 0.08,
    locoColor: 0x0f766e,
    coachColor: 0xe2e8f0,
    stripeColor: 0xf59e0b,
    maxSpeed: 36,
  },
  {
    id: 'delhi_sonipat_intercity',
    name: 'Delhi–Sonipat–Karnal Intercity',
    trackIndex: 3,
    dir: -1,
    startFrac: 0.58,
    locoColor: 0x9a3412,
    coachColor: 0x1e3a8a,
    stripeColor: 0xfef08a,
    maxSpeed: 36,
  },
];

function createLocomotiveMesh(def) {
  const g = new THREE.Group();
  g.userData.isTrain = true;
  const bodyM = makeMat(def.locoColor, { metalness: 0.35, roughness: 0.45 });
  const stripeM = makeMat(def.stripeColor);
  const darkM = makeMat(0x1b1e24, { roughness: 0.8 });
  const glassM = makeMat(0x14233a, { roughness: 0.1, metalness: 0.75 });
  const wheelM = makeMat(0x2a2d33, { metalness: 0.7, roughness: 0.35 });
  const headM = makeMat(0xfff6d0, { emissive: 0xffeeaa, emissiveIntensity: 2 });

  const makeRotatedWheel = (geo, mat, wx, y, wz) => {
    const w = new THREE.Mesh(geo, mat);
    w.position.set(wx, y, wz);
    w.rotation.z = Math.PI / 2;
    w.matrixAutoUpdate = false;
    w.updateMatrix();
    return w;
  };
  const makeSideBoard = (mat, sx) => {
    const b = new THREE.Mesh(getTrainGeo('loco_badge', () => new THREE.PlaneGeometry(2.4, 0.55)), mat);
    b.position.set(sx, 2.2, 0);
    b.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    b.matrixAutoUpdate = false;
    b.updateMatrix();
    return b;
  };

  // Main chassis & body (shared cached geometries across all locomotives)
  g.add(
    makeMesh(getTrainGeo('loco_chassis', () => new THREE.BoxGeometry(3.05, 0.45, 10.4)), darkM, 0, 0.55, 0),
    makeMesh(getTrainGeo('loco_body', () => new THREE.BoxGeometry(2.95, 2.7, 9.6)), bodyM, 0, 2.1, -0.2),
    makeMesh(getTrainGeo('loco_nose', () => new THREE.BoxGeometry(2.85, 2.0, 1.2)), bodyM, 0, 1.75, 4.9),
    makeMesh(getTrainGeo('loco_stripe', () => new THREE.BoxGeometry(2.9, 0.35, 10.2)), stripeM, 0, 1.45, 0),
    makeMesh(getTrainGeo('loco_glass', () => new THREE.BoxGeometry(2.5, 0.85, 0.15)), glassM, 0, 2.85, 4.65),
    makeMesh(getTrainGeo('loco_roof', () => new THREE.BoxGeometry(2.1, 0.25, 6.2)), darkM, 0, 3.55, -0.4),
    makeMesh(getTrainGeo('loco_vent', () => new THREE.BoxGeometry(1.4, 0.45, 1.6)), makeMat(0x888d94, { metalness: 0.6 }), 0, 3.85, 2.2),
    makeMesh(getTrainGeo('loco_head', () => new THREE.SphereGeometry(0.2, 8, 6)), headM, -0.8, 1.35, 5.52),
    makeMesh(getTrainGeo('loco_head', () => new THREE.SphereGeometry(0.2, 8, 6)), headM, 0.8, 1.35, 5.52),
    makeMesh(getTrainGeo('loco_guard', () => new THREE.BoxGeometry(2.95, 0.35, 0.4)), stripeM, 0, 0.45, 5.4)
  );

  // Bogie Wheels (shared CylinderGeometry)
  const locoWheelGeo = getTrainGeo('loco_wheel', () => new THREE.CylinderGeometry(0.42, 0.42, 0.2, 10));
  [-3.2, -1.6, 1.6, 3.2].forEach((wz) => {
    [-1.15, 1.15].forEach((wx) => g.add(makeRotatedWheel(locoWheelGeo, wheelM, wx, 0.42, wz)));
  });

  // Indian Railways signboard
  const badgeTex = createSignTexture('भारतीय रेल', 256, 64, '#111419', '#ffd070', 30);
  const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, side: THREE.DoubleSide });
  [-1.49, 1.49].forEach((sx) => g.add(makeSideBoard(badgeMat, sx)));

  return g;
}

function createCoachMesh(def, isLast) {
  const g = new THREE.Group();
  g.userData.isTrain = true;
  const bodyM = makeMat(def.coachColor, { metalness: 0.25, roughness: 0.5 });
  const stripeM = makeMat(def.stripeColor);
  const darkM = makeMat(0x232730, { roughness: 0.85 });
  const roofM = makeMat(0x6b727d, { metalness: 0.4, roughness: 0.55 });
  const winM = makeMat(0x16263a, { roughness: 0.1, metalness: 0.7, emissive: 0xffe4a0, emissiveIntensity: 0.35 });
  const doorM = makeMat(0x3a404d, { roughness: 0.6 });
  const wheelM = makeMat(0x2a2d33, { metalness: 0.7, roughness: 0.35 });

  // Coach length 11.4m (shared geometries across all 24 coaches)
  g.add(
    makeMesh(getTrainGeo('coach_chassis', () => new THREE.BoxGeometry(3.0, 0.38, 11.2)), darkM, 0, 0.52, 0),
    makeMesh(getTrainGeo('coach_body', () => new THREE.BoxGeometry(2.96, 2.75, 11.2)), bodyM, 0, 2.08, 0),
    makeMesh(getTrainGeo('coach_roof', () => new THREE.BoxGeometry(2.75, 0.24, 11.0)), roofM, 0, 3.56, 0),
    makeMesh(getTrainGeo('coach_stripe', () => new THREE.BoxGeometry(3.0, 0.25, 11.22)), stripeM, 0, 1.3, 0)
  );

  // Side passenger windows (5 per side) & doors (2 ends per side)
  const winGeo = getTrainGeo('coach_win', () => new THREE.BoxGeometry(0.05, 0.78, 1.25));
  const doorGeo = getTrainGeo('coach_door', () => new THREE.BoxGeometry(0.06, 2.1, 0.95));
  [-1.49, 1.49].forEach((sx) => {
    for (let i = -2; i <= 2; i++) {
      g.add(makeMesh(winGeo, winM, sx, 2.32, i * 1.65));
    }
    [-4.6, 4.6].forEach((dz) => {
      g.add(makeMesh(doorGeo, doorM, sx, 1.75, dz));
    });
  });

  // Wheels
  const coachWheelGeo = getTrainGeo('coach_wheel', () => new THREE.CylinderGeometry(0.4, 0.4, 0.18, 8));
  [-3.8, -2.5, 2.5, 3.8].forEach((wz) => {
    [-1.15, 1.15].forEach((wx) => {
      const w = new THREE.Mesh(coachWheelGeo, wheelM);
      w.position.set(wx, 0.4, wz);
      w.rotation.z = Math.PI / 2;
      w.matrixAutoUpdate = false;
      w.updateMatrix();
      g.add(w);
    });
  });

  // Red tail lights on rear-most coach
  if (isLast) {
    const tailM = makeMat(0xff2020, { emissive: 0xff1a1a, emissiveIntensity: 2.2 });
    const tailGeo = getTrainGeo('coach_tail', () => new THREE.SphereGeometry(0.16, 6, 5));
    [-0.95, 0.95].forEach((tx) => {
      g.add(makeMesh(tailGeo, tailM, tx, 1.35, -5.65));
    });
  }

  return g;
}

export class RailwaySystem {
  constructor(scene, collisionSystem, npcManager, audioSystem) {
    this.scene = scene;
    this.npcManager = npcManager;
    this.audioSystem = audioSystem;
    this.collisionSystem = collisionSystem;

    this.network = new RailwayNetwork(scene, collisionSystem, npcManager);
    this.trains = [];
    this._trainIds = new Set();
    TRAIN_DEFS.forEach((def) => {
      if (!this._trainIds.has(def.id)) {
        this._trainIds.add(def.id);
        this.trains.push(this.spawnTrain(def));
      }
    });
    this.barClosed = false;
    this.trainCullDist = 320;
    this._frame = 0;
    this._occupiedSet = new Set();
    this._stationCoords = new Map(ALL_RAILWAY_STATIONS.map((s) => [s.id, s]));
  }

  setQualityProfile({ midCullDist = 240 } = {}) {
    this.trainCullDist = Math.max(180, midCullDist + 90);
  }

  spawnTrain(def) {
    const track = this.network.tracks[def.trackIndex];
    const cars = [];

    const loco = createLocomotiveMesh(def);
    this.scene.add(loco);
    cars.push({ mesh: loco, offset: 0 });

    const coachSpacing = [11.6, 23.4, 35.2, 47.0];
    coachSpacing.forEach((off, idx) => {
      const coach = createCoachMesh(def, idx === coachSpacing.length - 1);
      this.scene.add(coach);
      cars.push({ mesh: coach, offset: off });
    });

    const d = def.startFrac * track.totalLength;
    const train = {
      ...def,
      track,
      d,
      speed: 14,
      dwellTimer: 0,
      dwellStationId: null,
      reservedStopId: null,
      waitingAtStop: null,
      lastStationId: null,
      _hiddenDt: 0,
      cars,
      headPos: { x: 0, z: 0 },
    };
    this.positionTrainCars(train);
    return train;
  }

  /**
   * Returns true if any other train on the same platform channel (0/2 inner or 1/3 outer)
   * currently occupies or reserves this station platform, or still has coaches within 54m of platform.
   */
  isPlatformOccupied(stationId, trackChannel, ignoreTrain = null) {
    const st = this._stationCoords.get(stationId);
    const ch = trackChannel % 2;
    for (let i = 0; i < this.trains.length; i++) {
      const o = this.trains[i];
      if (o === ignoreTrain || o.trackIndex % 2 !== ch) continue;
      if (o.dwellStationId === stationId || o.reservedStopId === stationId) return true;
      // Waiting trains held safely upstream must never lock the platform ahead of them
      if (o.waitingAtStop === stationId) continue;
      if (st) {
        for (let ci = 0; ci < o.cars.length; ci++) {
          const pos = o.cars[ci].mesh.position;
          const dx = pos.x - st.x;
          const dz = pos.z - st.z;
          if (dx * dx + dz * dz < 54 * 54) return true;
        }
      }
    }
    return false;
  }

  positionTrainCars(train) {
    const { track, dir, d } = train;
    train.cars.forEach((car, idx) => {
      // Cars trail behind the locomotive along direction of travel
      const sampleDist = d - dir * car.offset;
      const p = track.sampleClockwise(sampleDist);
      car.mesh.position.set(p.x, 0.2, p.z);
      car.mesh.rotation.y = dir > 0 ? p.heading : p.heading + Math.PI;
      if (idx === 0) {
        train.headPos = { x: p.x, z: p.z };
      }
    });
  }

  getBlockIndex(track, dist) {
    const numBlocks = track.isRegional ? 16 : 8;
    const norm = ((dist % track.totalLength) + track.totalLength) % track.totalLength;
    return Math.floor((norm / track.totalLength) * numBlocks) % numBlocks;
  }

  updateSignals() {
    for (let ti = 0; ti < this.network.tracks.length; ti++) {
      const track = this.network.tracks[ti];
      const sigList = this.network.signals[ti];
      const numBlocks = sigList.length || 8;
      this._occupiedSet.clear();
      let dir = 1;
      for (let j = 0; j < this.trains.length; j++) {
        const t = this.trains[j];
        if (t.trackIndex === ti) {
          this._occupiedSet.add(this.getBlockIndex(track, t.d));
          dir = t.dir;
        }
      }

      for (let si = 0; si < sigList.length; si++) {
        const sig = sigList[si];
        const nextBlock = (sig.blockIndex + dir + numBlocks) % numBlocks;
        const isRed = this._occupiedSet.has(sig.blockIndex);
        const isYellow = !isRed && this._occupiedSet.has(nextBlock);
        const isGreen = !isRed && !isYellow;
        sig.lights[0].emissiveIntensity = isRed ? 2 : 0;
        sig.lights[1].emissiveIntensity = isYellow ? 2 : 0;
        sig.lights[2].emissiveIntensity = isGreen ? 2 : 0;
      }
    }
  }

  forwardDistance(track, fromD, toD, dir) {
    const L = track.totalLength;
    const a = ((fromD % L) + L) % L;
    const b = ((toD % L) + L) % L;
    return dir > 0 ? (b - a + L) % L : (a - b + L) % L;
  }

  update(dt, { player, drivingCar, exitCar, toast }) {
    this._frame++;
    const cullSq = this.trainCullDist * this.trainCullDist;

    // Update each train with exclusive platform occupancy locking, minimum headway & distance throttling
    for (let ti = 0; ti < this.trains.length; ti++) {
      const tr = this.trains[ti];
      const track = tr.track;
      const L = track.totalLength;
      const pdx = tr.headPos.x - player.x;
      const pdz = tr.headPos.z - player.z;
      const pDistSq = pdx * pdx + pdz * pdz;
      const isVisible = pDistSq <= cullSq;

      for (let ci = 0; ci < tr.cars.length; ci++) {
        tr.cars[ci].mesh.visible = isVisible;
      }

      // Update offscreen distant trains at 1/4 frequency with accumulated step
      let stepDt = dt;
      if (!isVisible && pDistSq > 260 * 260) {
        tr._hiddenDt += dt;
        if ((this._frame + ti) % 4 !== 0) continue;
        stepDt = tr._hiddenDt;
        tr._hiddenDt = 0;
      } else {
        tr._hiddenDt = 0;
      }

      if (tr.dwellTimer > 0) {
        tr.dwellTimer -= stepDt;
        tr.speed = 0;
        if (tr.dwellTimer <= 0) {
          if (tr.dwellStationId) tr.lastStationId = tr.dwellStationId;
          tr.dwellStationId = null;
          tr.reservedStopId = null;
        }
        if (isVisible) this.positionTrainCars(tr);
        continue;
      }

      let targetSpeed = tr.maxSpeed;

      // 1) Same-track headway (58m full train length + 35m minimum clear buffer = 93m floor)
      for (let oi = 0; oi < this.trains.length; oi++) {
        const o = this.trains[oi];
        if (o === tr) continue;
        if (o.trackIndex === tr.trackIndex) {
          const gap = this.forwardDistance(track, tr.d, o.d, tr.dir);
          const clearGap = gap - 58;
          if (clearGap <= 35) {
            targetSpeed = 0;
          } else if (clearGap < 125) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, (clearGap - 35) * 0.42));
          }
        } else if (o.trackIndex % 2 === tr.trackIndex % 2) {
          // Shared West Panipat trunk (tracks 0/2 inner or 1/3 outer): check ALL coaches of other train
          const trH = tr.headPos;
          if (trH.x < -120 && trH.z > -235 && trH.z < 365) {
            // Track 0/2 head North (-Z) along West edge; track 1/3 head South (+Z) along West edge
            const travelZSign = tr.trackIndex % 2 === 0 ? -1 : 1;
            for (let ci = 0; ci < o.cars.length; ci++) {
              const cPos = o.cars[ci].mesh.position;
              if (cPos.x < -125 && Math.abs(cPos.x - trH.x) < 10) {
                const zAhead = (cPos.z - trH.z) * travelZSign;
                if (zAhead > -6 && zAhead < 105) {
                  targetSpeed = Math.min(targetSpeed, zAhead <= 42 ? 0 : Math.max(0, (zAhead - 42) * 0.45));
                }
              }
            }
          }
        }
      }

      // 2) Station platform occupancy reservation, holding signal & smooth anti-tunneling docking
      if (tr._hornCd > 0) tr._hornCd -= stepDt;
      if (tr._cruiseHornCd > 0) tr._cruiseHornCd -= stepDt;
      if ((tr._cruiseHornCd || 0) <= 0 && tr.speed > 11 && pDistSq < 155 * 155) {
        const pan = Math.max(-0.85, Math.min(0.85, (tr.headPos.x - player.x) / 55));
        this.audioSystem?.playTrainHorn?.(Math.sqrt(pDistSq), pan);
        tr._cruiseHornCd = 16;
      }
      let dockedNow = false;
      let approachingStop = null;
      let prevApproachDist = Infinity;
      for (let si = 0; si < track.stationStops.length; si++) {
        const stop = track.stationStops[si];
        const distToStop = this.forwardDistance(track, tr.d, stop.cwDist, tr.dir);
        if (distToStop <= 145 && tr.lastStationId !== stop.id) {
          const occupied = this.isPlatformOccupied(stop.id, tr.trackIndex % 2, tr);
          if (occupied) {
            if (tr.reservedStopId === stop.id) tr.reservedStopId = null;
            tr.waitingAtStop = stop.id;
            // Hold safely before the station throat (92m before platform center) until clear
            if (distToStop <= 93) {
              targetSpeed = 0;
            } else {
              const safeHoldSp = Math.sqrt(2 * 8.5 * Math.max(0, distToStop - 92));
              targetSpeed = Math.min(targetSpeed, safeHoldSp);
            }
          } else {
            tr.waitingAtStop = null;
            tr.reservedStopId = stop.id;
            approachingStop = stop;
            prevApproachDist = distToStop;
            if (distToStop < 2.6) {
              tr.d = stop.cwDist;
              tr.speed = 0;
              tr.dwellTimer = 9;
              tr.dwellStationId = stop.id;
              tr.lastStationId = stop.id;
              tr.reservedStopId = null;
              this.positionTrainCars(tr);
              dockedNow = true;
              break;
            }
            if (distToStop > 32 && (tr._hornCd || 0) <= 0 && pDistSq < 150 * 150) {
              const pan = Math.max(-0.85, Math.min(0.85, (tr.headPos.x - player.x) / 55));
              this.audioSystem?.playTrainHorn?.(Math.sqrt(pDistSq), pan);
              tr._hornCd = 14;
            }
            if (distToStop < 110) {
              const brakeSp = Math.max(3.2, Math.sqrt(2 * 7.5 * Math.max(0, distToStop)));
              targetSpeed = Math.min(targetSpeed, brakeSp);
            }
          }
        } else if (distToStop > 120 && tr.lastStationId === stop.id) {
          tr.lastStationId = null;
        } else if (distToStop > 155 && tr.reservedStopId === stop.id) {
          tr.reservedStopId = null;
        }
      }
      if (dockedNow) continue;

      // Smooth acceleration / braking (instant clamp to 0 near holding signal prevents creeping over threshold)
      const accel = targetSpeed > tr.speed ? 6.5 : 14.5;
      tr.speed += Math.sign(targetSpeed - tr.speed) * Math.min(Math.abs(targetSpeed - tr.speed), accel * stepDt);
      if (targetSpeed === 0 && tr.speed < 0.9) tr.speed = 0;
      const moveAmt = tr.speed * stepDt;
      if (approachingStop && prevApproachDist <= moveAmt + 2.6) {
        // Snap cleanly onto platform if this frame steps across the stop marker (zero overshoot/tunneling)
        tr.d = approachingStop.cwDist;
        tr.speed = 0;
        tr.dwellTimer = 9;
        tr.dwellStationId = approachingStop.id;
        tr.lastStationId = approachingStop.id;
        tr.reservedStopId = null;
        this.positionTrainCars(tr);
        continue;
      }
      tr.d = ((tr.d + tr.dir * moveAmt) % L + L) % L;
      this.positionTrainCars(tr);
    }

    this.updateSignals();

    // Update platform passengers boarding / alighting at each station (Panipat + Karnal + Sonipat)
    ALL_RAILWAY_STATIONS.forEach((st) => {
      const paxList = this.network.stationPassengers[st.id] || [];
      const t0 = st.id === 'karnal' || st.id === 'sonipat' ? 2 : 0;
      const t1 = st.id === 'karnal' || st.id === 'sonipat' ? 3 : 1;
      const innerStopped = this.trains.find(
        (t) => (t.trackIndex === t0 || (st.id === 'west' && t.trackIndex === 2)) && t.dwellStationId === st.id
      );
      const outerStopped = this.trains.find(
        (t) => (t.trackIndex === t1 || (st.id === 'west' && t.trackIndex === 3)) && t.dwellStationId === st.id
      );

      paxList.forEach((p) => {
        const stoppedTrain = p.trackIndex === 0 ? innerStopped : outerStopped;
        const phase = stoppedTrain ? (stoppedTrain.dwellTimer > 4.5 ? 1 : 2) : 0;
        this.npcManager.stepStationPassenger(p, phase, dt);
      });
    });

    // Update crossing barriers & warning bells (check loco & tail car per train)
    let anyClosed = false;
    this.network.crossings.forEach((cr) => {
      const trainNear = this.trains.some((tr) => {
        const first = tr.cars[0]?.mesh?.position;
        const last = tr.cars[tr.cars.length - 1]?.mesh?.position;
        return (
          (first && Math.hypot(first.x - cr.x, first.z - cr.z) < 80) ||
          (last && Math.hypot(last.x - cr.x, last.z - cr.z) < 80)
        );
      });
      cr.closed = trainNear;
      if (trainNear) anyClosed = true;

      cr.gates.forEach((gate, gi) => {
        const targetRot = trainNear ? 0 : -1.4;
        gate.arm.rotation.x += (targetRot - gate.arm.rotation.x) * Math.min(1, dt * 2.4);
        gate.col.h = gate.arm.rotation.x > -0.5 ? 60 : -1;
        gate.lm.emissiveIntensity = trainNear && (Math.floor(cr.blinkTimer) + gi) % 2 === 0 ? 2.2 : 0;
      });

      if (trainNear) {
        const prev = Math.floor(cr.blinkTimer);
        cr.blinkTimer += dt * 3;
        const pDist = Math.hypot(player.x - cr.x, player.z - cr.z);
        if (Math.floor(cr.blinkTimer) !== prev && pDist < 75) {
          this.audioSystem.ding();
        }
        if (!cr._crossingHorned && pDist < 140) {
          cr._crossingHorned = true;
          const pan = Math.max(-0.85, Math.min(0.85, (cr.x - player.x) / 55));
          this.audioSystem?.playTrainHorn?.(pDist, pan);
        }
      } else {
        cr.blinkTimer = 0;
        cr._crossingHorned = false;
      }
    });
    this.barClosed = anyClosed;

    // Early train approach detection for player driving/walking on railway tracks
    const trackPt = this.network.getNearestTrackPoint?.(player.x, player.z, 4.2) || null;
    this.playerOnTrack = !!drivingCar?.userData?.onRailwayTrack || (trackPt && trackPt.dist < 2.35 && player.y < 1.5);
    this.approachingTrainWarning = null;
    if (trackPt && player.y < 2.5) {
      for (const tr of this.trains) {
        if (tr.speed < 1.2) continue;
        const dHead = Math.hypot(tr.headPos.x - player.x, tr.headPos.z - player.z);
        if (dHead < 95) {
          this.approachingTrainWarning = `${tr.name} approaching (${Math.round(dHead)}m) · Clear track!`;
          if ((tr._hornCd || 0) <= 0) {
            const pan = Math.max(-0.85, Math.min(0.85, (tr.headPos.x - player.x) / 55));
            this.audioSystem?.playTrainHorn?.(dHead, pan);
            tr._hornCd = 6.5;
          }
          break;
        }
      }
    }

    // Train-player / Train-vehicle collision safety (deflect laterally off rail without overlap or teleport)
    for (const tr of this.trains) {
      if (tr.speed < 1.5) continue;
      for (const car of tr.cars) {
        const p = car.mesh.position;
        const hitRadius = drivingCar ? 4.1 : 3.4;
        if (Math.hypot(player.x - p.x, player.z - p.z) < hitRadius && Math.abs(player.y - p.y) < 3.5) {
          player.hp -= drivingCar ? 20 : 45;
          // Push perpendicular to train axis to clear the track without overlapping or disappearing
          const trainRot = car.mesh.rotation.y || 0;
          const perpX = Math.cos(trainRot);
          const perpZ = -Math.sin(trainRot);
          const sideSign = (player.x - p.x) * perpX + (player.z - p.z) * perpZ >= 0 ? 1 : -1;
          player.x = p.x + perpX * sideSign * (drivingCar ? 5.2 : 4.5);
          player.z = p.z + perpZ * sideSign * (drivingCar ? 5.2 : 4.5);
          this.collisionSystem.resolveEntity(player, drivingCar ? 1.8 : 0.6, !!drivingCar);
          if (drivingCar) {
            drivingCar.position.x = player.x;
            drivingCar.position.z = player.z;
            drivingCar.userData.v *= -0.25;
            drivingCar.userData.cond = Math.max(15, (drivingCar.userData.cond || 100) - 10);
            drivingCar.visible = true;
            this.collisionSystem.resolveVehicle(drivingCar);
            player.x = drivingCar.position.x;
            player.z = drivingCar.position.z;
            toast?.('Train impact! Vehicle pushed clear of active track');
          } else {
            toast?.('A train brushed past you. Stay clear of active tracks!');
          }
          if (player.hp <= 0) {
            player.hp = 100;
            player.money = Math.max(0, player.money - 200);
            player.x = -22;
            player.z = -18;
            if (drivingCar) exitCar();
            toast?.('You were treated at hospital and returned home. -₹200');
          }
          return;
        }
      }
    }
  }

  getRailwayTelemetry(playerX, playerZ) {
    let nearestStation = null;
    let minStDist = Infinity;
    for (const st of ALL_RAILWAY_STATIONS) {
      const d = Math.hypot(playerX - st.x, playerZ - st.z);
      if (d < minStDist) {
        minStDist = d;
        nearestStation = st;
      }
    }

    let stationInfo = null;
    if (nearestStation && minStDist < 85) {
      const getEtaForTrack = (ti) => {
        const track = this.network.tracks[ti];
        const stop = track?.stationStops?.find((s) => s.id === nearestStation.id);
        if (!stop) return null;
        let bestEta = Infinity;
        let atPlatform = false;
        let trainName = '';
        this.trains
          .filter((t) => t.trackIndex === ti)
          .forEach((tr) => {
            if (tr.dwellStationId === nearestStation.id) {
              atPlatform = true;
              bestEta = 0;
              trainName = tr.name;
            } else {
              const dist = this.forwardDistance(track, tr.d, stop.cwDist, tr.dir);
              const eta = Math.round(dist / Math.max(12, tr.maxSpeed * 0.8));
              if (eta < bestEta) {
                bestEta = eta;
                trainName = tr.name;
              }
            }
          });
        return { etaSec: bestEta === Infinity ? null : bestEta, atPlatform, trainName };
      };

      const isRegionalStn = nearestStation.id === 'karnal' || nearestStation.id === 'sonipat';
      stationInfo = {
        name: nearestStation.name,
        code: nearestStation.code,
        distance: Math.round(minStDist),
        inner: getEtaForTrack(isRegionalStn ? 2 : 0),
        outer: getEtaForTrack(isRegionalStn ? 3 : 1),
      };
    }

    const nearCrossing = this.network.crossings.find(
      (cr) => cr.closed && Math.hypot(playerX - cr.x, playerZ - cr.z) < 48
    );

    const trainsMapPositions = this.trains.map((t) => ({
      id: t.id,
      x: t.headPos.x,
      z: t.headPos.z,
      dir: t.dir,
    }));

    return {
      stationInfo,
      crossingWarning: nearCrossing ? nearCrossing.label : null,
      approachingTrainWarning: this.approachingTrainWarning || null,
      onTrack: !!this.playerOnTrack,
      trainsMapPositions,
    };
  }

  reset() {
    this.trains.forEach((tr) => {
      tr.d = tr.startFrac * tr.track.totalLength;
      tr.speed = 14;
      tr.dwellTimer = 0;
      tr.dwellStationId = null;
      tr.reservedStopId = null;
      tr.waitingAtStop = null;
      tr.lastStationId = null;
      tr._hiddenDt = 0;
      this.positionTrainCars(tr);
    });
  }
}
