import * as THREE from 'three';
import { createCanvasTexture, createPBRTextures, createSignTexture } from '@/utils/proceduralTextures';

const EL_MAT_CACHE = new Map();
const makeMat = (c, opts = {}) => {
  if (!opts.map && opts.emissive === undefined && !opts.transparent) {
    const k = `${c}|${opts.roughness ?? 0.78}|${opts.metalness ?? 0}|${opts.bumpMap ? `b${opts.bumpScale ?? 0}` : ''}`;
    if (EL_MAT_CACHE.has(k)) return EL_MAT_CACHE.get(k);
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, ...opts });
    EL_MAT_CACHE.set(k, m);
    return m;
  }
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, ...opts });
};
const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

export function buildExpandedLandmarks({
  scene,
  collisionSystem,
  interactionSystem,
  npcManager,
  rooms,
  pointLights,
  callbacks,
}) {
  const pbr = createPBRTextures();
  const PI2 = Math.PI / 2;

  const joggers = [];
  const parkFountainWater = [];
  const lazyInteriors = [];
  let activeGroup = scene;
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
        g.userData.dynamic = true;
        const prev = activeGroup;
        activeGroup = g;
        try {
          hydrateFn(g);
        } finally {
          activeGroup = prev;
        }
        return g;
      },
    });
  };

  const addBox = (x, z, w, d, h, col, opts = {}) => {
    const b = makeMesh(
      UNIT_BOX,
      makeMat(col, { bumpMap: pbr.facadeBump, bumpScale: 0.03, ...opts }),
      x,
      h / 2,
      z
    );
    b.scale.set(w, h, d);
    activeGroup.add(b);
    collisionSystem.addBox(x, z, w, d, 60);
    return b;
  };

  const addFlat = (w, h, tex, x, y, z, ry = 0) => {
    const m = makeMesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), x, y, z, false);
    m.rotation.y = ry;
    activeGroup.add(m);
    return m;
  };

  const addBoard = (txt, x, y, z, ry, w, h, bg, fg, fontScale = 0.5) => {
    const texW = w >= 14 ? 1024 : 512;
    const pxH = Math.max(48, Math.round((texW * h) / w));
    const tex = createSignTexture(txt, texW, pxH, bg, fg, Math.round(pxH * fontScale));
    return addFlat(w, h, tex, x, y, z, ry);
  };

  const addPL = (x, y, z, r = 28, intensity = 1) => {
    const spec = { x, y, z, r, baseIntensity: intensity };
    pointLights.push(spec);
    return spec;
  };

  const addATM = (x, z, dx, dz) => {
    const glow = makeMat(0x2aff7a, { emissive: 0x2aff7a, emissiveIntensity: 0.9 });
    scene.add(
      makeMesh(new THREE.BoxGeometry(0.8, 1.8, 0.6), makeMat(0x2a2f3a, { metalness: 0.5, roughness: 0.4 }), x, 0.9, z),
      makeMesh(new THREE.BoxGeometry(0.5, 0.35, 0.05), glow, x + dx * 0.33, 1.3, z + dz * 0.33, false)
    );
    collisionSystem.addCollider({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.3, z1: z + 0.3, h: 60 });
    interactionSystem.addSpot({ x: x + dx * 1.3, z: z + dz * 1.3, r: 1.5, label: '[E] Use ATM', fn: callbacks.openAtm });
  };

  const addShell = (cx, cz, w, d, h, col, ax, face, dc, name) => {
    const g = 4.2;
    if (ax === 'x') {
      const xf = cx + (face * w) / 2;
      const xb = cx - (face * w) / 2;
      const a = cz - d / 2;
      const b = cz + d / 2;
      addBox(xf, (a + dc - g / 2) / 2, 0.4, dc - g / 2 - a, h, col);
      addBox(xf, (dc + g / 2 + b) / 2, 0.4, b - dc - g / 2, h, col);
      scene.add(makeMesh(new THREE.BoxGeometry(0.4, h - 3.4, g), makeMat(col), xf, 3.4 + (h - 3.4) / 2, dc));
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
      scene.add(makeMesh(new THREE.BoxGeometry(g, h - 3.4, 0.4), makeMat(col), dc, 3.4 + (h - 3.4) / 2, zf));
      addBox(cx, zb, w, 0.4, h, col);
      addBox(a, cz, 0.4, d, h, col);
      addBox(b, cz, 0.4, d, h, col);
    }
    scene.add(makeMesh(new THREE.BoxGeometry(w, 0.12, d), makeMat(0xd4cec0, { roughness: 0.45 }), cx, 0.06, cz, false));
    const ceil = makeMesh(new THREE.BoxGeometry(w, 0.3, d), makeMat(0xf2f0ea), cx, h - 0.15, cz);
    scene.add(ceil);
    rooms.push({ cx, cz, w, d, roof: ceil, name });
    return ceil;
  };

  // =====================================
  // 1. SEWAH BUS STAND (120, 492) — Reference Image 1
  // =====================================
  // Concrete bus apron & forecourt (z = 466..492, x = 76..164)
  const apron = makeMesh(new THREE.PlaneGeometry(92, 28), makeMat(0x888b90, { roughness: 0.92 }), 120, 0.035, 479, false);
  apron.rotation.x = -PI2;
  scene.add(apron);

  // Sloped terracotta canopy roof + tall colonnade columns (exact Reference Image 1 feel)
  addShell(120, 502, 68, 22, 6.2, 0xd8cfc0, 'z', -1, 120, 'SEWAH BUS STAND');
  const terracotta = makeMat(0xb55a44, { roughness: 0.72 });
  const fasciaBlue = '#1967a8';
  const canopyRoof = makeMesh(new THREE.BoxGeometry(72, 2.2, 10), terracotta, 120, 7.6, 488);
  canopyRoof.rotation.x = 0.24;
  scene.add(
    canopyRoof,
    makeMesh(new THREE.BoxGeometry(72, 0.4, 14), makeMat(0xb9b4aa), 120, 6.2, 488)
  );
  // Tall colonnade pillars along front of terminal (z = 483)
  for (let px = 88; px <= 152; px += 9) {
    scene.add(makeMesh(new THREE.BoxGeometry(0.75, 6.2, 0.75), makeMat(0x8c7060), px, 3.1, 483));
    collisionSystem.addCollider({ x0: px - 0.4, x1: px + 0.4, z0: 482.6, z1: 483.4, h: 60 });
  }
  // Large clearly readable front fascia signboard mounted cleanly proud of roof slab (z = 480.7) facing NH-44
  scene.add(makeMesh(new THREE.BoxGeometry(30.4, 2.5, 0.25), makeMat(0x0f3b66), 120, 7.05, 480.85, false));
  addBoard('SEWAH BUS STAND', 120, 7.05, 480.65, Math.PI, 30, 2.3, fasciaBlue, '#ffffff', 0.68);
  addBoard('HARYANA ROADWAYS · PANIPAT', 120, 5.45, 480.75, Math.PI, 20, 0.9, '#124e82', '#fde047', 0.56);
  // Terminal entrance header directly above building doors (z = 490.6)
  addBoard('SEWAH BUS STAND', 120, 4.9, 490.65, Math.PI, 16, 1.35, fasciaBlue, '#ffffff', 0.62);
  // Individual blue route bay boards (mounted cleanly forward of colonnade pillars)
  const bayCities = ['DELHI', 'KARNAL', 'CHANDIGARH', 'ROHTAK', 'HISAR', 'PANIPAT CITY'];
  bayCities.forEach((city, i) => {
    const bx = 92 + i * 11;
    addBoard(`BAY ${i + 1} · ${city}`, bx, 4.15, 482.2, Math.PI, 6.5, 0.95, '#185a94', '#fff', 0.52);
  });

  // Roof Indian Tricolour Flagpole
  scene.add(makeMesh(new THREE.CylinderGeometry(0.08, 0.1, 8, 6), makeMat(0xd0d0d0), 132, 11, 492, false));
  [
    [0xff9933, 14.4],
    [0xffffff, 13.9],
    [0x138808, 13.4],
  ].forEach(([col, y]) => {
    scene.add(makeMesh(new THREE.PlaneGeometry(1.9, 0.5), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }), 133, y, 492, false));
  });

  // Interior of Sewah Bus Stand (lazy-streamed when approaching z > 380)
  interactionSystem.addSpot({ x: 142, z: 502.5, r: 2.2, label: '[E] Order tea & snacks', fn: callbacks.openFood });
  interactionSystem.addSpot({
    x: 102,
    z: 502.5,
    r: 2.4,
    label: '[E] Check SEWAH BUS STAND Timetable',
    fn: () => callbacks.toast('SEWAH BUS STAND Departures: Delhi 5m · Karnal 8m · Chandigarh 12m · City Loop 4m'),
  });
  addATM(152, 505, 0, -1);
  addPL(105, 4.8, 500, 34, 1.1);
  addPL(135, 4.8, 500, 34, 1.1);

  registerLazyInterior('sewah_bus_int', 120, 496, () => {
    addBox(102, 505, 16, 1.2, 1.1, 0x6b4a2b);
    addBoard('TICKETS · टिकट काउंटर', 102, 3.4, 505.5, Math.PI, 8, 1.1, '#1967a8', '#fff');
    for (let bx = 96; bx <= 144; bx += 12) {
      addBox(bx, 496, 4.5, 0.7, 0.5, 0x3b4d66);
      callbacks.addSeat(bx - 1, 496, Math.PI, 0.5, '[E] Sit on waiting bench');
      callbacks.addSeat(bx + 1, 496, Math.PI, 0.5, '[E] Sit on waiting bench');
    }
    addBox(142, 505, 7, 1.2, 1.1, 0xe8741a);
    addBoard('TEA & SNACKS', 142, 3.4, 505.5, Math.PI, 6, 1.0, '#e8741a', '#fff');
    npcManager.spawnRolePerson('shopkeeper', 102, 0, 507, Math.PI);
    npcManager.spawnRolePerson('shopkeeper', 142, 0, 507, Math.PI);
    npcManager.spawnRolePerson('police', 114, 0, 485, Math.PI);
    npcManager.spawnRolePerson('delivery', 82, 0, 482, 0);
  });

  // Exterior Auto/Taxi stand board
  addBoard('AUTO / TAXI STAND', 78, 3.3, 470, Math.PI, 5, 1.0, '#e8b000', '#111');
  interactionSystem.doors.push({ n: 'SEWAH BUS STAND', o: [120, 487], i: [120, 494], fe: 0, fx: Math.PI });

  // =====================================
  // 2. UNITY ONE MORE MALL + INTEGRATED PVR CINEMA (562, 0) — Reference Image 2
  // =====================================
  const MX = 562;
  const MZ = 0;

  // Parking lot & drop-off driveway in front of mall (x = 518..533)
  const mallLot = makeMesh(new THREE.PlaneGeometry(24, 68), makeMat(0x282c34, { roughness: 0.92 }), 526, 0.035, 0, false);
  mallLot.rotation.x = -PI2;
  scene.add(mallLot);
  for (let pz = -28; pz <= 28; pz += 7) {
    if (Math.abs(pz) < 6) continue;
    const pl = makeMesh(new THREE.PlaneGeometry(4.5, 0.16), makeMat(0xe8d36a), 524, 0.045, pz, false);
    pl.rotation.x = -PI2;
    scene.add(pl);
  }
  // Landscaped green hedges along entrance (with colliders so vehicles don't clip hedges)
  [-18, 18].forEach((hz) => {
    scene.add(makeMesh(new THREE.BoxGeometry(1.4, 1.1, 16), makeMat(0x2e6f38), 532, 0.55, hz));
    collisionSystem.addBox(532, hz, 1.4, 16, 60);
  });

  // Main Hollow Mall Interior Shell (562, 0, w=56, d=64, h=8)
  addShell(MX, MZ, 56, 64, 8, 0x42474f, 'x', -1, 0, 'UNITY ONE MORE Mall');
  // Upper Cinema/Roof volume (h=8..19)
  scene.add(makeMesh(new THREE.BoxGeometry(56, 11, 64), makeMat(0xe8eaee), MX, 13.5, MZ));

  // Reference Image 2 Facade (facing West -X at x = 533.8)
  const fx = MX - 28.1;
  const charcoal = makeMat(0x42474f, { roughness: 0.78 });
  const darkBrick = makeMat(0x4a352c, { roughness: 0.85 });
  const trimBlue = makeMat(0x2b5a84, { metalness: 0.45, roughness: 0.4 });
  const tealAwning = makeMat(0x16a085);
  const glassFacade = new THREE.MeshStandardMaterial({
    color: 0x182b40,
    roughness: 0.08,
    metalness: 0.75,
    transparent: true,
    opacity: 0.78,
  });

  // Flanking Charcoal Stone Towers (left z=-24, right z=+24)
  [-24, 24].forEach((tz) => {
    scene.add(
      makeMesh(new THREE.BoxGeometry(2.2, 20, 16), charcoal, fx, 10, tz),
      makeMesh(new THREE.BoxGeometry(0.4, 4.5, 6), makeMat(0xb8a88c), fx - 1.15, 13.5, tz, false)
    );
  });
  // Horizontal blue trim strips across white upper tiled center
  [10.5, 12.5, 14.5, 16.5].forEach((ty) => {
    scene.add(makeMesh(new THREE.BoxGeometry(0.3, 0.25, 32), trimBlue, fx - 0.1, ty, 0, false));
  });
  // Curved Blue Steel Pergola Arch across top (y = 18.2)
  const archBeam = makeMesh(new THREE.BoxGeometry(1.6, 0.7, 38), trimBlue, fx - 0.8, 18.4, 0);
  scene.add(archBeam);
  for (let rz = -16; rz <= 16; rz += 4) {
    scene.add(makeMesh(new THREE.BoxGeometry(1.2, 1.2, 0.25), trimBlue, fx - 0.5, 17.8, rz, false));
  }
  // Centered PVR Cinemas Lightbox (Reference Image 2 upper center)
  addBoard('PVR  CINEMAS', fx - 0.3, 14.2, 0, -PI2, 10, 4.2, '#14161c', '#e5a93c', 0.42);
  // Central dark-brown wood/brick core + UNITY ONE MORE sign + glass atrium + teal entrance awning
  scene.add(
    makeMesh(new THREE.BoxGeometry(1.4, 10.5, 16), darkBrick, fx - 0.2, 5.25, 0),
    makeMesh(new THREE.BoxGeometry(0.2, 5.2, 11), glassFacade, fx - 0.95, 3.0, 0, false),
    makeMesh(new THREE.BoxGeometry(2.6, 0.6, 13), tealAwning, fx - 1.8, 3.6, 0)
  );
  addBoard('UNITY ONE MORE · PANIPAT', fx - 1.0, 8.2, 0, -PI2, 12, 2.2, '#111419', '#ffffff', 0.42);

  // Left & Right Storefront Wings (Yellow Restaurant/Food banner & Teal/Red Fashion banner)
  addBoard('FOOD PLAZA · CHAAT & SWEETS', fx - 0.2, 6.2, -13.5, -PI2, 10, 4.5, '#eab308', '#141414', 0.34);
  addBoard('FASHION & LIFESTYLE', fx - 0.2, 6.2, 13.5, -PI2, 10, 4.5, '#0f766e', '#ffffff', 0.34);

  // UNITY ONE MORE & PVR INTERACTION SPOTS & LIGHTS
  interactionSystem.addSpot({ x: 548, z: -23.5, r: 2.5, label: '[E] Shop Mall Fashion', fn: callbacks.openWardrobe });
  interactionSystem.addSpot({
    x: 548,
    z: 23.5,
    r: 2.5,
    label: '[E] Browse Electronics',
    fn: () => callbacks.openCustomShop('electronics'),
  });
  interactionSystem.addSpot({ x: 564, z: -23.5, r: 2.5, label: '[E] Order Food Court Meal', fn: callbacks.openFood });
  addATM(538, 18, 1, 0);
  interactionSystem.addSpot({ x: 563, z: -7, r: 2.2, label: '[E] Buy PVR Movie Ticket', fn: callbacks.openCinemaTicket });
  interactionSystem.addSpot({ x: 563, z: 7, r: 2.2, label: '[E] Buy PVR Popcorn & Drinks', fn: callbacks.openFood });
  addPL(548, 6.2, 0, 36, 1.1);
  addPL(560, 6.2, -16, 30, 0.9);
  addPL(560, 6.2, 16, 30, 0.9);
  addPL(578, 5.5, 0, 30, 0.8);
  interactionSystem.doors.push({ n: 'UNITY ONE MORE Mall', o: [531, 0], i: [538, 0], fe: PI2, fx: -PI2 });

  const pvrScrCanvas = document.createElement('canvas');
  pvrScrCanvas.width = 320;
  pvrScrCanvas.height = 180;
  const pvrCtx = pvrScrCanvas.getContext('2d');
  const pvrTex = new THREE.CanvasTexture(pvrScrCanvas);

  // Lazy-streamed UNITY ONE MORE Mall & PVR Auditorium Interior
  registerLazyInterior('unity_mall_int', 562, 0, (g) => {
    addBox(546, 0, 2.4, 7, 1.1, 0x3b2a22);
    addBoard('UNITY ONE MORE · CONCIERGE', 546, 2.5, 0, -PI2, 5, 0.8, '#14161c', '#e5a93c');
    npcManager.spawnRolePerson('police', 539, 0, -3.5, -PI2);
    npcManager.spawnRolePerson('office', 547.5, 0, 0, -PI2);

    const esc1 = makeMesh(new THREE.BoxGeometry(7, 0.4, 1.8), makeMat(0x475569, { metalness: 0.7 }), 554, 2.2, -2);
    esc1.rotation.z = 0.42;
    const esc2 = makeMesh(new THREE.BoxGeometry(7, 0.4, 1.8), makeMat(0x475569, { metalness: 0.7 }), 554, 2.2, 2);
    esc2.rotation.z = 0.42;
    g.add(
      esc1,
      esc2,
      makeMesh(new THREE.BoxGeometry(3.2, 7.5, 3.2), glassFacade, 554, 3.75, 7, false),
      makeMesh(new THREE.BoxGeometry(2.6, 0.2, 2.6), makeMat(0xe5a93c), 554, 2.6, 7, false)
    );

    addBox(548, -26, 10, 1.2, 1.1, 0x0f766e);
    addBoard('CLOTHING & BRANDS', 548, 3.4, -27, 0, 8, 1.1, '#0f766e', '#fff');
    addBox(548, 26, 10, 1.2, 1.1, 0x1e40af);
    addBoard('ELECTRONICS & GADGETS', 548, 3.4, 27, Math.PI, 8, 1.1, '#1e40af', '#fff');
    addBox(564, -26, 10, 1.2, 1.1, 0xd97706);
    addBoard('MALL FOOD COURT', 564, 3.4, -27, 0, 8, 1.1, '#d97706', '#fff');
    addBoard('WASHROOMS · REST AREA', 564, 3.4, 27, Math.PI, 8, 1.1, '#334155', '#fff');

    for (const lz of [-12, 12]) {
      addBox(546, lz, 2.5, 2.5, 0.55, 0x7c2d12);
      callbacks.addSeat(546, lz - 1.6, 0, 0.55, '[E] Sit in Mall Lounge');
      npcManager.spawnRolePerson('salwar', 550, 0, lz + 2, 0.8);
      npcManager.spawnRolePerson('student', 558, 0, lz - 2, -0.6);
    }

    addBox(568, -14, 0.4, 12, 6, 0x1e2028);
    addBox(568, 14, 0.4, 12, 6, 0x1e2028);
    addBoard('PVR CINEMAS · ENTRY', 567.7, 4.6, 0, -PI2, 7, 1.5, '#111419', '#e5a93c');
    addBox(565, -7, 1.4, 4.5, 1.1, 0x8a1c24);
    addBox(565, 7, 1.4, 4.5, 1.1, 0xd97706);
    npcManager.spawnRolePerson('office', 566.5, 0, -7, -PI2);
    npcManager.spawnRolePerson('shopkeeper', 566.5, 0, 7, -PI2);
    [
      [-11, 'PANIPAT 1761', '#7c2d12', '#fde68a'],
      [11, 'CHAI & HIGHWAYS', '#1e3a8a', '#bae6fd'],
    ].forEach(([pz, title, bg, fg]) => {
      addBoard(title, 567.7, 2.8, pz, -PI2, 2.2, 3.2, bg, fg, 0.35);
    });

    addFlat(12, 6.5, pvrTex, 588.8, 3.8, 0, -PI2);
    const pvrSeatGeo = new THREE.BoxGeometry(0.75, 0.5, 0.75);
    const pvrBackGeo = new THREE.BoxGeometry(0.16, 0.75, 0.75);
    const pvrSeatMat = makeMat(0x9f1239);
    const pvrBackMat = makeMat(0x881337);
    for (let row = 0; row < 3; row++) {
      for (let col = -3; col <= 3; col++) {
        const sx = 573 + row * 3.2;
        const sz = col * 2.1;
        g.add(
          makeMesh(pvrSeatGeo, pvrSeatMat, sx, 0.25, sz, false),
          makeMesh(pvrBackGeo, pvrBackMat, sx - 0.35, 0.7, sz, false)
        );
        interactionSystem.addSpot({
          x: sx,
          z: sz,
          r: 1.1,
          label: '[E] Watch movie in PVR Hall',
          fn: () => callbacks.watchCinema(sx, sz),
        });
      }
    }
  });

  // =====================================
  // 3. TAU DEVI LAL PARK (395, -225)
  // =====================================
  const PX = 395;
  const PZ = -225;
  const parkLawn = makeMesh(new THREE.PlaneGeometry(110, 88), makeMat(0x3a7d38, { roughness: 0.95 }), PX, 0.03, PZ, false);
  parkLawn.rotation.x = -PI2;
  scene.add(parkLawn);

  // Brick boundary walls with South Entrance Gate (z = -181) and West Gate (x = 340)
  addBox(PX - 32, PZ + 44, 42, 0.6, 1.5, 0x9c4a3a);
  addBox(PX + 32, PZ + 44, 42, 0.6, 1.5, 0x9c4a3a);
  addBox(PX, PZ - 44, 110, 0.6, 1.5, 0x9c4a3a);
  addBox(PX + 55, PZ, 0.6, 88, 1.5, 0x9c4a3a);
  addBox(PX - 55, PZ - 22, 0.6, 42, 1.5, 0x9c4a3a);
  addBox(PX - 55, PZ + 22, 0.6, 42, 1.5, 0x9c4a3a);

  // Anti-vehicle stone bollards at pedestrian Park gates (walkable gaps for Arjun & NPCs, blocks all vehicles)
  const addBollardRow = (coords) => {
    coords.forEach(([bx, bz]) => {
      scene.add(makeMesh(new THREE.CylinderGeometry(0.18, 0.22, 0.95, 8), makeMat(0xb45309), bx, 0.48, bz));
      collisionSystem.addBox(bx, bz, 0.9, 0.9, 60, { vehicleOnly: true });
    });
  };
  addBollardRow([
    [PX - 3.6, PZ + 44.2],
    [PX - 1.2, PZ + 44.2],
    [PX + 1.2, PZ + 44.2],
    [PX + 3.6, PZ + 44.2],
    [PX - 55.2, PZ - 2.4],
    [PX - 55.2, PZ],
    [PX - 55.2, PZ + 2.4],
  ]);

  // Grand Park Entrance Archway + Board
  scene.add(
    makeMesh(new THREE.BoxGeometry(2.2, 5.5, 2.2), makeMat(0xd9a86c), PX - 7, 2.75, PZ + 44),
    makeMesh(new THREE.BoxGeometry(2.2, 5.5, 2.2), makeMat(0xd9a86c), PX + 7, 2.75, PZ + 44),
    makeMesh(new THREE.BoxGeometry(16, 1.6, 1.8), makeMat(0x1b6b4a), PX, 5.8, PZ + 44)
  );
  addBoard('ताऊ देवी लाल पार्क · TAU DEVI LAL PARK', PX, 5.8, PZ + 45.0, 0, 14, 1.4, '#1b6b4a', '#ffd070', 0.45);

  // Circular & Cross Walking / Jogging Tracks
  const trackMat = makeMat(0xb5654d, { roughness: 0.92 });
  const ringTrack = makeMesh(new THREE.RingGeometry(24, 28, 36), trackMat, PX, 0.04, PZ, false);
  ringTrack.rotation.x = -PI2;
  const crossH = makeMesh(new THREE.PlaneGeometry(98, 4), trackMat, PX, 0.04, PZ, false);
  crossH.rotation.x = -PI2;
  const crossV = makeMesh(new THREE.PlaneGeometry(4, 84), trackMat, PX, 0.04, PZ, false);
  crossV.rotation.x = -PI2;
  scene.add(ringTrack, crossH, crossV);

  // Central Musical Fountain
  scene.add(
    makeMesh(new THREE.CylinderGeometry(5.5, 6.2, 0.9, 20), makeMat(0xcfc8b8), PX, 0.45, PZ),
    makeMesh(new THREE.CylinderGeometry(1.2, 1.5, 2.2, 12), makeMat(0xb8b0a0), PX, 1.1, PZ)
  );
  const fWater = makeMesh(
    new THREE.CylinderGeometry(4.8, 4.8, 0.25, 20),
    makeMat(0x38bdf8, { emissive: 0x0a3a5a, roughness: 0.15 }),
    PX,
    0.85,
    PZ,
    false
  );
  scene.add(fWater);
  parkFountainWater.push(fWater);
  collisionSystem.addCollider({ x0: PX - 6, x1: PX + 6, z0: PZ - 6, z1: PZ + 6, h: 60 });

  // Flower Beds, Trees & Benches around Park
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const fx = PX + Math.cos(a) * 16;
    const fz = PZ + Math.sin(a) * 16;
    scene.add(
      makeMesh(new THREE.CylinderGeometry(2.2, 2.2, 0.35, 10), makeMat(0x5a3d22), fx, 0.18, fz, false),
      makeMesh(new THREE.SphereGeometry(0.6, 6, 5), makeMat([0xe11d48, 0xfacc15, 0xf97316][i % 3]), fx, 0.55, fz, false)
    );
    if (i % 2 === 0) {
      const bx = PX + Math.cos(a) * 31;
      const bz = PZ + Math.sin(a) * 31;
      scene.add(makeMesh(new THREE.BoxGeometry(2.4, 0.45, 0.7), makeMat(0x6b4a2b), bx, 0.45, bz));
      callbacks.addSeat(bx, bz, a + Math.PI, 0.45, '[E] Relax on Park Bench');
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const tx = PX + Math.cos(a) * 38;
    const tz = PZ + Math.sin(a) * 34;
    scene.add(
      makeMesh(new THREE.CylinderGeometry(0.3, 0.45, 3.2, 6), makeMat(0x5a3d22), tx, 1.6, tz),
      makeMesh(new THREE.SphereGeometry(2.2, 8, 6), makeMat(0x2d6a34), tx, 4.1, tz)
    );
  }

  // Children's Play Area (SW corner of park: PX-32, PZ+22)
  const playX = PX - 34;
  const playZ = PZ + 20;
  scene.add(
    makeMesh(new THREE.BoxGeometry(14, 0.08, 12), makeMat(0xd9c28a), playX, 0.04, playZ, false),
    // Slide
    makeMesh(new THREE.BoxGeometry(1.2, 2.4, 1.2), makeMat(0x2563eb), playX - 3, 1.2, playZ - 2),
    makeMesh(new THREE.BoxGeometry(3.4, 0.2, 1.1), makeMat(0xfacc15), playX - 1.2, 1.2, playZ - 2),
    // Swing frame
    makeMesh(new THREE.BoxGeometry(4.2, 0.18, 0.2), makeMat(0xef4444), playX + 3, 2.8, playZ + 1),
    makeMesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), makeMat(0xef4444), playX + 1, 1.4, playZ + 1),
    makeMesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), makeMat(0xef4444), playX + 5, 1.4, playZ + 1)
  );
  addBoard('CHILDREN PLAY AREA', playX, 2.2, playZ + 6.5, 0, 5, 0.8, '#2563eb', '#fff');

  // Open Gym & Exercise Area (SE corner of park: PX+34, PZ+20)
  const gymX = PX + 34;
  const gymZ = PZ + 20;
  scene.add(
    makeMesh(new THREE.BoxGeometry(14, 0.08, 12), makeMat(0x475569), gymX, 0.04, gymZ, false),
    makeMesh(new THREE.BoxGeometry(4, 0.14, 0.14), makeMat(0xeab308), gymX - 2, 2.4, gymZ),
    makeMesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), makeMat(0x1f2937), gymX - 4, 1.2, gymZ),
    makeMesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), makeMat(0x1f2937), gymX, 1.2, gymZ),
    makeMesh(new THREE.BoxGeometry(2.6, 1.2, 0.8), makeMat(0xef4444), gymX + 3.5, 0.7, gymZ)
  );
  addBoard('OPEN GYM', gymX, 2.2, gymZ + 6.5, 0, 4, 0.8, '#eab308', '#111');
  interactionSystem.addSpot({
    x: gymX,
    z: gymZ + 2,
    r: 3,
    label: '[E] Use Open Gym (Boost Stamina)',
    fn: () => callbacks.onParkExercise(),
  });

  // Drinking Water Kiosk, Washrooms & Snack Stall
  addBox(PX - 36, PZ - 28, 6, 4, 3.2, 0xe2e8f0);
  addBoard('WASHROOMS', PX - 36, 2.6, PZ - 25.9, 0, 4, 0.8, '#334155', '#fff');
  addBox(PX + 36, PZ - 28, 5, 3, 2.8, 0x38bdf8);
  addBoard('DRINKING WATER & CHAAT', PX + 36, 2.6, PZ - 26.4, 0, 5.5, 0.8, '#0284c7', '#fff');
  interactionSystem.addSpot({ x: PX + 36, z: PZ - 24, r: 2.5, label: '[E] Park Snacks & Water', fn: callbacks.openFood });

  // Joggers, Families, Kids & Vendors in Tau Devi Lal Park
  for (let i = 0; i < 4; i++) {
    const jRig = npcManager.spawnRolePerson(i % 2 ? 'casual' : 'salwar', PX + 26, 0, PZ, 0);
    joggers.push({ o: jRig, cx: PX, cz: PZ, r: 26, angle: (i / 4) * Math.PI * 2, speed: 0.18 + i * 0.03 });
  }
  npcManager.spawnRolePerson('student', playX - 1, 0, playZ + 2, 0.5);
  npcManager.spawnRolePerson('student', playX + 2, 0, playZ + 3, -0.4);
  npcManager.spawnRolePerson('casual', gymX - 2, 0, gymZ + 1, 0);
  npcManager.spawnRolePerson('shopkeeper', PX + 36, 0, PZ - 25, 0);
  addPL(PX, 5, PZ + 36, 40, 1.0);

  // =====================================
  // 4. BANKS: CBI (City Bank of India), PNB, PDFC
  // =====================================
  // Relabel existing Civic Bank (172, 18) clearly as CBI – City Bank of India
  addBoard('CBI · CITY BANK OF INDIA', 180.15, 5.2, 18, PI2, 11, 1.5, '#1e3a8a', '#ffd070', 0.45);

  const buildBank = ({ cx, cz, faceDir, name, hindiTitle, accentColor, doorOut, doorIn, fe, fx }) => {
    addShell(cx, cz, 18, 16, 6, 0xece6d8, 'z', faceDir, cx, name);
    const frontZ = cz + faceDir * 8.08;
    const rot = faceDir > 0 ? 0 : Math.PI;
    addBoard(hindiTitle, cx, 5.1, frontZ, rot, 14, 1.6, accentColor, '#ffffff', 0.42);
    const backZ = cz - faceDir * 4.5;
    addATM(cx + 6.8, cz + faceDir * 7.4, 0, faceDir);
    interactionSystem.addSpot({
      x: cx,
      z: backZ + faceDir * 1.8,
      r: 2.5,
      label: `[E] ${name} Counter`,
      fn: callbacks.openAtm,
    });
    addPL(cx, 5, cz, 26, 1.0);
    interactionSystem.doors.push({ n: name, o: doorOut, i: doorIn, fe, fx });

    registerLazyInterior(`bank_${cx}_${cz}`, cx, cz, () => {
      addBox(cx, backZ, 10, 1.1, 1.1, 0x5c3d28);
      addBox(cx - 5.5, cz, 4, 4, 3.2, 0xd8d0c0); // Manager cabin
      addBoard('BRANCH MANAGER', cx - 5.5, 2.6, cz + faceDir * 2.1, rot, 3.2, 0.6, accentColor, '#fff');
      addBox(cx + 5, cz + faceDir * 2.5, 0.8, 2.5, 0.5, 0x2563eb); // Waiting chairs
      callbacks.addSeat(cx + 5, cz + faceDir * 2.5, rot, 0.5, '[E] Wait in Bank Lounge');

      npcManager.spawnRolePerson('office', cx - 2, 0, backZ - faceDir * 1.4, rot);
      npcManager.spawnRolePerson('office', cx + 2, 0, backZ - faceDir * 1.4, rot);
      npcManager.spawnRolePerson('police', cx + 3.5, 0, cz + faceDir * 5.5, rot + Math.PI);
    });
  };

  buildBank({
    cx: 495,
    cz: -35,
    faceDir: 1, // faces South toward Barsat Road (z=0), setback clear of elevated slip ramps
    name: 'PNB – Panipat National Bank',
    hindiTitle: 'PNB · पानीपत नेशनल बैंक',
    accentColor: '#881337',
    doorOut: [495, -25],
    doorIn: [495, -30],
    fe: Math.PI,
    fx: 0,
  });

  buildBank({
    cx: 495,
    cz: 35,
    faceDir: -1, // faces North toward Barsat Road (z=0), setback clear of elevated slip ramps
    name: 'PDFC Bank',
    hindiTitle: 'PDFC BANK · पीडीएफसी बैंक',
    accentColor: '#1d4ed8',
    doorOut: [495, 25],
    doorIn: [495, 30],
    fe: 0,
    fx: Math.PI,
  });

  buildBank({
    cx: 60,
    cz: 432,
    faceDir: 1, // faces South toward Sewah Highway (z=460)
    name: 'CBI – Sewah Branch',
    hindiTitle: 'CBI · CITY BANK OF INDIA (SEWAH)',
    accentColor: '#1e3a8a',
    doorOut: [60, 442],
    doorIn: [60, 437],
    fe: Math.PI,
    fx: 0,
  });

  // =====================================
  // 5. COMMERCIAL SHOPS ALONG BARSAT ROAD (set back to cz = +-35 clear of z = +-21 flyover ramps & x = 416 feeder)
  // =====================================
  const barsatShops = [
    { cx: 338, cz: -35, face: 1, wall: 0xe6edf5, acc: '#16a34a', title: 'PANIPAT SUPERMART · किराना', name: 'Panipat SuperMart', action: () => callbacks.openCustomShop('supermarket') },
    { cx: 378, cz: -35, face: 1, wall: 0xf5ebe0, acc: '#7e22ce', title: 'HARYANA VASTRA · CLOTHING', name: 'Haryana Vastra Emporium', action: callbacks.openWardrobe },
    { cx: 400, cz: -35, face: 1, wall: 0xdbeafe, acc: '#1d4ed8', title: 'ARORA MOBILES & ELECTRONICS', name: 'Arora Mobiles & Electronics', action: () => callbacks.openCustomShop('electronics') },
    { cx: 462, cz: -35, face: 1, wall: 0xfef3c7, acc: '#c2410c', title: 'बीकानेर स्वीट्स & CHAI CAFE', name: 'Bikaner Sweets & Cafe', action: () => callbacks.openCustomShop('sweets') },
    { cx: 338, cz: 35, face: -1, wall: 0xdcfce7, acc: '#15803d', title: 'JEEVAN MEDICAL & PHARMACY', name: 'Jeevan Pharmacy', action: () => callbacks.openCustomShop('pharmacy') },
    { cx: 378, cz: 35, face: -1, wall: 0xf1f5f9, acc: '#0f172a', title: 'ROYAL CUTS SALON', name: 'Royal Cuts Salon', action: callbacks.openWardrobe },
    { cx: 400, cz: 35, face: -1, wall: 0xfef9c3, acc: '#92400e', title: 'विद्या पुस्तक · BOOKSHOP', name: 'Vidya Pustak Kendra', action: () => callbacks.openCustomShop('books') },
    { cx: 462, cz: 35, face: -1, wall: 0xf3e8ff, acc: '#9f1239', title: 'PANIPAT HOME & SHOE STORE', name: 'Panipat Home & Footwear', action: callbacks.openWardrobe },
  ];

  barsatShops.forEach((sh) => {
    addShell(sh.cx, sh.cz, 16, 14, 5.2, sh.wall, 'z', sh.face, sh.cx, sh.name);
    const frontZ = sh.cz + sh.face * 7.08;
    const rot = sh.face > 0 ? 0 : Math.PI;
    addBoard(sh.title, sh.cx, 4.3, frontZ, rot, 13, 1.4, sh.acc, '#ffffff', 0.42);
    const backZ = sh.cz - sh.face * 4.2;
    addPL(sh.cx, 4.3, sh.cz, 20, 0.95);

    interactionSystem.addSpot({
      x: sh.cx,
      z: backZ + sh.face * 1.8,
      r: 2.3,
      label: `[E] Shop at ${sh.name}`,
      fn: sh.action,
    });
    interactionSystem.doors.push({
      n: sh.name,
      o: [sh.cx, sh.cz + sh.face * 9],
      i: [sh.cx, sh.cz + sh.face * 4.5],
      fe: sh.face > 0 ? Math.PI : 0,
      fx: sh.face > 0 ? 0 : Math.PI,
    });

    registerLazyInterior(`shop_${sh.cx}_${sh.cz}`, sh.cx, sh.cz, () => {
      addBox(sh.cx, backZ, 8, 1.0, 1.0, 0x7c5338);
      addBox(sh.cx - 5.5, sh.cz, 1.2, 8, 2.2, 0xcbd5e1);
      addBox(sh.cx + 5.5, sh.cz, 1.2, 8, 2.2, 0xcbd5e1);
      npcManager.spawnRolePerson('shopkeeper', sh.cx, 0, backZ - sh.face * 1.4, rot);
      npcManager.spawnRolePerson('casual', sh.cx - 2.5, 0, sh.cz, rot + 0.4);
    });
  });

  const updateInteriors = (px, pz) => {
    for (let i = 0; i < lazyInteriors.length; i++) {
      const item = lazyInteriors[i];
      const d = Math.hypot(px - item.cx, pz - item.cz);
      if (!item.loaded && d < 105) {
        item.loaded = true;
        item.group = item.hydrate();
        scene.add(item.group);
      }
      if (item.loaded && item.group) {
        item.group.visible = d < 130;
      }
    }
  };

  // Barsat Road ambient pedestrians
  for (let i = 0; i < 6; i++) {
    npcManager.addDistrictWalker(315, -9.5, 515, -9.5);
    npcManager.addDistrictWalker(315, 9.5, 515, 9.5);
  }

  return {
    joggers,
    parkFountainWater,
    lazyInteriors,
    updateInteriors,
    pvrScreen: {
      canvas: pvrScrCanvas,
      ctx: pvrCtx,
      tex: pvrTex,
    },
  };
}
