import { ALL_RAILWAY_STATIONS } from '@/constants/gameConstants';
import { riverCenterX, riverHalfWidth } from '@/constants/worldLocations';

const GRID_CELL = 24;

export const PANIPAT_FLYOVERS = [
  {
    id: 'north_rail_flyover',
    name: 'North-East Railway Overbridge (ROB)',
    axis: 'z',
    crossCenter: 132,
    halfWidth: 4.4,
    rampStart: -236,
    deckStart: -210,
    deckEnd: -162,
    rampEnd: -136,
    deckHeight: 6.4,
    pillarPositions: [-206, -196, -164],
  },
  {
    id: 'city_spine_flyover',
    name: 'Sector 13–14 City Flyover',
    axis: 'z',
    crossCenter: 88,
    halfWidth: 4.2,
    rampStart: -38,
    deckStart: 2,
    deckEnd: 86,
    rampEnd: 126,
    deckHeight: 6.0,
    pillarPositions: [6, 30, 58, 82],
  },
  // Haryana Elevated Inter-City Expressway (connects Karnal <-> Panipat <-> Sonipat at y=6.8m)
  {
    id: 'haryana_elevated_main',
    name: 'NH-44 / Haryana Elevated Expressway (Karnal–Panipat–Sonipat)',
    axis: 'z',
    crossCenter: 295,
    halfWidth: 5.4,
    rampStart: -854,
    deckStart: -764,
    deckEnd: 744,
    rampEnd: 834,
    deckHeight: 6.8,
    pillarPositions: [], // twin curb portal piers instanced cleanly along shoulders (zero center piers in active road)
    usePortalPiers: true,
    eastBarrierGaps: [
      [-26, -16],
      [16, 26],
    ],
  },
  // Panipat Barsat Road Elevated Slip Ramps (flush at East edge x=300.2 -> merge directly onto Expressway deck without Z-fighting overlap)
  {
    id: 'panipat_entry_ramp',
    name: 'Panipat North Barsat Interchange Ramp',
    axis: 'x',
    crossCenter: -21,
    halfWidth: 4.5,
    rampStart: 300.2,
    deckStart: 300.2,
    deckEnd: 324,
    rampEnd: 410,
    deckHeight: 6.8,
    pillarPositions: [326, 344, 376], // strictly clear of x=360 ground cross-road
    openStartCap: true,
  },
  {
    id: 'panipat_exit_ramp',
    name: 'Panipat South Barsat Interchange Ramp',
    axis: 'x',
    crossCenter: 21,
    halfWidth: 4.5,
    rampStart: 300.2,
    deckStart: 300.2,
    deckEnd: 324,
    rampEnd: 410,
    deckHeight: 6.8,
    pillarPositions: [326, 344, 376], // strictly clear of x=360 ground cross-road
    openStartCap: true,
  },
];

export function evaluateFlyoverAt(f, x, z, tolerance = 0) {
  const along = f.axis === 'x' ? x : z;
  const cross = f.axis === 'x' ? z : x;
  if (Math.abs(cross - f.crossCenter) > f.halfWidth + tolerance) return null;
  const minAlong = f.openStartCap ? f.rampStart - 0.6 : f.rampStart;
  if (along < minAlong || along > f.rampEnd) return null;

  let y = f.deckHeight;
  let slope = 0;
  if (along < f.deckStart) {
    if (f.deckStart <= f.rampStart + 0.01) {
      y = f.deckHeight;
      slope = 0;
    } else {
      const t = (along - f.rampStart) / (f.deckStart - f.rampStart);
      y = t * f.deckHeight;
      slope = f.deckHeight / (f.deckStart - f.rampStart);
    }
  } else if (along > f.deckEnd) {
    const t = 1 - (along - f.deckEnd) / (f.rampEnd - f.deckEnd);
    y = t * f.deckHeight;
    slope = -f.deckHeight / (f.rampEnd - f.deckEnd);
  }
  return { y, slope, crossOffset: cross - f.crossCenter, flyover: f };
}

/**
 * Evaluates walkable station foyer steps, platforms (PF1-3), and Foot Overbridge (FOB)
 * in each station's exact local coordinate frame.
 */
export function evaluateStationSurfaceAt(x, z, currentY = 0) {
  for (let i = 0; i < ALL_RAILWAY_STATIONS.length; i++) {
    const st = ALL_RAILWAY_STATIONS[i];
    const dx = x - st.x;
    const dz = z - st.z;
    if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue;

    // Exact inverse transform matching Three.js Y-rotation of buildSingleStation
    let lx = 0;
    let lz = 0;
    if (st.id === 'north' || st.id === 'karnal') {
      lx = dx;
      lz = dz;
    } else if (st.id === 'south' || st.id === 'sonipat') {
      lx = -dx;
      lz = -dz;
    } else if (st.id === 'west') {
      // rotY = +PI/2: world dx = lz, dz = -lx
      lx = -dz;
      lz = dx;
    } else {
      // east rotY = -PI/2: world dx = -lz, dz = lx
      lx = dz;
      lz = -dx;
    }

    if (Math.abs(lx) > 29.2 || lz < -26 || lz > 13.5) continue;

    // 1. Foot Overbridge (FOB) Walkway & Stairs (local X = 10.2..18.2, Z = -12.2..12.2)
    if (lx >= 10.2 && lx <= 13.8 && Math.abs(lz) <= 12.2 && currentY >= 4.2) {
      return 6.38;
    }
    if (
      lx > 13.5 &&
      lx <= 18.2 &&
      Math.abs(lz) <= 11.4 &&
      (Math.abs(lz + 9.5) < 2.2 || Math.abs(lz) < 2.0 || Math.abs(lz - 9.5) < 2.2)
    ) {
      const rampT = 1 - Math.max(0, Math.min(1, (lx - 13.5) / 4.5));
      const fobH = 1.0 + rampT * 5.38;
      if (currentY >= fobH - 1.5 || fobH <= 2.3) {
        return fobH;
      }
    }

    // 2. Main Station Entrance Foyer Steps leading from outer lobby (lz=-16.5) onto Platform 1 (lz=-12.0)
    if (Math.abs(lx) <= 3.4 && lz >= -16.5 && lz < -12.0) {
      const t = (lz - -16.5) / 4.5;
      return Math.max(0, Math.min(1.0, t));
    }

    // 3. Raised Passenger Platforms (PF1: z=-12.1..-6.9, PF2: z=-2.2..2.2, PF3: z=6.9..12.1)
    const onPF1 = lz >= -12.1 && lz <= -6.9;
    const onPF2 = lz >= -2.2 && lz <= 2.2;
    const onPF3 = lz >= 6.9 && lz <= 12.1;
    if ((onPF1 || onPF2 || onPF3) && currentY >= 0.4) {
      return 1.0;
    }
  }
  return null;
}

export class CollisionSystem {
  constructor() {
    this.colliders = [];
    this.grid = new Map();
    this._queryStamp = 0;
    this.lastHitNormal = { x: 0, z: 0, isBarrier: false };
    this.lastVehicleHit = null;
  }

  _insertIntoGrid(col) {
    const cx0 = Math.floor(col.x0 / GRID_CELL);
    const cx1 = Math.floor(col.x1 / GRID_CELL);
    const cz0 = Math.floor(col.z0 / GRID_CELL);
    const cz1 = Math.floor(col.z1 / GRID_CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx},${cz}`;
        let list = this.grid.get(key);
        if (!list) {
          list = [];
          this.grid.set(key, list);
        }
        list.push(col);
      }
    }
  }

  _removeFromGrid(col) {
    const cx0 = Math.floor(col.x0 / GRID_CELL);
    const cx1 = Math.floor(col.x1 / GRID_CELL);
    const cz0 = Math.floor(col.z0 / GRID_CELL);
    const cz1 = Math.floor(col.z1 / GRID_CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const list = this.grid.get(`${cx},${cz}`);
        if (!list) continue;
        const idx = list.indexOf(col);
        if (idx >= 0) list.splice(idx, 1);
      }
    }
  }

  addBox(x, z, w, d, h = 60, extra = {}) {
    const col = {
      x0: x - w / 2,
      x1: x + w / 2,
      z0: z - d / 2,
      z1: z + d / 2,
      h,
      minY: extra.minY ?? -10,
      vehicleOnly: !!extra.vehicleOnly,
      pedestrianOnly: !!extra.pedestrianOnly,
      railTrackGuard: !!extra.railTrackGuard,
      _stamp: 0,
    };
    this.colliders.push(col);
    this._insertIntoGrid(col);
    return col;
  }

  addCollider(col) {
    if (col.h === undefined) col.h = 60;
    if (col.minY === undefined) col.minY = -10;
    col._stamp = 0;
    this.colliders.push(col);
    this._insertIntoGrid(col);
    return col;
  }

  /**
   * Registers an AABB in a station's local space transformed cleanly into world coordinates.
   */
  addStationLocalBox(st, lx, lz, w, d, h = 60, extra = {}) {
    let wx = st.x;
    let wz = st.z;
    let ww = w;
    let wd = d;
    if (st.id === 'north' || st.id === 'karnal') {
      wx += lx;
      wz += lz;
    } else if (st.id === 'south' || st.id === 'sonipat') {
      wx -= lx;
      wz -= lz;
    } else if (st.id === 'west') {
      wx += lz;
      wz -= lx;
      ww = d;
      wd = w;
    } else {
      wx -= lz;
      wz += lx;
      ww = d;
      wd = w;
    }
    return this.addBox(wx, wz, ww, wd, h, extra);
  }

  removeMatchingBox(cx, cz, w, d) {
    for (let i = this.colliders.length - 1; i >= 0; i--) {
      const c = this.colliders[i];
      if (
        Math.abs(c.x0 - (cx - w / 2)) < 0.01 &&
        Math.abs(c.x1 - (cx + w / 2)) < 0.01 &&
        Math.abs(c.z0 - (cz - d / 2)) < 0.01 &&
        Math.abs(c.z1 - (cz + d / 2)) < 0.01
      ) {
        this._removeFromGrid(c);
        this.colliders.splice(i, 1);
      }
    }
  }

  _forEachCandidate(x, z, radius, fn) {
    const cx0 = Math.floor((x - radius - 1) / GRID_CELL);
    const cx1 = Math.floor((x + radius + 1) / GRID_CELL);
    const cz0 = Math.floor((z - radius - 1) / GRID_CELL);
    const cz1 = Math.floor((z + radius + 1) / GRID_CELL);
    const stamp = ++this._queryStamp;

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const list = this.grid.get(`${cx},${cz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b._stamp === stamp) continue;
          b._stamp = stamp;
          fn(b);
        }
      }
    }
  }

  resolveEntity(entity, radius, isVehicle = false, ignoreRailTrackGuards = false) {
    const ey = entity.y ?? 0;
    const r2 = radius * radius;
    let hitAny = false;
    let lastNx = 0;
    let lastNz = 0;
    let lastIsBarrier = false;

    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      this._forEachCandidate(entity.x, entity.z, radius, (b) => {
        if (b.vehicleOnly && !isVehicle) return;
        if (b.pedestrianOnly && isVehicle) return;
        if (b.railTrackGuard && ignoreRailTrackGuards) return;
        if (ey > b.h || ey < (b.minY ?? -10)) return;

        const nx = Math.max(b.x0, Math.min(entity.x, b.x1));
        const nz = Math.max(b.z0, Math.min(entity.z, b.z1));
        const dx = entity.x - nx;
        const dz = entity.z - nz;
        const d2 = dx * dx + dz * dz;

        if (d2 < r2) {
          moved = true;
          hitAny = true;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            const ux = dx / d;
            const uz = dz / d;
            entity.x += ux * (radius - d);
            entity.z += uz * (radius - d);
            lastNx = ux;
            lastNz = uz;
          } else {
            // Inside AABB: push cleanly out along nearest face
            const dLeft = Math.abs(entity.x - b.x0);
            const dRight = Math.abs(b.x1 - entity.x);
            const dTop = Math.abs(entity.z - b.z0);
            const dBot = Math.abs(entity.z - b.z1);
            const minD = Math.min(dLeft, dRight, dTop, dBot);
            if (minD === dLeft) { entity.x = b.x0 - radius; lastNx = -1; lastNz = 0; }
            else if (minD === dRight) { entity.x = b.x1 + radius; lastNx = 1; lastNz = 0; }
            else if (minD === dTop) { entity.z = b.z0 - radius; lastNx = 0; lastNz = -1; }
            else { entity.z = b.z1 + radius; lastNx = 0; lastNz = 1; }
          }
        }
      });
      if (!moved) break;
    }

    // Solid physical flyover side barriers & concrete center median dividers (covers full deck + sloped ramps)
    const hits = [];
    for (const f of PANIPAT_FLYOVERS) {
      const hit = evaluateFlyoverAt(f, entity.x, entity.z, 1.05);
      if (hit && hit.y > 0.25 && Math.abs(ey - hit.y) < 1.85) {
        hits.push(hit);
      }
    }
    if (hits.length === 1) {
      const hit = hits[0];
      const f = hit.flyover;
      const along = f.axis === 'x' ? entity.x : entity.z;
      const gapOpen =
        f.eastBarrierGaps &&
        hit.crossOffset > 0 &&
        f.eastBarrierGaps.some(([g0, g1]) => along >= g0 && along <= g1);

      const maxOff = f.halfWidth - radius - 0.36;
      if (!gapOpen && Math.abs(hit.crossOffset) > maxOff) {
        const s = Math.sign(hit.crossOffset || 1);
        const clamped = s * maxOff;
        if (f.axis === 'x') {
          entity.z = f.crossCenter + clamped;
          lastNx = 0;
          lastNz = -s;
        } else {
          entity.x = f.crossCenter + clamped;
          lastNx = -s;
          lastNz = 0;
        }
        hitAny = true;
        lastIsBarrier = true;
      }

      // Solid center concrete Jersey divider on Haryana Elevated Expressway (haryana_elevated_main)
      if (f.id === 'haryana_elevated_main' && Math.abs(entity.z) >= 32 && entity.z >= f.deckStart && entity.z <= f.deckEnd) {
        const minCenterOff = 0.21 + radius;
        if (Math.abs(hit.crossOffset) < minCenterOff) {
          const laneSide = hit.crossOffset >= 0 ? 1 : -1;
          entity.x = f.crossCenter + laneSide * minCenterOff;
          lastNx = laneSide;
          lastNz = 0;
          hitAny = true;
          lastIsBarrier = true;
        }
      }
    } else if (hits.length >= 2) {
      // Inside merge throat with East slip ramps: keep West edge guardrail solid cleanly
      const mainHit = hits.find((h) => h.flyover.id === 'haryana_elevated_main');
      if (mainHit) {
        const minX = mainHit.flyover.crossCenter - mainHit.flyover.halfWidth + radius + 0.36;
        if (entity.x < minX) {
          entity.x = minX;
          lastNx = 1;
          lastNz = 0;
          hitAny = true;
          lastIsBarrier = true;
        }
      }
    }

    if (hitAny) {
      this.lastHitNormal.x = lastNx;
      this.lastHitNormal.z = lastNz;
      this.lastHitNormal.isBarrier = lastIsBarrier;
    }
    return hitAny;
  }

  /**
   * Multi-point chassis resolution for cars, bikes, buses, and trucks
   * so long buses/trucks and narrow bikes collide accurately at bumpers without wall clipping.
   */
  resolveVehicle(car) {
    const u = car.userData;
    const T = u?.T || { w: 1.9, l: 4.2, category: 'car' };
    const radius = Math.max(0.42, T.w * 0.46);
    const halfSpan = Math.max(0, T.l * 0.5 - radius - 0.1);
    const fx = Math.sin(u.h);
    const fz = Math.cos(u.h);
    const offsets = halfSpan > 0.35 ? [halfSpan, 0, -halfSpan] : [0];
    const cy = car.position.y || 0;
    let collided = false;

    const allowRail = T.category === 'car' || T.category === 'bike' || T.category === 'threewheeler';
    let netNx = 0;
    let netNz = 0;
    let hitBarrier = false;
    for (let i = 0; i < offsets.length; i++) {
      const off = offsets[i];
      const probe = {
        x: car.position.x + fx * off,
        y: cy,
        z: car.position.z + fz * off,
      };
      const ox = probe.x;
      const oz = probe.z;
      if (this.resolveEntity(probe, radius, true, allowRail)) {
        car.position.x += probe.x - ox;
        car.position.z += probe.z - oz;
        netNx += this.lastHitNormal.x;
        netNz += this.lastHitNormal.z;
        if (this.lastHitNormal.isBarrier) hitBarrier = true;
        collided = true;
      }
    }
    if (collided) {
      const len = Math.hypot(netNx, netNz) || 1;
      this.lastVehicleHit = { nx: netNx / len, nz: netNz / len, isBarrier: hitBarrier };
    } else {
      this.lastVehicleHit = null;
    }
    return collided;
  }

  isBlocked(x, z, y = 0, radius = 0.6, isVehicle = false) {
    let blocked = false;
    const r2 = radius * radius;
    this._forEachCandidate(x, z, radius, (b) => {
      if (blocked) return;
      if (b.vehicleOnly && !isVehicle) return;
      if (b.pedestrianOnly && isVehicle) return;
      if (y > b.h || y < (b.minY ?? -10)) return;
      const nx = Math.max(b.x0, Math.min(x, b.x1));
      const nz = Math.max(b.z0, Math.min(z, b.z1));
      const dx = x - nx;
      const dz = z - nz;
      if (dx * dx + dz * dz < r2) blocked = true;
    });
    return blocked;
  }

  findSafeExitPoint(cx, cz, y, heading, sideDist = 2.4) {
    const candidates = [
      [cx + Math.cos(heading) * sideDist, cz - Math.sin(heading) * sideDist],
      [cx - Math.cos(heading) * sideDist, cz + Math.sin(heading) * sideDist],
      [cx - Math.sin(heading) * (sideDist + 1.4), cz - Math.cos(heading) * (sideDist + 1.4)],
      [cx + Math.sin(heading) * (sideDist + 1.4), cz + Math.cos(heading) * (sideDist + 1.4)],
      [cx + Math.cos(heading) * (sideDist + 1.5), cz - Math.sin(heading) * (sideDist + 1.5)],
      [cx - Math.cos(heading) * (sideDist + 1.5), cz + Math.sin(heading) * (sideDist + 1.5)],
    ];
    for (let i = 0; i < candidates.length; i++) {
      const [px, pz] = candidates[i];
      if (!this.isBlocked(px, pz, y, 0.58, false)) {
        return { x: px, z: pz };
      }
    }
    const fallback = { x: candidates[0][0], y, z: candidates[0][1] };
    this.resolveEntity(fallback, 0.6, false);
    return { x: fallback.x, z: fallback.z };
  }

  getGroundY(x, z, currentY = 0) {
    for (const f of PANIPAT_FLYOVERS) {
      const hit = evaluateFlyoverAt(f, x, z);
      if (hit) {
        if (currentY >= hit.y - 1.6 || hit.y <= 1.6) {
          return hit.y;
        }
      }
    }

    const stationY = evaluateStationSurfaceAt(x, z, currentY);
    if (stationY !== null) {
      return stationY;
    }

    // Bridges over western river
    if ((Math.abs(z - 44) < 7.2 || Math.abs(z - 132) < 7.2) && Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) + 7) {
      return 0.09;
    }
    // River Ghat stairs at lakeshore
    if (z >= 124 && z <= 156) {
      if (x >= 95 && x < 98.8) return 1;
      if (x >= 98.8 && x < 111.8) return (5 - Math.floor((x - 98.8) / 2.6)) * 0.2;
      return 0;
    }
    if (x >= 95 && x < 98.8) {
      if (z >= 118 && z < 124) return (Math.floor((z - 118) / 1.2) + 1) * 0.2;
      if (z > 156 && z < 162) return (Math.floor((162 - z) / 1.2) + 1) * 0.2;
    }
    return 0;
  }
}
