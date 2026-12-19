import * as THREE from 'three';
import { ALL_RAILWAY_STATIONS } from '@/constants/gameConstants';
import { RailwayNetwork } from './RailwayNetwork';
import { createSignTexture } from '@/utils/proceduralTextures';

const RS_MAT_CACHE = new Map();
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
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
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
  const bodyM = makeMat(def.locoColor, { metalness: 0.35, roughness: 0.45 });
  const stripeM = makeMat(def.stripeColor);
  const darkM = makeMat(0x1b1e24, { roughness: 0.8 });
  const glassM = makeMat(0x14233a, { roughness: 0.1, metalness: 0.75 });
  const wheelM = makeMat(0x2a2d33, { metalness: 0.7, roughness: 0.35 });
  const headM = makeMat(0xfff6d0, { emissive: 0xffeeaa, emissiveIntensity: 2 });

  // Main chassis & body (length 10.5m)
  g.add(
    makeMesh(new THREE.BoxGeometry(3.05, 0.45, 10.4), darkM, 0, 0.55, 0),
    makeMesh(new THREE.BoxGeometry(2.95, 2.7, 9.6), bodyM, 0, 2.1, -0.2),
    // Aerodynamic front nose
    makeMesh(new THREE.BoxGeometry(2.85, 2.0, 1.2), bodyM, 0, 1.75, 4.9),
    makeMesh(new THREE.BoxGeometry(2.9, 0.35, 10.2), stripeM, 0, 1.45, 0, false),
    // Cab windshield
    makeMesh(new THREE.BoxGeometry(2.5, 0.85, 0.15), glassM, 0, 2.85, 4.65, false),
    // Roof pantograph / radiator vents
    makeMesh(new THREE.BoxGeometry(2.1, 0.25, 6.2), darkM, 0, 3.55, -0.4, false),
    makeMesh(new THREE.BoxGeometry(1.4, 0.45, 1.6), makeMat(0x888d94, { metalness: 0.6 }), 0, 3.85, 2.2, false),
    // Twin Headlights
    makeMesh(new THREE.SphereGeometry(0.2, 8, 6), headM, -0.8, 1.35, 5.52, false),
    makeMesh(new THREE.SphereGeometry(0.2, 8, 6), headM, 0.8, 1.35, 5.52, false),
    // Front cattle-guard bumper
    makeMesh(new THREE.BoxGeometry(2.95, 0.35, 0.4), stripeM, 0, 0.45, 5.4)
  );

  // Bogie Wheels (3 pairs each side)
  [-3.2, -1.6, 1.6, 3.2].forEach((wz) => {
    [-1.15, 1.15].forEach((wx) => {
      const w = makeMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 12), wheelM, wx, 0.42, wz, false);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    });
  });

  // Indian Railways signboard
  const badgeTex = createSignTexture('भारतीय रेल', 256, 64, '#111419', '#ffd070', 30);
  [-1.49, 1.49].forEach((sx) => {
    const b = makeMesh(
      new THREE.PlaneGeometry(2.4, 0.55),
      new THREE.MeshBasicMaterial({ map: badgeTex, side: THREE.DoubleSide }),
      sx,
      2.2,
      0,
      false
    );
    b.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(b);
  });

  return g;
}

function createCoachMesh(def, isLast) {
  const g = new THREE.Group();
  const bodyM = makeMat(def.coachColor, { metalness: 0.25, roughness: 0.5 });
  const stripeM = makeMat(def.stripeColor);
  const darkM = makeMat(0x232730, { roughness: 0.85 });
  const roofM = makeMat(0x6b727d, { metalness: 0.4, roughness: 0.55 });
  const winM = makeMat(0x16263a, { roughness: 0.1, metalness: 0.7, emissive: 0xffe4a0, emissiveIntensity: 0.35 });
  const doorM = makeMat(0x3a404d, { roughness: 0.6 });
  const wheelM = makeMat(0x2a2d33, { metalness: 0.7, roughness: 0.35 });

  // Coach length 11.4m
  g.add(
    makeMesh(new THREE.BoxGeometry(3.0, 0.38, 11.2), darkM, 0, 0.52, 0),
    makeMesh(new THREE.BoxGeometry(2.96, 2.75, 11.2), bodyM, 0, 2.08, 0),
    makeMesh(new THREE.BoxGeometry(2.75, 0.24, 11.0), roofM, 0, 3.56, 0, false),
    makeMesh(new THREE.BoxGeometry(3.0, 0.25, 11.22), stripeM, 0, 1.3, 0, false)
  );

  // Side passenger windows (5 per side) & doors (2 ends per side)
  [-1.49, 1.49].forEach((sx) => {
    for (let i = -2; i <= 2; i++) {
      g.add(makeMesh(new THREE.BoxGeometry(0.05, 0.78, 1.25), winM, sx, 2.32, i * 1.65, false));
    }
    [-4.6, 4.6].forEach((dz) => {
      g.add(makeMesh(new THREE.BoxGeometry(0.06, 2.1, 0.95), doorM, sx, 1.75, dz, false));
    });
  });

  // Wheels
  [-3.8, -2.5, 2.5, 3.8].forEach((wz) => {
    [-1.15, 1.15].forEach((wx) => {
      const w = makeMesh(new THREE.CylinderGeometry(0.4, 0.4, 0.18, 10), wheelM, wx, 0.4, wz, false);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    });
  });

  // Red tail lights on rear-most coach
  if (isLast) {
    const tailM = makeMat(0xff2020, { emissive: 0xff1a1a, emissiveIntensity: 2.2 });
    [-0.95, 0.95].forEach((tx) => {
      g.add(makeMesh(new THREE.SphereGeometry(0.16, 8, 6), tailM, tx, 1.35, -5.65, false));
    });
  }

  return g;
}

export class RailwaySystem {
  constructor(scene, collisionSystem, npcManager, audioSystem) {
    this.scene = scene;
    this.npcManager = npcManager;
    this.audioSystem = audioSystem;

    this.network = new RailwayNetwork(scene, collisionSystem, npcManager);
    this.trains = TRAIN_DEFS.map((def) => this.spawnTrain(def));
    this.barClosed = false;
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
      lastStationId: null,
      cars,
      headPos: { x: 0, z: 0 },
    };
    this.positionTrainCars(train);
    return train;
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
    this.network.tracks.forEach((track, ti) => {
      const sigList = this.network.signals[ti];
      const numBlocks = sigList.length || 8;
      const trackTrains = this.trains.filter((t) => t.trackIndex === ti);
      const occupiedBlocks = new Set(trackTrains.map((t) => this.getBlockIndex(track, t.d)));
      const dir = trackTrains[0]?.dir || 1;

      sigList.forEach((sig) => {
        const nextBlock = (sig.blockIndex + dir + numBlocks) % numBlocks;
        const isRed = occupiedBlocks.has(sig.blockIndex);
        const isYellow = !isRed && occupiedBlocks.has(nextBlock);
        const isGreen = !isRed && !isYellow;
        sig.lights[0].emissiveIntensity = isRed ? 2 : 0;
        sig.lights[1].emissiveIntensity = isYellow ? 2 : 0;
        sig.lights[2].emissiveIntensity = isGreen ? 2 : 0;
      });
    });
  }

  forwardDistance(track, fromD, toD, dir) {
    const L = track.totalLength;
    const a = ((fromD % L) + L) % L;
    const b = ((toD % L) + L) % L;
    return dir > 0 ? (b - a + L) % L : (a - b + L) % L;
  }

  update(dt, { player, drivingCar, exitCar, toast }) {
    const L0 = this.network.tracks[0].totalLength;

    // Update each train independently with station stops & block collision avoidance
    this.trains.forEach((tr) => {
      const track = tr.track;
      const L = track.totalLength;

      if (tr.dwellTimer > 0) {
        tr.dwellTimer -= dt;
        tr.speed = 0;
        if (tr.dwellTimer <= 0) {
          tr.dwellStationId = null;
        }
        this.positionTrainCars(tr);
        return;
      }

      let targetSpeed = tr.maxSpeed;

      // 1) Block separation: check distance to the other train on same track
      const others = this.trains.filter((o) => o !== tr && o.trackIndex === tr.trackIndex);
      for (const other of others) {
        const gap = this.forwardDistance(track, tr.d, other.d, tr.dir);
        if (gap < 155) {
          targetSpeed = Math.min(targetSpeed, Math.max(0, (gap - 80) * 0.35));
        }
      }

      // 2) Station approach & stop
      for (const stop of track.stationStops) {
        const distToStop = this.forwardDistance(track, tr.d, stop.cwDist, tr.dir);
        if (distToStop < 65 && tr.lastStationId !== stop.id) {
          if (distToStop < 2.2) {
            tr.d = stop.cwDist;
            tr.speed = 0;
            tr.dwellTimer = 9;
            tr.dwellStationId = stop.id;
            tr.lastStationId = stop.id;
            this.positionTrainCars(tr);
            return;
          }
          targetSpeed = Math.min(targetSpeed, Math.max(3.5, distToStop * 0.45));
        } else if (distToStop > 120 && tr.lastStationId === stop.id) {
          tr.lastStationId = null;
        }
      }

      // Smooth acceleration / braking
      const accel = targetSpeed > tr.speed ? 6.5 : 10.5;
      tr.speed += Math.sign(targetSpeed - tr.speed) * Math.min(Math.abs(targetSpeed - tr.speed), accel * dt);
      tr.d = ((tr.d + tr.dir * tr.speed * dt) % L + L) % L;
      this.positionTrainCars(tr);
    });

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
        if (Math.floor(cr.blinkTimer) !== prev && Math.hypot(player.x - cr.x, player.z - cr.z) < 60) {
          this.audioSystem.ding();
        }
      } else {
        cr.blinkTimer = 0;
      }
    });
    this.barClosed = anyClosed;

    // Train-player collision safety
    for (const tr of this.trains) {
      if (tr.speed < 1.5) continue;
      for (const car of tr.cars) {
        const p = car.mesh.position;
        if (Math.hypot(player.x - p.x, player.z - p.z) < 3.4 && Math.abs(player.y - p.y) < 3.5) {
          player.hp -= 45;
          const pushAngle = Math.atan2(player.z - p.z, player.x - p.x);
          player.x += Math.cos(pushAngle) * 6;
          player.z += Math.sin(pushAngle) * 6;
          this.collisionSystem.resolveEntity(player, drivingCar ? 1.8 : 0.6, !!drivingCar);
          if (drivingCar) {
            drivingCar.position.x = player.x;
            drivingCar.position.z = player.z;
            drivingCar.userData.v = 0;
          }
          toast('A train brushed past you. Stay clear of active tracks!');
          if (player.hp <= 0) {
            player.hp = 100;
            player.money = Math.max(0, player.money - 200);
            player.x = -22;
            player.z = -18;
            if (drivingCar) exitCar();
            toast('You were treated at hospital and returned home. -₹200');
          }
          return;
        }
      }
    }
    void L0;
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
      trainsMapPositions,
    };
  }

  reset() {
    this.trains.forEach((tr) => {
      tr.d = tr.startFrac * tr.track.totalLength;
      tr.speed = 14;
      tr.dwellTimer = 0;
      tr.dwellStationId = null;
      tr.lastStationId = null;
      this.positionTrainCars(tr);
    });
  }
}
