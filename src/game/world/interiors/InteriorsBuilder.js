import * as THREE from 'three';
import { MANDI_CENTER } from '@/constants/gameConstants';
import { createCanvasTexture, createSignTexture } from '@/utils/proceduralTextures';
import { createSeededRandom } from '@/utils/math';

const IB_MAT_CACHE = new Map();
const makeMat = (c, opts = {}) => {
  if (!opts.map && opts.emissive === undefined && !opts.transparent) {
    const k = `${c}|${opts.roughness ?? 0.85}|${opts.metalness ?? 0}`;
    if (IB_MAT_CACHE.has(k)) return IB_MAT_CACHE.get(k);
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
    IB_MAT_CACHE.set(k, m);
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

export function buildInteriors({
  scene,
  collisionSystem,
  interactionSystem,
  npcManager,
  windowMat,
  callbacks,
}) {
  const rnd = createSeededRandom(404);
  const PI2 = Math.PI / 2;
  const rooms = [];
  const pointLights = [];
  const lazyInteriors = [];
  let activeGroupTarget = scene;
  const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

  const registerLazyInterior = (id, cx, cz, hydrateFn) => {
    lazyInteriors.push({
      id,
      cx,
      cz,
      loaded: false,
      group: null,
      hydrate: () => {
        const g = new THREE.Group();
        const prev = activeGroupTarget;
        activeGroupTarget = g;
        try {
          hydrateFn(g);
        } finally {
          activeGroupTarget = prev;
        }
        return g;
      },
    });
  };

  const addBox = (x, z, w, d, h, col) => {
    const b = makeMesh(UNIT_BOX, makeMat(col), x, h / 2, z);
    b.scale.set(w, h, d);
    activeGroupTarget.add(b);
    collisionSystem.addBox(x, z, w, d, 60);
    return b;
  };

  const addFurn = (x, z, w, d, h, c) => addBox(x, z, w, d, h, c);

  const addFlat = (w, h, tex, x, y, z, ry = 0) => {
    const m = makeMesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), x, y, z, false);
    m.rotation.y = ry;
    activeGroupTarget.add(m);
    return m;
  };

  const addBoard = (txt, x, y, z, ry, w, h, bg, fg) => {
    const t = createSignTexture(txt, 512, Math.round((512 * h) / w), bg, fg, Math.round(((512 * h) / w) * 0.55));
    return addFlat(w, h, t, x, y, z, ry);
  };

  const addPL = (x, y, z, r = 26, intensity = 1) => {
    const spec = { x, y, z, r, baseIntensity: intensity };
    pointLights.push(spec);
    return spec;
  };

  const addATM = (x, z, dx, dz) => {
    const glow = makeMat(0x2aff7a, { emissive: 0x2aff7a, emissiveIntensity: 0.8 });
    scene.add(
      makeMesh(new THREE.BoxGeometry(0.8, 1.8, 0.6), makeMat(0x2a2f3a, { metalness: 0.5, roughness: 0.4 }), x, 0.9, z),
      makeMesh(new THREE.BoxGeometry(0.5, 0.35, 0.05), glow, x + dx * 0.33, 1.3, z + dz * 0.33, false)
    );
    collisionSystem.addCollider({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.3, z1: z + 0.3, h: 60 });
    interactionSystem.addSpot({ x: x + dx * 1.3, z: z + dz * 1.3, r: 1.3, label: '[E] Use ATM', fn: callbacks.openAtm });
  };

  const addSimpleRoom = (cx, cz, w, d, wall, floorC, name) => {
    const z1 = cz + d / 2;
    const gap = 3;
    const sw = (w - gap) / 2;
    scene.add(makeMesh(new THREE.BoxGeometry(w, 0.1, d), makeMat(floorC), cx, 0.07, cz, false));
    addBox(cx, cz - d / 2, w, 0.4, 3.4, wall);
    addBox(cx - w / 2, cz, 0.4, d, 3.4, wall);
    addBox(cx + w / 2, cz, 0.4, d, 3.4, wall);
    addBox(cx - gap / 2 - sw / 2, z1, sw, 0.4, 3.4, wall);
    addBox(cx + gap / 2 + sw / 2, z1, sw, 0.4, 3.4, wall);
    scene.add(makeMesh(new THREE.BoxGeometry(gap, 0.8, 0.4), makeMat(wall), cx, 3, z1));
    const roof = makeMesh(new THREE.BoxGeometry(w + 0.6, 0.3, d + 0.6), makeMat(0x8d8a84), cx, 3.55, cz);
    scene.add(roof);
    addPL(cx, 2.8, cz, 22, 1.1);
    rooms.push({ cx, cz, w, d, roof, name });
  };

  const addShell = (cx, cz, w, d, h, col, ax, face, dc, name) => {
    const g = 4;
    if (ax === 'x') {
      const xf = cx + (face * w) / 2;
      const xb = cx - (face * w) / 2;
      const a = cz - d / 2;
      const b = cz + d / 2;
      addBox(xf, (a + dc - g / 2) / 2, 0.4, dc - g / 2 - a, h, col);
      addBox(xf, (dc + g / 2 + b) / 2, 0.4, b - dc - g / 2, h, col);
      scene.add(makeMesh(new THREE.BoxGeometry(0.4, h - 3.2, g), makeMat(col), xf, 3.2 + (h - 3.2) / 2, dc));
      addBox(xb, cz, 0.4, d, h, col);
      addBox(cx, a, w, 0.4, h, col);
      addBox(cx, b, w, 0.4, h, col);
    } else {
      const zf = cz + (face * d) / 2;
      const zb = cz - (face * d) / 2;
      const a = cx - w / 2;
      const b = cx + w / 2;
      addBox((a + dc - g / 2) / 2, zf, dc - g / 2 - a, 0.4, h, col);
      addBox((dc + g / 2 + b) / 2, zf, b - dc - g / 2, 0.4, h, col);
      scene.add(makeMesh(new THREE.BoxGeometry(g, h - 3.2, 0.4), makeMat(col), dc, 3.2 + (h - 3.2) / 2, zf));
      addBox(cx, zb, w, 0.4, h, col);
      addBox(a, cz, 0.4, d, h, col);
      addBox(b, cz, 0.4, d, h, col);
    }
    scene.add(makeMesh(new THREE.BoxGeometry(w, 0.1, d), makeMat(0xcfc8b8, { roughness: 0.4 }), cx, 0.07, cz, false));
    const ceil = makeMesh(new THREE.BoxGeometry(w, 0.3, d), makeMat(0xf2f0ea), cx, h - 0.15, cz);
    scene.add(ceil);
    rooms.push({ cx, cz, w, d, roof: ceil, name });
  };

  const pwallX = (x0, x1, z, g0, g1, h) => {
    addBox((x0 + g0) / 2, z, g0 - x0, 0.3, h, 0xe8e4da);
    addBox((g1 + x1) / 2, z, x1 - g1, 0.3, h, 0xe8e4da);
  };
  const pwallZ = (x, z0, z1, g0, g1, h, col) => {
    addBox(x, (z0 + g0) / 2, 0.3, g0 - z0, h, col);
    addBox(x, (g1 + z1) / 2, 0.3, z1 - g1, h, col);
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

  // =====================================
  // 1. ARJUN'S HOUSE (-22, -28)
  // =====================================
  addSimpleRoom(-22, -28, 14, 10, 0xf1f1ee, 0x9a7b5a, 'Arjun’s House');
  addFurn(-27, -30.5, 3, 4, 0.6, 0x8e3b3b);
  addFurn(-17.2, -31.5, 2.4, 1.2, 2.6, 0x6b4a2b);
  addFurn(-22, -32.2, 4, 1.2, 0.9, 0x3b5a7a);
  addFurn(-17.5, -25.5, 0.8, 4, 1, 0xcfd2d6);
  addFurn(-24, -25, 2, 1.2, 0.8, 0x7a5a3a);
  addFurn(-21.8, -27.6, 1.8, 1.1, 0.45, 0x1c1612);
  addBoard('अर्जुन का घर', -27.5, 5, -21.5, 0, 6, 1.5, '#8b5a2b', '#fff');

  const tileTex = createCanvasTexture(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#efe8da';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d6cdb8';
      g.lineWidth = 3;
      g.strokeRect(0, 0, w, h);
      g.fillStyle = '#e0a860';
      g.save();
      g.translate(w / 2, h / 2);
      g.rotate(Math.PI / 4);
      g.fillRect(-9, -9, 18, 18);
      g.restore();
    },
    'home-tile'
  );
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.repeat.set(7, 5);
  const homeFloor = makeMesh(new THREE.PlaneGeometry(13.6, 9.6), new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.4 }), -22, 0.13, -28, false);
  homeFloor.rotation.x = -PI2;
  scene.add(homeFloor);

  // Wall painting, cushions, bed cover, lights, plants
  addFlat(
    1.8,
    1.2,
    createCanvasTexture(180, 120, (g, w, h) => {
      const r = g.createLinearGradient(0, 0, w, h);
      r.addColorStop(0, '#2a5a9a');
      r.addColorStop(0.5, '#d9a040');
      r.addColorStop(1, '#c0432b');
      g.fillStyle = r;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#14233a';
      g.beginPath();
      g.arc(60, 50, 28, 0, 7);
      g.fill();
    }),
    -22,
    2.1,
    -32.74,
    0
  );
  const cc = [0xff7a1a, 0xd8337a, 0xe8b02a, 0xc0392b, 0x8a2b6a];
  for (let i = 0; i < 5; i++) {
    scene.add(makeMesh(new THREE.BoxGeometry(0.55, 0.5, 0.22), makeMat(cc[i]), -23.6 + i * 0.85, 1.15, -31.7, false));
  }
  scene.add(makeMesh(new THREE.BoxGeometry(3.05, 0.1, 4.05), makeMat(0xe0652a), -27, 0.66, -30.5, false));
  [
    [-27.8, -29.2],
    [-26.6, -29.2],
    [-27.2, -28.9],
  ].forEach(([x, z], i) => scene.add(makeMesh(new THREE.BoxGeometry(0.6, 0.2, 0.4), makeMat(cc[i + 1]), x, 0.82, z, false)));
  [
    [-25.6, -26.6, 0xff7a1a],
    [-24.3, -27.5, 0xd8337a],
    [-18.6, -27, 0xe8b02a],
  ].forEach(([x, z, c]) => scene.add(makeMesh(new THREE.BoxGeometry(0.95, 0.2, 0.95), makeMat(c), x, 0.2, z, false)));
  [
    [-28, 2.7, -24.5, 0xc0201a],
    [-28, 2.35, -25.3, 0xe0452a],
    [-28, 2, -26.1, 0xd9a030],
  ].forEach(([x, y, z, c]) => {
    const em = makeMat(c, { emissive: c, emissiveIntensity: 1.4 });
    scene.add(
      makeMesh(new THREE.SphereGeometry(0.22, 10, 8), em, x, y, z, false),
      makeMesh(new THREE.CylinderGeometry(0.01, 0.01, 3.4 - y, 4), makeMat(0x222222), x, (3.4 + y) / 2, z, false)
    );
  });
  [
    [-28.3, -24.3],
    [-15.7, -29.5],
  ].forEach(([x, z]) => {
    scene.add(
      makeMesh(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 8), makeMat(0x8a4a2a), x, 0.3, z, false),
      makeMesh(new THREE.SphereGeometry(0.45, 8, 6), makeMat(0x2f7a3a), x, 0.9, z, false)
    );
  });

  // Exterior upper storey, porch, Om balcony, garden
  const wh = makeMat(0xf1f1ee);
  const gr = makeMat(0xbfc3c7);
  const teal = makeMat(0x1fa3a0);
  scene.add(makeMesh(new THREE.BoxGeometry(8, 3.2, 6), wh, -26, 5.3, -29));
  [-28, -24].forEach((x) => {
    scene.add(
      makeMesh(new THREE.BoxGeometry(1.8, 1.6, 0.08), makeMat(0x14233a, { roughness: 0.1, metalness: 0.6 }), x, 5.3, -25.97, false),
      makeMesh(new THREE.BoxGeometry(2, 0.12, 0.12), gr, x, 6.15, -25.95, false)
    );
  });
  scene.add(
    makeMesh(new THREE.BoxGeometry(8.4, 0.5, 0.3), gr, -26, 7.1, -26.1),
    makeMesh(new THREE.BoxGeometry(14, 0.3, 3.4), wh, -22, 3.55, -21.3),
    makeMesh(new THREE.BoxGeometry(14, 0.9, 0.2), gr, -22, 4.2, -19.7)
  );
  const omTex = createSignTexture('ॐ', 64, 64, '#d9602a', '#fff', 44);
  [-27.5, -16.5].forEach((x) => addFlat(0.8, 0.8, omTex, x, 4.2, -19.58, 0));
  [-28.5, -25.2, -18.8, -15.5].forEach((x) => {
    scene.add(makeMesh(new THREE.CylinderGeometry(0.22, 0.22, 3.3, 8), teal, x, 1.7, -19.8));
    collisionSystem.addCollider({ x0: x - 0.25, x1: x + 0.25, z0: -20.05, z1: -19.55, h: 60 });
  });
  for (let i = 0; i < 3; i++) {
    scene.add(makeMesh(new THREE.BoxGeometry(3.4, 0.15 * (3 - i), 0.8), makeMat(0xd8d8d4), -22, 0.075 * (3 - i), -22.5 + i * 0.8, false));
  }
  const mat = makeMesh(new THREE.PlaneGeometry(3, 1.8), makeMat(0xd1247a), -22, 0.16, -21.2, false);
  mat.rotation.x = -PI2;
  scene.add(
    mat,
    makeMesh(new THREE.BoxGeometry(8, 0.6, 0.15), wh, -28, 0.3, -17, false),
    makeMesh(new THREE.BoxGeometry(7, 0.6, 0.15), wh, -15.5, 0.3, -17, false)
  );
  for (let i = 0; i < 14; i++) {
    const x = i < 7 ? -31.5 + i * 0.95 + 0.5 : -18.5 + (i - 7) * 0.95;
    scene.add(
      makeMesh(new THREE.SphereGeometry(0.3, 6, 5), makeMat([0xd8337a, 0xe8b02a, 0xff7a1a][i % 3]), x, 0.85, -18.4, false),
      makeMesh(new THREE.SphereGeometry(0.35, 6, 5), makeMat(0x2f7a3a), x, 0.45, -18.4, false)
    );
  }
  [-27, -17].forEach((x) =>
    scene.add(makeMesh(new THREE.SphereGeometry(0.14, 8, 6), makeMat(0xfff2c0, { emissive: 0xfff2c0, emissiveIntensity: 1.6 }), x, 3.2, -20.2, false))
  );
  addPL(-22, 3, -20.5, 14, 0.9);

  interactionSystem.prependSpot({
    x: -27,
    z: -30.5,
    r: 2.9,
    label: '[E] Lie down on bed',
    fn: () => callbacks.sitDown({ x: -27, z: -30.5, face: 0, y: 0.7, lie: true, bed: true, out: PI2 }),
  });
  interactionSystem.addSpot({ x: -17.2, z: -30, r: 2.6, label: '[E] Open wardrobe', fn: callbacks.openWardrobe });
  callbacks.addSeat(-23, -31.2, 0, 0.5, '[E] Sit on sofa');
  callbacks.addSeat(-21, -31.2, 0, 0.5, '[E] Sit on sofa');

  // =====================================
  // 2. SHARMA DAIRY & KIRANA (22, -28)
  // =====================================
  addSimpleRoom(22, -28, 14, 10, 0xd8d2bd, 0xc9c2b0, 'Sharma Dairy & Kirana');
  addFurn(22, -29.6, 6, 1, 1, 0x8a5a2b);
  addFurn(16.2, -28.5, 1, 7, 2, 0xcfe3f0);
  addFurn(27.8, -28.5, 1, 7, 2.2, 0x7a5a3a);
  for (let i = 0; i < 15; i++) {
    const c = [0xffffff, 0xf5ecd0, 0xf3e9b0][i % 3];
    scene.add(makeMesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), makeMat(c), 16.9, 0.5 + (i % 3) * 0.6, -31.5 + Math.floor(i / 3) * 1.3, false));
  }
  for (let i = 0; i < 18; i++) {
    scene.add(
      makeMesh(
        new THREE.BoxGeometry(0.3, 0.45, 0.4),
        makeMat([0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60][i % 4]),
        27.1,
        0.5 + (i % 3) * 0.6,
        -31.8 + Math.floor(i / 3) * 1.2,
        false
      )
    );
  }
  addBoard('शर्मा डेयरी और किराना', 14.5, 5, -21.5, 0, 6, 1.5, '#1f4e8c', '#fff');
  interactionSystem.addSpot({ x: 22, z: -28.2, r: 1.8, label: '[E] Shop at counter', fn: callbacks.openDairyShop });

  // =====================================
  // 3. SABZI MANDI (60, -152)
  // =====================================
  const { x: MX, z: MZ } = MANDI_CENTER;
  const dm2 = new THREE.Object3D();
  const mf = makeMesh(new THREE.PlaneGeometry(42, 26), makeMat(0x6a6a68, { roughness: 0.95 }), MX, 0.05, MZ, false);
  mf.rotation.x = -PI2;
  scene.add(mf);

  const mandiRoof = new THREE.Group();
  mandiRoof.add(makeMesh(new THREE.BoxGeometry(44, 0.3, 28), makeMat(0x9aa1a8, { metalness: 0.5, roughness: 0.5 }), MX, 7, MZ));
  for (let i = 0; i <= 8; i++) {
    mandiRoof.add(makeMesh(new THREE.BoxGeometry(0.3, 0.4, 28), makeMat(0x555a60), MX - 21 + i * 5.25, 6.7, MZ, false));
  }
  scene.add(mandiRoof);
  rooms.push({ cx: MX, cz: MZ, w: 44, d: 28, roof: mandiRoof, name: 'Sabzi Mandi' });

  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) {
      const x = MX - 18 + i * 12;
      const z = MZ - 10 + j * 10;
      scene.add(makeMesh(new THREE.CylinderGeometry(0.25, 0.25, 7, 8), makeMat(0x6a6f76), x, 3.5, z));
      collisionSystem.addCollider({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, h: 60 });
    }
  }
  addBox(MX, MZ - 13.5, 44, 0.4, 6, 0x7a7a74);
  for (let i = 0; i < 12; i++) {
    scene.add(
      makeMesh(
        new THREE.SphereGeometry(0.18, 6, 5),
        makeMat(0xfff6d8, { emissive: 0xfff6d8, emissiveIntensity: 1.5 }),
        MX - 18 + (i % 4) * 12,
        6.3,
        MZ - 8 + Math.floor(i / 4) * 8,
        false
      )
    );
  }
  addPL(MX, 5.5, MZ, 40, 1);
  addBoard('सब्ज़ी मंडी', MX, 5, -137, 0, 6, 1.5, '#1b6b2a', '#fff');

  const vcol = [0xd8301f, 0xc9a36a, 0xb0457a, 0x3f9a3a].map((c) => new THREE.Color(c));
  const ccol = [0xc0392b, 0x2a5aa8, 0x1b1b1b, 0xe8741a].map((c) => new THREE.Color(c));
  const vegI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 6, 5), makeMat(0xffffff), 420);
  const crateI = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.38, 0.5), makeMat(0xffffff), 90);
  let vi = 0;
  let ci = 0;
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 5; k++) {
      const x = MX - 16 + k * 8;
      const z = MZ - 9 + r * 8;
      const s = r * 5 + k;
      const matMesh = makeMesh(new THREE.PlaneGeometry(3, 2), makeMat(0x8a6a3a), x, 0.07, z, false);
      matMesh.rotation.x = -PI2;
      scene.add(matMesh);
      for (let q = 0; q < 28; q++) {
        const a = rnd() * 6.28;
        const d = Math.sqrt(rnd()) * 1.1;
        dm2.position.set(x + Math.cos(a) * d * 1.2, 0.2 + (1.2 - d) * 0.25, z + Math.sin(a) * d * 0.7);
        dm2.scale.setScalar(0.9 + rnd() * 0.3);
        dm2.updateMatrix();
        vegI.setMatrixAt(vi, dm2.matrix);
        vegI.setColorAt(vi++, vcol[s % 4]);
      }
      for (let c = 0; c < 6; c++) {
        dm2.position.set(x + ((c % 3) - 1) * 0.8, c === 4 ? 0.57 : 0.19, z + (c < 3 ? -1.5 : 1.5));
        dm2.scale.setScalar(1);
        dm2.updateMatrix();
        crateI.setMatrixAt(ci, dm2.matrix);
        crateI.setColorAt(ci++, ccol[(s + c) % 4]);
      }
      if (s % 2 === 0) {
        npcManager.spawnStaticPerson([0xc0392b, 0x2980b9, 0x27ae60, 0x8e44ad, 0xf1c40f, 0x7f8c8d][s % 6], 0x2a2f3a, 0x8d5a3b, x, -0.47, z - 2.4, 0, true);
      }
    }
  }
  vegI.instanceColor.needsUpdate = true;
  crateI.instanceColor.needsUpdate = true;
  scene.add(vegI, crateI);

  [
    [MX - 24, MZ + 9],
    [MX + 24, MZ - 6],
    [MX - 24, MZ - 4],
  ].forEach(([x, z], i) => {
    const h = new THREE.Group();
    h.add(
      makeMesh(new THREE.BoxGeometry(1.7, 0.15, 0.9), makeMat(0x2a5aa8), 0, 0.7, 0),
      makeMesh(new THREE.BoxGeometry(0.7, 0.38, 0.5), makeMat(0xc0392b), -0.3, 0.97, 0),
      makeMesh(new THREE.BoxGeometry(0.7, 0.38, 0.5), makeMat(0xe8741a), 0.4, 0.97, 0),
      makeMesh(new THREE.BoxGeometry(1.2, 0.05, 0.05), makeMat(0x5a3d22), 1.4, 0.8, 0, false)
    );
    [-0.7, 0.7].forEach((a) => {
      const w = makeMesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 12), makeMat(0x111111), a, 0.35, 0.5);
      w.rotation.x = PI2;
      h.add(w);
    });
    h.position.set(x, 0, z);
    h.rotation.y = i * 1.1;
    scene.add(h);
  });
  interactionSystem.addSpot({ x: MX - 8, z: MZ + 3, r: 3, label: '[E] Buy vegetables', fn: callbacks.openMandi });

  // =====================================
  // 4. GOVERNMENT HOSPITAL (172, -127) — Exterior immediate, Interior lazy-streamed
  // =====================================
  addShell(172, -127, 16, 50, 5, 0xf2f0ea, 'x', 1, -127, 'Government Hospital');
  scene.add(makeMesh(new THREE.BoxGeometry(16, 9, 50), makeMat(0xf2f0ea), 172, 9.5, -127));
  addWindows(172, -127, 16, 50, 14, 1, 3, 8);
  addBoard('सरकारी अस्पताल', 180.1, 12.6, -127, PI2, 16, 2.4, '#1b6b4a', '#fff');
  const crossTex = createCanvasTexture(
    64,
    64,
    (g, w, h) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#d8201a';
      g.fillRect(24, 8, 16, 48);
      g.fillRect(8, 24, 48, 16);
    },
    'hospital-cross'
  );
  addFlat(3, 3, crossTex, 180.1, 9, -127, PI2);
  scene.add(
    makeMesh(new THREE.BoxGeometry(4, 0.3, 12), makeMat(0xdfe3e6), 182, 4.2, -110),
    makeMesh(new THREE.CylinderGeometry(0.12, 0.12, 4.2, 6), makeMat(0x888888), 183.6, 2.1, -115.5),
    makeMesh(new THREE.CylinderGeometry(0.12, 0.12, 4.2, 6), makeMat(0x888888), 183.6, 2.1, -104.5)
  );
  addPL(172, 4, -138, 28, 1);
  addPL(172, 4, -116, 28, 1);
  interactionSystem.addSpot({ x: 174.8, z: -131.5, r: 2.4, label: '[E] Reception desk', fn: callbacks.openHospital });
  registerLazyInterior('hospital_int', 172, -127, (g) => {
    pwallX(164, 180, -140, 170, 173, 5);
    pwallX(164, 180, -112, 170, 173, 5);
    addFurn(176.5, -131.5, 1.2, 6, 1.1, 0x8a5a2b);
    [-122, -120, -118, -116].forEach((z) => {
      addFurn(174.5, z, 0.6, 0.6, 0.5, 0x2a5aa8);
      addFurn(171.5, z, 0.6, 0.6, 0.5, 0x2a5aa8);
      callbacks.addSeat(174.5, z, PI2, 0.5, '[E] Sit on chair');
    });
    [
      [166.5, -148],
      [166.5, -143.5],
      [176, -148],
      [176, -143.5],
    ].forEach(([x, z]) => {
      addFurn(x, z, 2, 1, 0.6, 0xf2f2f2);
      g.add(makeMesh(new THREE.BoxGeometry(1.9, 0.1, 0.95), makeMat(0x2a7ac0), x, 0.7, z, false));
      interactionSystem.prependSpot({
        x,
        z,
        r: 2.2,
        label: '[E] Lie on hospital bed',
        fn: () => callbacks.sitDown({ x, z, face: 0, y: 0.7, lie: true, out: PI2 }),
      });
    });
    addFurn(176, -106, 2, 1, 0.9, 0x6b4a2b);
    addFurn(166, -106, 2, 1, 0.6, 0xf2f2ee);
    npcManager.spawnStaticPerson(0xf2f2f2, 0xf2efe8, 0x8d5a3b, 178.3, 0, -131.5, -PI2);
    npcManager.spawnStaticPerson(0xf2f2f2, 0xf2efe8, 0x8d5a3b, 172, 0, -146, 0);
    npcManager.spawnStaticPerson(0x2a7ac0, 0xf2efe8, 0x8d5a3b, 174, 0, -108, PI2);
    npcManager.spawnStaticPerson(0xc0392b, 0x333a4a, 0xb98462, 174.5, -0.35, -120, PI2, true);
  });

  // =====================================
  // 5. GOVERNMENT SCHOOL (172, -66) — Exterior immediate, Classrooms lazy-streamed
  // =====================================
  addShell(172, -66, 16, 30, 6, 0xd9a850, 'x', 1, -66, 'Government School');
  addWindows(172, -66, 16, 30, 6, 1, 1, 6);
  addBoard('राजकीय उच्च विद्यालय', 180.1, 5.1, -66, PI2, 12, 1.4, '#8a2b2b', '#fff');
  scene.add(makeMesh(new THREE.CylinderGeometry(0.08, 0.08, 10, 6), makeMat(0xcccccc), 182.4, 5, -58, false));
  [
    [0xff9933, 9.6],
    [0xffffff, 9.1],
    [0x138808, 8.6],
  ].forEach(([c, y]) => {
    scene.add(makeMesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), 183.2, y, -58, false));
  });
  addPL(172, 5, -74, 24, 1);
  addPL(172, 5, -58, 24, 1);
  registerLazyInterior('school_int', 172, -66, () => {
    pwallX(164, 180, -68, 170, 173.5, 6);
    pwallX(164, 180, -64, 170, 173.5, 6);
    for (let c = 0; c < 4; c++) {
      for (const z of [-77, -74, -71, -61, -58, -55]) {
        addFurn(167 + c * 3.2, z, 0.9, 0.6, 0.75, 0x8a5a2b);
      }
    }
    [[-74.5], [-57.5]].forEach(([z]) => {
      addFlat(
        5,
        1.6,
        createCanvasTexture(250, 80, (g, w) => {
          g.fillStyle = '#1f4a2f';
          g.fillRect(0, 0, w, 80);
          g.fillStyle = '#eee';
          g.font = '700 34px Mukta,sans-serif';
          g.textAlign = 'center';
          g.fillText(z < -66 ? 'गणित' : 'English', w / 2, 52);
        }),
        164.45,
        2.2,
        z,
        PI2
      );
      npcManager.spawnStaticPerson(0x6a4a8a, 0x2a2f3a, 0xa5703f, 165.8, 0, z, PI2);
    });
    [
      [167, -77],
      [170.2, -74],
      [173.4, -71],
      [167, -61],
      [176.6, -58],
      [170.2, -55],
    ].forEach(([x, z], i) => {
      npcManager.spawnStaticPerson([0xc0392b, 0x2980b9, 0x27ae60, 0x8e44ad, 0xf1c40f, 0x7f8c8d][i], 0x2a3a5a, 0x8d5a3b, x + 0.9, -0.3, z, -PI2, true);
    });
    [
      [165.8, -74.5, 'Maths teacher'],
      [165.8, -57.5, 'English teacher'],
    ].forEach(([x, z, n]) =>
      interactionSystem.addSpot({
        x: x + 1.6,
        z,
        r: 2,
        label: `[E] Talk to ${n}`,
        fn: () => callbacks.toast(`${n}: “Sit down, beta. Today’s lesson is about the city and its history.”`),
      })
    );
  });

  // =====================================
  // 6. CITY BANK (172, 18)
  // =====================================
  addShell(172, 18, 16, 16, 6, 0xe8e0cc, 'x', 1, 18, 'City Bank');
  addWindows(172, 18, 16, 16, 6, 1, 1, 2);
  addBoard('सिटी बैंक', 180.1, 5.2, 18, PI2, 8, 1.4, '#1f4e8c', '#ffd070');
  const glassM = new THREE.MeshStandardMaterial({ color: 0x9ac8e8, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.5 });
  addFurn(173.5, 18, 0.8, 10, 1.1, 0x6b4a2b);
  scene.add(makeMesh(new THREE.BoxGeometry(0.1, 0.9, 10), glassM, 173.9, 1.6, 18, false));
  npcManager.spawnStaticPerson(0x2a5aa8, 0x2a2f3a, 0x8d5a3b, 172, 0, 14.5, PI2);
  npcManager.spawnStaticPerson(0x2a5aa8, 0x2a2f3a, 0x8d5a3b, 172, 0, 21.5, PI2);
  npcManager.spawnStaticPerson(0x333333, 0x2a2f3a, 0x8d5a3b, 178.6, 0, 16.8, Math.PI);
  addATM(176, 10.4, 0, 1);
  addATM(178.4, 10.4, 0, 1);
  addFurn(178.5, 24.8, 0.6, 0.6, 0.5, 0x2a5aa8);
  addFurn(176.5, 24.8, 0.6, 0.6, 0.5, 0x2a5aa8);
  callbacks.addSeat(178.5, 24.4, Math.PI, 0.5, '[E] Sit on chair');
  callbacks.addSeat(176.5, 24.4, Math.PI, 0.5, '[E] Sit on chair');
  addFurn(167, 18, 2, 1, 0.9, 0x6b4a2b);
  npcManager.spawnStaticPerson(0x6a4a8a, 0x2a2f3a, 0x8d5a3b, 167, 0, 19.6, 0);
  addPL(172, 5, 18, 24, 1);

  // =====================================
  // 7. CITY MALL (219, -125) — Exterior immediate, Interior lazy-streamed
  // =====================================
  addShell(219, -125, 36, 50, 5, 0x4a5a70, 'x', -1, -125, 'City Mall');
  scene.add(makeMesh(new THREE.BoxGeometry(36, 11, 50), makeMat(0x4a5a70), 219, 10.5, -125));
  addWindows(219, -125, 36, 50, 16, -1, 4, 10);
  addBoard('सिटी मॉल', 200.9, 14.3, -125, -PI2, 20, 3, '#7a2a8a', '#fff');
  addPL(212, 4, -125, 30, 1);
  addPL(228, 4, -125, 30, 1);
  registerLazyInterior('city_mall_int', 219, -125, () => {
    [229, 233].forEach((x) =>
      [-140, -132, -124].forEach((z) => {
        addFurn(x, z, 1.4, 1.4, 0.8, 0xd8c8a8);
        callbacks.addSeat(x, z - 1.4, 0, 0.5, '[E] Sit at food court');
        callbacks.addSeat(x, z + 1.4, Math.PI, 0.5, '[E] Sit at food court');
      })
    );
    addFurn(206, -147, 5, 1, 1.1, 0x7a2a8a);
    addBoard('कपड़ों की दुकान', 206, 4, -149.75, 0, 5, 1, '#7a2a8a', '#fff');
    interactionSystem.addSpot({ x: 206, z: -144.8, r: 2, label: '[E] Shop for clothes', fn: callbacks.openWardrobe });

    addFurn(230, -102, 6, 1, 1.1, 0xe8741a);
    addBoard('फूड कोर्ट', 230, 4, -100.25, Math.PI, 6, 1, '#e8741a', '#fff');
    interactionSystem.addSpot({ x: 230, z: -104.4, r: 2, label: '[E] Order food', fn: callbacks.openFood });
    addATM(236.4, -112, -1, 0);
    npcManager.spawnStaticPerson(0x7a2a8a, 0x2a2f3a, 0x8d5a3b, 206, 0, -148.2, 0);
    npcManager.spawnStaticPerson(0xe8741a, 0x2a2f3a, 0x8d5a3b, 230, 0, -100.8, Math.PI);
  });

  // =====================================
  // 8. CITY CINEMA (219, -66) — Exterior immediate, Auditorium lazy-streamed
  // =====================================
  addShell(219, -66, 30, 28, 6, 0x5a2a3a, 'x', -1, -66, 'City Cinema');
  scene.add(makeMesh(new THREE.BoxGeometry(30, 6, 28), makeMat(0x5a2a3a), 219, 9, -66));
  addBoard('सिनेमा हॉल', 200.9, 10, -66, -PI2, 16, 3, '#b8102a', '#ffe9a0');
  [
    [-72, '#2a5a9a', '#d9a040'],
    [-66, '#2a7a4a', '#e8d36a'],
    [-60, '#8a2b6a', '#e8741a'],
  ].forEach(([z, a, b]) =>
    addFlat(
      3,
      4.5,
      createCanvasTexture(60, 90, (g, w, h) => {
        const r = g.createLinearGradient(0, 0, w, h);
        r.addColorStop(0, a);
        r.addColorStop(1, b);
        g.fillStyle = r;
        g.fillRect(0, 0, w, h);
      }),
      200.85,
      4.2,
      z,
      -PI2
    )
  );
  scene.add(
    makeMesh(new THREE.BoxGeometry(1, 10, 1), makeMat(0xff3a6a, { emissive: 0xff3a6a, emissiveIntensity: 1.2 }), 201.5, 5, -53),
    makeMesh(new THREE.BoxGeometry(3, 0.3, 14), makeMat(0xdddddd), 199.2, 6.6, -66)
  );
  addPL(209, 4, -66, 22, 1);
  addPL(226, 4, -66, 22, 1);

  const scrCanvas = document.createElement('canvas');
  scrCanvas.width = 320;
  scrCanvas.height = 180;
  const sg = scrCanvas.getContext('2d');
  const scrTex = new THREE.CanvasTexture(scrCanvas);

  registerLazyInterior('city_cinema_int', 219, -66, (g) => {
    pwallZ(213.5, -80, -52, -67.5, -64.5, 6, 0x5a2a3a);
    addFurn(207.5, -73, 1, 6, 1.1, 0x8a2b3a);
    addFurn(207.5, -59, 1, 6, 1.1, 0xe8741a);
    npcManager.spawnStaticPerson(0x8a2b3a, 0x2a2f3a, 0x8d5a3b, 206.4, 0, -73, PI2);
    npcManager.spawnStaticPerson(0xe8741a, 0x2a2f3a, 0x8d5a3b, 206.4, 0, -59, PI2);

    interactionSystem.addSpot({
      x: 209.6,
      z: -73,
      r: 1.8,
      label: '[E] Buy cinema ticket',
      fn: callbacks.openCinemaTicket,
    });
    interactionSystem.addSpot({
      x: 209.6,
      z: -59,
      r: 1.8,
      label: '[E] Order popcorn',
      fn: callbacks.openFood,
    });

    addFlat(10, 5.6, scrTex, 233.6, 3.4, -66, -PI2);
    const seatGeo = new THREE.BoxGeometry(0.7, 0.5, 0.7);
    const backGeo = new THREE.BoxGeometry(0.15, 0.7, 0.7);
    const seatMat = makeMat(0x9a1f2a);
    const backMat = makeMat(0x7a1620);
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 9; k++) {
        const x = 217 + i * 3;
        const z = -76 + k * 2.4;
        g.add(
          makeMesh(seatGeo, seatMat, x, 0.25, z, false),
          makeMesh(backGeo, backMat, x - 0.35, 0.7, z, false)
        );
        interactionSystem.addSpot({
          x,
          z,
          r: 1,
          label: '[E] Take a seat',
          fn: () => callbacks.watchCinema(x, z),
        });
      }
    }
  });

  // =====================================
  // 9. AIRPORT TERMINAL (0, 238) — Exterior shell immediate, Counters & Lounges lazy-streamed
  // =====================================
  addShell(0, 238, 70, 16, 9, 0xd8d4cc, 'z', -1, 0, 'Airport Terminal');
  addPL(-20, 7, 238, 40, 1);
  addPL(20, 7, 238, 40, 1);
  registerLazyInterior('airport_int', 0, 238, () => {
    [-24, -16, -8, 8, 16, 24].forEach((x) => {
      addFurn(x, 236.5, 5, 1, 1.1, 0x6b4a2b);
      npcManager.spawnStaticPerson(0x1f4e8c, 0x2a2f3a, 0x8d5a3b, x, 0, 238, Math.PI);
    });
    [-10, 0, 10].forEach((x) => {
      addFurn(x, 233, 3.4, 0.6, 0.5, 0x3a4a6a);
      callbacks.addSeat(x - 0.8, 233, 0, 0.5, '[E] Sit in waiting area');
      callbacks.addSeat(x + 0.8, 233, 0, 0.5, '[E] Sit in waiting area');
    });
    addFlat(
      12,
      3,
      createCanvasTexture(240, 60, (g, w, h) => {
        g.fillStyle = '#0b1a33';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#ffd070';
        g.font = '700 18px Mukta,sans-serif';
        g.fillText('प्रस्थान / DEPARTURES', 12, 22);
        g.fillStyle = '#fff';
        g.font = '600 14px Inter,sans-serif';
        g.fillText('AI-101  Delhi   09:30   Gate 1', 12, 40);
        g.fillText('6E-204  Chandigarh   11:05   Gate 2', 12, 54);
      }),
      0,
      5,
      245.7,
      Math.PI
    );
    addATM(-30, 245.4, 0, -1);
    npcManager.spawnStaticPerson(0x333333, 0x2a2f3a, 0x8d5a3b, 4, 0, 232, 0);
    npcManager.spawnStaticPerson(0x333333, 0x2a2f3a, 0x8d5a3b, -30, 0, 242, Math.PI);
  });

  const updateInteriors = (px, pz) => {
    for (let i = 0; i < lazyInteriors.length; i++) {
      const item = lazyInteriors[i];
      const d = Math.hypot(px - item.cx, pz - item.cz);
      if (!item.loaded && d < 105) {
        item.loaded = true;
        item.group = item.hydrate();
        if (item.group) item.group.userData.dynamic = true;
        scene.add(item.group);
      }
      if (item.loaded && item.group) {
        item.group.visible = d < 130;
      }
    }
  };

  return {
    rooms,
    pointLights,
    lazyInteriors,
    updateInteriors,
    cinemaScreen: {
      canvas: scrCanvas,
      ctx: sg,
      tex: scrTex,
    },
  };
}
