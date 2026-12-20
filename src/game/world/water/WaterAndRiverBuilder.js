import * as THREE from 'three';
import { LAKE_CENTER } from '@/constants/gameConstants';
import { riverCenterX, riverHalfWidth } from '@/constants/worldLocations';
import { createCanvasTexture, createSignTexture } from '@/utils/proceduralTextures';
import { createSeededRandom } from '@/utils/math';

const makeMat = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

export function buildWaterAndRiver(scene, collisionSystem, npcManager, lampMat) {
  const rnd = createSeededRandom(202);

  // Water ripple texture
  const rippleTex = createCanvasTexture(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#2f7fb5';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, 6 + rnd() * 10, 0, Math.PI);
        g.stroke();
      }
    },
    'water-ripple'
  );
  rippleTex.wrapS = rippleTex.wrapT = THREE.RepeatWrapping;
  rippleTex.repeat.set(10, 10);

  // Lake + Sand beach (reflective PBR surface for sun/moon & sky reflections)
  const lakeMat = makeMat(0x286fa3, {
    map: rippleTex,
    roughness: 0.08,
    metalness: 0.72,
    envMapIntensity: 1.65,
  });
  const lake = makeMesh(
    new THREE.CylinderGeometry(LAKE_CENTER.waterRadius, LAKE_CENTER.waterRadius, 0.2, 40),
    lakeMat,
    LAKE_CENTER.x,
    0.06,
    LAKE_CENTER.z,
    false
  );
  const sand = makeMesh(
    new THREE.CylinderGeometry(LAKE_CENTER.sandRadius, LAKE_CENTER.sandRadius, 0.1, 40),
    makeMat(0xd9c28a),
    LAKE_CENTER.x,
    0.03,
    LAKE_CENTER.z,
    false
  );
  scene.add(lake, sand);

  // Directional Sun / Moon shimmer reflection streak on water surfaces
  const glintTex = createCanvasTexture(
    128,
    128,
    (g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(255, 250, 225, 0.72)');
      grad.addColorStop(0.28, 'rgba(255, 232, 180, 0.34)');
      grad.addColorStop(0.65, 'rgba(255, 220, 160, 0.08)');
      grad.addColorStop(1, 'rgba(255, 220, 160, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    },
    'water-glint'
  );
  const lakeGlintMat = new THREE.MeshBasicMaterial({
    map: glintTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffe4a8,
  });
  const lakeGlint = new THREE.Mesh(new THREE.PlaneGeometry(18, 64), lakeGlintMat);
  lakeGlint.rotation.x = -Math.PI / 2;
  lakeGlint.position.set(LAKE_CENTER.x, 0.17, LAKE_CENTER.z);
  scene.add(lakeGlint);

  const riverGlint = new THREE.Mesh(new THREE.PlaneGeometry(14, 72), lakeGlintMat);
  riverGlint.rotation.x = -Math.PI / 2;
  riverGlint.position.set(riverCenterX(100), 0.08, 100);
  scene.add(riverGlint);

  // Lakeshore Ghat & Temple
  const stone = makeMat(0xd9c9a8);
  const cream = makeMat(0xf0d9b5);
  const saff = makeMat(0xe9a04a);
  const gold = makeMat(0xe0b03a, { metalness: 0.6, roughness: 0.3 });
  const diyaMat = makeMat(0xffa030, { emissive: 0xffa030, emissiveIntensity: 1.8 });

  // Stepped stone stairs matching CollisionSystem.getGroundY
  for (let i = 0; i < 5; i++) {
    const h = (5 - i) * 0.2;
    scene.add(makeMesh(new THREE.BoxGeometry(2.6, h, 32), stone, 98.8 + i * 2.6 + 1.3, h / 2, 140));
  }
  scene.add(makeMesh(new THREE.BoxGeometry(3.8, 1, 32), stone, 96.9, 0.5, 140));
  for (let j = 0; j < 5; j++) {
    const h = (j + 1) * 0.2;
    scene.add(
      makeMesh(new THREE.BoxGeometry(3.8, h, 1.2), stone, 96.9, h / 2, 118 + 1.2 * j + 0.6),
      makeMesh(new THREE.BoxGeometry(3.8, h, 1.2), stone, 96.9, h / 2, 162 - 1.2 * j - 0.6)
    );
  }
  for (let i = 0; i < 5; i++) {
    for (const z of [126, 134, 146, 154]) {
      scene.add(makeMesh(new THREE.SphereGeometry(0.14, 6, 5), diyaMat, 100.1 + i * 2.6, (5 - i) * 0.2 + 0.14, z, false));
    }
  }

  // Temple structure on ghat (z=145 keeps 2m+ clear south of z=132 road edge at z=137)
  // Pedestrian-only sandstone bollards & precinct walls block vehicles from entering Ghat stairs or Temple
  scene.add(makeMesh(new THREE.BoxGeometry(10, 1, 10), makeMat(0xe8d9b8), 90, 0.5, 145));
  collisionSystem.addBox(90, 145, 10.6, 10.6, 60);
  for (let bz = 119; bz <= 161; bz += 3.0) {
    scene.add(makeMesh(new THREE.CylinderGeometry(0.16, 0.2, 1.0, 8), saff, 94.4, 0.5, bz));
    collisionSystem.addBox(94.4, bz, 1.2, 2.6, 60, { vehicleOnly: true });
  }
  [97, 101, 105, 109].forEach((bx) => {
    scene.add(makeMesh(new THREE.CylinderGeometry(0.16, 0.2, 0.95, 8), saff, bx, 0.5, 117.5));
    collisionSystem.addBox(bx, 117.5, 3.4, 1.2, 60, { vehicleOnly: true });
    scene.add(makeMesh(new THREE.CylinderGeometry(0.16, 0.2, 0.95, 8), saff, bx, 0.5, 162.5));
    collisionSystem.addBox(bx, 162.5, 3.4, 1.2, 60, { vehicleOnly: true });
  });
  [
    [-3, -3],
    [3, -3],
    [-3, 3],
    [3, 3],
  ].forEach(([a, b]) => scene.add(makeMesh(new THREE.CylinderGeometry(0.3, 0.35, 3.6, 8), cream, 90 + a, 2.8, 145 + b)));
  scene.add(makeMesh(new THREE.BoxGeometry(8, 0.4, 8), cream, 90, 4.8, 145));
  const sh = makeMesh(new THREE.ConeGeometry(2.8, 7, 4), saff, 90, 8.5, 145);
  sh.rotation.y = Math.PI / 4;
  scene.add(
    sh,
    makeMesh(new THREE.SphereGeometry(0.4, 10, 8), gold, 90, 12.2, 145),
    makeMesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 4), makeMat(0x333333), 90, 13.7, 145, false),
    makeMesh(new THREE.BoxGeometry(1.4, 0.8, 0.05), makeMat(0xc0392b), 90.7, 14.6, 145, false),
    makeMesh(new THREE.BoxGeometry(2, 1.6, 2), cream, 90, 1.8, 142)
  );

  const ghatLight = new THREE.PointLight(0xffb060, 1.3, 38);
  ghatLight.position.set(98, 4, 140);
  scene.add(ghatLight);

  // Priest + seated worshippers on ghat
  const priest = npcManager.spawnStaticPerson(0xf08a2a, 0xf2efe8, 0xa5703f, 96.5, 1, 140, Math.PI / 2, false);
  [
    [106, 130],
    [106, 136],
    [109, 146],
    [111, 152],
  ].forEach(([x, z], i) => {
    const top = collisionSystem.getGroundY(x, z);
    npcManager.spawnStaticPerson(
      [0xc0392b, 0x2980b9, 0x27ae60, 0x8e44ad][i % 4],
      0x333a4a,
      0x8d5a3b,
      x,
      top - 0.85,
      z,
      Math.PI / 2,
      true
    );
  });

  // Western River with two bridges
  const RS = [];
  for (let i = 0; i <= 55; i++) RS.push(-100 + i * 8);

  const buildRibbon = (widthFn, y, mat) => {
    const pos = [];
    const uv = [];
    const idx = [];
    RS.forEach((z, i) => {
      const x = riverCenterX(z);
      const w = widthFn(z);
      pos.push(x - w, y, z, x + w, y, z);
      uv.push(0, i * 0.35, 1, i * 0.35);
      if (i < 55) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  buildRibbon((z) => riverHalfWidth(z) + 4, 0.03, new THREE.MeshStandardMaterial({ color: 0xcdbd8a, roughness: 1, side: THREE.DoubleSide }));
  const rippleRiver = rippleTex.clone();
  rippleRiver.wrapS = rippleRiver.wrapT = THREE.RepeatWrapping;
  rippleRiver.repeat.set(1, 1);
  rippleRiver.needsUpdate = true;
  buildRibbon(
    riverHalfWidth,
    0.06,
    new THREE.MeshStandardMaterial({
      color: 0x2a76ab,
      map: rippleRiver,
      transparent: true,
      opacity: 0.9,
      roughness: 0.08,
      metalness: 0.72,
      envMapIntensity: 1.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  // Two road bridges
  [44, 132].forEach((zb) => {
    const x = riverCenterX(zb);
    const W = 2 * (riverHalfWidth(zb) + 7);
    const rm = makeMat(0xd8d4ca);
    scene.add(makeMesh(new THREE.BoxGeometry(W, 0.1, 10), makeMat(0x55585e, { roughness: 0.9 }), x, 0.04, zb, false));
    [-1, 1].forEach((s) => {
      scene.add(
        makeMesh(new THREE.BoxGeometry(W, 0.12, 1.6), makeMat(0xb8b4aa), x, 0.12, zb + s * 5.8, false),
        makeMesh(new THREE.BoxGeometry(W, 0.7, 0.14), rm, x, 0.55, zb + s * 6.5)
      );
      for (let k = 0; k <= W / 4; k++) {
        scene.add(makeMesh(new THREE.BoxGeometry(0.2, 1, 0.2), rm, x - W / 2 + k * 4, 0.5, zb + s * 6.5, false));
      }
      collisionSystem.addCollider({
        x0: x - W / 2,
        x1: x + W / 2,
        z0: zb + s * 6.5 - 0.15,
        z1: zb + s * 6.5 + 0.15,
        h: 1.2,
      });
    });
    [-1, 0, 1].forEach((k) =>
      scene.add(makeMesh(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 10), makeMat(0x9a9a94), x + k * W * 0.28, -0.2, zb, false))
    );
    [-W * 0.4, 0, W * 0.4].forEach((dx) =>
      scene.add(
        makeMesh(new THREE.CylinderGeometry(0.1, 0.12, 5.5, 6), makeMat(0x333333), x + dx, 2.9, zb + 6.8, false),
        makeMesh(new THREE.SphereGeometry(0.4, 8, 8), lampMat, x + dx, 5.7, zb + 6.8, false)
      )
    );
    const cl = makeMesh(new THREE.PlaneGeometry(W, 0.2), makeMat(0xe8d36a), x, 0.095, zb, false);
    cl.rotation.x = -Math.PI / 2;
    scene.add(cl);
  });

  // River boat ghat pier
  scene.add(makeMesh(new THREE.BoxGeometry(6, 0.15, 3), makeMat(0x6a4a2a), -236, 0.12, 200, false));
  for (let i = 0; i < 3; i++) {
    scene.add(makeMesh(new THREE.BoxGeometry(1.2, 0.25 * (3 - i), 6), stone, -232.5 + i * 1.2, 0.125 * (3 - i), 200, false));
  }
  const ghatSignTex = createSignTexture('नाव घाट', 512, 128, '#6a4a2a', '#fff', 68);
  const ghatSign = makeMesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: ghatSignTex, side: THREE.DoubleSide }), -232, 3, 203.5, false);
  scene.add(ghatSign);

  return {
    rippleTex,
    rippleRiver,
    priest,
    ghatLight,
    lakeGlint,
    riverGlint,
    lakeGlintMat,
  };
}
