import * as THREE from 'three';
import { createCarMesh, setVehicleLod } from '@/game/vehicles/cars/CarFactory';
import { CAR_PAINTS } from '@/game/data/vehicles/vehicleSpecs';
import { evaluateFlyoverAt, PANIPAT_FLYOVERS } from '@/game/systems/CollisionSystem';
import { createSeededRandom, normalizeAngle } from '@/utils/math';
import { createSignTexture } from '@/utils/proceduralTextures';

const makeMat = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

export class TrafficManager {
  constructor(scene, vehicleManager, npcManager, audioSystem) {
    this.scene = scene;
    this.vehicleManager = vehicleManager;
    this.npcManager = npcManager;
    this.audioSystem = audioSystem;
    this.rnd = createSeededRandom(88);

    this.ai = [];
    this.ai2 = [];
    this.buses = [];
    this.flyoverCars = [];
    this.interchangeCars = [];
    this.tollCars = [];
    this.emerg = [];
    this.wantedT = 0;
    this.trafficDensity = 1;
    this.vehicleCullDist = 260;
    this._frame = 0;
    this._tollActiveBuf = [];
    this._groundObsBuf = [];

    this.initAmbientTraffic();
    this.initScheduledBuses();
    this.initFlyoverTraffic();
    this.initKarnalTollTraffic();
  }

  setQualityProfile({ trafficDensity = 1, vehicleCullDist = 260 } = {}) {
    this.trafficDensity = Math.max(0.25, Math.min(1, trafficDensity));
    this.vehicleCullDist = Math.max(110, vehicleCullDist);
  }

  initAmbientTraffic() {
    const AT = ['hatch', 'sedan', 'suv', 'sport', 'auto', 'hrgreen', 'sportbike', 'van'];
    for (let k = 0; k < 8; k++) {
      const dir = k % 2 ? -1 : 1;
      const platoonX = -95 + Math.floor(k / 2) * 34 + (dir > 0 ? 0 : 16);
      const car = createCarMesh(AT[k], platoonX, 44 + dir * 2.5, dir > 0 ? Math.PI / 2 : -Math.PI / 2, CAR_PAINTS[k % CAR_PAINTS.length], { sharedLights: true });
      this.scene.add(car);
      this.ai.push({ c: car, dir, x: platoonX, v: 9.5 });
    }

    const LN = [-88, 88, 132];
    const T2 = ['hatch', 'sedan', 'suv', 'auto', 'bike', 'sportbike', 'scooter', 'hrgreen', 'ebus', 'truck', 'container', 'van', 'premium'];
    LN.forEach((zc, li) => {
      [1, -1].forEach((dir) => {
        for (let k = 0; k < 4; k++) {
          const t = T2[(li * 8 + (dir > 0 ? 0 : 4) + k) % T2.length];
          const z = zc + dir * 2.5;
          const x = -80 + k * 34 + (dir > 0 ? 0 : 14);
          const car = createCarMesh(t, x, z, dir > 0 ? Math.PI / 2 : -Math.PI / 2, CAR_PAINTS[(k + li) % CAR_PAINTS.length], { sharedLights: true });
          this.scene.add(car);
          this.ai2.push({ c: car, dir, x: car.position.x, v: 8.5, sp: 8.5 + this.rnd() * 3.5, z });
        }
      });
    });

    // Barsat Road (z = 0, x = 295..520) & Sewah Highway (z = 460) & Karnal + Sonipat inner streets
    [
      { z: 0, minX: 295, maxX: 520, count: 4, laneOffset: 3.6 },
      { z: 460, minX: -48, maxX: 455, count: 4, laneOffset: 3.2 },
      { z: -440, minX: 185, maxX: 455, count: 2, laneOffset: 2.8 },
      { z: 350, minX: 210, maxX: 455, count: 2, laneOffset: 2.8 },
      { z: -960, minX: -110, maxX: 280, count: 3, laneOffset: 2.8 },
      { z: -1040, minX: -110, maxX: 280, count: 3, laneOffset: 2.8 },
      { z: 940, minX: -70, maxX: 280, count: 3, laneOffset: 2.8 },
      { z: 1040, minX: -70, maxX: 280, count: 3, laneOffset: 2.8 },
    ].forEach((lane, li) => {
      [1, -1].forEach((dir) => {
        for (let k = 0; k < lane.count; k++) {
          const t = T2[(li * 5 + k + (dir > 0 ? 1 : 3)) % T2.length];
          const x = lane.minX + ((lane.maxX - lane.minX) / lane.count) * k;
          const z = lane.z + dir * lane.laneOffset;
          const car = createCarMesh(t, x, z, dir > 0 ? Math.PI / 2 : -Math.PI / 2, CAR_PAINTS[(k + li) % CAR_PAINTS.length], { sharedLights: true });
          this.scene.add(car);
          this.ai2.push({ c: car, dir, x, v: 8, sp: 8 + this.rnd() * 4, z, minX: lane.minX, maxX: lane.maxX });
        }
      });
    });
  }

  initFlyoverTraffic() {
    const types = ['sedan', 'suv', 'hatch', 'premium', 'sport', 'van', 'truck', 'bus', 'sportbike'];
    PANIPAT_FLYOVERS.forEach((fo, fi) => {
      if (fo.openStartCap || fo.rampStart === fo.deckStart || fo.deckEnd === fo.rampEnd) return;
      const spanStart = fo.rampStart - 6;
      const spanEnd = fo.rampEnd + 6;
      const isMainExp = fo.id === 'haryana_elevated_main';
      const slotsPerDir = isMainExp ? [0.18, 0.5, 0.82] : [0.3];
      slotsPerDir.forEach((frac, si) => {
        [1, -1].forEach((dir, di) => {
          const type = types[(fi * 3 + si * 2 + di) % types.length];
          const adjFrac = dir > 0 ? frac : 1 - frac;
          const s = spanStart + (spanEnd - spanStart) * adjFrac;
          const laneOff = dir * (isMainExp ? 2.4 : 1.9);
          const x = fo.axis === 'x' ? s : fo.crossCenter + laneOff;
          const z = fo.axis === 'x' ? fo.crossCenter + laneOff : s;
          const heading =
            fo.axis === 'x'
              ? dir > 0
                ? Math.PI / 2
                : -Math.PI / 2
              : dir > 0
                ? 0
                : Math.PI;
          const car = createCarMesh(type, x, z, heading, CAR_PAINTS[(fi * 3 + si + di + 1) % CAR_PAINTS.length], { sharedLights: true });
          car.rotation.order = 'YXZ';
          this.scene.add(car);
          this.flyoverCars.push({ c: car, fo, dir, s, spanStart, spanEnd, laneOff, sp: isMainExp ? 15 + si * 1.5 : 11 + fi * 1.5 });
        });
      });
    });

    // Interchange Loop Cars driving smoothly up Barsat North Slip Ramp -> Elevated Expressway -> Barsat South Exit Ramp
    const icLoopPts = [
      [414, -21],
      [320, -21],
      [297.4, -18],
      [297.4, 18],
      [320, 21],
      [414, 21],
    ];
    [
      { type: 'suv', k: 0, sp: 10.5 },
      { type: 'sportbike', k: 1, sp: 12.0 },
      { type: 'bus', k: 2, sp: 9.0 },
    ].forEach((spec, idx) => {
      const [sx, sz] = icLoopPts[spec.k];
      const next = icLoopPts[(spec.k + 1) % icLoopPts.length];
      const h = Math.atan2(next[0] - sx, next[1] - sz);
      const car = createCarMesh(spec.type, sx, sz, h, CAR_PAINTS[(idx + 4) % CAR_PAINTS.length], { sharedLights: true });
      car.rotation.order = 'YXZ';
      this.scene.add(car);
      this.interchangeCars.push({ c: car, pts: icLoopPts, k: (spec.k + 1) % icLoopPts.length, h, y: 0, sp: spec.sp });
    });
  }

  initKarnalTollTraffic() {
    // Inter-city NH-44 highway vehicles traversing Panipat <-> Karnal (-120) and Panipat <-> Sonipat (0)
    // and passing cleanly through all 3 Toll Plazas: (-120, -355), (-120, -685), and (0, 690)
    const specs = [
      { type: 'suv', x: -123, z: -235, dir: -1, sp: 12.5, minZ: -1020, maxZ: -196, tolls: [-355, -685] },
      { type: 'truck', x: -123, z: -610, dir: -1, sp: 10.0, minZ: -1020, maxZ: -196, tolls: [-355, -685] },
      { type: 'sedan', x: -117, z: -760, dir: 1, sp: 12.0, minZ: -1020, maxZ: -196, tolls: [-355, -685] },
      { type: 'bus', x: -117, z: -310, dir: 1, sp: 9.5, minZ: -1020, maxZ: -196, tolls: [-355, -685] },
      { type: 'truck', x: 3.0, z: 540, dir: 1, sp: 10.5, minZ: 468, maxZ: 1025, tolls: [690] },
      { type: 'suv', x: 3.0, z: 790, dir: 1, sp: 12.0, minZ: 468, maxZ: 1025, tolls: [690] },
      { type: 'sedan', x: -3.0, z: 910, dir: -1, sp: 12.0, minZ: 468, maxZ: 1025, tolls: [690] },
      { type: 'bus', x: -3.0, z: 620, dir: -1, sp: 9.5, minZ: 468, maxZ: 1025, tolls: [690] },
    ];
    specs.forEach((spSpec, idx) => {
      const car = createCarMesh(
        spSpec.type,
        spSpec.x,
        spSpec.z,
        spSpec.dir > 0 ? 0 : Math.PI,
        CAR_PAINTS[(idx + 2) % CAR_PAINTS.length],
        { sharedLights: true }
      );
      this.scene.add(car);
      this.tollCars.push({
        c: car,
        x: spSpec.x,
        z: spSpec.z,
        dir: spSpec.dir,
        sp: spSpec.sp,
        v: spSpec.sp,
        minZ: spSpec.minZ,
        maxZ: spSpec.maxZ,
        tolls: spSpec.tolls,
        boothPause: 0,
        active: false,
      });
    });
  }

  getTollActiveVehicles() {
    const tollZList = [-355, -685, 690];
    this._tollActiveBuf.length = 0;
    for (let i = 0; i < this.tollCars.length; i++) {
      const tc = this.tollCars[i];
      if (!tc.c.visible) continue;
      if (Math.abs(tc.z - -355) < 14 || Math.abs(tc.z - -685) < 14 || Math.abs(tc.z - 690) < 14) {
        this._tollActiveBuf.push({ active: true, x: tc.x, z: tc.z, mesh: tc.c });
      }
    }
    for (let i = 0; i < this.buses.length; i++) {
      const b = this.buses[i].c;
      if (!b.visible) continue;
      const bz = b.position.z;
      if (Math.abs(bz - -355) < 16 || Math.abs(bz - -685) < 16 || Math.abs(bz - 690) < 16) {
        this._tollActiveBuf.push({ active: true, x: b.position.x, z: bz, mesh: b });
      }
    }
    return this._tollActiveBuf;
  }

  initScheduledBuses() {
    const busNames = ['अस्पताल', 'करनाल इंटरसिटी', 'घरोंडा e-BUS', 'सोनीपत एक्सप्रेस'];
    const busTypes = ['ebus', 'hrgreen', 'ebus', 'hrgreen'];
    const busColors = [0x2ea043, 0x15803d, 0x2ea043, 0x15803d];
    busColors.forEach((c, i) => {
      const bx = 207 + i * 7;
      const bus = createCarMesh(busTypes[i], bx, -26, 0, c, { sharedLights: true });
      this.scene.add(bus);

      const far = i % 2 ? -150 : 50;
      const tex = createSignTexture('शहर सेवा ' + (i + 1) + ' → ' + busNames[i], 512, 94, i % 2 ? '#15803d' : '#c0392b', '#fff', 46);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 1.1),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
      );
      signMesh.position.set(bx, 5.2, -8.2);
      this.scene.add(signMesh);

      this.buses.push({
        c: bus,
        i,
        bx,
        bz: -26,
        label: busNames[i],
        route: [
          [bx, -26],
          [bx, -12],
          [190, -12],
          [190, far],
        ],
        k: 0,
        s: 'dwell',
        t: 6 + i * 12,
        dw: 22,
        h: 0,
        curSp: 0,
        pax: [
          this.npcManager.spawnStationPassenger(bx + 2.5, -14, bx + 1.5, -23, 0),
          this.npcManager.spawnStationPassenger(bx + 3, -15, bx + 1.6, -23.5, 0),
        ],
      });
    });

    // Sewah Bus Stand Fleet (Green Haryana Roadways & City Buses continuously serving bays 1-6)
    for (let i = 0; i < 6; i++) {
      const bayX = 92 + i * 11;
      const bayZ = 474;
      const isGreenHr = i % 2 === 0;
      const bType = isGreenHr ? 'hrgreen' : i % 3 === 1 ? 'bus' : 'privatebus';
      const bCol = isGreenHr ? 0x15803d : i % 3 === 1 ? 0x0ea5e9 : 0xeae6dc;
      const bus = createCarMesh(bType, bayX, bayZ, Math.PI, bCol, { sharedLights: true });
      this.scene.add(bus);

      const route =
        i % 2 === 0
          ? [
            [bayX, bayZ],
            [bayX, 460],
            [360, 460],
            [360, 0],
            [515, 0],
          ]
          : [
            [bayX, bayZ],
            [bayX, 460],
            [205, 460],
            [205, 250],
            [0, 250],
          ];

      this.buses.push({
        c: bus,
        i: 4 + i,
        bx: bayX,
        bz: bayZ,
        isSewah: true,
        label: 'Sewah Express',
        route,
        k: 0,
        s: 'dwell',
        t: 4 + i * 7,
        dw: 18,
        h: Math.PI,
        curSp: 0,
        pax: [
          this.npcManager.spawnStationPassenger(bayX - 1.5, 480, bayX - 1.2, 474, 0),
          this.npcManager.spawnStationPassenger(bayX + 1.5, 480, bayX + 1.2, 474, 0),
        ],
      });
    }

    // 3 Dedicated Inter-City Green Haryana Roadways Routes connecting Panipat <-> Karnal <-> Sonipat
    [
      {
        label: 'Panipat ↔ Karnal NH-44 Green Express',
        bx: 185,
        bz: -1160,
        h: 0,
        sp: 12.5,
        route: [
          [185, -1160],
          [185, -1145],
          [120, -1145],
          [120, -860],
          [-116, -860],
          [-116, -580],
          [-116, -230],
          [-116, 44],
          [0, 44],
          [0, 460],
          [82, 460],
          [82, 474],
        ],
      },
      {
        label: 'Panipat ↔ Sonipat NH-44 Green Express',
        bx: -118,
        bz: 1164,
        h: Math.PI,
        sp: 12.5,
        route: [
          [-118, 1164],
          [-118, 1145],
          [-80, 1145],
          [-80, 1040],
          [4, 1040],
          [4, 840],
          [4, 460],
          [71, 460],
          [71, 474],
        ],
      },
      {
        label: 'Karnal ↔ Sonipat Expressway Green Deluxe',
        bx: 196,
        bz: -1160,
        h: 0,
        sp: 14,
        route: [
          [196, -1160],
          [196, -1145],
          [292, -1145],
          [292, -260],
          [292, 0],
          [335, 6],
          [292, 12],
          [292, 1040],
          [-76, 1040],
          [-76, 1145],
          [-107, 1145],
          [-107, 1164],
        ],
      },
    ].forEach((rb, idx) => {
      const bus = createCarMesh('hrgreen', rb.bx, rb.bz, rb.h, 0x15803d, { sharedLights: true });
      this.scene.add(bus);
      this.buses.push({
        c: bus,
        i: 10 + idx,
        bx: rb.bx,
        bz: rb.bz,
        isSewah: true,
        isIntercity: true,
        label: rb.label,
        sp: rb.sp,
        curSp: 0,
        route: rb.route,
        k: 0,
        s: 'dwell',
        t: 5 + idx * 5,
        dw: 14,
        h: rb.h,
        pax: [
          this.npcManager.spawnStationPassenger(rb.bx - 1.5, rb.bz - 4, rb.bx - 1.0, rb.bz - 1.5, 0),
        ],
      });
    });
  }

  findNearTrafficCar(x, z, y = 0) {
    return (
      [
        ...this.ai.map((a) => a.c),
        ...this.ai2.filter((a) => a.c.visible).map((a) => a.c),
        ...this.buses.map((b) => b.c),
        ...this.flyoverCars.map((f) => f.c),
        ...this.interchangeCars.map((ic) => ic.c),
        ...this.tollCars.filter((t) => t.c.visible).map((t) => t.c),
      ].find(
        (c) => Math.hypot(c.position.x - x, c.position.z - z) < 4.5 && Math.abs((c.position.y || 0) - y) < 2.4
      ) || null
    );
  }

  claimVehicle(car) {
    if (this.vehicleManager.cars.includes(car)) return;
    let idx = this.ai.findIndex((a) => a.c === car);
    if (idx >= 0) this.ai.splice(idx, 1);
    idx = this.ai2.findIndex((a) => a.c === car);
    if (idx >= 0) this.ai2.splice(idx, 1);
    idx = this.flyoverCars.findIndex((f) => f.c === car);
    if (idx >= 0) this.flyoverCars.splice(idx, 1);
    idx = this.interchangeCars.findIndex((ic) => ic.c === car);
    if (idx >= 0) this.interchangeCars.splice(idx, 1);
    idx = this.tollCars.findIndex((t) => t.c === car);
    if (idx >= 0) this.tollCars.splice(idx, 1);
    idx = this.buses.findIndex((b) => b.c === car);
    if (idx >= 0) {
      this.buses[idx].pax.forEach((p) => {
        p.o.g.visible = false;
        p.s = 'h';
      });
      this.buses.splice(idx, 1);
    }
    car.userData.h = car.rotation.y;
    car.userData.v = 0;
    car.rotation.z = 0;
    car.userData.home = { x: car.position.x, z: car.position.z, h: car.userData.h };
    this.vehicleManager.cars.push(car);
  }

  spawnEmergency(color, kind, x, z, n) {
    const a = this.rnd() * 6.28;
    const car = createCarMesh('suv', x + Math.cos(a) * 90, z + Math.sin(a) * 90, 0, color);
    const m1 = makeMat(0x2a5aff, { emissive: 0x2a5aff, emissiveIntensity: 2 });
    const m2 = makeMat(0xff2a2a, { emissive: 0xff2a2a, emissiveIntensity: 2 });
    car.add(
      makeMesh(new THREE.BoxGeometry(0.7, 0.2, 0.4), m1, -0.4, 2.1, 0, false),
      makeMesh(new THREE.BoxGeometry(0.7, 0.2, 0.4), m2, 0.4, 2.1, 0, false)
    );
    this.scene.add(car);
    this.emerg.push({ car, kind, x, z, n, s: 0, t: 0, m1, m2 });
  }

  triggerIncident(player, x, z, fatal, n, toast) {
    player.wanted = Math.min(3, (player.wanted || 0) + 1);
    this.wantedT = 50;
    toast(
      fatal
        ? 'A pedestrian was fatally hit. Police and ambulance are on the way.'
        : 'A pedestrian was hit. Police and ambulance are on the way.'
    );
    this.audioSystem.ding();
    if (this.emerg.length < 4) {
      this.spawnEmergency(0x2a4f9a, 'police', x, z, n);
      this.spawnEmergency(0xf4f4f4, 'ambulance', x, z, n);
    }
  }

  _computeForwardClearSpeed(mesh, dirX, dirZ, baseTarget, obsBuf, vehMeta = null, triggerHorn = null) {
    let tgt = baseTarget;
    if (tgt <= 0) return 0;
    const myU = mesh.userData;
    const myL = myU?.T?.l || 4.4;
    const myW = myU?.T?.w || 1.9;
    const mx = mesh.position.x;
    const mz = mesh.position.z;
    const myY = mesh.position.y || 0;

    for (let j = 0; j < obsBuf.length; j++) {
      const ob = obsBuf[j];
      const o = ob.c;
      if (!o || o === mesh || !o.visible) continue;
      if (Math.abs((o.position.y || 0) - myY) > 2.2) continue;
      const dx = o.position.x - mx;
      const dz = o.position.z - mz;
      const ahead = dx * dirX + dz * dirZ;
      if (ahead <= 0.2 || ahead > 22) continue;
      const lat = Math.abs(dx * dirZ - dz * dirX);
      const ou = o.userData;
      const oW = ou?.T?.w || 1.9;
      const oL = ou?.T?.l || 4.4;
      const laneReach = (myW + oW) * 0.5 + 0.45;
      if (lat < laneReach) {
        // Natural urban following distance scaled by vehicle sizes (no huge air gaps, zero overlap)
        const minGap = (myL + oL) * 0.5 + 1.25;
        if (ahead < minGap + 6.2) {
          tgt = Math.min(tgt, Math.max(0, (ahead - minGap) * 1.15));
          if (ahead < minGap + 1.8 && vehMeta && triggerHorn) {
            triggerHorn(vehMeta, mesh);
          }
        }
      }
    }
    return tgt;
  }

  _separateGroundVehicles(player, drivingCar, obsBuf) {
    const px = player.x;
    const pz = player.z;
    const n = obsBuf.length;
    for (let i = 0; i < n; i++) {
      const A = obsBuf[i];
      const ca = A.c;
      if (!ca || !ca.visible || ca === drivingCar) continue;
      if ((ca.position.x - px) ** 2 + (ca.position.z - pz) ** 2 > 76 * 76) continue;
      const ua = ca.userData;
      const wa = (ua?.T?.w || 1.9) * 0.48;
      const la = Math.max(0, (ua?.T?.l || 4.2) * 0.46 - wa);
      const ha = ua?.h ?? ca.rotation.y ?? 0;
      const fxa = Math.sin(ha);
      const fza = Math.cos(ha);

      for (let j = i + 1; j < n; j++) {
        const B = obsBuf[j];
        const cb = B.c;
        if (!cb || !cb.visible || cb === drivingCar) continue;
        if (Math.abs((ca.position.y || 0) - (cb.position.y || 0)) > 2.2) continue;
        const ub = cb.userData;
        const wb = (ub?.T?.w || 1.9) * 0.48;
        const lb = Math.max(0, (ub?.T?.l || 4.2) * 0.46 - wb);
        const minSum = wa + wb;
        const maxReach = la + lb + minSum + 0.35;
        const adx = ca.position.x - cb.position.x;
        const adz = ca.position.z - cb.position.z;
        if (adx * adx + adz * adz > maxReach * maxReach) continue;

        const hb = ub?.h ?? cb.rotation.y ?? 0;
        const fxb = Math.sin(hb);
        const fzb = Math.cos(hb);

        let bestPen = 0;
        let bestNx = 0;
        let bestNz = 0;
        for (let s1 = -1; s1 <= 1; s1++) {
          const p1x = ca.position.x + fxa * la * s1;
          const p1z = ca.position.z + fza * la * s1;
          const tProj = Math.max(-lb, Math.min(lb, (p1x - cb.position.x) * fxb + (p1z - cb.position.z) * fzb));
          const c2x = cb.position.x + fxb * tProj;
          const c2z = cb.position.z + fzb * tProj;
          const dx = p1x - c2x;
          const dz = p1z - c2z;
          const d = Math.hypot(dx, dz);
          if (d < minSum && d > 0.001) {
            const pen = minSum - d;
            if (pen > bestPen) {
              bestPen = pen;
              bestNx = dx / d;
              bestNz = dz / d;
            }
          }
        }

        if (bestPen > 0.01) {
          const push = Math.min(bestPen + 0.02, 0.48);
          const aMovable = A.kind !== 'parked';
          const bMovable = B.kind !== 'parked';
          const waShare = aMovable && bMovable ? 0.5 : aMovable ? 1 : 0;
          const wbShare = aMovable && bMovable ? 0.5 : bMovable ? 1 : 0;
          if (waShare > 0) {
            ca.position.x += bestNx * push * waShare;
            ca.position.z += bestNz * push * waShare;
            if (A.kind === 'x') A.meta.x = ca.position.x;
            if (A.kind === 'toll') A.meta.z = ca.position.z;
          }
          if (wbShare > 0) {
            cb.position.x -= bestNx * push * wbShare;
            cb.position.z -= bestNz * push * wbShare;
            if (B.kind === 'x') B.meta.x = cb.position.x;
            if (B.kind === 'toll') B.meta.z = cb.position.z;
          }
        }
      }
    }
  }

  update(dt, { player, drivingCar, ewLight, barClosed, toast }) {
    this._frame++;
    const cullEff = Math.max(105, this.vehicleCullDist);
    const cullSq = cullEff * cullEff;
    const detailSq = Math.max(24, cullEff * 0.34) ** 2;

    const triggerAiHorn = (vehMeta, mesh) => {
      if ((vehMeta._hornCd || 0) > 0 || !mesh.visible || !this.audioSystem?.playHorn) return;
      const dx = mesh.position.x - player.x;
      const dz = mesh.position.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 85) return;
      vehMeta._hornCd = 6.5 + this.rnd() * 4.5;
      const pan = Math.max(-0.8, Math.min(0.8, dx / 45));
      this.audioSystem.playHorn(mesh.userData?.type || 'car', dist, pan, false);
    };

    // Build shared ground obstacle buffer once per frame (zero heap churn)
    const obsBuf = this._groundObsBuf;
    let obsLen = 0;
    const pushObs = (c, meta, kind) => {
      if (!c || !c.visible) return;
      if (obsLen < obsBuf.length) {
        const slot = obsBuf[obsLen++];
        slot.c = c;
        slot.meta = meta;
        slot.kind = kind;
      } else {
        obsBuf.push({ c, meta, kind });
        obsLen++;
      }
    };
    for (let k = 0; k < this.ai.length; k++) pushObs(this.ai[k].c, this.ai[k], 'x');
    for (let k = 0; k < this.ai2.length; k++) pushObs(this.ai2[k].c, this.ai2[k], 'x');
    for (let k = 0; k < this.buses.length; k++) pushObs(this.buses[k].c, this.buses[k], 'bus');
    for (let k = 0; k < this.tollCars.length; k++) pushObs(this.tollCars[k].c, this.tollCars[k], 'toll');
    const parkedCars = this.vehicleManager?.cars || [];
    for (let k = 0; k < parkedCars.length; k++) {
      if (parkedCars[k] !== drivingCar) pushObs(parkedCars[k], null, 'parked');
    }
    if (drivingCar) pushObs(drivingCar, null, 'player');
    obsBuf.length = obsLen;

    // AI 1 on z = 44 (never despawn/hide right in front of the player)
    const aiArr = this.ai;
    for (let i = 0; i < aiArr.length; i++) {
      const a = aiArr[i];
      if (a._hornCd > 0) a._hornCd -= dt;
      const dSqCur = (a.c.position.x - player.x) ** 2 + (a.c.position.z - player.z) ** 2;
      if ((i % 10) / 10 >= this.trafficDensity) {
        if (this._frame <= 1 || !a.c.visible || dSqCur > cullSq) {
          a.c.visible = false;
          continue;
        }
      }
      if (dSqCur > cullSq) {
        a.c.visible = false;
        if ((this._frame + i) % 4 !== 0) continue;
        a.x += a.dir * a.v * (dt * 4);
        if (a.x > 240) a.x = -230;
        if (a.x < -230) a.x = 240;
        a.c.position.x = a.x;
        continue;
      }
      if (a.impactPause > 0) a.impactPause = Math.max(0, a.impactPause - dt);
      let tgt = a.impactPause > 0 ? 0 : 9;
      if (dSqCur < cullSq && tgt > 0) {
        const xb = a.dir > 0 ? -166 : -143;
        const dB = (xb - a.x) * a.dir;
        if (barClosed && dB > -0.5 && dB < 30) tgt = Math.min(tgt, Math.max(0, dB - 2) * 0.5);

        const xl = a.dir > 0 ? -9 : 9;
        const dL = (xl - a.x) * a.dir;
        if (ewLight !== 'G' && dL > -0.5 && dL < 18) tgt = Math.min(tgt, Math.max(0, dL - 1.5) * 0.9);

        tgt = this._computeForwardClearSpeed(a.c, a.dir, 0, tgt, obsBuf, a, triggerAiHorn);
      }

      const aiAccel = tgt < a.v ? 6.4 : 3.8;
      a.v += (tgt - a.v) * Math.min(1, dt * aiAccel);
      a.x += a.dir * a.v * dt;
      if (a.x > 240) a.x = -230;
      if (a.x < -230) a.x = 240;
      a.c.position.x = a.x;
      const aiVisSq = (a.x - player.x) ** 2 + (a.c.position.z - player.z) ** 2;
      a.c.visible = aiVisSq <= cullSq;
      if (a.c.visible) setVehicleLod(a.c, aiVisSq <= detailSq);
    }

    // AI 2 on secondary roads (never blink cars out inside 145m player view)
    const rush = (player.t > 480 && player.t < 600) || (player.t > 1020 && player.t < 1140);
    const dens = (rush ? 1 : player.t < 330 || player.t > 1260 ? 0.35 : 0.7) * this.trafficDensity;
    const ai2Arr = this.ai2;
    for (let i = 0; i < ai2Arr.length; i++) {
      const a = ai2Arr[i];
      if (a._hornCd > 0) a._hornCd -= dt;
      const dSqCur = (a.x - player.x) ** 2 + (a.z - player.z) ** 2;
      if ((i % 10) / 10 >= dens) {
        if (this._frame <= 1 || !a.c.visible || dSqCur > cullSq) {
          a.c.visible = false;
          continue;
        }
      }
      if (dSqCur > cullSq) {
        a.c.visible = false;
        if ((this._frame + i) % 4 !== 0) continue;
        a.x += a.dir * a.v * (dt * 4);
        const minX = a.minX !== undefined ? a.minX : -130;
        const mxx = a.maxX !== undefined ? a.maxX : a.z > 100 ? 110 : a.z > 0 ? 138 : 165;
        if (a.x > mxx) a.x = minX;
        if (a.x < minX) a.x = mxx;
        a.c.position.x = a.x;
        continue;
      }
      if (a.impactPause > 0) a.impactPause = Math.max(0, a.impactPause - dt);
      let tg = a.impactPause > 0 ? 0 : a.sp * (rush ? 0.6 : 1);
      if (dSqCur < cullSq && tg > 0) {
        for (let k = -1; k <= 1; k += 2) {
          const xi = k * 88;
          const dL = (xi - a.dir * 8 - a.x) * a.dir;
          if (ewLight !== 'G' && dL > -0.5 && dL < 16) tg = Math.min(tg, Math.max(0, dL - 1.5) * 0.9);
        }
        // Yield at railway fatak crossing on Barsat Rd (x=260) & West Loop (x=-154) when barriers close
        if (barClosed) {
          const dEastCr = (260 - a.dir * 10 - a.x) * a.dir;
          if (a.z === 0 && dEastCr > -0.5 && dEastCr < 20) tg = Math.min(tg, Math.max(0, dEastCr - 2) * 0.7);
          const dWestCr = (-154 - a.dir * 10 - a.x) * a.dir;
          if (Math.abs(a.z) < 160 && dWestCr > -0.5 && dWestCr < 20) tg = Math.min(tg, Math.max(0, dWestCr - 2) * 0.7);
        }
        tg = this._computeForwardClearSpeed(a.c, a.dir, 0, tg, obsBuf, a, triggerAiHorn);
      }
      const ai2Accel = tg < a.v ? 6.4 : 3.8;
      a.v += (tg - a.v) * Math.min(1, dt * ai2Accel);
      a.x += a.dir * a.v * dt;
      const minX = a.minX !== undefined ? a.minX : -130;
      const mxx = a.maxX !== undefined ? a.maxX : a.z > 100 ? 110 : a.z > 0 ? 138 : 165;
      if (a.x > mxx) a.x = minX;
      if (a.x < minX) a.x = mxx;
      a.c.position.x = a.x;
      const ai2VisSq = (a.x - player.x) ** 2 + (a.z - player.z) ** 2;
      a.c.visible = ai2VisSq <= cullSq;
      if (a.c.visible) setVehicleLod(a.c, ai2VisSq <= detailSq);
    }

    // Scheduled buses (smooth braking & steering, obstacle yield, Green Haryana Roadways intercity service)
    this.buses.forEach((b) => {
      if (b._hornCd > 0) b._hornCd -= dt;
      if (b.impactPause > 0) b.impactPause = Math.max(0, b.impactPause - dt);
      if (b.s === 'dwell') {
        b.t -= dt;
        b.curSp = 0;
        if (b.t <= 0) {
          b.s = 'go';
          b.k = 1;
        }
      } else if (b.s === 'turn') {
        b.t -= dt;
        b.curSp = 0;
        if (b.t <= 0) {
          b.s = 'back';
          b.k = b.route.length - 2;
        }
      } else {
        const tg = b.route[b.k];
        const dx = tg[0] - b.c.position.x;
        const dz = tg[1] - b.c.position.z;
        const d = Math.hypot(dx, dz);
        const df = normalizeAngle(Math.atan2(dx, dz) - b.h);
        b.h += Math.max(-2.1 * dt, Math.min(2.1 * dt, df));
        const cruise = b.sp || 8.5;
        let tgtBusSp = b.impactPause > 0 ? 0 : cruise * Math.max(0.25, Math.cos(df));

        const fx = Math.sin(b.h);
        const fz = Math.cos(b.h);
        tgtBusSp = this._computeForwardClearSpeed(b.c, fx, fz, tgtBusSp, obsBuf, b, triggerAiHorn);
        b.curSp = (b.curSp || 0) + (tgtBusSp - (b.curSp || 0)) * Math.min(1, dt * 4.2);

        if (d > 1.0) {
          b.c.position.x += Math.sin(b.h) * b.curSp * dt;
          b.c.position.z += Math.cos(b.h) * b.curSp * dt;
        } else if (b.s === 'go') {
          b.k++;
          if (b.k >= b.route.length) {
            b.s = 'turn';
            b.t = 6;
            const dPlayer = Math.hypot(player.x - b.c.position.x, player.z - b.c.position.z);
            this.audioSystem?.playAirBrake?.(dPlayer);
          }
        } else {
          b.k--;
          if (b.k < 0) {
            b.s = 'dwell';
            b.t = b.dw;
            b.curSp = 0;
            const dPlayer = Math.hypot(player.x - b.bx, player.z - (b.bz ?? -26));
            this.audioSystem?.playAirBrake?.(dPlayer);
            if (dPlayer < 95) {
              toast(
                b.isIntercity
                  ? `Haryana Roadways (Green): ${b.label} arrived`
                  : b.isSewah
                    ? `Sewah Bus Stand: Bay ${b.i - 3} bus arrived`
                    : `Announcement: City Service ${b.i + 1} now at bay ${b.i + 1}`
              );
              this.audioSystem.ding();
            }
          }
        }
        b.c.rotation.y = b.h;
      }

      const busDistSq = (b.c.position.x - player.x) ** 2 + (b.c.position.z - player.z) ** 2;
      b.c.visible = busDistSq <= cullSq;
      if (b.c.visible) {
        setVehicleLod(b.c, busDistSq <= detailSq);
        const ph = b.s === 'dwell' ? (b.t > b.dw - 7 ? 1 : 2) : 0;
        const door = b.c.userData?.doorPivot;
        if (door) {
          const tgtDoorAngle = b.s === 'dwell' && b.t > 1.2 ? -1.18 : 0;
          door.rotation.y += (tgtDoorAngle - door.rotation.y) * Math.min(1, dt * 6);
        }
        b.pax.forEach((p) => this.npcManager.stepStationPassenger(p, ph, dt));
      }
    });

    // Flyover elevated traffic (smooth ramp climb, flat deck cruise, ramp descent)
    for (let fi = 0; fi < this.flyoverCars.length; fi++) {
      const f = this.flyoverCars[fi];
      const fo = f.fo;
      const preDSq = (f.c.position.x - player.x) ** 2 + (f.c.position.z - player.z) ** 2;
      if (preDSq > cullSq) {
        f.c.visible = false;
        if ((this._frame + fi) % 4 !== 0) continue;
        f.s += f.dir * f.sp * (dt * 4);
        if (f.s > f.spanEnd) f.s = f.spanStart;
        if (f.s < f.spanStart) f.s = f.spanEnd;
        if (fo.axis === 'x') f.c.position.set(f.s, 0, fo.crossCenter + f.laneOff);
        else f.c.position.set(fo.crossCenter + f.laneOff, 0, f.s);
        continue;
      }
      let speed = f.sp;
      for (let fj = 0; fj < this.flyoverCars.length; fj++) {
        const fb = this.flyoverCars[fj];
        if (fb === f || fb.fo !== fo || fb.dir !== f.dir || !fb.c.visible) continue;
        const gap = (fb.s - f.s) * f.dir;
        const fMin = ((f.c.userData?.T?.l || 4.4) + (fb.c.userData?.T?.l || 4.4)) * 0.5 + 1.5;
        if (gap > 0 && gap < fMin + 6.5) {
          speed = Math.min(speed, Math.max(0, (gap - fMin) * 1.1));
        }
      }
      if (drivingCar && Math.abs((drivingCar.position.y || 0) - (f.c.position.y || 0)) < 2.4) {
        const dcAxis = fo.axis === 'x' ? drivingCar.position.x : drivingCar.position.z;
        const dcCross = fo.axis === 'x' ? drivingCar.position.z : drivingCar.position.x;
        const gap = (dcAxis - f.s) * f.dir;
        if (Math.abs(dcCross - (fo.crossCenter + f.laneOff)) < 2.8 && gap > 0 && gap < 14) {
          speed = Math.min(speed, Math.max(0, gap - 6) * 0.9);
        }
      }
      f.s += f.dir * speed * dt;
      if (f.s > f.spanEnd) f.s = f.spanStart;
      if (f.s < f.spanStart) f.s = f.spanEnd;

      let y = 0;
      let pitch = 0;
      if (f.s >= fo.deckStart && f.s <= fo.deckEnd) {
        y = fo.deckHeight;
      } else if (f.s >= fo.rampStart && f.s < fo.deckStart) {
        const t = (f.s - fo.rampStart) / (fo.deckStart - fo.rampStart);
        y = t * fo.deckHeight;
        pitch = -f.dir * Math.atan2(fo.deckHeight, fo.deckStart - fo.rampStart);
      } else if (f.s > fo.deckEnd && f.s <= fo.rampEnd) {
        const t = (fo.rampEnd - f.s) / (fo.rampEnd - fo.deckEnd);
        y = t * fo.deckHeight;
        pitch = f.dir * Math.atan2(fo.deckHeight, fo.rampEnd - fo.deckEnd);
      }

      if (fo.axis === 'x') {
        f.c.position.set(f.s, y, fo.crossCenter + f.laneOff);
      } else {
        f.c.position.set(fo.crossCenter + f.laneOff, y, f.s);
      }
      f.c.rotation.x = pitch;
      const fVisSq = (f.c.position.x - player.x) ** 2 + (f.c.position.z - player.z) ** 2;
      f.c.visible = fVisSq <= cullSq;
      if (f.c.visible) setVehicleLod(f.c, fVisSq <= detailSq);
    }

    // Barsat Interchange Slip Ramp AI vehicles (seamless transition between city road and elevated expressway)
    for (let ii = 0; ii < this.interchangeCars.length; ii++) {
      const ic = this.interchangeCars[ii];
      const tg = ic.pts[ic.k];
      const dx = tg[0] - ic.c.position.x;
      const dz = tg[1] - ic.c.position.z;
      const dist = Math.hypot(dx, dz);
      const df = normalizeAngle(Math.atan2(dx, dz) - ic.h);
      ic.h += Math.max(-2.6 * dt, Math.min(2.6 * dt, df));
      let curSp = ic.sp * Math.max(0.25, Math.cos(df));
      const ifx = Math.sin(ic.h);
      const ifz = Math.cos(ic.h);
      for (let ij = 0; ij < this.interchangeCars.length; ij++) {
        const ib = this.interchangeCars[ij];
        if (ib === ic || !ib.c.visible || Math.abs(ib.y - ic.y) > 2.2) continue;
        const rx = ib.c.position.x - ic.c.position.x;
        const rz = ib.c.position.z - ic.c.position.z;
        const ahead = rx * ifx + rz * ifz;
        const lat = Math.abs(rx * ifz - rz * ifx);
        if (ahead > 0 && ahead < 16 && lat < 3.2) {
          curSp = Math.min(curSp, Math.max(0, ahead - 7.5) * 0.85);
        }
      }
      if (drivingCar && Math.abs((drivingCar.position.y || 0) - ic.y) < 2.4 && Math.hypot(drivingCar.position.x - ic.c.position.x, drivingCar.position.z - ic.c.position.z) < 11) {
        curSp = 0;
      }
      if (dist > 1.2) {
        ic.c.position.x += Math.sin(ic.h) * curSp * dt;
        ic.c.position.z += Math.cos(ic.h) * curSp * dt;
      } else {
        ic.k = (ic.k + 1) % ic.pts.length;
      }
      let nextY = 0;
      let pitch = 0;
      for (let fi = 0; fi < PANIPAT_FLYOVERS.length; fi++) {
        const hit = evaluateFlyoverAt(PANIPAT_FLYOVERS[fi], ic.c.position.x, ic.c.position.z);
        if (hit && hit.y > nextY) {
          nextY = hit.y;
          if (hit.slope !== 0) {
            const dirSign = PANIPAT_FLYOVERS[fi].axis === 'x' ? Math.sin(ic.h) : Math.cos(ic.h);
            pitch = -hit.slope * dirSign;
          }
        }
      }
      ic.y = nextY;
      ic.c.position.y = nextY;
      ic.c.rotation.y = ic.h;
      ic.c.rotation.x = pitch;
      const icVisSq = (ic.c.position.x - player.x) ** 2 + (ic.c.position.z - player.z) ** 2;
      ic.c.visible = icVisSq <= cullSq;
      if (ic.c.visible) setVehicleLod(ic.c, icVisSq <= detailSq);
    }

    // Inter-City NH-44 highway traffic interacting with all 3 Toll Plazas (-355, -685, +690)
    for (let ti = 0; ti < this.tollCars.length; ti++) {
      const tc = this.tollCars[ti];
      const preTollSq = (tc.x - player.x) ** 2 + (tc.z - player.z) ** 2;
      if (preTollSq > cullSq) {
        tc.c.visible = false;
        if ((this._frame + ti) % 4 !== 0) continue;
        tc.z += tc.dir * tc.sp * (dt * 4);
        if (tc.z < tc.minZ) tc.z = tc.maxZ;
        if (tc.z > tc.maxZ) tc.z = tc.minZ;
        tc.c.position.set(tc.x, 0, tc.z);
        continue;
      }
      let tgtSp = tc.sp;
      let approachingAny = false;
      for (let pi = 0; pi < tc.tolls.length; pi++) {
        const distToll = (tc.tolls[pi] - tc.z) * tc.dir;
        if (distToll > 2 && distToll < 12) {
          approachingAny = true;
          if (tc.boothPause === 0) tc.boothPause = 0.7;
          if (tc.boothPause > 0) {
            tc.boothPause = Math.max(-1, tc.boothPause - dt);
            if (tc.boothPause <= 0) tc.boothPause = -1;
            tgtSp = 0;
          }
          break;
        }
      }
      if (!approachingAny && tc.boothPause < 0) {
        tc.boothPause = 0;
      }
      if (tc.impactPause > 0) {
        tc.impactPause = Math.max(0, tc.impactPause - dt);
        tgtSp = 0;
      }
      // Toll lane vehicle spacing + full cross-obstacle yield
      tgtSp = this._computeForwardClearSpeed(tc.c, 0, tc.dir, tgtSp, obsBuf, tc, triggerAiHorn);

      tc.v += (tgtSp - tc.v) * Math.min(1, dt * 3.2);
      tc.z += tc.dir * tc.v * dt;
      if (tc.z < tc.minZ) tc.z = tc.maxZ;
      if (tc.z > tc.maxZ) tc.z = tc.minZ;
      tc.c.position.set(tc.x, 0, tc.z);
      const tVisSq = (tc.x - player.x) ** 2 + (tc.z - player.z) ** 2;
      tc.c.visible = tVisSq <= cullSq;
      if (tc.c.visible) setVehicleLod(tc.c, tVisSq <= detailSq);
    }

      // Enforce mutual ground vehicle separation (zero overlapping traffic or parked cars)
      this._separateGroundVehicles(player, drivingCar, obsBuf);

    // Hit checks & vehicle bumps when driving (oriented hull capsules, tangential slide, suspension impulse, zero snap)
    if (drivingCar) {
      const u = drivingCar.userData;
      const carY = drivingCar.position.y || 0;
      const sp = Math.abs(u.v);
      if (sp >= 2.5) {
        const fx = Math.sin(u.h);
        const fz = Math.cos(u.h);
        const cx = drivingCar.position.x + fx * u.T.l * 0.35;
        const cz = drivingCar.position.z + fz * u.T.l * 0.35;
        const peds = this.npcManager.getAllHittablePedestrians();
        for (let pi = 0; pi < peds.length; pi++) {
          const n = peds[pi];
          if (n.down || !n.o.g.visible) continue;
          const g = n.o.g;
          if (Math.abs((g.position.y || 0) - carY) > 2.2) continue;
          if (Math.hypot(g.position.x - cx, g.position.z - cz) < u.T.w * 0.5 + 0.9) {
            n.down = true;
            n.fatal = sp > 13;
            g.rotation.x = -Math.PI / 2;
            g.position.x += fx * Math.min(3, sp * 0.15);
            g.position.z += fz * Math.min(3, sp * 0.15);
            u.v *= 0.65;
            this.triggerIncident(player, g.position.x, g.position.z, n.fatal, n, toast);
          }
        }
      }

      if (sp >= 0.4) {
        const w1 = (u.T?.w || 1.9) * 0.48;
        const l1 = Math.max(0, (u.T?.l || 4.2) * 0.46 - w1);
        const h1 = u.h ?? drivingCar.rotation.y;
        const fx1 = Math.sin(h1);
        const fz1 = Math.cos(h1);

        const bumpCar = (o, oppMeta = null) => {
          if (!o || o === drivingCar || !o.visible) return;
          if (Math.abs(carY - (o.position.y || 0)) > 2.2) return;
          const ou = o.userData;
          const w2 = (ou?.T?.w || 1.9) * 0.48;
          const l2 = Math.max(0, (ou?.T?.l || 4.2) * 0.46 - w2);
          const minSum = w1 + w2;
          // Fast broadphase reject using bounding radii
          const approxX = drivingCar.position.x - o.position.x;
          const approxZ = drivingCar.position.z - o.position.z;
          const maxReach = l1 + l2 + minSum + 0.5;
          if (approxX * approxX + approxZ * approxZ > maxReach * maxReach) return;

          const h2 = ou?.h ?? o.rotation.y ?? 0;
          const fx2 = Math.sin(h2);
          const fz2 = Math.cos(h2);

          // Continuous segment-capsule distance along opponent centerline (zero gaps along long bus/truck sides)
          let bestPen = 0;
          let bestNx = 0;
          let bestNz = 0;
          const ox = o.position.x;
          const oz = o.position.z;
          for (let s1 = -1; s1 <= 1; s1 += 1) {
            const p1x = drivingCar.position.x + fx1 * l1 * s1;
            const p1z = drivingCar.position.z + fz1 * l1 * s1;
            const tProj = Math.max(-l2, Math.min(l2, (p1x - ox) * fx2 + (p1z - oz) * fz2));
            const c2x = ox + fx2 * tProj;
            const c2z = oz + fz2 * tProj;
            const dx = p1x - c2x;
            const dz = p1z - c2z;
            const d = Math.hypot(dx, dz);
            if (d < minSum && d > 0.001) {
              const pen = minSum - d;
              if (pen > bestPen) {
                bestPen = pen;
                bestNx = dx / d;
                bestNz = dz / d;
              }
            }
          }

          if (bestPen > 0) {
            // Smooth mutually-split depenetration so neither vehicle overlaps or teleports
            const push = Math.min(bestPen + 0.02, 0.85);
            const oppHeavy = oppMeta && ou?.T?.category && (ou.T.category === 'bus' || ou.T.category === 'truck');
            const playerShare = oppMeta && !oppHeavy ? 0.65 : 1.0;
            drivingCar.position.x += bestNx * push * playerShare;
            drivingCar.position.z += bestNz * push * playerShare;
            if (playerShare < 1.0) {
              o.position.x -= bestNx * push * (1 - playerShare);
              o.position.z -= bestNz * push * (1 - playerShare);
              if (typeof oppMeta.x === 'number') oppMeta.x = o.position.x;
              if (typeof oppMeta.z === 'number') oppMeta.z = o.position.z;
            }
            player.x = drivingCar.position.x;
            player.z = drivingCar.position.z;

            // Directional impact projection: preserve tangential slide on scrapes; slow naturally on head-on
            const oppSp = oppMeta?.v ?? ou?.v ?? 0;
            const vx = fx1 * u.v;
            const vz = fz1 * u.v;
            const ovx = oppMeta?.dir !== undefined ? oppMeta.dir * oppSp : fx2 * oppSp;
            const ovz = oppMeta?.dir !== undefined ? 0 : fz2 * oppSp;
            const relVn = (vx - ovx) * bestNx + (vz - ovz) * bestNz;

            if (relVn < -0.25) {
              const headAlignment = Math.abs(fx1 * bestNx + fz1 * bestNz);
              const impactMag = Math.abs(relVn);
              // Decelerate along normal + slight damped rebound only on genuine head-on hits
              const dampen = Math.max(0.18, 1 - headAlignment * 0.72);
              if (headAlignment > 0.65 && impactMag > 6.5) {
                u.v = -Math.sign(u.v || 1) * Math.min(2.6, impactMag * 0.22);
              } else {
                u.v *= dampen;
              }
              // Feed natural suspension pitch & roll rock into VehicleController
              u.suspPitchV = (u.suspPitchV || 0) - Math.sign(u.v || 1) * Math.min(0.65, impactMag * 0.04);
              const sideSign = Math.sign(fx1 * bestNz - fz1 * bestNx);
              u.suspRollV = (u.suspRollV || 0) + sideSign * Math.min(0.45, impactMag * 0.03);

              if (oppMeta) {
                oppMeta.impactPause = Math.max(oppMeta.impactPause || 0, 1.5);
                if (typeof oppMeta.v === 'number') oppMeta.v *= 0.35;
              }

              if ((u.bumpCooldown || 0) <= 0 && impactMag > 5.5) {
                u.bumpCooldown = 0.65;
                toast('Collision!');
                u.cond = Math.max(15, u.cond - Math.min(14, Math.round(impactMag * 0.6)));
              }
            }
          }
        };

        for (let k = 0; k < this.vehicleManager.cars.length; k++) bumpCar(this.vehicleManager.cars[k]);
        for (let k = 0; k < this.ai.length; k++) bumpCar(this.ai[k].c, this.ai[k]);
        for (let k = 0; k < this.ai2.length; k++) bumpCar(this.ai2[k].c, this.ai2[k]);
        for (let k = 0; k < this.buses.length; k++) bumpCar(this.buses[k].c, this.buses[k]);
        for (let k = 0; k < this.flyoverCars.length; k++) bumpCar(this.flyoverCars[k].c);
        for (let k = 0; k < this.interchangeCars.length; k++) bumpCar(this.interchangeCars[k].c);
        for (let k = 0; k < this.tollCars.length; k++) bumpCar(this.tollCars[k].c, this.tollCars[k]);
      }
    }

    // Emergency response
    const tm = performance.now() / 200;
    this.emerg.forEach((e) => {
      e.m1.emissiveIntensity = Math.floor(tm) % 2 ? 2 : 0.1;
      e.m2.emissiveIntensity = Math.floor(tm) % 2 ? 0.1 : 2;
      const tx = e.kind === 'police' ? player.x : e.x;
      const tz = e.kind === 'police' ? player.z : e.z;
      const p = e.car.position;
      const dx = tx - p.x;
      const dz = tz - p.z;
      const d = Math.hypot(dx, dz);

      if (e.s === 0) {
        if (d > 7) {
          p.x += (dx / d) * 16 * dt;
          p.z += (dz / d) * 16 * dt;
          e.car.rotation.y = Math.atan2(dx, dz);
        } else {
          e.s = 1;
          e.t = e.kind === 'police' ? 15 : 9;
          if (e.kind === 'police') {
            const fine = Math.min(player.money, 300);
            player.money -= fine;
            toast('Police: dangerous driving. Fine ₹' + fine);
          }
        }
      } else if (e.s === 1) {
        e.t -= dt;
        if (e.t <= 0) {
          e.s = 2;
          e.t = 8;
          if (e.kind === 'ambulance') {
            e.n.o.g.visible = false;
            toast(
              e.n.fatal
                ? 'Emergency services have cleared the scene.'
                : 'The ambulance took the injured person to hospital.'
            );
          }
        }
      } else {
        e.t -= dt;
        const a = Math.atan2(-dx, -dz);
        p.x += Math.sin(a) * 14 * dt;
        p.z += Math.cos(a) * 14 * dt;
        e.car.rotation.y = a;
        if (e.t <= 0) {
          this.scene.remove(e.car);
          e.dead = true;
        }
      }
    });
    for (let i = this.emerg.length - 1; i >= 0; i--) {
      if (this.emerg[i].dead) this.emerg.splice(i, 1);
    }

    if (this.wantedT > 0) {
      this.wantedT -= dt;
    } else {
      player.wanted = 0;
    }
  }

  reset(player) {
    player.wanted = 0;
    this.wantedT = 0;
    this.emerg.forEach((e) => this.scene.remove(e.car));
    this.emerg.length = 0;
    this.buses.forEach((b) => {
      b.c.position.set(b.bx, 0, b.bz ?? -26);
      b.h = b.isSewah ? Math.PI : 0;
      b.c.rotation.y = b.h;
      b.s = 'dwell';
      b.t = 6 + b.i * 7;
      b.pax.forEach((p) => {
        p.s = 'w';
        p.o.g.visible = true;
        p.o.g.position.set(p.hx, p.y, p.hz);
      });
    });
  }
}
