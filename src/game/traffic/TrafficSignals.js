import * as THREE from 'three';

const makeMat = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

const PHASES = [
  ['G', 'R', 10],
  ['Y', 'R', 2],
  ['R', 'G', 8],
  ['R', 'Y', 2],
];

export class TrafficSignals {
  constructor(scene) {
    this.lights = { ew: [], ns: [] };
    this.phaseIndex = 0;
    this.phaseTimer = 0;

    // Main junction at (0, 44)
    this.addSignal(scene, -7, 37, 'ew');
    this.addSignal(scene, 7, 51, 'ew');
    this.addSignal(scene, 7, 37, 'ns');
    this.addSignal(scene, -7, 51, 'ns');

    // Zebra crossings
    for (let i = 0; i < 8; i++) {
      for (const x of [-10, 10]) {
        const s = makeMesh(new THREE.PlaneGeometry(0.5, 1.1), makeMat(0xf2f2f2), x, 0.04, 39.6 + i * 1.2, false);
        s.rotation.x = -Math.PI / 2;
        scene.add(s);
      }
    }

    // Additional junction signals along x = ±88, z = -88, 88, 132
    [-88, 88, 132].forEach((z) => {
      [-88, 88].forEach((x) => {
        this.addSignal(scene, x - 7, z - 7, 'ew');
        this.addSignal(scene, x + 7, z + 7, 'ew');
      });
    });

    // Barsat Road major intersections (z = 0 at x = 360, 440, 515)
    [360, 440, 515].forEach((bx) => {
      this.addSignal(scene, bx - 9, -10, 'ew');
      this.addSignal(scene, bx + 9, 10, 'ew');
    });

    // Karnal & Sonipat key city chowk signals
    [
      [0, -1040],
      [-120, -1040],
      [0, 1040],
      [0, 940],
    ].forEach(([cx, cz]) => {
      this.addSignal(scene, cx - 8, cz - 8, 'ew');
      this.addSignal(scene, cx + 8, cz + 8, 'ns');
    });

    this.applyLights();
  }

  addSignal(scene, x, z, axis) {
    scene.add(
      makeMesh(new THREE.CylinderGeometry(0.1, 0.12, 5, 6), makeMat(0x333333), x, 2.5, z, false),
      makeMesh(new THREE.BoxGeometry(0.5, 1.5, 0.4), makeMat(0x111111), x, 5.2, z, false)
    );
    const ms = [0xff2a2a, 0xffc02a, 0x2aff5a].map((c) => makeMat(c, { emissive: c, emissiveIntensity: 0 }));
    ms.forEach((m, i) => scene.add(makeMesh(new THREE.SphereGeometry(0.16, 8, 6), m, x, 5.7 - i * 0.45, z, false)));
    this.lights[axis].push(ms);
  }

  getEWState() {
    return PHASES[this.phaseIndex][0];
  }

  getNSState() {
    return PHASES[this.phaseIndex][1];
  }

  applyLights() {
    const [ew, ns] = PHASES[this.phaseIndex];
    this.setAxis('ew', ew);
    this.setAxis('ns', ns);
  }

  setAxis(axis, state) {
    this.lights[axis].forEach((ms) => {
      ms[0].emissiveIntensity = state === 'R' ? 2 : 0;
      ms[1].emissiveIntensity = state === 'Y' ? 2 : 0;
      ms[2].emissiveIntensity = state === 'G' ? 2 : 0;
    });
  }

  update(dt) {
    this.phaseTimer += dt;
    if (this.phaseTimer > PHASES[this.phaseIndex][2]) {
      this.phaseTimer = 0;
      this.phaseIndex = (this.phaseIndex + 1) % 4;
      this.applyLights();
    }
  }
}
