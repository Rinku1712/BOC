import * as THREE from 'three';
import { CAR_PAINTS } from '@/game/data/vehicles/vehicleSpecs';
import { LAKE_CENTER } from '@/constants/gameConstants';
import { riverCenterX, riverHalfWidth, isOnBridge } from '@/constants/worldLocations';
import { PANIPAT_FLYOVERS, evaluateFlyoverAt } from '@/game/systems/CollisionSystem';
import { normalizeAngle } from '@/utils/math';
import { SHARED_AI_LIGHTS } from './cars/CarFactory';

export class VehicleController {
  constructor(scene) {
    this.scene = scene;
    this.headlightMode = 0; // 0: Auto, 1: Low, 2: High, 3: Off
    this.headlights = [0, 1].map(() => {
      const l = new THREE.SpotLight(0xfff4d6, 0, 120, 0.58, 0.65, 1.1);
      scene.add(l, l.target);
      return l;
    });
    this.sinking = [];
  }

  cycleHeadlights() {
    this.headlightMode = (this.headlightMode + 1) % 4;
    return ['Auto', 'Low Beam', 'High Beam', 'Off'][this.headlightMode];
  }

  getHeadlightLabel() {
    return ['AUTO', 'LOW', 'HIGH', 'OFF'][this.headlightMode];
  }

  repaint(car) {
    if (!car) return;
    const u = car.userData;
    u.pi = (u.pi + 1) % CAR_PAINTS.length;
    u.pm.color.setHex(CAR_PAINTS[u.pi]);
  }

  computeGear(v) {
    const kmh = Math.abs(v) * 3.6;
    if (v < -0.5) return 'R';
    if (kmh < 1.5) return 'N';
    if (kmh < 22) return '1';
    if (kmh < 45) return '2';
    if (kmh < 72) return '3';
    if (kmh < 105) return '4';
    return '5';
  }

  stepDriving(car, dt, { keys, joy, player, cameraSystem, audioSystem, collisionSystem, railwaySystem = null }) {
    const u = car.userData;
    const T = u.T;
    let th = Math.max(
      -1,
      Math.min(1, (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y)
    );
    const st = Math.max(
      -1,
      Math.min(1, (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - joy.x)
    );

    if (u.fuel <= 0) {
      th = 0;
      u.eng = false;
    } else {
      u.eng = true;
      u.fuel = Math.max(0, u.fuel - dt * (0.03 + Math.abs(th) * 0.14));
    }

    if (u.suspPitch === undefined) {
      u.suspPitch = 0;
      u.suspPitchV = 0;
      u.suspRoll = 0;
      u.suspRollV = 0;
      u.bumpCooldown = 0;
    }
    if (u.bumpCooldown > 0) u.bumpCooldown = Math.max(0, u.bumpCooldown - dt);

    const prevV = u.v;
    u.v += th * T.ac * dt * (th * u.v < 0 ? 2.1 : 1);
    if (keys.Space) {
      // Progressive braking curve (strong bite at speed, smooth stop near zero without sudden snap)
      const absV = Math.abs(u.v);
      if (absV > 14) {
        audioSystem?.playBrakeScreech?.(Math.min(1, (absV - 12) / 18));
      }
      const brakeDecel = Math.min(absV, (24 + absV * 0.45) * dt);
      u.v -= Math.sign(u.v) * brakeDecel;
    }
    u.v -= u.v * 0.32 * dt;
    if (!th && !keys.Space) {
      u.v -= Math.sign(u.v) * Math.min(Math.abs(u.v), 3.6 * dt);
    }
    u.v = Math.max(-T.sp * 0.3, Math.min(T.sp, u.v));
    u.gear = this.computeGear(u.v);

    // Longitudinal acceleration for realistic nose-dive / squat suspension
    const longAccel = (u.v - prevV) / Math.max(0.008, dt);

    // Speed-sensitive steering: nimble at city speed, stable on highway, tactical rail tramlining at high track speed
    const speedRatio = Math.min(1, Math.abs(u.v) / Math.max(12, T.sp * 0.65));
    const steerGain = 1.65 - speedRatio * 0.45;
    const lowSpeedAuthority = Math.min(1, Math.abs(u.v) / 4.2);
    const railGripScale = u.onRailwayTrack && Math.abs(u.v) > 15 ? Math.max(0.68, 1 - (Math.abs(u.v) - 15) * 0.015) : 1;
    const railTramline =
      u.onRailwayTrack && Math.abs(u.v) > 15
        ? Math.sin((u._railOdom || 0) * 3.1) * Math.min(1, (Math.abs(u.v) - 15) / 14) * (T.category === 'bike' ? 0.55 : 0.34) * dt
        : 0;
    u.h += st * lowSpeedAuthority * Math.sign(u.v || 1) * steerGain * railGripScale * dt + railTramline;
    car.rotation.y = u.h;

    // Sub-stepped chassis movement & collision (prevents high-speed tunneling through walls & barriers)
    const moveDist = u.v * dt;
    const subSteps = collisionSystem
      ? Math.max(1, Math.min(8, Math.ceil(Math.abs(moveDist) / 0.45)))
      : 1;
    const stepFx = (Math.sin(u.h) * moveDist) / subSteps;
    const stepFz = (Math.cos(u.h) * moveDist) / subSteps;
    for (let s = 0; s < subSteps; s++) {
      car.position.x += stepFx;
      car.position.z += stepFz;
      if (collisionSystem && collisionSystem.resolveVehicle(car)) {
        const hit = collisionSystem.lastVehicleHit;
        const absV = Math.abs(u.v);
        if (hit) {
          const fxH = Math.sin(u.h);
          const fzH = Math.cos(u.h);
          const align = Math.abs(fxH * hit.nx + fzH * hit.nz);
          if (align > 0.58) {
            // Head-on or steep concrete divider hit: stop forward intrusion + slight damped bounce & damage
            u.v = -Math.sign(u.v || 1) * Math.min(3.8, absV * 0.28);
            u.suspPitchV += Math.sign(u.v || 1) * 0.35;
            if (hit.isBarrier && absV > 8 && (u.bumpCooldown || 0) <= 0) {
              u.bumpCooldown = 0.6;
              u.cond = Math.max(15, (u.cond || 100) - Math.min(10, Math.round(absV * 0.35)));
            }
          } else {
            // Shallow glancing scrape: deflect smoothly along barrier instead of sticking or crossing
            const sideSign = Math.sign(fxH * hit.nz - fzH * hit.nx);
            u.h += sideSign * Math.min(0.28, absV * 0.014) * dt * 12;
            u.v *= 0.82;
            u.suspRollV += sideSign * 0.22;
          }
        } else {
          u.v *= 0.62;
          u.suspPitchV += Math.sign(u.v || 1) * 0.25;
        }
      }
    }

    // Elevated Flyover, Bridge & Railway Track Ballast/Sleeper surface tracking
    let pitchSlope = 0;
    let railPitch = 0;
    let railRoll = 0;
    const railHit =
      car.position.y < 1.5 && railwaySystem?.network?.getNearestTrackPoint
        ? railwaySystem.network.getNearestTrackPoint(car.position.x, car.position.z, 2.35)
        : null;
    u.onRailwayTrack = !!railHit;
    if (railHit) {
      const stepAbs = Math.abs(u.v) * dt;
      u._railOdom = (u._railOdom || 0) + stepAbs;
      u._railClackDist = (u._railClackDist || 0) + stepAbs;
      const spdFactor = Math.min(1, Math.abs(u.v) / 14);
      const sleeperWave = Math.sin(u._railOdom * 5.2);
      railPitch = sleeperWave * 0.018 * spdFactor;
      railRoll = Math.cos(u._railOdom * 2.9) * (T.category === 'bike' ? 0.032 : 0.015) * spdFactor;
      if (u._railClackDist >= 4.4 && Math.abs(u.v) > 1.5) {
        u._railClackDist = 0;
        u.suspPitchV += sleeperWave * 0.14 * spdFactor;
        audioSystem?.playRailTrackClick?.(u.v, T.category);
      }
      // Subtle gravel ballast resistance + higher instability vibration above 15 m/s without locking steering
      u.v -= u.v * 0.25 * dt;
    } else {
      u._railClackDist = 0;
    }

    if (collisionSystem) {
      let targetY = collisionSystem.getGroundY(car.position.x, car.position.z, car.position.y);
      if (railHit) targetY = Math.max(targetY, 0.14);
      car.position.y += (targetY - car.position.y) * Math.min(1, dt * 18);
      if (!Number.isFinite(car.position.y) || car.position.y < targetY - 0.05) {
        car.position.y = targetY;
      }
      if (car.position.y > 0.2) {
        for (const f of PANIPAT_FLYOVERS) {
          const hit = evaluateFlyoverAt(f, car.position.x, car.position.z);
          if (hit && Math.abs(car.position.y - hit.y) < 1.5 && hit.slope !== 0) {
            const dirSign = f.axis === 'x' ? Math.sin(u.h) : Math.cos(u.h);
            pitchSlope = -hit.slope * dirSign;
          }
        }
      }
    } else if (railHit) {
      car.position.y += (0.14 - car.position.y) * Math.min(1, dt * 18);
    }

    // Damped spring suspension pitch & roll (soft body rock on braking, accelerating, cornering & sleeper bumps)
    const targetSuspPitch = Math.max(-0.065, Math.min(0.065, -longAccel * 0.0022)) + railPitch;
    const leanMax = T.category === 'bike' ? 0.28 : 0.075;
    const leanFactor = T.category === 'bike' ? 0.012 : 0.0036;
    const targetSuspRoll = -st * Math.min(leanMax, Math.abs(u.v) * leanFactor) + railRoll;

    const kSpring = T.category === 'bike' ? 52 : 34;
    const cDamp = T.category === 'bike' ? 11 : 8.5;
    u.suspPitchV += ((targetSuspPitch - u.suspPitch) * kSpring - u.suspPitchV * cDamp) * dt;
    u.suspPitch = Math.max(-0.14, Math.min(0.14, u.suspPitch + u.suspPitchV * dt));
    u.suspRollV += ((targetSuspRoll - u.suspRoll) * kSpring - u.suspRollV * cDamp) * dt;
    u.suspRoll = Math.max(-0.32, Math.min(0.32, u.suspRoll + u.suspRollV * dt));

    car.rotation.x = pitchSlope + u.suspPitch;
    car.rotation.z = u.suspRoll;

    // Live wheel roll & front wheel steering + interior steering wheel turn
    if (u.wheelReg) {
      const spinGroups = u.wheelReg.spinGroups;
      const radii = u.wheelReg.wheelRadii;
      const frontPivots = u.wheelReg.frontPivots;
      const targetSteer = st * 0.4;
      u._steerVis = (u._steerVis || 0) + (targetSteer - (u._steerVis || 0)) * Math.min(1, dt * 12);
      for (let wi = 0; wi < frontPivots.length; wi++) {
        frontPivots[wi].rotation.y = u._steerVis;
      }
      for (let wi = 0; wi < spinGroups.length; wi++) {
        spinGroups[wi].rotation.x += (u.v * dt) / (radii[wi] || 0.35);
      }
    }
    if (u.steeringWheel) {
      u.steeringWheel.rotation.z = (u._steerVis || 0) * 3.2;
    }

    player.x = car.position.x;
    player.y = car.position.y;
    player.z = car.position.z;

    // Brake, Reverse & Turn Indicator lights
    u.bl.emissiveIntensity = keys.Space || th * u.v < 0 ? 2.4 : 0.25;
    if (u.revL) {
      u.revL.emissiveIntensity = u.v < -0.3 ? 2.2 : 0;
    }
    const blink = Math.floor(performance.now() / 320) % 2 === 0;
    if (u.indL) u.indL.emissiveIntensity = st > 0.25 && blink ? 2.4 : 0;
    if (u.indR) u.indR.emissiveIntensity = st < -0.25 && blink ? 2.4 : 0;

    const d = normalizeAngle(u.h + Math.PI - cameraSystem.yaw);
    cameraSystem.yaw += d * dt * 1.5;

    audioSystem.setCarEngine(u.eng, u.v, T.category);
  }

  updateHeadlights(drivingCar, allCars, minutesOfDay) {
    // Auto headlights switch on at dusk/night (18:00–06:30) and off in bright daylight
    const night = minutesOfDay < 390 || minutesOfDay > 1065;
    const hiBeam = this.headlightMode === 2;
    const isOn = this.headlightMode !== 3 && (night || this.headlightMode > 0);

    SHARED_AI_LIGHTS.hl.emissiveIntensity = night ? 1.8 : 0;
    SHARED_AI_LIGHTS.bl.emissiveIntensity = night ? 0.55 : 0.2;

    for (let i = 0; i < allCars.length; i++) {
      const c = allCars[i];
      if (c === drivingCar) {
        c.userData.hl.emissiveIntensity = isOn ? (hiBeam ? 2.6 : 1.8) : 0;
      } else if (!c.userData._sharedLights) {
        c.userData.hl.emissiveIntensity = night ? 1.8 : 0;
        if (c.userData.bl) c.userData.bl.emissiveIntensity = night ? 0.55 : 0.2;
      }
    }

    if (drivingCar) {
      const u = drivingCar.userData;
      const T = u.T;
      const fx = Math.sin(u.h);
      const fz = Math.cos(u.h);
      const isBike = T.category === 'bike';
      [-1, 1].forEach((s, i) => {
        const l = this.headlights[i];
        const lat = isBike ? 0 : fz * s * T.w * 0.32;
        const lon = isBike ? 0 : -fx * s * T.w * 0.32;
        l.position.set(
          drivingCar.position.x + (fx * T.l) / 2 + lat,
          drivingCar.position.y + 0.9,
          drivingCar.position.z + (fz * T.l) / 2 + lon
        );
        l.target.position.set(
          l.position.x + fx * 35,
          Math.max(0, drivingCar.position.y - 0.3),
          l.position.z + fz * 35
        );
        l.intensity = isOn ? (hiBeam ? 7.5 : 5.0) : 0;
        l.distance = hiBeam ? 150 : 105;
        l.angle = hiBeam ? 0.42 : 0.58;
      });
    } else {
      this.headlights.forEach((l) => {
        l.intensity = 0;
      });
    }
  }

  checkWaterBarrier(drivingCar, exitFn, player, toast) {
    if (!drivingCar) return;
    const u = drivingCar.userData;
    const cz = drivingCar.position.z;
    const dx = drivingCar.position.x - LAKE_CENTER.x;
    const dz = cz - LAKE_CENTER.z;
    const r = Math.hypot(dx, dz);

    let push = null;
    if (r < 57) {
      push = { x: LAKE_CENTER.x + (dx / r) * 57.2, z: LAKE_CENTER.z + (dz / r) * 57.2 };
    } else if (cz > -100 && !isOnBridge(cz)) {
      const xx = riverCenterX(cz);
      const off = drivingCar.position.x - xx;
      if (Math.abs(off) < riverHalfWidth(cz) + 1) {
        push = { x: xx + Math.sign(off || 1) * (riverHalfWidth(cz) + 1.4), z: cz };
      }
    }

    if (!push) return;
    if (Math.abs(u.v) > 16) {
      const sunkCar = drivingCar;
      exitFn();
      player.x = push.x;
      player.z = push.z;
      u.v = 0;
      this.sinking.push({ c: sunkCar, t: 0 });
      toast('Your vehicle went into deep water and sank!');
    } else {
      drivingCar.position.x = push.x;
      drivingCar.position.z = push.z;
      player.x = push.x;
      player.z = push.z;
      u.v *= -0.2;
      toast('Water ahead: road vehicles cannot enter');
    }
  }

  stepSinking(dt) {
    for (let i = this.sinking.length - 1; i >= 0; i--) {
      const s = this.sinking[i];
      s.t += dt;
      s.c.position.y = Math.max(-3, -0.7 * s.t);
      s.c.rotation.z = Math.min(0.5, 0.12 * s.t);
      if (s.t > 10) {
        const h = s.c.userData.home;
        s.c.position.set(h.x, 0, h.z);
        s.c.rotation.set(0, h.h, 0);
        s.c.userData.h = h.h;
        s.c.userData.cond = 100;
        s.c.userData.fuel = 100;
        this.sinking.splice(i, 1);
      }
    }
  }
}
