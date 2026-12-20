import * as THREE from 'three';
import { createCarMesh } from '@/game/vehicles/cars/CarFactory';
import { SHOWROOM_CATALOG } from '@/game/data/vehicles/showroomCatalog';
import { createSignTexture } from '@/utils/proceduralTextures';

const MAT_CACHE = new Map();
const makeMat = (c, opts = {}) => {
  const dynamic = opts.map || opts.emissive !== undefined || opts.transparent;
  if (!dynamic) {
    const key = `${c}|${opts.roughness ?? 0.78}|${opts.metalness ?? 0.08}`;
    if (MAT_CACHE.has(key)) return MAT_CACHE.get(key);
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0.08, ...opts });
    MAT_CACHE.set(key, m);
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

/**
 * Builds the 3 Panipat vehicle dealerships (BYE MOTORS, ANDHIERA MOTORS, SUPER BIKE).
 * Only exterior facades, glass fronts, signage, parking aprons and doorways spawn at startup;
 * rich interiors + display vehicles + showroom NPCs are lazy-loaded when Arjun approaches.
 */
export function buildDealerships({
  scene,
  collisionSystem,
  interactionSystem,
  npcManager,
  rooms,
  callbacks,
}) {
  const PI2 = Math.PI / 2;
  const glassFacadeMat = new THREE.MeshStandardMaterial({
    color: 0x8ad8ff,
    roughness: 0.08,
    metalness: 0.65,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
  });
  const smokedGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.12,
    metalness: 0.72,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });

  const addSign = (txt, w, h, bg, fg, px, x, y, z, ry, targetGroup = scene) => {
    const tex = createSignTexture(txt, 512, Math.round((512 * h) / w), bg, fg, px);
    const m = makeMesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
      x,
      y,
      z,
      false
    );
    m.rotation.y = ry;
    targetGroup.add(m);
    return m;
  };

  const addBoxCollider = (x, z, w, d, h, col, opts = {}, target = scene) => {
    const m = makeMesh(new THREE.BoxGeometry(w, h, d), makeMat(col, opts), x, h / 2, z);
    target.add(m);
    collisionSystem.addBox(x, z, w, d, 60);
    return m;
  };

  // Perimeter shell with wide entrance gap cleanly matching InteriorsBuilder pattern
  const addShowroomShell = (cx, cz, w, d, h, wallCol, ax, face, doorCenter, name) => {
    const gap = 5.4;
    if (ax === 'x') {
      const xf = cx + (face * w) / 2;
      const xb = cx - (face * w) / 2;
      const a = cz - d / 2;
      const b = cz + d / 2;
      addBoxCollider(xf, (a + doorCenter - gap / 2) / 2, 0.45, doorCenter - gap / 2 - a, h, wallCol);
      addBoxCollider(xf, (doorCenter + gap / 2 + b) / 2, 0.45, b - doorCenter - gap / 2, h, wallCol);
      scene.add(makeMesh(new THREE.BoxGeometry(0.45, h - 3.6, gap), makeMat(wallCol), xf, 3.6 + (h - 3.6) / 2, doorCenter));
      // Wraparound glass display windows left/right of entrance
      scene.add(
        makeMesh(new THREE.BoxGeometry(0.14, 3.6, Math.max(4, doorCenter - gap / 2 - a - 2)), glassFacadeMat, xf - face * 0.08, 2.2, (a + doorCenter - gap / 2) / 2, false),
        makeMesh(new THREE.BoxGeometry(0.14, 3.6, Math.max(4, b - doorCenter - gap / 2 - 2)), glassFacadeMat, xf - face * 0.08, 2.2, (doorCenter + gap / 2 + b) / 2, false)
      );
      addBoxCollider(xb, cz, 0.45, d, h, wallCol);
      addBoxCollider(cx, a, w, 0.45, h, wallCol);
      addBoxCollider(cx, b, w, 0.45, h, wallCol);
    } else {
      const zf = cz + (face * d) / 2;
      const zb = cz - (face * d) / 2;
      const a = cx - w / 2;
      const b = cx + w / 2;
      addBoxCollider((a + doorCenter - gap / 2) / 2, zf, doorCenter - gap / 2 - a, 0.45, h, wallCol);
      addBoxCollider((doorCenter + gap / 2 + b) / 2, zf, b - doorCenter - gap / 2, 0.45, h, wallCol);
      scene.add(makeMesh(new THREE.BoxGeometry(gap, h - 3.6, 0.45), makeMat(wallCol), doorCenter, 3.6 + (h - 3.6) / 2, zf));
      scene.add(
        makeMesh(new THREE.BoxGeometry(Math.max(4, doorCenter - gap / 2 - a - 2), 3.6, 0.14), glassFacadeMat, (a + doorCenter - gap / 2) / 2, 2.2, zf - face * 0.08, false),
        makeMesh(new THREE.BoxGeometry(Math.max(4, b - doorCenter - gap / 2 - 2), 3.6, 0.14), glassFacadeMat, (doorCenter + gap / 2 + b) / 2, 2.2, zf - face * 0.08, false)
      );
      addBoxCollider(cx, zb, w, 0.45, h, wallCol);
      addBoxCollider(a, cz, 0.45, d, h, wallCol);
      addBoxCollider(b, cz, 0.45, d, h, wallCol);
    }
    const roof = makeMesh(new THREE.BoxGeometry(w + 0.6, 0.45, d + 0.6), makeMat(0x272c36), cx, h + 0.22, cz);
    scene.add(roof);
    rooms.push({ cx, cz, w, d, roof, name });
    return roof;
  };

  const lazyShowrooms = [];

  // =========================================================================
  // 1. BYE MOTORS – Sleek Silver & Cyan Glass Canopy Showroom (562, -78)
  // =========================================================================
  {
    const cx = 562;
    const cz = -78;
    const w = 38;
    const d = 34;
    const h = 7.4;
    // Paved forecourt & customer parking bay facing West road (x = 515..543)
    const apron = makeMesh(new THREE.PlaneGeometry(30, 38), makeMat(0x4a5260, { roughness: 0.92 }), 532, 0.03, cz, false);
    apron.rotation.x = -PI2;
    scene.add(apron);
    for (let pz = cz - 14; pz <= cz + 14; pz += 7) {
      scene.add(makeMesh(new THREE.BoxGeometry(4.4, 0.04, 0.14), makeMat(0xe5e7eb), 530, 0.045, pz, false));
    }

    addShowroomShell(cx, cz, w, d, h, 0xe8edf5, 'x', -1, cz, 'BYE MOTORS');
    // Architectural feature: wide overhanging brushed-aluminum canopy + glowing cyan fascia ribbon
    const frontX = cx - w / 2;
    scene.add(
      makeMesh(new THREE.BoxGeometry(5.5, 0.55, d + 2), makeMat(0xcbd5e1, { metalness: 0.65, roughness: 0.28 }), frontX - 2.4, h - 0.1, cz),
      makeMesh(new THREE.BoxGeometry(0.25, 0.32, d + 2.2), makeMat(0x0ea5e9, { emissive: 0x0ea5e9, emissiveIntensity: 0.85 }), frontX - 5.15, h - 0.1, cz, false),
      makeMesh(new THREE.BoxGeometry(1.4, 7.2, 1.4), makeMat(0x94a3b8, { metalness: 0.5 }), frontX - 4.4, 3.6, cz - 15),
      makeMesh(new THREE.BoxGeometry(1.4, 7.2, 1.4), makeMat(0x94a3b8, { metalness: 0.5 }), frontX - 4.4, 3.6, cz + 15),
      // North side covered Vehicle Delivery & Service Bay
      makeMesh(new THREE.BoxGeometry(10, 0.35, 8), makeMat(0x334155), 548, 4.2, cz - d / 2 - 4.5, false),
      makeMesh(new THREE.CylinderGeometry(0.2, 0.24, 4.2, 8), makeMat(0x94a3b8), 544, 2.1, cz - d / 2 - 8, false),
      makeMesh(new THREE.CylinderGeometry(0.2, 0.24, 4.2, 8), makeMat(0x94a3b8), 552, 2.1, cz - d / 2 - 8, false)
    );
    addSign('BYE MOTORS', 16, 2.4, '#0b1628', '#38bdf8', 68, frontX - 5.2, h + 1.4, cz, -PI2);
    addSign('SALES · EV · SERVICE · DELIVERY', 12, 1.1, '#0ea5e9', '#ffffff', 32, frontX - 5.2, h - 0.9, cz, -PI2);
    addSign('DELIVERY BAY', 6, 0.9, '#0f172a', '#e2e8f0', 34, 543, 3.9, cz - d / 2 - 4.5, -PI2);

    // Exterior door spot & delivery spawn visual marker
    interactionSystem.doors.push({
      n: 'BYE MOTORS',
      o: [frontX - 3.5, cz],
      i: [frontX + 3.5, cz],
      fe: PI2,
      fx: -PI2,
    });

    lazyShowrooms.push({
      id: 'bye_motors',
      cx,
      cz,
      loaded: false,
      group: null,
      hydrate: () => {
        const g = new THREE.Group();
        const fl = makeMesh(new THREE.PlaneGeometry(w - 1, d - 1), makeMat(0xf1f5f9, { roughness: 0.2, metalness: 0.15 }), cx, 0.05, cz, false);
        fl.rotation.x = -PI2;
        g.add(fl);
        // Reception pod + consultant desks + waiting lounge sofas
        g.add(
          makeMesh(new THREE.BoxGeometry(2.2, 1.1, 7.5), makeMat(0x0f172a), 574, 0.55, cz, false),
          makeMesh(new THREE.BoxGeometry(2.3, 0.08, 7.6), makeMat(0x0ea5e9, { emissive: 0x0ea5e9, emissiveIntensity: 0.4 }), 574, 1.12, cz, false),
          makeMesh(new THREE.BoxGeometry(1.8, 0.85, 2.8), makeMat(0xffffff), 570, 0.42, cz - 9, false),
          makeMesh(new THREE.BoxGeometry(1.8, 0.85, 2.8), makeMat(0xffffff), 570, 0.42, cz + 9, false),
          makeMesh(new THREE.BoxGeometry(1.4, 0.75, 4.6), makeMat(0x334155), 558, 0.38, cz + 13, false)
        );
        addSign('BYE MOTORS · VEHICLE LINEUP', 10, 1.8, '#0b1628', '#f8fafc', 36, cx + w / 2 - 0.35, 4.4, cz, -PI2, g);
        g.add(makeMesh(new THREE.BoxGeometry(12, 0.14, 1.2), makeMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 0.9 }), cx, 6.8, cz, false));

        // Staff & customer NPCs
        npcManager.spawnRolePerson('office', 575.6, 0, cz, -PI2);
        npcManager.spawnRolePerson('office', 571.6, 0, cz - 9, -PI2);
        npcManager.spawnRolePerson('casual', 559, 0, cz - 4, 0.4);

        // 4 Displayed Cars on Turntable Plinths
        const catalog = SHOWROOM_CATALOG.bye_motors.vehicles;
        const pads = [
          [554, cz - 8, 0.45],
          [554, cz + 8, -0.45],
          [564, cz - 7, 0.25],
          [564, cz + 7, -0.25],
        ];
        pads.forEach(([px, pz, rot], idx) => {
          const spec = catalog[idx];
          const plinth = makeMesh(new THREE.CylinderGeometry(2.9, 3.1, 0.22, 24), makeMat(0x1e293b, { metalness: 0.4 }), px, 0.11, pz, false);
          const trim = makeMesh(new THREE.CylinderGeometry(2.95, 2.95, 0.05, 24), makeMat(0x0ea5e9, { emissive: 0x0ea5e9, emissiveIntensity: 0.7 }), px, 0.23, pz, false);
          const car = createCarMesh(spec.type, px, pz, rot, spec.colors[0].hex);
          car.position.y = 0.22;
          g.add(plinth, trim, car);
          interactionSystem.addSpot({
            x: px,
            z: pz,
            r: 3.4,
            label: `[E] Inspect / Buy ${spec.modelName} (₹${spec.price.toLocaleString('en-IN')})`,
            fn: () => callbacks.openShowroom?.('bye_motors', idx),
          });
        });

        interactionSystem.addSpot({
          x: 572,
          z: cz,
          r: 2.8,
          label: '[E] BYE MOTORS Sales Desk',
          fn: () => callbacks.openShowroom?.('bye_motors', 0),
        });
        return g;
      },
    });
  }

  // =========================================================================
  // 2. ANDHIERA MOTORS – Bold Matte-Slate & Copper Atrium Showroom (-24, 418)
  // =========================================================================
  {
    const cx = -24;
    const cz = 418;
    const w = 42;
    const d = 34;
    const h = 8.2;
    // Paved NH-44 Customer Forecourt (z = 435..454)
    const apron = makeMesh(new THREE.PlaneGeometry(46, 20), makeMat(0x3a3f4b, { roughness: 0.9 }), cx, 0.03, 444, false);
    apron.rotation.x = -PI2;
    scene.add(apron);

    addShowroomShell(cx, cz, w, d, h, 0x262932, 'z', 1, cx, 'ANDHIERA MOTORS');
    // Architectural distinction: dark charcoal double-height atrium tower, diagonal copper/gold fins & roadside pylon totem
    const frontZ = cz + d / 2;
    const copperMat = makeMat(0xd97706, { metalness: 0.72, roughness: 0.28 });
    const slateRoofMat = makeMat(0x181a20, { roughness: 0.6 });
    scene.add(
      makeMesh(new THREE.BoxGeometry(16, 10.6, 8), slateRoofMat, cx + 11, 5.3, cz - 11),
      makeMesh(new THREE.BoxGeometry(w + 2.4, 0.7, 3.2), copperMat, cx, h + 0.1, frontZ + 1.2),
      makeMesh(new THREE.BoxGeometry(w - 2, 2.2, 2.2), slateRoofMat, cx, h + 1.4, frontZ + 0.6),
      // Roadside vertical pylon totem on NH-44
      makeMesh(new THREE.BoxGeometry(1.6, 11.5, 1.2), slateRoofMat, cx - 22, 5.75, 449),
      makeMesh(new THREE.BoxGeometry(1.7, 1.8, 1.3), copperMat, cx - 22, 9.8, 449, false)
    );
    for (let fx = cx - 18; fx <= cx + 18; fx += 6) {
      if (Math.abs(fx - cx) < 3.5) continue;
      scene.add(makeMesh(new THREE.BoxGeometry(0.45, h, 0.8), copperMat, fx, h / 2, frontZ + 0.4, false));
    }
    addSign('ANDHIERA MOTORS', 18, 2.2, '#14161c', '#f59e0b', 62, cx, h + 1.5, frontZ + 1.75, 0);
    addSign('LUXURY · SUV · SPORTS', 12, 1.0, '#d97706', '#111827', 34, cx, h - 0.1, frontZ + 2.85, 0);

    interactionSystem.doors.push({
      n: 'ANDHIERA MOTORS',
      o: [cx, frontZ + 4],
      i: [cx, frontZ - 3.5],
      fe: Math.PI,
      fx: 0,
    });

    lazyShowrooms.push({
      id: 'andhiera_motors',
      cx,
      cz,
      loaded: false,
      group: null,
      hydrate: () => {
        const g = new THREE.Group();
        const fl = makeMesh(new THREE.PlaneGeometry(w - 1, d - 1), makeMat(0x2d323e, { roughness: 0.18, metalness: 0.25 }), cx, 0.05, cz, false);
        fl.rotation.x = -PI2;
        g.add(fl);
        // Back VIP lounge, copper reception island & sales booths
        g.add(
          makeMesh(new THREE.BoxGeometry(9, 1.15, 2.0), makeMat(0x14161c), cx, 0.58, cz - 12, false),
          makeMesh(new THREE.BoxGeometry(9.2, 0.1, 2.1), copperMat, cx, 1.18, cz - 12, false),
          makeMesh(new THREE.BoxGeometry(5.5, 0.72, 2.0), makeMat(0x78350f), cx - 13, 0.36, cz - 10, false),
          makeMesh(new THREE.BoxGeometry(3.2, 0.82, 1.6), makeMat(0xd97706), cx + 12, 0.41, cz - 10, false)
        );
        addSign('ANDHIERA HERITAGE GALLERY', 11, 1.8, '#14161c', '#fbbf24', 36, cx, 4.8, cz - d / 2 + 0.35, 0, g);
        g.add(makeMesh(new THREE.BoxGeometry(14, 0.14, 1.2), makeMat(0xffedd5, { emissive: 0xf59e0b, emissiveIntensity: 0.8 }), cx, 7.6, cz, false));

        npcManager.spawnRolePerson('office', cx, 0, cz - 13.5, 0);
        npcManager.spawnRolePerson('office', cx + 12, 0, cz - 11.4, 0);
        npcManager.spawnRolePerson('casual', cx - 6, 0, cz + 2, -0.5);

        const catalog = SHOWROOM_CATALOG.andhiera_motors.vehicles;
        const pads = [
          [cx - 12, cz + 4, 0.35],
          [cx - 4, cz - 2, 0.15],
          [cx + 4, cz - 2, -0.15],
          [cx + 12, cz + 4, -0.35],
        ];
        pads.forEach(([px, pz, rot], idx) => {
          const spec = catalog[idx];
          const plinth = makeMesh(new THREE.BoxGeometry(4.2, 0.22, 6.0), makeMat(0x181a20), px, 0.11, pz, false);
          plinth.rotation.y = rot;
          const trim = makeMesh(new THREE.BoxGeometry(4.3, 0.05, 6.1), copperMat, px, 0.23, pz, false);
          trim.rotation.y = rot;
          const car = createCarMesh(spec.type, px, pz, rot, spec.colors[0].hex);
          car.position.y = 0.22;
          g.add(plinth, trim, car);
          interactionSystem.addSpot({
            x: px,
            z: pz,
            r: 3.4,
            label: `[E] Inspect / Buy ${spec.modelName} (₹${spec.price.toLocaleString('en-IN')})`,
            fn: () => callbacks.openShowroom?.('andhiera_motors', idx),
          });
        });

        interactionSystem.addSpot({
          x: cx,
          z: cz - 10,
          r: 2.8,
          label: '[E] ANDHIERA MOTORS Desk',
          fn: () => callbacks.openShowroom?.('andhiera_motors', 0),
        });
        return g;
      },
    });
  }

  // =========================================================================
  // 3. SUPER BIKE – Obsidian & Crimson Performance Dealership (562, 78)
  // =========================================================================
  {
    const cx = 562;
    const cz = 78;
    const w = 34;
    const d = 30;
    const h = 6.8;
    const apron = makeMesh(new THREE.PlaneGeometry(28, 34), makeMat(0x2a2e38, { roughness: 0.9 }), 532, 0.03, cz, false);
    apron.rotation.x = -PI2;
    scene.add(apron);

    addShowroomShell(cx, cz, w, d, h, 0x1e222b, 'x', -1, cz, 'SUPER BIKE');
    const frontX = cx - w / 2;
    const redAccMat = makeMat(0xef4444, { emissive: 0xb91c1c, emissiveIntensity: 0.65 });
    const darkMetalMat = makeMat(0x111827, { metalness: 0.65, roughness: 0.35 });
    scene.add(
      // Angled steel racing portal arch + smoked glass upper gallery strip
      makeMesh(new THREE.BoxGeometry(2.6, 7.6, 8.5), darkMetalMat, frontX - 1.1, 3.8, cz),
      makeMesh(new THREE.BoxGeometry(2.8, 0.45, 8.8), redAccMat, frontX - 1.1, 7.7, cz, false),
      makeMesh(new THREE.BoxGeometry(0.15, 1.4, d), smokedGlassMat, frontX - 0.15, 5.4, cz, false),
      makeMesh(new THREE.BoxGeometry(0.25, 0.35, d), redAccMat, frontX - 0.25, 4.5, cz, false)
    );
    addSign('SUPER BIKE', 14, 2.2, '#111827', '#ef4444', 72, frontX - 2.55, 6.2, cz, -PI2);
    addSign('SPORTS · NAKED · ADVENTURE MOTORCYCLES', 13, 1.0, '#dc2626', '#ffffff', 30, frontX - 2.55, 4.7, cz, -PI2);

    interactionSystem.doors.push({
      n: 'SUPER BIKE',
      o: [frontX - 3.6, cz],
      i: [frontX + 3.2, cz],
      fe: PI2,
      fx: -PI2,
    });

    lazyShowrooms.push({
      id: 'super_bike',
      cx,
      cz,
      loaded: false,
      group: null,
      hydrate: () => {
        const g = new THREE.Group();
        const fl = makeMesh(new THREE.PlaneGeometry(w - 1, d - 1), makeMat(0x1f2430, { roughness: 0.22, metalness: 0.25 }), cx, 0.05, cz, false);
        fl.rotation.x = -PI2;
        g.add(fl);
        // Pit-lane red floor stripe + helmet/gear wall + sales desk
        g.add(
          makeMesh(new THREE.BoxGeometry(w - 4, 0.04, 1.6), redAccMat, cx, 0.06, cz, false),
          makeMesh(new THREE.BoxGeometry(2.0, 1.05, 6.2), darkMetalMat, 574, 0.52, cz, false),
          makeMesh(new THREE.BoxGeometry(2.1, 0.08, 6.3), redAccMat, 574, 1.08, cz, false),
          makeMesh(new THREE.BoxGeometry(7.0, 2.6, 0.6), makeMat(0x334155), cx, 1.3, cz - 13.8, false)
        );
        // Helmet pods on gear wall
        [0xd8343a, 0x38bdf8, 0xeab308, 0xf1f5f9].forEach((hc, hi) => {
          g.add(makeMesh(new THREE.SphereGeometry(0.22, 8, 6), makeMat(hc, { roughness: 0.25 }), cx - 2.4 + hi * 1.6, 1.7, cz - 13.4, false));
        });
        addSign('SUPER BIKE · PERFORMANCE PADDOCK', 10, 1.6, '#111827', '#f8fafc', 36, cx + w / 2 - 0.35, 4.2, cz, -PI2, g);
        g.add(makeMesh(new THREE.BoxGeometry(10, 0.14, 1.0), makeMat(0xffe4e6, { emissive: 0xef4444, emissiveIntensity: 0.85 }), cx, 6.2, cz, false));

        npcManager.spawnRolePerson('delivery', 575.4, 0, cz, -PI2);
        npcManager.spawnRolePerson('casual', 556, 0, cz + 6, 0.6);

        const catalog = SHOWROOM_CATALOG.super_bike.vehicles;
        const pads = [
          [554, cz - 7, 0.5],
          [554, cz + 7, -0.5],
          [563, cz - 7, 0.3],
          [563, cz + 7, -0.3],
        ];
        pads.forEach(([px, pz, rot], idx) => {
          const spec = catalog[idx];
          const plinth = makeMesh(new THREE.CylinderGeometry(1.75, 1.9, 0.24, 16), darkMetalMat, px, 0.12, pz, false);
          const trim = makeMesh(new THREE.CylinderGeometry(1.8, 1.8, 0.05, 16), redAccMat, px, 0.25, pz, false);
          const bike = createCarMesh(spec.type, px, pz, rot, spec.colors[0].hex);
          bike.position.y = 0.24;
          g.add(plinth, trim, bike);
          interactionSystem.addSpot({
            x: px,
            z: pz,
            r: 2.8,
            label: `[E] Inspect / Buy ${spec.modelName} (₹${spec.price.toLocaleString('en-IN')})`,
            fn: () => callbacks.openShowroom?.('super_bike', idx),
          });
        });

        interactionSystem.addSpot({
          x: 572,
          z: cz,
          r: 2.6,
          label: '[E] SUPER BIKE Sales Counter',
          fn: () => callbacks.openShowroom?.('super_bike', 0),
        });
        return g;
      },
    });
  }

  // Lazy-loading proximity controller (loads interior at <= 68m, hides cleanly > 88m)
  const updateDealerships = (px, pz) => {
    for (let i = 0; i < lazyShowrooms.length; i++) {
      const sr = lazyShowrooms[i];
      const d = Math.hypot(px - sr.cx, pz - sr.cz);
      if (d <= 68) {
        if (!sr.loaded) {
          sr.loaded = true;
          sr.group = sr.hydrate();
          if (sr.group) sr.group.userData.dynamic = true;
          scene.add(sr.group);
        }
        if (sr.group) sr.group.visible = true;
      } else if (sr.loaded && sr.group && d > 88) {
        sr.group.visible = false;
      }
    }
  };

  return {
    lazyShowrooms,
    updateDealerships,
  };
}
