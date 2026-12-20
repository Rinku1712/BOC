import { createCarMesh, setVehicleLod } from './cars/CarFactory';
import { VehicleController } from './VehicleController';
import { AircraftController } from './aircraft/AircraftController';
import { BoatController } from './boats/BoatController';
import { MANDI_CENTER, RAILWAY_STATIONS } from '@/constants/gameConstants';

export class VehicleManager {
  constructor(scene) {
    this.scene = scene;
    this.cars = [];
    this.carController = new VehicleController(scene);
    this.aircraftController = new AircraftController(scene);
    this.boatController = new BoatController(scene);

    this.drivingCar = null;
    this.flyingPlane = null;
    this.sailingBoat = null;

    this.spawnParkedCars();
  }

  spawnParkedCars() {
    const add = (type, x, z, h, paint = null) => {
      const car = createCarMesh(type, x, z, h, paint);
      this.scene.add(car);
      this.cars.push(car);
      return car;
    };

    // Plaza & neighborhood vehicles (diverse cars, bikes, scooters, auto, truck, tractor)
    add('sport', -10, 16, 0.3);
    add('sedan', 14, 12, -0.5);
    add('suv', 10, 17, -0.4);
    add('premium', -14, -6, 0.9);
    add('hatch', -4, 28, 0);
    add('sportbike', -6, 12, 0.2);
    add('bike', 8, 12, -0.2);
    add('scooter', 18, -14, 0.6);
    add('auto', -18, 30, 0.5);
    add('truck', 22, 34, 0.2);
    add('container', 44, -40, Math.PI / 2);
    add('van', 26, -34, 0);
    add('tractor', -205, 205, 0);

    // Sabzi Mandi truck
    add('truck', MANDI_CENTER.x + 27, MANDI_CENTER.z + 5, Math.PI / 2);
    // Airport hatchback & executive sedan
    add('hatch', -18, 222, 0, 0xe8d36a);
    add('premium', 18, 222, 0, 0x1e2430);
    // Hospital ambulances / SUVs
    add('suv', 182.5, -140, 0, 0xf4f4f4);
    add('suv', 182.5, -146, 0, 0xf4f4f4);

    // Station Taxi / Auto / Bike stands in station forecourt parking aprons (clear of station approach roads)
    RAILWAY_STATIONS.forEach((st) => {
      if (st.orientation === 'horizontal') {
        const s = st.id === 'south' ? 1 : -1;
        add('sedan', st.x - 14, st.z + s * 28.5, 0, 0xd8dce4);
        add('auto', st.x + 12, st.z + s * 28.5, 0);
        add('bike', st.x + 18, st.z + s * 27.5, 0.3);
      } else {
        const s = st.id === 'west' ? -1 : 1;
        add('sedan', st.x + s * 28.5, st.z - 14, Math.PI / 2, 0xd8dce4);
        add('auto', st.x + s * 28.5, st.z + 12, Math.PI / 2);
        add('scooter', st.x + s * 27.5, st.z + 18, Math.PI / 2);
      }
    });

    // Sewah Bus Stand Taxi & Auto Stand + Parking + Drivable Green Haryana Roadways Buses
    add('auto', 78, 468, 0);
    add('auto', 82, 468, 0);
    add('sedan', 72, 468, 0, 0xe8d36a);
    add('suv', 165, 468, 0, 0xf2f2ee);
    add('hrgreen', 158, 474, Math.PI, 0x15803d); // Sewah Bus Stand Spare Bay (Green Haryana Roadways)
    add('hrgreen', 181, -22, 0, 0x15803d); // Panipat e-Bus Depot Layby (Green Haryana Roadways)

    // UNITY ONE MORE Mall Parking Lot (x = 524)
    add('premium', 524, -18, Math.PI / 2, 0x1e2430);
    add('suv', 524, -11, Math.PI / 2, 0xd8dce4);
    add('sport', 524, 11, Math.PI / 2, 0xd8343a);
    add('sportbike', 524, 18, Math.PI / 2);

    // Tau Devi Lal Park Entrance Parking
    add('hatch', 376, -172, 0);
    add('scooter', 382, -172, 0.2);
  }

  spawnOwnedVehicle(ownedKey, type, paintHex, spawnPos = { x: 0, z: 0, heading: 0 }) {
    const existing = this.cars.find((c) => c.userData?.ownedKey === ownedKey);
    if (existing) {
      existing.position.set(spawnPos.x, 0, spawnPos.z);
      existing.rotation.set(0, spawnPos.heading ?? 0, 0);
      existing.userData.h = spawnPos.heading ?? 0;
      existing.userData.v = 0;
      existing.userData.fuel = 100;
      existing.userData.cond = 100;
      if (paintHex !== undefined && existing.userData.pm) {
        existing.userData.pm.color.setHex(paintHex);
      }
      return existing;
    }
    const car = createCarMesh(type, spawnPos.x, spawnPos.z, spawnPos.heading ?? 0, paintHex);
    car.userData.ownedKey = ownedKey;
    car.userData.home = { x: spawnPos.x, z: spawnPos.z, h: spawnPos.heading ?? 0 };
    this.scene.add(car);
    this.cars.push(car);
    return car;
  }

  enterCar(car, player, toast) {
    this.drivingCar = car;
    car.userData.eng = true;
    car.userData.wasDriven = true;
    car.visible = true;
    car.frustumCulled = false;
    player.y = car.position.y || 0;
    player.vy = 0;
    toast?.('W/S drive · A/D steer · Space brake · X paint · H lights · E/F exit');
  }

  restoreOwnedVehicles(ownedList = [], showroomCatalog = {}) {
    if (!Array.isArray(ownedList)) return;
    ownedList.forEach((ov) => {
      if (!ov?.key || !ov?.type) return;
      const fallback = showroomCatalog[ov.showroomId]?.deliverySpawn || { x: -16, z: -22, heading: 0 };
      const spawnPos = ov.lastPos || fallback;
      const car = this.spawnOwnedVehicle(ov.key, ov.type, ov.colorHex, spawnPos);
      car.userData.wasDriven = true;
      car.frustumCulled = false;
      car.visible = true;
    });
  }

  exitCar(player, audioSystem, collisionSystem = null) {
    if (!this.drivingCar) return;
    const u = this.drivingCar.userData;
    const sideDist = u.T.category === 'bike' ? 1.5 : 2.6;
    const exitY = this.drivingCar.position.y || 0;
    if (collisionSystem?.findSafeExitPoint) {
      const pt = collisionSystem.findSafeExitPoint(
        this.drivingCar.position.x,
        this.drivingCar.position.z,
        exitY,
        u.h,
        sideDist
      );
      player.x = pt.x;
      player.z = pt.z;
    } else {
      player.x = this.drivingCar.position.x + Math.cos(u.h) * sideDist;
      player.z = this.drivingCar.position.z - Math.sin(u.h) * sideDist;
    }
    player.y = collisionSystem ? collisionSystem.getGroundY(player.x, player.z, exitY) : exitY;
    player.vy = 0;
    u.v = 0;
    u.gear = 'N';
    u.hl.emissiveIntensity = 0;
    if (u.indL) u.indL.emissiveIntensity = 0;
    if (u.indR) u.indR.emissiveIntensity = 0;
    if (u.revL) u.revL.emissiveIntensity = 0;
    this.drivingCar.rotation.x = 0;
    this.drivingCar.rotation.z = 0;
    this.drivingCar = null;
    audioSystem?.setCarEngine(false, 0);
  }

  updateVisibility(playerX, playerZ, cullDist = 260, detailDist = 36) {
    const minVisible = cullDist < 10 ? 115 : Math.max(105, cullDist);
    const cullSq = minVisible * minVisible;
    const detailSq = Math.max(24, detailDist) ** 2;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      const dSq = (c.position.x - playerX) ** 2 + (c.position.z - playerZ) ** 2;
      // Player-owned, previously driven, and currently driven vehicles NEVER disappear
      if (c === this.drivingCar || c.userData?.ownedKey || c.userData?.wasDriven) {
        c.visible = true;
        setVehicleLod(c, c === this.drivingCar || dSq <= detailSq);
        continue;
      }
      c.visible = dSq <= cullSq;
      if (c.visible) {
        setVehicleLod(c, dSq <= detailSq);
      }
    }
  }

  enterPlane(plane, player, toast, onFirstFlight) {
    this.flyingPlane = plane;
    player.x = plane.x;
    player.z = plane.z;
    toast('Press Space to start the engine');
    if (onFirstFlight) onFirstFlight();
  }

  exitPlane(player, audioSystem, toast) {
    const f = this.flyingPlane;
    if (!f) return;
    if (f.y > f.T.h + 0.05 || f.v > 4) {
      toast('Land and slow down first');
      return;
    }
    f.eng = false;
    f.thr = 0;
    f.v = 0;
    const s = f.g.scale.x;
    player.x = f.x + Math.cos(f.psi) * 4 * s;
    player.z = f.z - Math.sin(f.psi) * 4 * s;
    player.y = 0;
    this.flyingPlane = null;
    audioSystem.setCraftSound(false, 50);
  }

  enterBoat(boat, toast) {
    this.sailingBoat = boat;
    boat.eng = true;
    toast(`${boat.name}: W/S throttle · A/D steer · Space brake · F exit`);
  }

  exitBoat(player, audioSystem, toast) {
    const b = this.sailingBoat;
    if (!b) return;
    if (!this.boatController.canExit(b)) {
      toast('Move closer to the shore to get out');
      return;
    }
    const pos = this.boatController.exitPosition(b);
    b.v = 0;
    b.eng = false;
    this.sailingBoat = null;
    audioSystem.setCraftSound(false, 50);
    player.x = pos.x;
    player.z = pos.z;
    player.y = 0;
  }

  getTelemetry() {
    if (this.flyingPlane) {
      const f = this.flyingPlane;
      return {
        kind: 'plane',
        name: f.name,
        speedKmh: Math.round(f.v * 3.6),
        altitude: Math.max(0, Math.round(f.y - f.T.h)),
        throttle: Math.round(f.thr * 100),
        fuel: Math.round(f.fuel),
        gearDown: f.gearDown,
        condition: Math.round(f.cond),
        engineOn: f.eng,
        advisory: f.advisory,
      };
    }

    if (this.sailingBoat) {
      const b = this.sailingBoat;
      return {
        kind: 'boat',
        name: b.name,
        speedKmh: Math.round(Math.abs(b.v) * 3.6),
        engineOn: b.eng,
        fuel: b.fuel !== null ? Math.round(b.fuel) : null,
      };
    }

    if (this.drivingCar) {
      const u = this.drivingCar.userData;
      return {
        kind: 'car',
        name: u.T.label || 'Vehicle',
        speedKmh: Math.round(Math.abs(u.v) * 3.6),
        fuel: Math.round(u.fuel),
        engineOn: u.eng,
        gear: u.gear,
        condition: Math.round(u.cond),
        headlights: this.carController.getHeadlightLabel(),
      };
    }

    return null;
  }

  resetAll(player, audioSystem) {
    if (this.drivingCar) this.exitCar(player, audioSystem);
    if (this.flyingPlane) {
      this.flyingPlane.eng = false;
      this.flyingPlane.thr = 0;
      this.flyingPlane.v = 0;
      this.flyingPlane = null;
      audioSystem.setCraftSound(false, 50);
    }
    if (this.sailingBoat) {
      this.sailingBoat = null;
      audioSystem.setCraftSound(false, 50);
    }

    // Remove spawned showroom owned vehicles on world reset (rehydrated if loading a save)
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      if (c.userData?.ownedKey) {
        this.scene.remove(c);
        this.cars.splice(i, 1);
      }
    }

    this.cars.forEach((c) => {
      c.visible = true;
      c.userData.wasDriven = false;
      const h = c.userData.home;
      if (h) {
        c.position.set(h.x, 0, h.z);
        c.rotation.set(0, h.h, 0);
        c.userData.h = h.h;
        c.userData.v = 0;
        c.userData.fuel = 100;
        c.userData.cond = 100;
        c.userData.gear = 'N';
      }
    });

    this.carController.sinking.length = 0;
    this.aircraftController.resetAll();
    this.boatController.resetAll();
  }
}
