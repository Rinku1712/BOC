import * as THREE from 'three';
import { createPersonRig } from '@/game/npcs/NPCManager';

export const BUS_DUTY_CAPACITY = 32;

export const BUS_DUTY_ROUTES = [
  {
    id: 'city_barsat_depot',
    name: 'Panipat City & Barsat Express → E-Depot',
    stops: [
      { id: 'central_plaza', name: 'Central Plaza Stop', x: 14, z: 38, px: 16, pz: 33, waitCount: 5 },
      { id: 'barsat_mkt', name: 'Barsat Market Bus Stop', x: 396, z: 10, px: 396, pz: 15, waitCount: 5 },
      { id: 'tdl_park', name: 'Tau Devi Lal Park Gate', x: 395, z: -171, px: 395, pz: -179, waitCount: 4 },
      { id: 'edepot_drop', name: 'Panipat e-Bus Depot (Drop-off)', x: 200, z: -12, px: 204, pz: -10, isDepot: true },
    ],
  },
  {
    id: 'sewah_flyover_depot',
    name: 'Sewah–Samalkha Flyover Corridor → E-Depot',
    stops: [
      { id: 'sewah_stand', name: 'Sewah Bus Stand Pickup', x: 120, z: 466, px: 120, pz: 472, waitCount: 5 },
      { id: 'samalkha_fly', name: 'Samalkha Flyover Bus Stop', x: 334, z: 514, px: 340, pz: 514, waitCount: 5 },
      { id: 'barsat_mkt', name: 'Barsat Market Bus Stop', x: 396, z: 10, px: 396, pz: 15, waitCount: 4 },
      { id: 'edepot_drop', name: 'Panipat e-Bus Depot (Drop-off)', x: 200, z: -12, px: 204, pz: -10, isDepot: true },
    ],
  },
  {
    id: 'gharaunda_north_depot',
    name: 'Gharaunda Flyover & Court Complex → E-Depot',
    stops: [
      { id: 'gharaunda_fly', name: 'Gharaunda Flyover Bus Stop', x: 334, z: -534, px: 340, pz: -534, waitCount: 5 },
      { id: 'court_gate', name: 'District Court Complex Gate', x: 233, z: -582, px: 233, pz: -588, waitCount: 4, dropCount: 1 },
      { id: 'north_stn', name: 'Panipat North Station Stop', x: 12, z: -238, px: 10, pz: -229, waitCount: 5, dropCount: 2 },
      { id: 'edepot_drop', name: 'Panipat e-Bus Depot (Drop-off)', x: 200, z: -12, px: 204, pz: -10, isDepot: true },
    ],
  },
  {
    id: 'panipat_karnal_express',
    name: 'Panipat–Karnal Intercity → E-Depot',
    stops: [
      { id: 'gharaunda_fly', name: 'Gharaunda Flyover Bus Stop', x: 334, z: -534, px: 340, pz: -534, waitCount: 5 },
      { id: 'karnal_sec12', name: 'Karnal Sec-12 Bus Stop', x: 134, z: -876, px: 134, pz: -870, waitCount: 5, dropCount: 2 },
      { id: 'karnal_bus_stn', name: 'Karnal City Bus Stand', x: 185, z: -1150, px: 185, pz: -1158, waitCount: 5, dropCount: 3 },
      { id: 'edepot_drop', name: 'Panipat e-Bus Depot (Drop-off)', x: 200, z: -12, px: 204, pz: -10, isDepot: true },
    ],
  },
  {
    id: 'panipat_sonipat_express',
    name: 'Panipat–Sonipat Intercity → E-Depot',
    stops: [
      { id: 'samalkha_fly', name: 'Samalkha Flyover Bus Stop', x: 334, z: 514, px: 340, pz: 514, waitCount: 5 },
      { id: 'murthal_stop', name: 'Murthal NH-44 Bus Stop', x: 14, z: 846, px: 14, pz: 852, waitCount: 5, dropCount: 2 },
      { id: 'sonipat_chowk', name: 'Sonipat Subhash Chowk Stop', x: -92, z: 1034, px: -92, pz: 1028, waitCount: 5, dropCount: 3 },
      { id: 'edepot_drop', name: 'Panipat e-Bus Depot (Drop-off)', x: 200, z: -12, px: 204, pz: -10, isDepot: true },
    ],
  },
];

const PAX_SHIRTS = [0x15803d, 0xd97706, 0x2563eb, 0xb91c1c, 0x0f766e];
const PAX_SKINS = [0xa5703f, 0xb98462, 0x8d5a3b, 0xc9966b, 0x9c6b45];

/**
 * Lightweight optional Paid Bus Driver Mission controller for Green Haryana Roadways buses.
 * Reuses a single beacon marker and a small 5-NPC waiting pool repositioned per active stop.
 */
export class BusDutySystem {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.bus = null;
    this.route = null;
    this.stopIndex = 0;
    this.phase = 'idle'; // 'idle' | 'drive' | 'boarding' | 'dropoff'
    this.passengers = 0;
    this.passengersTransported = 0;
    this.stopsCompleted = 0;
    this.distanceMeters = 0;
    this.safetyScore = 100;
    this.abandonTimer = 0;
    this.phaseTimer = 0;
    this.boardingTargetCount = 0;
    this.boardedAtCurrentStop = 0;
    this.boardStepInterval = 0.42;
    this.boardAccumulator = 0;
    this.lastPos = null;
    this.lastBusCond = 100;
    this.lastChallanCount = 0;
    this.lastSummary = null;

    // Reusable 3D green bus-stop halo marker (tagged dynamic so chunk streamer never hides it)
    this.stopMarker = new THREE.Group();
    this.stopMarker.userData.dynamic = true;
    const ringGeo = new THREE.RingGeometry(2.8, 3.6, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamGeo = new THREE.CylinderGeometry(1.4, 1.4, 24, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.ringMesh.position.y = 0.1;
    this.beamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.beamMesh.position.y = 12;
    this.stopMarker.add(this.ringMesh, this.beamMesh);
    this.stopMarker.visible = false;
    this.scene?.add?.(this.stopMarker);

    // Reusable 5-passenger waiting pool (0 permanent idle NPCs when duty is off)
    this.paxPool = [];
    if (this.scene) {
      for (let i = 0; i < 5; i++) {
        const rig = createPersonRig(
          this.scene,
          PAX_SHIRTS[i % PAX_SHIRTS.length],
          null,
          PAX_SKINS[i % PAX_SKINS.length],
          i * 1.1,
          { role: i % 2 ? 'salwar' : 'casual', usingPhone: i % 3 === 0 }
        );
        rig.g.visible = false;
        this.paxPool.push({ rig, homeX: 0, homeZ: 0, boarded: false });
      }
    }
  }

  pickBestRouteForBus(busX, busZ) {
    let best = BUS_DUTY_ROUTES[0];
    let bestDist = Infinity;
    for (let i = 0; i < BUS_DUTY_ROUTES.length; i++) {
      const firstStop = BUS_DUTY_ROUTES[i].stops[0];
      const d = Math.hypot(firstStop.x - busX, firstStop.z - busZ);
      if (d < bestDist) {
        bestDist = d;
        best = BUS_DUTY_ROUTES[i];
      }
    }
    return best;
  }

  startDuty(bus, route = null, player = null, toast = null) {
    if (!bus || this.active) return false;
    const chosenRoute = route || this.pickBestRouteForBus(bus.position.x, bus.position.z);
    this.active = true;
    this.bus = bus;
    this.route = chosenRoute;
    this.stopIndex = 0;
    this.phase = 'drive';
    this.passengers = 0;
    this.passengersTransported = 0;
    this.stopsCompleted = 0;
    this.distanceMeters = 0;
    this.safetyScore = 100;
    this.abandonTimer = 0;
    this.phaseTimer = 0;
    this.boardingTargetCount = 0;
    this.boardedAtCurrentStop = 0;
    this.boardAccumulator = 0;
    this.lastPos = { x: bus.position.x, z: bus.position.z };
    this.lastBusCond = bus.userData?.cond ?? 100;
    this.lastChallanCount = player?.challans?.length || 0;
    this.lastSummary = null;
    bus.userData._dutyPromptHandled = true;

    this._positionStopVisuals();
    toast?.(`Paid Bus Duty started: ${chosenRoute.name}`);
    return true;
  }

  _positionStopVisuals() {
    if (!this.active || !this.route) {
      this.stopMarker.visible = false;
      this.paxPool.forEach((p) => {
        p.rig.g.visible = false;
      });
      return;
    }
    const stop = this.route.stops[this.stopIndex];
    if (!stop) return;
    this.stopMarker.position.set(stop.x, 0, stop.z);
    this.stopMarker.visible = true;

    const count = stop.isDepot ? 0 : Math.min(this.paxPool.length, stop.waitCount || 4);
    for (let i = 0; i < this.paxPool.length; i++) {
      const p = this.paxPool[i];
      if (i < count) {
        const offX = (i - (count - 1) / 2) * 1.15;
        p.homeX = (stop.px ?? stop.x) + offX;
        p.homeZ = stop.pz ?? stop.z;
        p.boarded = false;
        p.rig.g.position.set(p.homeX, 0, p.homeZ);
        p.rig.g.rotation.y = Math.atan2(stop.x - p.homeX, stop.z - p.homeZ);
        p.rig.g.visible = true;
      } else {
        p.boarded = true;
        p.rig.g.visible = false;
      }
    }
  }

  cancelDuty(toast = null, reason = 'Paid Bus Duty ended') {
    if (!this.active) return false;
    this.active = false;
    this.phase = 'idle';
    this.bus = null;
    this.route = null;
    this.stopMarker.visible = false;
    this.paxPool.forEach((p) => {
      p.rig.g.visible = false;
    });
    if (reason && toast) toast(reason);
    return true;
  }

  _completeDuty(player, audioSystem) {
    const passengerPay = this.passengersTransported * 45;
    const stopPay = this.stopsCompleted * 120;
    const distanceKm = Math.round((this.distanceMeters / 1000) * 100) / 100;
    const distancePay = Math.round(distanceKm * 180);
    const depotBonus = 250;
    const safetyBonus = Math.round((Math.max(0, this.safetyScore) / 100) * 300);
    const totalEarned = passengerPay + stopPay + distancePay + depotBonus + safetyBonus;

    const summary = {
      routeName: this.route?.name || 'Haryana Roadways Service',
      passengersTransported: this.passengersTransported,
      stopsCompleted: this.stopsCompleted,
      distanceKm,
      safetyScore: Math.round(this.safetyScore),
      passengerPay,
      stopPay,
      distancePay,
      depotBonus,
      safetyBonus,
      totalEarned,
    };

    // Disarm duty BEFORE crediting wallet to prevent duplicate payouts
    this.active = false;
    this.phase = 'idle';
    this.lastSummary = summary;
    this.bus = null;
    this.route = null;
    this.stopMarker.visible = false;
    this.paxPool.forEach((p) => {
      p.rig.g.visible = false;
    });

    if (player) {
      player.money = (player.money || 0) + totalEarned;
      player.rep = (player.rep || 0) + 2;
      if (Array.isArray(player.bankLog)) {
        player.bankLog.unshift({
          id: `bus_${Date.now()}`,
          label: `Bus Duty: ${summary.routeName}`,
          amount: totalEarned,
          ts: Date.now(),
        });
      }
    }
    audioSystem?.coin?.();
    return summary;
  }

  update(dt, { player, drivingCar, toast, audioSystem } = {}) {
    if (!this.active || !this.bus || !this.route) return null;

    // 1. Check bus integrity & abandonment
    const busCond = this.bus.userData?.cond ?? 100;
    if (busCond <= 10 || this.bus.position.y < -1.0) {
      this.cancelDuty(toast, 'Bus damaged — Paid Duty cancelled');
      return { cancelled: true };
    }

    if (drivingCar !== this.bus) {
      this.abandonTimer += dt;
      if (this.abandonTimer >= 25) {
        this.cancelDuty(toast, 'Bus abandoned — Paid Duty cancelled');
        return { cancelled: true };
      }
      return null;
    }
    this.abandonTimer = 0;

    // 2. Track real distance travelled & driving safety conduct silently
    if (this.lastPos) {
      const stepDist = Math.hypot(this.bus.position.x - this.lastPos.x, this.bus.position.z - this.lastPos.z);
      if (stepDist < 40) this.distanceMeters += stepDist;
    }
    this.lastPos = { x: this.bus.position.x, z: this.bus.position.z };

    if (busCond < this.lastBusCond - 1.5) {
      this.safetyScore = Math.max(0, this.safetyScore - Math.min(25, (this.lastBusCond - busCond) * 2.2));
    }
    this.lastBusCond = busCond;

    const curChallans = player?.challans?.length || 0;
    if (curChallans > this.lastChallanCount) {
      this.safetyScore = Math.max(0, this.safetyScore - (curChallans - this.lastChallanCount) * 8);
      this.lastChallanCount = curChallans;
    }

    // Pulse beacon gently
    const tNow = performance.now() / 1000;
    if (this.stopMarker.visible) {
      this.ringMesh.scale.setScalar(1 + Math.sin(tNow * 3.5) * 0.06);
    }

    const stop = this.route.stops[this.stopIndex];
    if (!stop) return null;

    const distToStop = Math.hypot(this.bus.position.x - stop.x, this.bus.position.z - stop.z);
    const speedMps = Math.abs(this.bus.userData?.v || 0);
    const isStoppedAtBay = distToStop <= 9.5 && speedMps < 1.8 && Math.abs(this.bus.position.y || 0) < 2.2;

    // Animate bus door open while boarding / dropping off
    const door = this.bus.userData?.doorPivot;
    if (door) {
      const wantOpen = this.phase === 'boarding' || this.phase === 'dropoff';
      door.rotation.y += ((wantOpen ? -1.18 : 0) - door.rotation.y) * Math.min(1, dt * 6);
    }

    if (this.phase === 'drive') {
      if (isStoppedAtBay) {
        if (stop.isDepot) {
          this.phase = 'dropoff';
          this.phaseTimer = 1.6;
          // Position exiting passengers at the bus door to walk off onto Depot apron
          const h = this.bus.userData?.h ?? this.bus.rotation.y ?? 0;
          const dxDoor = this.bus.position.x + Math.sin(h) * 2.2 + Math.cos(h) * 1.3;
          const dzDoor = this.bus.position.z + Math.cos(h) * 2.2 - Math.sin(h) * 1.3;
          const exitVis = Math.min(3, this.passengers || 3);
          for (let i = 0; i < this.paxPool.length; i++) {
            const p = this.paxPool[i];
            if (i < exitVis) {
              p.rig.g.position.set(dxDoor + (i - 1) * 0.6, 0, dzDoor);
              p.rig.g.visible = true;
              p.boarded = false;
            } else {
              p.rig.g.visible = false;
            }
          }
          audioSystem?.playAirBrake?.(0);
          toast?.('Arrived at E-Depot — passengers alighting…');
        } else {
          if (stop.dropCount && this.passengers > 0) {
            const alighted = Math.min(this.passengers, stop.dropCount);
            this.passengers = Math.max(0, this.passengers - alighted);
          }
          this.phase = 'boarding';
          const availableRoom = Math.max(0, BUS_DUTY_CAPACITY - this.passengers);
          this.boardingTargetCount = Math.min(availableRoom, stop.waitCount || 4);
          this.boardedAtCurrentStop = 0;
          this.boardAccumulator = 0;
          audioSystem?.playAirBrake?.(0);
          toast?.(`Stopped at ${stop.name} — boarding passengers…`);
        }
      }
      return null;
    }

    if (!isStoppedAtBay) {
      // Player pulled away before boarding completed cleanly -> reset back to drive at same stop
      this.phase = 'drive';
      return null;
    }

    if (this.phase === 'boarding') {
      // Walk waiting passengers toward bus door & board one by one
      const h = this.bus.userData?.h ?? this.bus.rotation.y ?? 0;
      const doorX = this.bus.position.x + Math.sin(h) * 2.2 + Math.cos(h) * 1.3;
      const doorZ = this.bus.position.z + Math.cos(h) * 2.2 - Math.sin(h) * 1.3;

      for (let i = 0; i < this.paxPool.length; i++) {
        const p = this.paxPool[i];
        if (!p.rig.g.visible || p.boarded) continue;
        const dx = doorX - p.rig.g.position.x;
        const dz = doorZ - p.rig.g.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.45) {
          p.rig.g.position.x += (dx / d) * 2.2 * dt;
          p.rig.g.position.z += (dz / d) * 2.2 * dt;
          p.rig.g.rotation.y = Math.atan2(dx, dz);
          const s = Math.sin(tNow * 7 + i) * 0.55;
          p.rig.c.rotation.x = s;
          p.rig.d.rotation.x = -s;
        }
      }

      this.boardAccumulator += dt;
      if (this.boardAccumulator >= this.boardStepInterval) {
        this.boardAccumulator = 0;
        if (this.boardedAtCurrentStop < this.boardingTargetCount) {
          const pax = this.paxPool[this.boardedAtCurrentStop];
          if (pax) {
            pax.boarded = true;
            pax.rig.g.visible = false;
          }
          this.boardedAtCurrentStop++;
          this.passengers = Math.min(BUS_DUTY_CAPACITY, this.passengers + 1);
          this.passengersTransported++;
          audioSystem?.ding?.();
        } else {
          this.stopsCompleted++;
          this.stopIndex++;
          this.phase = 'drive';
          this._positionStopVisuals();
          const nextStop = this.route.stops[this.stopIndex];
          if (nextStop) {
            toast?.(`Proceed to ${nextStop.name} (${this.passengers}/${BUS_DUTY_CAPACITY} onboard)`);
          }
        }
      }
      return null;
    }

    if (this.phase === 'dropoff') {
      this.phaseTimer -= dt;
      // Walk alighting passengers outward toward E-Depot apron
      for (let i = 0; i < this.paxPool.length; i++) {
        const p = this.paxPool[i];
        if (!p.rig.g.visible) continue;
        const tx = (stop.px ?? stop.x) + (i - 1) * 1.4;
        const tz = stop.pz ?? stop.z;
        const dx = tx - p.rig.g.position.x;
        const dz = tz - p.rig.g.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.3) {
          p.rig.g.position.x += (dx / d) * 2.1 * dt;
          p.rig.g.position.z += (dz / d) * 2.1 * dt;
          p.rig.g.rotation.y = Math.atan2(dx, dz);
          const s = Math.sin(tNow * 7 + i) * 0.55;
          p.rig.c.rotation.x = s;
          p.rig.d.rotation.x = -s;
        }
      }
      if (this.phaseTimer <= 0) {
        this.passengers = 0;
        this.stopsCompleted++;
        const summary = this._completeDuty(player, audioSystem);
        return { completed: true, summary };
      }
    }

    return null;
  }

  getSnapshot() {
    if (!this.active || !this.route) {
      return {
        active: false,
        lastSummary: this.lastSummary,
      };
    }
    const stop = this.route.stops[this.stopIndex] || null;
    const dist = stop && this.bus ? Math.round(Math.hypot(this.bus.position.x - stop.x, this.bus.position.z - stop.z)) : null;
    const isNearStop = dist !== null && dist <= 9.5;
    return {
      active: true,
      routeId: this.route.id,
      routeName: this.route.name,
      phase: this.phase,
      passengers: this.passengers,
      capacity: BUS_DUTY_CAPACITY,
      passengersTransported: this.passengersTransported,
      stopsCompleted: this.stopsCompleted,
      totalStops: this.route.stops.length,
      currentStopIdx: this.stopIndex,
      distanceKm: Math.round((this.distanceMeters / 1000) * 100) / 100,
      safetyScore: Math.round(this.safetyScore),
      isNearStop,
      abandonedSeconds: this.abandonTimer > 0.5 ? Math.ceil(25 - this.abandonTimer) : null,
      nextStop: stop ? { ...stop, distance: dist } : null,
      stops: this.route.stops,
      lastSummary: this.lastSummary,
    };
  }
}
