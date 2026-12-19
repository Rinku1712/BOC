import * as THREE from 'three';
import { createCanvasTexture, createSignTexture } from '@/utils/proceduralTextures';

const CD_MAT_CACHE = new Map();
const makeMat = (c, opts = {}) => {
  if (!opts.map && opts.emissive === undefined && !opts.transparent) {
    const k = `${c}|${opts.roughness ?? 0.85}|${opts.metalness ?? 0}`;
    if (CD_MAT_CACHE.has(k)) return CD_MAT_CACHE.get(k);
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
    CD_MAT_CACHE.set(k, m);
    return m;
  }
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
};
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

export function buildCityDistrictAndAirport(scene, collisionSystem, interactionSystem, npcManager, windowMat, lampMat, callbacks) {
  const PI2 = Math.PI / 2;

  const addBox = (x, z, w, d, h, col) => {
    scene.add(makeMesh(new THREE.BoxGeometry(w, h, d), makeMat(col), x, h / 2, z));
    collisionSystem.addBox(x, z, w, d, 60);
  };

  const addBoard = (txt, x, y, z, ry, w, h, bg, fg) => {
    const tex = createSignTexture(txt, 512, Math.round((512 * h) / w), bg, fg, Math.round(((512 * h) / w) * 0.55));
    const m = makeMesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), x, y, z, false);
    m.rotation.y = ry;
    scene.add(m);
    return m;
  };

  const winGeo = new THREE.PlaneGeometry(1.1, 1.4);
  const addWindows = (cx, cz, w, d, h, face, rows, cols) => {
    const x = face > 0 ? cx + w / 2 + 0.06 : cx - w / 2 - 0.06;
    const ry = face > 0 ? PI2 : -PI2;
    const dy = rows > 1 ? (h - 4.5) / (rows - 1) : 0;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const m = new THREE.Mesh(winGeo, windowMat);
        m.position.set(x, 3 + r * dy, cz - d / 2 + ((k + 0.5) * d) / cols);
        m.rotation.y = ry;
        scene.add(m);
      }
    }
  };

  // Government College with Domes
  addBox(172, -22, 16, 32, 10, 0xb5543a);
  addWindows(172, -22, 16, 32, 10, 1, 2, 6);
  addBoard('राजकीय महाविद्यालय', 180.1, 9.3, -22, PI2, 13, 1.6, '#2a2f3a', '#ffd070');
  const goldMat = makeMat(0xe0b03a, { metalness: 0.6, roughness: 0.3 });
  [
    [-22, 3],
    [-8, 1.3],
    [-36, 1.3],
  ].forEach(([z, r]) => {
    scene.add(
      makeMesh(new THREE.CylinderGeometry(r, r, 2, 12), makeMat(0xd8b070), 176, 11, z),
      makeMesh(new THREE.SphereGeometry(r, 14, 8, 0, 6.3, 0, 1.57), goldMat, 176, 12, z)
    );
  });

  // Petrol Pump + Refuel spot
  scene.add(
    makeMesh(new THREE.BoxGeometry(12, 0.4, 8), makeMat(0xe8e8e8), 172, 5.4, 38),
    makeMesh(new THREE.BoxGeometry(12.1, 0.6, 8.1), makeMat(0xe8630a), 172, 5, 38, false)
  );
  [
    [166, 34],
    [178, 34],
    [166, 42],
    [178, 42],
  ].forEach(([x, z]) => scene.add(makeMesh(new THREE.CylinderGeometry(0.18, 0.18, 5.4, 6), makeMat(0x888888), x, 2.7, z)));
  scene.add(
    makeMesh(new THREE.BoxGeometry(0.6, 1.6, 0.5), makeMat(0xc0392b), 170, 0.8, 38),
    makeMesh(new THREE.BoxGeometry(0.6, 1.6, 0.5), makeMat(0xe8b02a), 174, 0.8, 38)
  );
  addBoard('पेट्रोल पंप', 178.1, 5.4, 38, PI2, 6, 1.1, '#e8630a', '#fff');
  interactionSystem.addSpot({
    x: 172,
    z: 38,
    r: 7,
    label: '[E] Refuel vehicle (₹50)',
    fn: () => callbacks.onRefuel(),
  });

  // Bus Stand
  const busFloor = makeMesh(new THREE.PlaneGeometry(36, 30), makeMat(0x8a8a86, { roughness: 0.95 }), 219, 0.04, -22, false);
  busFloor.rotation.x = -PI2;
  scene.add(busFloor, makeMesh(new THREE.BoxGeometry(34, 0.4, 28), makeMat(0x2a5aa8), 219, 6.2, -22));
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      const x = 205 + i * 14;
      const z = -30 + j * 16;
      scene.add(makeMesh(new THREE.CylinderGeometry(0.25, 0.25, 6.2, 8), makeMat(0x6a6f76), x, 3.1, z));
      collisionSystem.addCollider({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, h: 60 });
    }
  }
  addBoard('बस स्टैंड', 201.9, 7.6, -22, -PI2, 10, 2, '#1f4e8c', '#fff');
  for (let k = 0; k < 3; k++) {
    const bx = 210 + k * 9;
    scene.add(makeMesh(new THREE.BoxGeometry(5, 0.5, 0.6), makeMat(0x5a3d22), bx, 0.5, -10));
    callbacks.addSeat(bx - 1, -10, Math.PI, 0.5, '[E] Sit on bench');
    callbacks.addSeat(bx + 1, -10, Math.PI, 0.5, '[E] Sit on bench');
  }

  // Mandir (Spine Road)
  addBox(219, 40, 10, 10, 1.2, 0xe8d9b8);
  const cream = makeMat(0xf0d9b5);
  const saff = makeMat(0xe9a04a);
  [
    [-3, -3],
    [3, -3],
    [-3, 3],
    [3, 3],
  ].forEach(([a, b]) => scene.add(makeMesh(new THREE.CylinderGeometry(0.3, 0.35, 3.4, 8), cream, 219 + a, 2.9, 40 + b)));
  scene.add(makeMesh(new THREE.BoxGeometry(8, 0.4, 8), cream, 219, 4.8, 40));
  const spire = makeMesh(new THREE.ConeGeometry(2.8, 7, 4), saff, 219, 8.5, 40);
  spire.rotation.y = Math.PI / 4;
  scene.add(spire, makeMesh(new THREE.SphereGeometry(0.4, 10, 8), goldMat, 219, 12.2, 40, false));
  addBoard('मंदिर', 219, 3.2, 45.1, 0, 4, 1, '#c05a1a', '#fff');

  // Spine Road streetlights
  const poolTex = createCanvasTexture(
    64,
    64,
    (g, w, h) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,214,140,.85)');
      r.addColorStop(1, 'rgba(255,214,140,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, w, h);
    },
    'lamp-pool'
  );
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const spinePools = new THREE.InstancedMesh(new THREE.PlaneGeometry(18, 18), poolMat, 16);
  const spinePoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.15, 6, 5), makeMat(0x333333), 16);
  const spineBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 6, 6), lampMat, 16);
  const dm = new THREE.Object3D();
  let q = 0;
  for (let k = 0; k < 8; k++) {
    for (const x of [185.6, 194.4]) {
      const z = -150 + k * 28;
      dm.position.set(x, 3, z);
      dm.rotation.set(0, 0, 0);
      dm.scale.setScalar(1);
      dm.updateMatrix();
      spinePoles.setMatrixAt(q, dm.matrix);

      dm.position.set(x, 6.1, z);
      dm.updateMatrix();
      spineBulbs.setMatrixAt(q, dm.matrix);

      dm.position.set(x, 0.06, z);
      dm.rotation.set(-PI2, 0, 0);
      dm.updateMatrix();
      spinePools.setMatrixAt(q++, dm.matrix);
    }
  }
  scene.add(spinePoles, spineBulbs, spinePools);

  // Police Post (at -44, 44 corner)
  addBox(-52, 52, 12, 10, 5, 0x28384d);
  addBoard('पुलिस चौकी · POLICE', -52, 5.2, 46.9, Math.PI, 9, 1.4, '#1b365d', '#ffd070');

  // Airport Runway, Apron, ATC Tower, Hangar, Approach Lights
  addBoard('हवाई अड्डा →', 0, 6.5, 172, 0, 9, 1.6, '#1f4e8c', '#fff');
  scene.add(
    makeMesh(new THREE.CylinderGeometry(0.15, 0.15, 6.5, 6), makeMat(0x555555), -5, 3.2, 172),
    makeMesh(new THREE.CylinderGeometry(0.15, 0.15, 6.5, 6), makeMat(0x555555), 5, 3.2, 172)
  );

  const rwTex = createCanvasTexture(
    1024,
    64,
    (g, w, h) => {
      g.fillStyle = '#2b2d31';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8e8e8';
      for (let x = 70; x < w - 70; x += 55) g.fillRect(x, h / 2 - 2, 30, 4);
      g.fillRect(0, 3, w, 2);
      g.fillRect(0, h - 5, w, 2);
      for (let k = 0; k < 6; k++) {
        g.fillRect(15, 9 + k * 8, 35, 4);
        g.fillRect(w - 50, 9 + k * 8, 35, 4);
      }
    },
    'runway'
  );
  const rw = makeMesh(
    new THREE.PlaneGeometry(303, 26),
    new THREE.MeshStandardMaterial({ map: rwTex, roughness: 0.9 }),
    43.5,
    0.035,
    290,
    false
  );
  rw.rotation.x = -PI2;
  scene.add(rw);

  [
    [120, 26, 0, 258],
    [14, 34, 0, 274],
  ].forEach(([w, d, x, z]) => {
    const p = makeMesh(new THREE.PlaneGeometry(w, d), makeMat(0x34363a, { roughness: 0.95 }), x, 0.034, z, false);
    p.rotation.x = -PI2;
    scene.add(p);
  });

  // ATC Control Tower + Hangar
  addBox(50, 238, 4, 4, 22, 0xe8e8e4);
  scene.add(makeMesh(new THREE.BoxGeometry(8, 3, 8), makeMat(0x14233a, { metalness: 0.7, roughness: 0.1 }), 50, 23.5, 238));
  addBox(-70, 240, 24, 18, 10, 0x9aa1a8);
  addBoard('पानीपत हवाई अड्डा', 0, 7.6, 229.7, Math.PI, 18, 2.4, '#1f4e8c', '#fff');

  const rl = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.3, 6, 5),
    makeMat(0x66aaff, { emissive: 0x66aaff, emissiveIntensity: 1.5 }),
    30
  );
  let k = 0;
  for (let x = -100; x <= 180; x += 20) {
    for (const z of [276.5, 303.5]) {
      dm.position.set(x, 0.3, z);
      dm.rotation.set(0, 0, 0);
      dm.scale.setScalar(1);
      dm.updateMatrix();
      rl.setMatrixAt(k++, dm.matrix);
    }
  }
  scene.add(rl);

  [
    [-10, 226],
    [-6, 227],
    [8, 226],
    [12, 227],
  ].forEach(([x, z], i) => {
    npcManager.spawnStaticPerson([0xc0392b, 0x2980b9, 0x27ae60, 0x8e44ad][i], 0x333a4a, 0x8d5a3b, x, 0, z, Math.PI);
  });

  return { addWindows, addBoard };
}
