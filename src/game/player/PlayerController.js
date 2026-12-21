import * as THREE from 'three';
import { applyOutfitToRig, animatePlayerRig } from './PlayerAnimation';

export function createArjunRig() {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  group.userData.isPlayer = true;

  const makeMat = (color, opts = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...opts });

  const makeMesh = (geo, mat, x = 0, y = 0, z = 0, castShadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    return m;
  };

  const skin = makeMat(0xa5703f, { roughness: 0.55 });
  const jacket = makeMat(0x15161a, { roughness: 0.65 });
  const jeans = makeMat(0x1f2f4f, { roughness: 0.85 });
  const shoe = makeMat(0xeeeeee, { roughness: 0.5 });

  // Sculpted upper torso + pelvis + collar
  const torso = new THREE.Group();
  torso.position.set(0, 1.24, 0);
  torso.add(
    makeMesh(new THREE.BoxGeometry(0.46, 0.44, 0.25), jacket, 0, 0.1, 0),
    makeMesh(new THREE.BoxGeometry(0.4, 0.22, 0.23), jacket, 0, -0.18, 0),
    makeMesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), jeans, 0, -0.34, 0),
    makeMesh(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 10), jacket, 0, 0.34, 0, false)
  );

  // Head + Hair + Beard + Facial structure
  const head = makeMesh(new THREE.SphereGeometry(0.185, 18, 14), skin, 0, 1.78, 0);
  head.scale.set(0.92, 1.08, 0.96);

  const hair = makeMesh(
    new THREE.SphereGeometry(0.198, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    makeMat(0x0b0b0d),
    0,
    1.81,
    -0.015
  );
  const beard = makeMesh(
    new THREE.SphereGeometry(0.19, 14, 8, 0, 6.3, 1.7, 1),
    makeMat(0x0b0b0d),
    0,
    -0.01,
    0.005,
    false
  );
  head.add(beard);

  [-1, 1].forEach((side) => {
    head.add(
      makeMesh(new THREE.SphereGeometry(0.042, 8, 6), makeMat(0xf4eee6), side * 0.068, 0.025, 0.145, false),
      makeMesh(new THREE.SphereGeometry(0.028, 8, 6), makeMat(0x050505, { roughness: 0.2 }), side * 0.068, 0.025, 0.168, false),
      makeMesh(new THREE.BoxGeometry(0.075, 0.014, 0.02), makeMat(0x0a0a0a), side * 0.068, 0.085, 0.165, false),
      makeMesh(new THREE.SphereGeometry(0.038, 8, 6), skin, side * 0.18, -0.01, 0, false)
    );
  });
  const nose = makeMesh(new THREE.ConeGeometry(0.026, 0.065, 6), skin, 0, -0.02, 0.185, false);
  nose.rotation.x = Math.PI / 2;
  const mouth = makeMesh(new THREE.BoxGeometry(0.056, 0.014, 0.016), makeMat(0x8c4740, { roughness: 0.55 }), 0, -0.078, 0.168, false);
  head.add(nose, mouth);

  // Aviator Shades
  const shades = new THREE.Group();
  const frameMat = makeMat(0x111111, { metalness: 0.75, roughness: 0.2 });
  [-0.068, 0.068].forEach((lx) => {
    shades.add(makeMesh(new THREE.BoxGeometry(0.09, 0.055, 0.02), frameMat, lx, 0.025, 0.185, false));
  });
  shades.add(makeMesh(new THREE.BoxGeometry(0.045, 0.014, 0.02), frameMat, 0, 0.035, 0.185, false));
  shades.visible = false;
  head.add(shades);

  const neck = makeMesh(new THREE.CylinderGeometry(0.062, 0.072, 0.14, 10), skin, 0, 1.62, 0, false);

  // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.3, 1.5, 0);
    shoulder.add(
      makeMesh(new THREE.SphereGeometry(0.072, 10, 8), jacket, 0, 0, 0),
      makeMesh(new THREE.CylinderGeometry(0.062, 0.055, 0.28, 10), jacket, 0, -0.14, 0)
    );
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    elbow.add(
      makeMesh(new THREE.SphereGeometry(0.052, 8, 6), jacket, 0, 0, 0),
      makeMesh(new THREE.CylinderGeometry(0.052, 0.044, 0.26, 10), jacket, 0, -0.13, 0),
      makeMesh(new THREE.SphereGeometry(0.055, 10, 8), skin, 0, -0.29, 0)
    );
    shoulder.add(elbow);
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const watch = makeMesh(
    new THREE.BoxGeometry(0.11, 0.045, 0.11),
    makeMat(0xd0d6de, { metalness: 0.85, roughness: 0.2 }),
    0,
    -0.23,
    0,
    false
  );
  watch.visible = false;
  leftArm.elbow.add(watch);

  // Articulated Legs (Hip -> Thigh -> Knee -> Calf -> Shoe)
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, 0.86, 0);
    hip.add(makeMesh(new THREE.CylinderGeometry(0.088, 0.074, 0.42, 10), jeans, 0, -0.21, 0));
    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    knee.add(
      makeMesh(new THREE.SphereGeometry(0.07, 8, 6), jeans, 0, 0, 0),
      makeMesh(new THREE.CylinderGeometry(0.072, 0.058, 0.4, 10), jeans, 0, -0.2, 0),
      makeMesh(new THREE.BoxGeometry(0.13, 0.09, 0.26), shoe, 0, -0.41, 0.04)
    );
    hip.add(knee);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  group.add(
    torso,
    head,
    hair,
    neck,
    leftArm.shoulder,
    rightArm.shoulder,
    leftLeg.hip,
    rightLeg.hip
  );

  return {
    group,
    torso,
    head,
    hair,
    beard,
    shades,
    watch,
    lA: leftArm.shoulder,
    rA: rightArm.shoulder,
    lElbow: leftArm.elbow,
    rElbow: rightArm.elbow,
    lL: leftLeg.hip,
    rL: rightLeg.hip,
    lKnee: leftLeg.knee,
    rKnee: rightLeg.knee,
    materials: { skin, jacket, jeans, shoe },
  };
}

export class PlayerController {
  constructor(scene) {
    this.rig = createArjunRig();
    scene.add(this.rig.group);
    this.sitting = null;
    this.swimming = false;
  }

  applyOutfit(outfit) {
    applyOutfitToRig(this.rig, outfit);
  }

  sitDown(seatConfig, player, cameraSystem, toast) {
    this.sitting = seatConfig;
    player.x = seatConfig.x;
    player.z = seatConfig.z;
    player.face = seatConfig.face;
    cameraSystem.yaw = seatConfig.face + Math.PI;
    toast(seatConfig.lie ? 'Lying down. Press E or move to get up' : 'Seated. Press E or move to stand up');
  }

  standUp(player) {
    if (!this.sitting) return;
    const s = this.sitting;
    const out = s.out !== undefined ? s.out : s.face;
    player.x = s.x + Math.sin(out) * 1.1;
    player.z = s.z + Math.cos(out) * 1.1;
    player.y = 0;
    this.sitting = null;
    this.rig.group.rotation.x = 0;
  }

  updateVisuals(player, visible, drivingCar = null) {
    animatePlayerRig(this.rig, player, {
      sitting: this.sitting,
      swimming: this.swimming,
      visible,
      drivingCar,
    });
  }
}
