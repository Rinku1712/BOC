import * as THREE from 'three';
import { PLANE_SPECS } from '@/game/data/vehicles/vehicleSpecs';
import { normalizeAngle } from '@/utils/math';

const makeMat = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

export class AircraftController {
  constructor(scene) {
    this.scene = scene;
    this.planes = [];
    PLANE_SPECS.forEach((spec) => this.spawnPlane(spec));
  }

  spawnPlane(spec) {
    const T = { h: 1.27 * spec.scale, vmax: spec.vmax, vs: spec.vs, cd: spec.cd };
    const g = new THREE.Group();
    g.userData.isVehicle = true;
    const bm = makeMat(spec.body, { roughness: 0.3, metalness: 0.4 });
    const am = makeMat(spec.accent);
    const dk = makeMat(0x14233a, { roughness: 0.1, metalness: 0.7 });

    const fu = makeMesh(new THREE.CylinderGeometry(0.55, 0.3, 9, 12), bm, 0, 0, 0);
    fu.rotation.x = Math.PI / 2;
    g.add(
      fu,
      makeMesh(new THREE.SphereGeometry(0.55, 12, 8), bm, 0, 0, 4.5),
      makeMesh(new THREE.BoxGeometry(12, 0.12, 1.9), bm, 0, -0.12, 0.4),
      makeMesh(new THREE.BoxGeometry(12.02, 0.14, 0.35), am, 0, -0.12, -0.4, false),
      makeMesh(new THREE.BoxGeometry(0.12, 1.7, 1.3), am, 0, 0.9, -4),
      makeMesh(new THREE.BoxGeometry(3.8, 0.1, 0.9), bm, 0, 0.25, -4),
      makeMesh(new THREE.BoxGeometry(1.14, 0.28, 5), dk, 0, 0.18, 0.6, false),
      makeMesh(new THREE.BoxGeometry(0.9, 0.3, 0.8), dk, 0, 0.52, 2.6, false)
    );

    const gear = new THREE.Group();
    [
      [-1.4, 0.4],
      [1.4, 0.4],
      [0, 3.2],
    ].forEach(([a, b]) => {
      const w = makeMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10), makeMat(0x111111), a, -1.05, b);
      w.rotation.z = Math.PI / 2;
      gear.add(w, makeMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 5), makeMat(0x888888), a, -0.6, b, false));
    });
    g.add(gear);

    let prop = null;
    if (spec.jet) {
      [-3.2, 3.2].forEach((a) => {
        const e = makeMesh(
          new THREE.CylinderGeometry(0.5, 0.45, 2.2, 12),
          makeMat(0x9aa1a8, { metalness: 0.7 }),
          a,
          -0.65,
          1.1
        );
        e.rotation.x = Math.PI / 2;
        g.add(e);
      });
    } else {
      prop = makeMesh(new THREE.BoxGeometry(0.1, 2.2, 0.06), makeMat(0x222222), 0, 0, 5.1, false);
      g.add(prop);
    }

    g.scale.setScalar(spec.scale);
    g.position.set(spec.x, T.h, spec.z);
    this.scene.add(g);

    this.planes.push({
      g,
      x: spec.x,
      z: spec.z,
      y: T.h,
      T,
      gear,
      prop,
      psi: 0,
      pitch: 0,
      roll: 0,
      v: 0,
      thr: 0,
      eng: false,
      fuel: 100,
      cond: 100,
      gearDown: true,
      view: 0,
      cd: T.cd,
      name: spec.name,
      home: { x: spec.x, z: spec.z },
      advisory: '',
    });
  }

  findNearest(x, z) {
    return this.planes.find((p) => Math.hypot(p.x - x, p.z - z) < 8 * p.g.scale.x) || null;
  }

  step(f, dt, { keys, player, cameraSystem, audioSystem, toast }) {
    const T = f.T;
    const k = keys;
    const gnd = f.y <= T.h + 0.03;
    const pave = f.z > 225 && f.z < 316 && Math.abs(f.x) < 200;

    if (f.eng && f.fuel > 0) {
      f.thr = Math.max(0, Math.min(1, f.thr + ((k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)) * 0.5 * dt));
      f.fuel = Math.max(0, f.fuel - dt * (0.15 + f.thr * 0.6));
    } else {
      f.thr = 0;
    }

    if (f.eng && f.fuel <= 0) {
      f.eng = false;
      toast('Out of fuel');
    }

    f.v += (f.thr * T.vmax - f.v) * dt * (gnd ? 0.06 : 0.3);
    if (k.Space && f.eng) f.v -= (gnd ? 20 : 5) * dt;
    if (!f.thr) f.v -= (gnd ? (pave ? 2.5 : 7) : 1.5) * dt;
    f.v = Math.max(0, f.v);

    const lift = Math.max(0, Math.min(1, (f.v - T.vs * 0.75) / (T.vs * 0.4)));
    const turn = (k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0);
    const rl = (k.KeyQ ? 1 : 0) - (k.KeyE ? 1 : 0);
    const up = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0);

    if (gnd) {
      if (f.v > 1) f.psi += turn * dt * 0.6 * Math.min(1, f.v / 12);
      f.roll *= 0.85;
      f.pitch += ((up > 0 && lift > 0.5 ? 0.3 : 0) - f.pitch) * dt * 2.5;
    } else {
      f.roll += ((turn + rl * 1.2) * 0.8 - f.roll) * dt * 1.8;
      f.roll = Math.max(-1, Math.min(1, f.roll));
      f.psi += f.roll * dt * 0.6 * Math.min(1, f.v / T.vs);
      f.pitch += (up * 0.7 * (0.3 + 0.7 * lift) - (1 - lift) * 0.35) * dt;
      if (!up) f.pitch *= 1 - 0.25 * dt;
      f.pitch = Math.max(-0.6, Math.min(0.55, f.pitch));
    }

    const cp = Math.cos(f.pitch);
    const vy = f.v * Math.sin(f.pitch) - (gnd ? 0 : (1 - lift) * 14);
    const air = !gnd;

    f.x = Math.max(-680, Math.min(680, f.x + Math.sin(f.psi) * f.v * cp * dt));
    f.z = Math.max(-1380, Math.min(1380, f.z + Math.cos(f.psi) * f.v * cp * dt));
    f.y += (gnd && vy < 0 ? 0 : vy) * dt;

    if (f.y <= T.h) {
      if (air && vy < 0) {
        if (!f.gearDown) {
          f.cond -= 40;
          toast('Gear was up! Belly landing.');
        } else if (-vy > 7) {
          f.cond -= Math.min(50, (-vy - 7) * 8);
          toast('Hard landing');
        }
      }
      f.y = T.h;
      if (f.pitch < 0) f.pitch = 0;
    }

    if (f.cond <= 0 && f.eng) {
      f.cond = 0;
      f.eng = false;
      f.thr = 0;
      toast('Aircraft too damaged to fly');
    }

    f.g.position.set(f.x, f.y, f.z);
    f.g.rotation.order = 'YXZ';
    f.g.rotation.set(-f.pitch, f.psi, -f.roll * 0.7);
    f.gear.visible = f.gearDown || f.y <= T.h + 0.03;
    if (f.prop) f.prop.rotation.z += (f.thr * 40 + (f.eng ? 6 : 0)) * dt;

    player.x = f.x;
    player.z = f.z;
    player.y = f.y;
    player.vy = 0;
    player.face = f.psi;

    const d = normalizeAngle(f.psi + Math.PI - cameraSystem.yaw);
    cameraSystem.yaw += d * Math.min(1, dt * 2.5);
    cameraSystem.pitch = 0.2;

    audioSystem.setCraftSound(f.eng, 55 + f.thr * 140);

    f.advisory =
      f.cond <= 0
        ? 'DAMAGED'
        : !f.eng
          ? 'Engine off · Press Space to start'
          : !air && f.v < T.vs * 0.6
            ? 'Throttle up (W), line up and roll'
            : air && lift < 1
              ? 'STALL RISK: Increase speed'
              : '';
  }

  resetAll() {
    this.planes.forEach((p) => {
      p.x = p.home.x;
      p.z = p.home.z;
      p.y = p.T.h;
      p.psi = p.pitch = p.roll = p.v = p.thr = 0;
      p.eng = false;
      p.fuel = 100;
      p.cond = 100;
      p.gearDown = true;
      p.g.position.set(p.x, p.y, p.z);
      p.g.rotation.set(0, 0, 0);
      p.advisory = '';
    });
  }
}
