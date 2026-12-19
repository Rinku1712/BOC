import * as THREE from 'three';
import { ALL_RAILWAY_CROSSINGS, RAILWAY_CROSSINGS } from '@/constants/gameConstants';
import { createCarMesh } from '@/game/vehicles/cars/CarFactory';
import { createSignTexture } from '@/utils/proceduralTextures';

const SIGNAL_JUNCTIONS = [
  { x: 0, z: 44, label: 'City Chowk Main Signal' },
  { x: -88, z: -88, label: 'Sector 4 NW Crossing' },
  { x: -88, z: 88, label: 'Civil Lines Crossing' },
  { x: -88, z: 132, label: 'River Link Signal' },
  { x: 88, z: -88, label: 'Model Town West Signal' },
  { x: 88, z: 88, label: 'Flyover South Chowk' },
  { x: 88, z: 132, label: 'Hospital Road Signal' },
  { x: 360, z: 0, label: 'Barsat Road Sector Signal' },
  { x: 440, z: 0, label: 'Barsat Commercial Chowk' },
  { x: 515, z: 0, label: 'Unity One More Junction' },
  { x: 0, z: -1040, label: 'Karnal City Chowk Signal' },
  { x: -120, z: -1040, label: 'Karnal GT Road Signal' },
  { x: 0, z: 1040, label: 'Sonipat Subhash Chowk Signal' },
  { x: 0, z: 940, label: 'Sonipat Atlas Market Signal' },
];

const NO_PARKING_ZONES = [
  { x: 0, z: 44, label: 'City Chowk Signal Box' },
  { x: 360, z: 0, label: 'Barsat Rd Chowk' },
  { x: 515, z: 0, label: 'Unity Mall Signal Box' },
  { x: 0, z: -1040, label: 'Karnal City Chowk Box' },
  { x: 0, z: 1040, label: 'Sonipat Subhash Chowk Box' },
];

const TRAFFIC_POSTS = [
  [7, 37, -Math.PI * 0.75],
  [-81, -81, Math.PI * 0.75],
  [81, 81, -Math.PI * 0.25],
  [353, 10, Math.PI * 0.25],
  [508, 10, Math.PI * 0.25],
  [9, -1048, -Math.PI * 0.75],
  [9, 1048, -Math.PI * 0.25],
];

const RULE_SIGNS = [
  ['SPEED LIMIT 50 · CCTV', -12, 34, 0, '#991b1b', '#ffffff'],
  ['NO PARKING · CHALLAN ZONE', 12, 54, Math.PI, '#b91c1c', '#ffffff'],
  ['SPEED LIMIT 50 · BARSAT RD', 320, -11, 0, '#991b1b', '#ffffff'],
  ['OBEY RAIL GATE · ₹1,500 FINE', 6, -170, 0, '#7f1d1d', '#fde047'],
];

const EXEMPT_CATEGORIES = new Set(['boat', 'plane', 'helicopter', 'bicycle']);

export function formatChallanTime(minutes) {
  const mTotal = Math.floor(minutes ?? 540) % 1440;
  const hh = Math.floor(mTotal / 60);
  const mm = mTotal % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export class ChallanSystem {
  constructor({ scene = null, npcManager = null, audioSystem = null } = {}) {
    this.scene = scene;
    this.npcManager = npcManager;
    this.audioSystem = audioSystem;

    this.activeNotice = null;
    this.noticeTimer = 0;

    // Anti-false-positive tracking state
    this.overspeedTimer = 0;
    this.wrongSideTimer = 0;
    this.noParkingTimer = 0;
    this.prevSignalZone = null;
    this.prevSignalStates = null;
    this.cooldowns = {
      redLight: 0,
      railGate: 0,
      overspeed: 0,
      wrongSide: 0,
      noParking: 0,
    };

    // Traffic police patrol car on central east-west avenue (optional when scene provided)
    this.patrolCar = null;
    this.patrolDir = 1;
    this.patrolX = -110;

    if (scene) {
      this._spawnPostsAndSigns();
    }
  }

  _spawnPostsAndSigns() {
    if (this.npcManager?.spawnRolePerson) {
      TRAFFIC_POSTS.forEach(([x, z, rotY]) => {
        this.npcManager.spawnRolePerson('police', x, 0, z, rotY);
      });
    }

    const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.4, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
    const signGeo = new THREE.PlaneGeometry(3.2, 0.9);
    RULE_SIGNS.forEach(([txt, sx, sz, ry, bg, fg]) => {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(sx, 1.7, sz);
      this.scene.add(post);
      const tex = createSignTexture(txt, 384, 96, bg, fg, 26);
      const board = new THREE.Mesh(signGeo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      board.position.set(sx, 3.4, sz);
      board.rotation.y = ry;
      this.scene.add(board);
    });

    // Traffic Police Patrol Interceptor cruising along Central Grid (z = 44 / z = -44)
    try {
      const patrol = createCarMesh('suv', this.patrolX, -41.5, Math.PI / 2, 0xf8fafc);
      const blueBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.16, 0.35),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x2563eb, emissiveIntensity: 1.5 })
      );
      blueBar.position.set(-0.3, 2.05, 0);
      const redBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.16, 0.35),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 1.5 })
      );
      redBar.position.set(0.3, 2.05, 0);
      patrol.add(blueBar, redBar);
      this.scene.add(patrol);
      this.patrolCar = patrol;
    } catch {
      this.patrolCar = null;
    }
  }

  _issueChallan(player, key, { violation, location, fine }, toast) {
    this.cooldowns[key] = 18;
    if (!Array.isArray(player.challans)) player.challans = [];
    const record = {
      id: `CH-${Date.now().toString(36).slice(-4).toUpperCase()}-${player.challans.length + 1}`,
      violation,
      location,
      fine,
      gameTime: formatChallanTime(player.t),
      status: 'Unpaid',
    };
    player.challans.unshift(record);
    if (player.challans.length > 25) player.challans.length = 25;

    this.activeNotice = record;
    this.noticeTimer = 6.5;
    this.audioSystem?.ding?.();
    toast?.(`TRAFFIC CHALLAN: ${violation} (₹${fine}) at ${location}`);
    return record;
  }

  payChallan(player, id, toast) {
    if (!Array.isArray(player?.challans)) return { ok: false, reason: 'No challans found' };
    const ch = player.challans.find((c) => c.id === id && c.status === 'Unpaid');
    if (!ch) return { ok: false, reason: 'Challan already paid or not found' };

    if ((player.money ?? 0) >= ch.fine) {
      player.money -= ch.fine;
    } else if ((player.bank ?? 0) >= ch.fine) {
      player.bank -= ch.fine;
      player.bankLog?.unshift?.({
        type: 'challan',
        label: `e-Challan: ${ch.violation}`,
        amount: -ch.fine,
        time: ch.gameTime,
      });
    } else {
      toast?.(`Insufficient funds to pay ₹${ch.fine} challan`);
      return { ok: false, reason: 'Insufficient funds' };
    }

    ch.status = 'Paid';
    this.audioSystem?.coin?.();
    toast?.(`Challan ${ch.id} paid (₹${ch.fine})`);
    return { ok: true, paid: ch.fine };
  }

  payAllChallans(player, toast) {
    if (!Array.isArray(player?.challans)) return { ok: false, count: 0, total: 0 };
    const unpaid = player.challans.filter((c) => c.status === 'Unpaid');
    if (!unpaid.length) return { ok: false, count: 0, total: 0 };
    const total = unpaid.reduce((s, c) => s + c.fine, 0);

    if ((player.money ?? 0) >= total) {
      player.money -= total;
    } else if ((player.bank ?? 0) >= total) {
      player.bank -= total;
      player.bankLog?.unshift?.({
        type: 'challan',
        label: `Paid ${unpaid.length} Traffic e-Challans`,
        amount: -total,
        time: formatChallanTime(player.t),
      });
    } else {
      toast?.(`Need ₹${total} to clear all ${unpaid.length} challans`);
      return { ok: false, count: 0, total: 0 };
    }

    unpaid.forEach((c) => {
      c.status = 'Paid';
    });
    this.audioSystem?.coin?.();
    toast?.(`Cleared ${unpaid.length} Traffic Challans (₹${total})`);
    return { ok: true, count: unpaid.length, total };
  }

  update(dt, { player, drivingCar, trafficSignals, railwayNetwork, toast } = {}) {
    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.activeNotice = null;
    }

    // Patrol car cruise along North Central Grid z=-41.5
    if (this.patrolCar) {
      this.patrolX += this.patrolDir * 8.5 * dt;
      if (this.patrolX > 125) {
        this.patrolDir = -1;
        this.patrolCar.rotation.y = -Math.PI / 2;
        this.patrolCar.position.z = -46.5;
      } else if (this.patrolX < -125) {
        this.patrolDir = 1;
        this.patrolCar.rotation.y = Math.PI / 2;
        this.patrolCar.position.z = -41.5;
      }
      this.patrolCar.position.x = this.patrolX;
      if (player) {
        this.patrolCar.visible = Math.hypot(this.patrolX - player.x, this.patrolCar.position.z - player.z) < 250;
      }
    }

    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }

    if (!player || !drivingCar || !drivingCar.userData) {
      this.overspeedTimer = 0;
      this.wrongSideTimer = 0;
      this.noParkingTimer = 0;
      this.prevSignalZone = null;
      return;
    }

    const u = drivingCar.userData;
    const cat = u.T?.category;
    if (u.T?.label?.includes?.('Ambulance') || u.type === 'ambulance' || u.type === 'police' || EXEMPT_CATEGORIES.has(cat)) {
      return;
    }

    const vx = drivingCar.position.x;
    const vy = drivingCar.position.y || 0;
    const vz = drivingCar.position.z;
    const speedMps = Math.abs(u.v || 0);
    const forwardSpeed = u.v || 0;
    const h = u.h ?? drivingCar.rotation.y ?? 0;

    // Elevated flyover driving never triggers ground-level signals, gates, or urban speed traps
    if (vy >= 1.5) {
      this.overspeedTimer = 0;
      this.wrongSideTimer = 0;
      this.noParkingTimer = 0;
      this.prevSignalZone = null;
      return;
    }

    // 1. Red Light Jump at monitored junctions
    if (trafficSignals && this.cooldowns.redLight <= 0) {
      let inJunc = null;
      for (let i = 0; i < SIGNAL_JUNCTIONS.length; i++) {
        const j = SIGNAL_JUNCTIONS[i];
        if (Math.abs(vx - j.x) < 5.6 && Math.abs(vz - j.z) < 5.6) {
          inJunc = j;
          break;
        }
      }
      const ewState = trafficSignals.getEWState?.() ?? 'G';
      const nsState = trafficSignals.getNSState?.() ?? (ewState === 'G' || ewState === 'Y' ? 'R' : 'G');

      if (inJunc && this.prevSignalZone !== inJunc.label && speedMps > 4.2) {
        const sinH = Math.abs(Math.sin(h));
        const cosH = Math.abs(Math.cos(h));
        const axis = sinH > cosH ? 'ew' : 'ns';
        const activeState = axis === 'ew' ? ewState : nsState;
        const priorState = this.prevSignalStates ? this.prevSignalStates[axis] : activeState;
        if (activeState === 'R' && priorState === 'R') {
          this._issueChallan(
            player,
            'redLight',
            { violation: 'Red Light Jump', location: inJunc.label, fine: 1000 },
            toast
          );
        }
      }
      this.prevSignalZone = inJunc ? inJunc.label : null;
      this.prevSignalStates = { ew: ewState, ns: nsState };
    }

    // 2. Closed Railway Crossing Violation (checks exact per-crossing gate state `cr.closed`)
    if (this.cooldowns.railGate <= 0 && speedMps > 3.2) {
      const activeCrossings = railwayNetwork?.network?.crossings || (railwayNetwork?.barClosed ? ALL_RAILWAY_CROSSINGS : []);
      for (let i = 0; i < activeCrossings.length; i++) {
        const cr = activeCrossings[i];
        const isClosed = cr.closed ?? !!railwayNetwork?.barClosed;
        if (!isClosed) continue;
        const nearCr = cr.axis === 'z' ? Math.abs(vx - cr.x) < 5.5 && Math.abs(vz - cr.z) < 4.5 : Math.abs(vx - cr.x) < 4.5 && Math.abs(vz - cr.z) < 5.5;
        if (nearCr) {
          this._issueChallan(
            player,
            'railGate',
            { violation: 'Closed Railway Crossing Violation', location: cr.label || cr.name || 'Railway Fatak', fine: 1500 },
            toast
          );
          break;
        }
      }
    }

    // 3. Overspeeding in Urban Speed-Limit 50 Zones (sustained >= 1.4s above 55 km/h = 15.2 m/s)
    const inSpeedZone =
      (Math.abs(vx) < 145 && Math.abs(vz) < 145) ||
      (Math.abs(vz) < 13 && vx > 280 && vx < 535);
    if (inSpeedZone && speedMps > 15.2 && this.cooldowns.overspeed <= 0) {
      this.overspeedTimer += dt;
      if (this.overspeedTimer >= 1.4) {
        this.overspeedTimer = 0;
        const kmh = Math.round(speedMps * 3.6);
        this._issueChallan(
          player,
          'overspeed',
          {
            violation: `Overspeeding (${kmh} km/h in 50 zone)`,
            location: Math.abs(vx) < 145 ? 'Panipat City Grid' : 'Barsat Road',
            fine: 1000,
          },
          toast
        );
      }
    } else {
      this.overspeedTimer = Math.max(0, this.overspeedTimer - dt * 1.5);
    }

    // 4. Wrong-Side Driving on divided main highways & Barsat Road (India LHT lanes)
    // Heading forward: vx_dir = sin(h) * sign(v), vz_dir = cos(h) * sign(v)
    let isWrongSide = false;
    let wrongLoc = '';
    if (Math.abs(forwardSpeed) > 5.0 && this.cooldowns.wrongSide <= 0) {
      const dirSign = forwardSpeed >= 0 ? 1 : -1;
      const moveX = Math.sin(h) * dirSign;
      const moveZ = Math.cos(h) * dirSign;

      if (Math.abs(vz) < 9 && vx > 295 && vx < 525) {
        // Barsat Rd (LHT: Eastbound +X in south lane z > +1.6; Westbound -X in north lane z < -1.6)
        if ((moveX > 0.65 && vz < -1.6) || (moveX < -0.65 && vz > 1.6)) {
          isWrongSide = true;
          wrongLoc = 'Barsat Road';
        }
      } else if (Math.abs(vz - 460) < 9 && vx > -40 && vx < 350) {
        // Sewah NH-44
        if ((moveX > 0.65 && vz < 458.4) || (moveX < -0.65 && vz > 461.6)) {
          isWrongSide = true;
          wrongLoc = 'NH-44 Sewah Bypass';
        }
      } else if (Math.abs(vx - -120) < 8 && vz < -195 && vz > -1020 && Math.abs(vz - -355) > 26 && Math.abs(vz - -685) > 26) {
        // Karnal Road GT Highway (LHT: Northbound -Z in west lane x < -121.4; Southbound +Z in east lane x > -118.6)
        if ((moveZ < -0.65 && vx > -118.6) || (moveZ > 0.65 && vx < -121.4)) {
          isWrongSide = true;
          wrongLoc = vz < -685 ? 'Karnal GT Road Highway' : 'Karnal Road Highway';
        }
      } else if (Math.abs(vx) < 8 && vz > 468 && vz < 1030 && Math.abs(vz - 690) > 26) {
        // Panipat-Sonipat NH-44 Highway (LHT: Southbound +Z in west/east? Wait: Southbound +Z heading 0 uses east/right? No, LHT Southbound +Z uses East x > 1.4, Northbound -Z uses West x < -1.4 -> matching TrafficManager lines!)
        if ((moveZ < -0.65 && vx > 1.4) || (moveZ > 0.65 && vx < -1.4)) {
          isWrongSide = true;
          wrongLoc = 'Sonipat NH-44 Highway';
        }
      }
    }
    if (isWrongSide) {
      this.wrongSideTimer += dt;
      if (this.wrongSideTimer >= 1.6) {
        this.wrongSideTimer = 0;
        this._issueChallan(
          player,
          'wrongSide',
          { violation: 'Wrong-Side Driving', location: wrongLoc, fine: 800 },
          toast
        );
      }
    } else {
      this.wrongSideTimer = Math.max(0, this.wrongSideTimer - dt * 2);
    }

    // 5. Prohibited Signal-Box Parking (>= 8s stopped inside major intersection box)
    let inNoPark = null;
    if (speedMps < 0.7 && this.cooldowns.noParking <= 0) {
      for (let i = 0; i < NO_PARKING_ZONES.length; i++) {
        const z = NO_PARKING_ZONES[i];
        if (Math.abs(vx - z.x) < 5.5 && Math.abs(vz - z.z) < 5.5) {
          inNoPark = z;
          break;
        }
      }
    }
    if (inNoPark) {
      this.noParkingTimer += dt;
      if (this.noParkingTimer >= 8.0) {
        this.noParkingTimer = 0;
        this._issueChallan(
          player,
          'noParking',
          { violation: 'No-Parking Signal Obstruction', location: inNoPark.label, fine: 500 },
          toast
        );
      }
    } else {
      this.noParkingTimer = 0;
    }
  }
}
