import * as THREE from 'three';
import { createSignTexture } from '@/utils/proceduralTextures';
import { createSeededRandom } from '@/utils/math';

export const REGIONAL_ROAD_SEGMENTS = [
  // Inter-city NH-44 Highways, Interchange Connectors & Haryana Eastern Expressway
  { x0: -120, z0: -1210, x1: -120, z1: -440, hw: 6 }, // Panipat <-> Karnal NH-44 GT Road
  { x0: 0, z0: 455, x1: 0, z1: 1046, hw: 6 }, // Panipat <-> Sonipat NH-44 GT Road
  { x0: 295, z0: -1210, x1: 295, z1: -270, hw: 5.5 }, // Karnal <-> Panipat Eastern Expressway
  { x0: 295, z0: 170, x1: 295, z1: 1190, hw: 5.5 }, // Panipat <-> Sonipat Eastern Expressway
  { x0: -126, z0: -580, x1: 300, z1: -580, hw: 5.5 }, // NH-44 Karnal Interchange Link (joins Expressway service rd <-> Karnal Entry Toll)
  { x0: -5, z0: 590, x1: 300, z1: 590, hw: 5.5 }, // NH-44 Sonipat Interchange Link (joins Expressway service rd <-> Sonipat Entry Toll)
  { x0: 416, z0: -25, x1: 416, z1: 25, hw: 5.5 }, // Barsat Interchange Feeder connecting elevated slip ramps to Barsat Road z=0
  // Karnal–Sonipat Flyover Adjacent Service Lanes & Township Connectors
  { x0: 332, z0: -740, x1: 332, z1: -275, hw: 4.8 }, // Gharaunda Flyover East Service Ave
  { x0: 462, z0: -740, x1: 462, z1: -275, hw: 4.8 }, // Gharaunda Outer Colony Blvd
  { x0: 180, z0: -740, x1: 180, z1: -275, hw: 4.5 }, // Gharaunda & Court West Enclave Blvd
  { x0: 180, z0: -740, x1: 462, z1: -740, hw: 4.8 }, // North Court & Enclave Cross Connector
  { x0: 300, z0: -580, x1: 462, z1: -580, hw: 5.0 }, // Gharaunda Interchange Market Ave
  { x0: 180, z0: -440, x1: 462, z1: -440, hw: 4.8 }, // Gharaunda Flyover Underpass Blvd
  { x0: 332, z0: 175, x1: 332, z1: 720, hw: 4.8 }, // Samalkha Flyover East Service Ave
  { x0: 462, z0: 175, x1: 462, z1: 720, hw: 4.8 }, // Samalkha Outer Colony Blvd
  { x0: 205, z0: 460, x1: 205, z1: 590, hw: 4.8 }, // Samalkha West Enclave Link
  { x0: 205, z0: 350, x1: 462, z1: 350, hw: 4.8 }, // Samalkha Flyover Underpass Blvd
  { x0: 355, z0: 460, x1: 462, z1: 460, hw: 5.0 }, // Sewah NH-44 East Extension
  { x0: 300, z0: 590, x1: 462, z1: 590, hw: 5.0 }, // Sonipat Interchange East Connector
  { x0: 0, z0: 720, x1: 462, z1: 720, hw: 4.8 }, // Samalkha South Ring Connector
  // Karnal City Grid Roads (z = -1200 .. -860)
  { x0: 0, z0: -1046, x1: 0, z1: -855, hw: 5.5 }, // Karnal Mall Road (stops south of rail)
  { x0: 120, z0: -1210, x1: 120, z1: -855, hw: 5 }, // Sector 12 Spine
  { x0: -210, z0: -1000, x1: -115, z1: -1000, hw: 5 }, // Karna Lake Access crossing (-154, -1000)
  { x0: -126, z0: -860, x1: 300, z1: -860, hw: 5 }, // Karnal South Entrance Blvd
  { x0: -126, z0: -960, x1: 300, z1: -960, hw: 5 }, // Kunjpura Market Street
  { x0: -126, z0: -1040, x1: 300, z1: -1040, hw: 5.5 }, // Karnal Central Chowk Ave
  { x0: -126, z0: -1145, x1: 300, z1: -1145, hw: 5.5 }, // Karnal Station & Bus Stand Blvd
  { x0: -126, z0: -1200, x1: 300, z1: -1200, hw: 5 }, // Karnal North Ring
  // Sonipat City Grid Roads (z = +840 .. +1145)
  { x0: -195, z0: 935, x1: -195, z1: 1152, hw: 5 }, // Sonipat West Industrial Rd
  { x0: -80, z0: 835, x1: -80, z1: 1152, hw: 5 }, // Atlas Chowk & Station Link (-80, 1104 Fatak)
  { x0: 100, z0: 835, x1: 100, z1: 1046, hw: 5 }, // Civil Lines Market Rd
  { x0: 210, z0: 835, x1: 210, z1: 1046, hw: 5 }, // Sector 14 Institutional Rd
  { x0: -85, z0: 840, x1: 300, z1: 840, hw: 5.5 }, // Murthal NH-44 Ring
  { x0: -200, z0: 940, x1: 300, z1: 940, hw: 5 }, // Atlas Market Road (crosses -154, 940 Fatak)
  { x0: -85, z0: 1040, x1: 300, z1: 1040, hw: 5.5 }, // Subhash Chowk Central Ave
  { x0: -200, z0: 1145, x1: 300, z1: 1145, hw: 5.5 }, // Sonipat Station & Bus Stand Blvd
];

export function isBlockedRegionalVegetation(x, z) {
  // Block toll aprons, city hubs, lakes, markets & stations
  if (Math.abs(x - -120) < 24 && Math.abs(z - -685) < 36) return true; // Karnal Entry Toll
  if (Math.abs(x) < 24 && Math.abs(z - 690) < 36) return true; // Sonipat Entry Toll
  if (Math.abs(x - -154) < 22 && (z < -175 || z > 305)) return true; // West regional rail corridor
  if (Math.abs(x - 615) < 24 && z > -1150 && z < 1150) return true; // East regional rail corridor
  if (Math.abs(z - -1104) < 26 && x > -180 && x < 640) return true; // Karnal rail corridor & station
  if (Math.abs(z - 1104) < 26 && x > -180 && x < 640) return true; // Sonipat rail corridor & station
  if (x > -245 && x < 325 && z < -790 && z > -1235) return true; // Karnal built-up blocks (city places own park trees)
  if (x > -265 && x < 325 && z > 790 && z < 1235) return true; // Sonipat built-up blocks
  return false;
}

export function buildRegionalCities({
  scene,
  collisionSystem,
  interactionSystem,
  npcManager,
  pbr,
  materials,
  callbacks = {},
}) {
  const rnd = createSeededRandom(303);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const matCache = new Map();
  const makeMat = (hex, opts = {}) => {
    if (!opts.map && opts.emissive === undefined && !opts.transparent) {
      const k = `${hex}|${opts.roughness ?? 0.8}|${opts.metalness ?? 0.1}`;
      if (matCache.has(k)) return matCache.get(k);
      const m = new THREE.MeshStandardMaterial({ color: hex, roughness: opts.roughness ?? 0.8, metalness: opts.metalness ?? 0.1 });
      matCache.set(k, m);
      return m;
    }
    return new THREE.MeshStandardMaterial({ color: hex, roughness: opts.roughness ?? 0.8, ...opts });
  };

  const roadMat = materials?.roadMat || makeMat(0x2d323a, { roughness: 0.9 });
  const lineMat = makeMat(0xe8d36a, { roughness: 0.6 });
  const windowMat = materials?.windowMat || makeMat(0x162436, { emissive: 0xffd28a, emissiveIntensity: 0 });
  const lampMat = materials?.lampMat || makeMat(0xfff0c0, { emissive: 0xffcc66, emissiveIntensity: 0 });
  const brickMat = makeMat(0x9e4c36, { roughness: 0.92 });
  const woodMat = makeMat(0x6e472b, { roughness: 0.86 });
  const tankBlackMat = makeMat(0x181c22, { roughness: 0.5 });
  const tankBlueMat = makeMat(0x1b4e8a, { roughness: 0.45 });
  const grillMat = makeMat(0x334155, { metalness: 0.55, roughness: 0.42 });
  const shutterMat = makeMat(0x7a8492, { metalness: 0.5, roughness: 0.45 });

  const karnalGroup = new THREE.Group();
  const sonipatGroup = new THREE.Group();
  const highwayGroup = new THREE.Group();
  scene.add(highwayGroup, karnalGroup, sonipatGroup);

  const addBoxTo = (target, sx, sy, sz, mat, x, y, z, collide = false, lodTier = null) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    if (lodTier) m.userData.lodTier = lodTier;
    target.add(m);
    if (collide) collisionSystem?.addBox?.(x, z, sx, sz, 60);
    return m;
  };

  const addSignTo = (target, txt, x, z, ry, bg, fg, y = 4.6, w = 6.8, h = 1.6) => {
    const tex = createSignTexture(txt, 512, 128, bg, fg, 36);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    board.position.set(x, y, z);
    board.rotation.y = ry;
    board.userData.lodTier = 'detail';
    target.add(board);
    const pole = new THREE.Mesh(unitCyl, makeMat(0x334155));
    pole.scale.set(0.11, y, 0.11);
    pole.position.set(x, y * 0.5, z);
    pole.userData.lodTier = 'detail';
    target.add(pole);
  };

  const addRoadTo = (target, w, d, x, z, dividerColor = 0xe8d36a) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 0.022, z);
    target.add(p);
    const horiz = w > d;
    const cl = new THREE.Mesh(
      new THREE.PlaneGeometry(horiz ? w : 0.28, horiz ? 0.28 : d),
      dividerColor === 0xe8d36a ? lineMat : makeMat(dividerColor)
    );
    cl.rotation.x = -Math.PI / 2;
    cl.position.set(x, 0.029, z);
    target.add(cl);
  };

  // =========================================================
  // 1. INTER-CITY CONNECTING HIGHWAYS, INTERCHANGE LINKS & WELCOME ARCHES
  // =========================================================
  addRoadTo(highwayGroup, 12, 770, -120, -825); // NH-44 Panipat <-> Karnal (-440 .. -1210)
  addRoadTo(highwayGroup, 12, 591, 0, 750.5); // NH-44 Panipat <-> Sonipat (+455 .. +1046)
  addRoadTo(highwayGroup, 11, 940, 295, -740); // Haryana Eastern Expressway North (-270 .. -1210)
  addRoadTo(highwayGroup, 11, 1020, 295, 680); // Haryana Eastern Expressway South (+170 .. +1190)
  addRoadTo(highwayGroup, 426, 11, 87, -580); // NH-44 Karnal Interchange Link (-126 .. +300) before Karnal Entrance Toll
  addRoadTo(highwayGroup, 305, 11, 147.5, 590); // NH-44 Sonipat Interchange Link (-5 .. +300) before Sonipat Entrance Toll
  addRoadTo(highwayGroup, 11, 52, 416, 0); // Panipat Barsat Interchange Ramp Feeder linking z=-21 & z=+21 onto Barsat Rd

  // Karnal–Sonipat Flyover East & West Service Corridors (strictly clear of x=295 piers & rail loops)
  addRoadTo(highwayGroup, 9.6, 465, 332, -507.5); // Gharaunda East Service Ave (z=-740..-275)
  addRoadTo(highwayGroup, 9.6, 465, 462, -507.5); // Gharaunda Outer Colony Blvd (z=-740..-275)
  addRoadTo(highwayGroup, 9.0, 465, 180, -507.5); // Gharaunda & Court West Enclave Blvd (z=-740..-275)
  addRoadTo(highwayGroup, 282, 9.6, 321, -740); // North Court & Enclave Cross Connector (x=180..462)
  addRoadTo(highwayGroup, 162, 10, 381, -580); // Gharaunda Interchange Market Ave (x=300..462)
  addRoadTo(highwayGroup, 282, 9.6, 321, -440); // Gharaunda Flyover Underpass Blvd (x=180..462)
  addRoadTo(highwayGroup, 9.6, 545, 332, 447.5); // Samalkha East Service Ave (z=175..720)
  addRoadTo(highwayGroup, 9.6, 545, 462, 447.5); // Samalkha Outer Colony Blvd (z=175..720)
  addRoadTo(highwayGroup, 9.6, 130, 205, 525); // Samalkha West Enclave Link (z=460..590)
  addRoadTo(highwayGroup, 257, 9.6, 333.5, 350); // Samalkha Flyover Underpass Blvd (x=205..462)
  addRoadTo(highwayGroup, 107, 10, 408.5, 460); // Sewah NH-44 East Extension (x=355..462)
  addRoadTo(highwayGroup, 162, 10, 381, 590); // Sonipat Interchange East Connector (x=300..462)
  addRoadTo(highwayGroup, 462, 9.6, 231, 720); // Samalkha South Ring Connector (x=0..462)

  // Highway Direction & Welcome Boards (Panipat <-> Karnal <-> Sonipat)
  addSignTo(highwayGroup, 'BARSAT INTERCHANGE · KARNAL / SONIPAT ↑', 428, -14, -Math.PI / 2, '#1e3a8a', '#fff', 4.8);
  addSignTo(highwayGroup, '← KARNAL TOLL PLAZA · EXPRESSWAY →', -80, -568, 0, '#0f766e', '#fff', 4.8);
  addSignTo(highwayGroup, '← SONIPAT TOLL PLAZA · EXPRESSWAY →', 35, 578, Math.PI, '#b45309', '#fff', 4.8);
  addSignTo(highwayGroup, 'करनाल 18 किमी · KARNAL ↑', -110, -490, 0, '#0b6b3a', '#fff', 5.0);
  addSignTo(highwayGroup, 'KARNAL CITY · करनाल में स्वागत है', -120, -760, 0, '#0f766e', '#fde047', 5.8, 12, 1.8);
  addSignTo(highwayGroup, 'PANIPAT ↓ · KARNAL ↑', 306, -560, Math.PI / 2, '#1e3a8a', '#fff', 5.0);
  addSignTo(highwayGroup, 'सोनीपत 22 किमी · SONIPAT ↓', 10, 520, Math.PI, '#0b6b3a', '#fff', 5.0);
  addSignTo(highwayGroup, 'SONIPAT CITY · सोनीपत में स्वागत है', 0, 770, Math.PI, '#9a3412', '#fde047', 5.8, 12, 1.8);
  addSignTo(highwayGroup, 'PANIPAT ↑ · SONIPAT ↓', 306, 590, Math.PI / 2, '#1e3a8a', '#fff', 5.0);

  // Agricultural Fields along both inter-city NH-44 corridors (kept clear of roads & rail)
  const fieldMats = [0x5e8f3b, 0xb8a23e, 0x765c3e, 0x4b7a36].map((c) => makeMat(c, { roughness: 0.95 }));
  [
    [-250, -560, 75, 110],
    [-250, -720, 75, 110],
    [110, -560, 120, 120],
    [110, -720, 120, 120],
    [535, -620, 84, 150],
    [-245, 580, 95, 130],
    [-245, 740, 95, 130],
    [140, 620, 110, 140],
    [535, 620, 84, 160],
  ].forEach(([fx, fz, fw, fd], idx) => {
    const plot = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), fieldMats[idx % fieldMats.length]);
    plot.rotation.x = -Math.PI / 2;
    plot.position.set(fx, 0.03, fz);
    highwayGroup.add(plot);
  });

  // =========================================================
  // SHARED INDIAN RESIDENTIAL HOUSE & COMMERCIAL SHOP BUILDER
  // =========================================================
  const buildCityHouse = (target, x, z, w, d, h, idx, style = 'middle', palette = [0xf2ece0, 0xe8d5b8, 0xd8e2e8, 0xd9c2a3]) => {
    const wallHex = palette[idx % palette.length];
    const trims = [0x8b4532, 0x2f4f7a, 0x1b6b4a, 0x9a3412];
    const trimHex = trims[idx % trims.length];

    addBoxTo(target, w, h, d, makeMat(wallHex, pbr?.facadeBump ? { bumpMap: pbr.facadeBump, bumpScale: 0.04 } : {}), x, h * 0.5, z, true);
    addBoxTo(target, w + 0.25, 0.5, d + 0.25, makeMat(trimHex), x, h + 0.25, z, false, 'detail');
    // Plinth course & roof water tank
    addBoxTo(target, w + 0.14, 0.7, d + 0.14, style === 'village' ? brickMat : makeMat(0x78716c), x, 0.35, z, false, 'detail');
    const tank = new THREE.Mesh(unitCyl, idx % 2 ? tankBlueMat : tankBlackMat);
    tank.scale.set(0.6, 1.25, 0.6);
    tank.position.set(x - w * 0.22, h + 0.9, z - d * 0.2);
    tank.userData.lodTier = 'detail';
    target.add(tank);

    const floors = Math.max(1, Math.floor(h / 3.7));
    for (let s = 0; s < floors; s++) {
      const fy = 2.2 + s * 3.6;
      addBoxTo(target, w + 0.1, 0.95, d + 0.1, windowMat, x, fy, z, false, 'detail');
      addBoxTo(target, w + 0.45, 0.14, d + 0.45, makeMat(0xd6d2c8), x, fy + 0.6, z, false, 'detail');
      if (s > 0 && style !== 'village') {
        addBoxTo(target, w * 0.56, 0.72, 0.9, makeMat(0xcbd5e1), x, fy - 0.5, z + d / 2 + 0.45, false, 'detail');
        addBoxTo(target, w * 0.56, 0.1, 0.9, grillMat, x, fy - 0.12, z + d / 2 + 0.45, false, 'detail');
      }
    }
    if (style === 'small' && idx % 2 === 0) {
      addBoxTo(target, w + 0.65, 0.28, d + 0.65, brickMat, x, h + 0.42, z, false, 'detail');
    }

    if (style === 'kothi') {
      addBoxTo(target, w * 0.46, 0.26, 4.0, makeMat(0xe5dfd4), x - w * 0.2, 3.2, z + d / 2 + 2.0, false, 'detail');
      addBoxTo(target, w + 2.4, 1.2, 0.25, makeMat(0xe5dfd4), x, 0.6, z + d / 2 + 4.2, true, 'detail');
      addBoxTo(target, w * 0.3, 2.0, d * 0.3, makeMat(wallHex), x + w * 0.2, h + 1.0, z - d * 0.18, false, 'detail');
      addBoxTo(target, 2.6, 1.35, 0.18, grillMat, x + w * 0.28, 0.68, z + d / 2 + 4.22, false, 'detail');
    } else if (style === 'village') {
      addBoxTo(target, w - 0.4, 0.22, 2.8, brickMat, x, 0.11, z + d / 2 + 1.4, false, 'detail');
      addBoxTo(target, w, 0.16, 3.0, makeMat(0x8a3b2c), x, 2.95, z + d / 2 + 1.5, false, 'detail');
    } else {
      addBoxTo(target, 1.25, 2.15, 0.12, woodMat, x + w * 0.18, 1.12, z + d / 2 + 0.06, false, 'detail');
      addBoxTo(target, w + 0.8, 0.95, 0.22, makeMat(0xe2ddd2), x - w * 0.12, 0.48, z + d / 2 + 1.0, false, 'detail');
    }
  };

  const buildCityShop = (target, x, z, w, d, name, roofHex, signBg = '#0f766e', facingNorth = false) => {
    addBoxTo(target, w, 4.4, d, makeMat(0xf1ece1), x, 2.2, z, true);
    addBoxTo(target, w + 0.3, 0.45, d + 0.3, makeMat(roofHex), x, 4.6, z, false, 'detail');
    const frontZ = z + (facingNorth ? -d / 2 - 0.12 : d / 2 + 0.12);
    addBoxTo(target, w * 0.72, 2.2, 0.18, shutterMat, x, 1.25, frontZ, false, 'detail');
    // Awning canopy + fruit/kirana display crate counter in front of shop
    addBoxTo(target, w * 0.86, 0.14, 1.5, makeMat(roofHex), x, 2.65, frontZ + (facingNorth ? -0.75 : 0.75), false, 'detail');
    addBoxTo(target, w * 0.42, 0.72, 0.65, woodMat, x - w * 0.2, 0.36, frontZ + (facingNorth ? -0.85 : 0.85), false, 'detail');
    addSignTo(target, name, x, frontZ + (facingNorth ? -0.1 : 0.1), facingNorth ? Math.PI : 0, signBg, '#ffffff', 3.6, Math.min(w - 0.8, 7), 1.1);
    npcManager?.spawnRolePerson?.('shopkeeper', x + 1.5, 0, frontZ + (facingNorth ? -1.4 : 1.4), facingNorth ? Math.PI : 0);
  };

  const buildBusStopShelter = (target, x, z, rotY, label, accentHex = '#15803d') => {
    addBoxTo(target, 7.2, 0.14, 2.2, makeMat(0x64748b), x, 0.07, z, false, 'detail');
    addBoxTo(target, 6.8, 0.18, 2.4, makeMat(0x15803d), x, 2.85, z, false, 'detail');
    addBoxTo(target, 6.4, 2.5, 0.16, makeMat(0x1e3a5f), x, 1.35, z + (rotY === 0 ? 1.0 : -1.0), false, 'detail');
    addBoxTo(target, 4.0, 0.42, 0.6, woodMat, x, 0.35, z + (rotY === 0 ? 0.3 : -0.3), false, 'detail');
    addSignTo(target, label, x, z + (rotY === 0 ? -1.25 : 1.25), rotY, accentHex, '#fde047', 2.9, 5.4, 0.72);
  };

  const buildCityBusStand = (target, x, z, title, accentHex, routeLabel, width = 42) => {
    addBoxTo(target, width, 0.08, 30, makeMat(0x475569), x, 0.04, z);
    addBoxTo(target, width - 4, 6.2, 12, makeMat(0xe7e1d5), x, 3.1, z - 8, true);
    addBoxTo(target, width - 2, 0.8, 14, makeMat(accentHex), x, 6.5, z - 8, false);
    addSignTo(target, title, x, z - 1.2, 0, accentHex, '#ffffff', 5.2, 18, 2.0);
    // 3 Boarding Bays + Ticket Counter + Passenger Benches
    const stepX = Math.max(9.5, (width - 10) / 3);
    for (let b = 0; b < 3; b++) {
      const bx = x - stepX + b * stepX;
      addBoxTo(target, 0.35, 3.4, 0.35, makeMat(0x334155), bx - 3.6, 1.7, z + 2, false, 'detail');
      addBoxTo(target, 8.6, 0.2, 3.5, makeMat(accentHex), bx, 3.45, z + 2, false, 'detail');
      addSignTo(target, `BAY ${b + 1} · ${routeLabel}`, bx, z + 3.85, 0, '#111827', '#fde047', 3.1, 4.4, 0.7);
    }
    addBoxTo(target, 6, 2.4, 2, makeMat(0x1f2937), x - 10, 1.2, z - 1.5, true, 'detail');
    [-4, 4, 10].forEach((bxOff) => {
      addBoxTo(target, 3.0, 0.45, 0.7, woodMat, x + bxOff, 0.25, z - 1.0, false, 'detail');
      callbacks?.addSeat?.(x + bxOff, z - 1.0, 0, 0.5, '[E] Sit on waiting bench');
    });
    npcManager?.spawnRolePerson?.('shopkeeper', x - 10, 0, z, 0);
    npcManager?.spawnRolePerson?.('railway', x + 7, 0, z + 2, 0);
    npcManager?.spawnRolePerson?.('police', x - 13, 0, z + 3, 0);
  };

  const buildPetrolPump = (target, x, z, brand, brandHex) => {
    addBoxTo(target, 16, 0.1, 12, makeMat(0x374151), x, 0.05, z);
    addBoxTo(target, 12, 0.35, 8, makeMat(brandHex), x, 4.2, z, false);
    addBoxTo(target, 1.2, 2.2, 1.0, makeMat(0xe5e7eb), x - 2.5, 1.1, z, true, 'detail');
    addBoxTo(target, 1.2, 2.2, 1.0, makeMat(0xe5e7eb), x + 2.5, 1.1, z, true, 'detail');
    addSignTo(target, brand, x, z + 4.1, 0, brandHex, '#ffffff', 4.3, 9, 1.3);
    interactionSystem?.addSpot?.({
      x,
      z,
      r: 8,
      label: `[E] Refuel Vehicle (${brand})`,
      fn: () => callbacks?.onRefuel?.() || callbacks?.toast?.('Bring a vehicle near the pump to refuel'),
    });
  };

  const populateCityUtilities = (target, roadPoints, poleXList, poleZ, parkTrees = []) => {
    const dm = new THREE.Object3D();
    const poleGeo = new THREE.BoxGeometry(0.18, 6.6, 0.18);
    const lampBulbGeo = new THREE.SphereGeometry(0.4, 6, 5);
    const poles = new THREE.InstancedMesh(poleGeo, makeMat(0x334155), roadPoints.length);
    const bulbs = new THREE.InstancedMesh(lampBulbGeo, lampMat, roadPoints.length);
    roadPoints.forEach(([lx, lz], i) => {
      dm.position.set(lx, 3.3, lz);
      dm.scale.set(1, 1, 1);
      dm.updateMatrix();
      poles.setMatrixAt(i, dm.matrix);
      dm.position.set(lx, 6.65, lz);
      dm.updateMatrix();
      bulbs.setMatrixAt(i, dm.matrix);
    });
    target.add(poles, bulbs);

    if (poleXList.length > 1) {
      const ePoles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 7.6, 0.22), makeMat(0x94a3b8), poleXList.length);
      const wires = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.04, 0.04), makeMat(0x1f2937), poleXList.length - 1);
      poleXList.forEach((px, idx) => {
        dm.position.set(px, 3.8, poleZ);
        dm.scale.set(1, 1, 1);
        dm.updateMatrix();
        ePoles.setMatrixAt(idx, dm.matrix);
        if (idx < poleXList.length - 1) {
          const nx = poleXList[idx + 1];
          dm.position.set((px + nx) * 0.5, 7.2, poleZ);
          dm.scale.set(Math.abs(nx - px), 1, 1);
          dm.updateMatrix();
          wires.setMatrixAt(idx, dm.matrix);
        }
      });
      target.add(ePoles, wires);
    }

    if (parkTrees.length) {
      const tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.48, 3, 6), makeMat(0x5a3d22), parkTrees.length);
      const coneCount = Math.ceil(parkTrees.length / 2);
      const neemCount = Math.floor(parkTrees.length / 2);
      const lfCone = new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 5.6, 7), makeMat(0x2d6a34), coneCount);
      const lfNeem = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.25, 1), makeMat(0x3a7d38), Math.max(1, neemCount));
      const shrubs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.85, 0), makeMat(0x4a8f3d), parkTrees.length);
      let ci = 0;
      let ni = 0;
      parkTrees.forEach(([tx, tz, sc = 1], i) => {
        dm.position.set(tx, 1.5 * sc, tz);
        dm.rotation.set(0, (i * 1.1) % 6.28, 0);
        dm.scale.setScalar(sc);
        dm.updateMatrix();
        tr.setMatrixAt(i, dm.matrix);

        if (i % 2 === 1 && ni < neemCount) {
          dm.position.set(tx, 4.35 * sc, tz);
          dm.scale.set(sc * 1.16, sc * 0.9, sc * 1.16);
          dm.updateMatrix();
          lfNeem.setMatrixAt(ni++, dm.matrix);
        } else if (ci < coneCount) {
          dm.position.set(tx, 4.9 * sc, tz);
          dm.scale.setScalar(sc);
          dm.updateMatrix();
          lfCone.setMatrixAt(ci++, dm.matrix);
        }

        dm.position.set(tx + (i % 2 ? 2.1 : -2.1), 0.55, tz + 1.4);
        dm.scale.set(sc * 0.9, sc * 0.65, sc * 0.9);
        dm.updateMatrix();
        shrubs.setMatrixAt(i, dm.matrix);
      });
      lfCone.count = ci;
      lfNeem.count = ni;
      target.add(tr, lfCone, lfNeem, shrubs);
    }
  };

  // =========================================================
  // 2. BUILD KARNAL CITY (z = -1240 .. -800, Rice-Bowl Heritage)
  // =========================================================
  // Roads
  addRoadTo(karnalGroup, 10, 196, 0, -950); // Mall Road Central
  addRoadTo(karnalGroup, 10, 355, 120, -1032.5); // Sector 12 Spine
  addRoadTo(karnalGroup, 95, 10, -162.5, -1000); // Karna Lake Access Link
  [-860, -960, -1040, -1145, -1200].forEach((kz) => addRoadTo(karnalGroup, 422, 10, 88, kz));

  // Karna Lake & Green Park (-205, -1000) — completely west of rail -158
  const kLake = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 0.14, 24), makeMat(0x1d70a2, { roughness: 0.25 }));
  kLake.position.set(-205, 0.06, -1000);
  const kLawn = new THREE.Mesh(new THREE.PlaneGeometry(66, 74), makeMat(0x3a6f33, { roughness: 0.95 }));
  kLawn.rotation.x = -Math.PI / 2;
  kLawn.position.set(-205, 0.02, -1000);
  karnalGroup.add(kLawn, kLake);
  addSignTo(karnalGroup, 'कर्ण झील पार्क · KARNA LAKE', -178, -974, Math.PI / 2, '#14532d', '#ffffff', 4.0, 8, 1.4);

  // Karnal City Bus Stand (185, -1168) behind Station Blvd -1145
  buildCityBusStand(karnalGroup, 185, -1172, 'KARNAL CITY BUS STAND · करनाल बस अड्डा', '#0f766e', 'PANIPAT · CHANDIGARH');

  // Kalpana Chawla Govt Hospital (180, -995) & Govt School (180, -915)
  addBoxTo(karnalGroup, 28, 8.5, 22, makeMat(0xf8fafc), 180, 4.25, -998, true);
  addBoxTo(karnalGroup, 29, 0.6, 23, makeMat(0xdc2626), 180, 8.7, -998, false);
  addSignTo(karnalGroup, 'KALPANA CHAWLA HOSPITAL · KARNAL', 180, -986.5, 0, '#991b1b', '#ffffff', 6.5, 13, 1.6);
  interactionSystem?.addSpot?.({
    x: 180,
    z: -982,
    r: 5,
    label: '[E] Hospital Treatment (Karnal)',
    fn: () => callbacks?.openHospital?.() || callbacks?.toast?.('Kalpana Chawla Medical Wing ready'),
  });

  addBoxTo(karnalGroup, 26, 7.2, 20, makeMat(0xe8d5b8), 180, 3.6, -912, true);
  addSignTo(karnalGroup, 'DYAL SINGH SCHOOL · KARNAL', 180, -901.5, 0, '#1e3a8a', '#ffffff', 5.4, 11, 1.4);

  // CBI / PNB Bank Branch & Working ATM (55, -1005)
  addBoxTo(karnalGroup, 18, 5.4, 16, makeMat(0xeaf2f8), 55, 2.7, -1005, true);
  addBoxTo(karnalGroup, 18.6, 0.5, 16.6, makeMat(0x0f766e), 55, 5.65, -1005, false);
  addSignTo(karnalGroup, 'PNB · CBI KARNAL BANK & ATM', 55, -996.6, 0, '#065f46', '#ffffff', 4.6, 10, 1.3);
  interactionSystem?.addSpot?.({
    x: 55,
    z: -994,
    r: 4,
    label: '[E] Use Karnal Bank ATM',
    fn: () => callbacks?.openAtm?.(),
  });

  // Petrol Pump & Haveli Dhaba
  buildPetrolPump(karnalGroup, -58, -912, 'IndianOil · KARNAL', '#ea580c');
  buildCityShop(karnalGroup, -62, -832, 18, 12, 'KARNAL HAVELI DHABA', 0x854d0e, '#92400e', false);
  interactionSystem?.addSpot?.({
    x: -62,
    z: -822,
    r: 4.5,
    label: '[E] Order Dhaba Meal (Karnal)',
    fn: () => callbacks?.openFood?.(),
  });

  // Kunjpura Commercial Market (z = -942 facing -960 Market Rd, and z = -982 facing South)
  const karnalShops = [
    [-86, -938, 'KARNAL KIRANA · किराना स्टोर', 0x0f766e],
    [-40, -938, 'SHARMA SWEETS & HALWAI', 0xb45309],
    [-16, -938, 'सब्जी मंडी · FRESH VEG & FRUIT', 0x16a34a],
    [34, -938, 'BASMATI MART KARNAL', 0x15803d],
    [60, -938, 'गुप्ता सैलून · BARBER SHOP', 0x0369a1],
    [84, -938, 'CITY PHARMA & MEDICAL', 0xdc2626],
    [-84, -990, 'चाय व चाट कॉर्नर · TEA STALL', 0xd97706],
    [-42, -990, 'LIBERTY SHOE EMPORIUM', 0x1d4ed8],
    [34, -990, 'RICE BOWL ELECTRONICS', 0x4338ca],
    [76, -990, 'KARNAL MOBILE & REPAIR', 0x334155],
  ];
  karnalShops.forEach(([sx, sz, sName, sCol]) => {
    buildCityShop(karnalGroup, sx, sz, 15, 11, sName, sCol, '#065f46', sz > -960);
  });
  buildBusStopShelter(karnalGroup, 14, -1031, 0, 'KARNAL CHOWK BUS STOP · हरियाणा रोडवेज');
  buildBusStopShelter(karnalGroup, 134, -870, Math.PI, 'KARNAL SEC-12 BUS STOP · करनाल');

  // Karnal Residential Houses (Small, Middle-Class 2-3 Floor, Modern Kothis, Rural Outskirts)
  const kPalette = [0xf5efe2, 0xe9d8bc, 0xdce6e0, 0xead5c8];
  [
    [-64, -1175, 12, 10, 10.6, 'kothi'],
    [-34, -1175, 11, 10, 7.8, 'middle'],
    [48, -1175, 12, 10, 10.8, 'kothi'],
    [84, -1175, 10, 9, 5.2, 'small'],
    [-64, -1222, 11, 9, 5.2, 'small'],
    [-32, -1222, 12, 10, 8.0, 'middle'],
    [48, -1222, 11, 9, 7.6, 'middle'],
    [84, -1222, 12, 10, 10.4, 'kothi'],
    [244, -1175, 12, 10, 8.2, 'middle'],
    [244, -1085, 13, 10, 10.5, 'kothi'],
    [244, -1000, 11, 10, 7.8, 'middle'],
    [244, -912, 10, 9, 5.2, 'small'],
    [244, -818, 11, 9, 4.4, 'village'],
    [-96, -818, 10, 9, 5.2, 'small'],
    [-62, -792, 10, 9, 4.2, 'village'],
    [42, -820, 11, 10, 8.0, 'middle'],
    [82, -820, 10, 9, 5.4, 'small'],
    [150, -818, 12, 10, 10.2, 'kothi'],
  ].forEach(([hx, hz, hw, hd, hh, st], i) => buildCityHouse(karnalGroup, hx, hz, hw, hd, hh, i, st, kPalette));

  const karnalLamps = [];
  for (let lx = -100; lx <= 260; lx += 45) {
    karnalLamps.push([lx, -952], [lx, -1032], [lx, -1137]);
  }
  const kParkTrees = [
    [-228, -975, 1.0],
    [-228, -1025, 1.1],
    [-182, -975, 0.95],
    [-182, -1025, 1.0],
    [160, -835, 1.1],
    [205, -835, 1.0],
    [-95, -885, 1.0],
    [-65, -885, 0.95],
    [35, -885, 1.05],
    [85, -885, 0.95],
    [155, -1075, 1.0],
    [215, -1075, 1.1],
    [155, -1178, 0.95],
    [215, -1178, 1.0],
    [18, -1175, 1.05],
  ];
  populateCityUtilities(karnalGroup, karnalLamps, [-85, -35, 35, 85, 155, 225, 275], -872, kParkTrees);

  // =========================================================
  // 3. BUILD SONIPAT CITY (z = +800 .. +1230, Industrial & University Hub)
  // =========================================================
  addRoadTo(sonipatGroup, 10, 217, -195, 1043.5); // West Industrial Ave (z=935..1152)
  addRoadTo(sonipatGroup, 10, 317, -80, 993.5); // Atlas Chowk & Station Link (-80, 1104 Fatak)
  addRoadTo(sonipatGroup, 10, 211, 100, 940.5); // Civil Lines Rd
  addRoadTo(sonipatGroup, 10, 211, 210, 940.5); // Sector 14 Institutional Rd
  addRoadTo(sonipatGroup, 385, 10, 107.5, 840); // Murthal Ring Road (-85..+300)
  addRoadTo(sonipatGroup, 500, 10, 50, 940); // Atlas Commercial Street (-200..+300)
  addRoadTo(sonipatGroup, 385, 10, 107.5, 1040); // Subhash Chowk Central Ave
  addRoadTo(sonipatGroup, 500, 10, 50, 1145); // Sonipat Station & Bus Stand Blvd

  // Murthal NH-44 Paratha Dhaba Hub (56, 810)
  addBoxTo(sonipatGroup, 26, 5.5, 16, makeMat(0x9a3412), 56, 2.75, 810, true);
  addBoxTo(sonipatGroup, 28, 0.5, 18, makeMat(0xd97706), 56, 5.75, 810, false);
  addSignTo(sonipatGroup, 'MURTHAL NH-44 DHABA HUB · मुरथल पराठा', 56, 801.5, Math.PI, '#7c2d12', '#fef08a', 4.8, 13, 1.5);
  interactionSystem?.addSpot?.({
    x: 56,
    z: 799,
    r: 5,
    label: '[E] Eat at Murthal Dhaba',
    fn: () => callbacks?.openFood?.(),
  });

  // Sonipat Bus Stand (-118, 1176) on Station Blvd -200..300 (clear of West Rail -148 & Atlas -80)
  buildCityBusStand(sonipatGroup, -118, 1176, 'SONIPAT BUS STAND · सोनीपत बस अड्डा', '#9a3412', 'PANIPAT · DELHI', 34);

  // Sonipat Civil Hospital (155, 988) & Atlas College Campus (155, 892)
  addBoxTo(sonipatGroup, 28, 8.2, 22, makeMat(0xf8fafc), 155, 4.1, 988, true);
  addBoxTo(sonipatGroup, 29, 0.6, 23, makeMat(0xdc2626), 155, 8.4, 988, false);
  addSignTo(sonipatGroup, 'SONIPAT CIVIL HOSPITAL · अस्पताल', 155, 999.5, 0, '#991b1b', '#ffffff', 6.4, 13, 1.6);
  interactionSystem?.addSpot?.({
    x: 155,
    z: 1004,
    r: 5,
    label: '[E] Hospital Treatment (Sonipat)',
    fn: () => callbacks?.openHospital?.() || callbacks?.toast?.('Sonipat Civil Hospital care applied'),
  });

  addBoxTo(sonipatGroup, 30, 7.6, 20, makeMat(0xd9b38c), 155, 3.8, 892, true);
  addSignTo(sonipatGroup, 'HINDU COLLEGE · SONIPAT', 155, 902.5, 0, '#1e3a8a', '#ffffff', 5.8, 11, 1.4);

  // PDFC Bank Sonipat & Working ATM (-105, 992)
  addBoxTo(sonipatGroup, 16, 5.2, 15, makeMat(0xe2e8f0), -108, 2.6, 992, true);
  addBoxTo(sonipatGroup, 16.6, 0.5, 15.6, makeMat(0x1d4ed8), -108, 5.4, -0 + 992, false);
  addSignTo(sonipatGroup, 'PDFC BANK · SONIPAT ATM', -108, 984.2, Math.PI, '#1e3a8a', '#ffffff', 4.4, 9, 1.2);
  interactionSystem?.addSpot?.({
    x: -108,
    z: 981,
    r: 4,
    label: '[E] Use Sonipat Bank ATM',
    fn: () => callbacks?.openAtm?.(),
  });

  // Bharat Petroleum Pump Sonipat (56, 885)
  buildPetrolPump(sonipatGroup, 56, 885, 'BHARAT PETROLEUM · SONIPAT', '#ca8a04');

  // Atlas Road Commercial Market (z = 922 facing +940, and z = 964)
  const sonipatShops = [
    [-40, 918, 'ATLAS CYCLE & SPORTS', 0x9a3412],
    [45, 918, 'SONIPAT SWEET CORNER', 0xb45309],
    [130, 918, 'ताज़ा सब्जी · FRESH VEG MARKET', 0x16a34a],
    [-40, 964, 'GUPTA TEXTILES & SAREES', 0x7e22ce],
    [45, 964, 'HARYANA MEDICAL STORE', 0xdc2626],
    [130, 964, 'मुरथल चाय & पराठा · TEA STALL', 0xd97706],
    [155, 956, 'DELHI ELECTRONICS HUB', 0x1d4ed8],
    [182, 918, 'KUMAR BARBER · सैलून', 0x0f766e],
    [-232, 985, 'ATLAS AUTO SPARES', 0x334155],
  ];
  sonipatShops.forEach(([sx, sz, sName, sCol]) => {
    buildCityShop(sonipatGroup, sx, sz, 15, 11, sName, sCol, '#7c2d12', sz > 940);
  });
  buildBusStopShelter(sonipatGroup, -92, 1028, 0, 'SUBHASH CHOWK BUS STOP · सोनीपत', '#9a3412');
  buildBusStopShelter(sonipatGroup, 14, 852, Math.PI, 'MURTHAL NH-44 BUS STOP · मुरथल', '#15803d');

  // Sonipat Residential Houses (distinct brick, mustard, slate-cream Haryana styles)
  const sPalette = [0xf2e4d8, 0xe8cfb6, 0xdfe4ea, 0xe3b89a];
  [
    [-62, 1090, 10, 9, 5.2, 'small'],
    [-32, 1090, 11, 10, 7.8, 'middle'],
    [48, 1090, 12, 10, 10.6, 'kothi'],
    [145, 1090, 11, 9, 7.8, 'middle'],
    [82, 1178, 12, 10, 10.6, 'kothi'],
    [142, 1178, 11, 10, 8.0, 'middle'],
    [185, 1178, 11, 9, 5.4, 'small'],
    [252, 1178, 12, 10, 10.8, 'kothi'],
    [252, 1085, 11, 10, 8.0, 'middle'],
    [252, 990, 12, 10, 10.4, 'kothi'],
    [252, 892, 10, 9, 5.4, 'small'],
    [252, 818, 11, 9, 4.5, 'village'],
    [-38, 1005, 10, 9, 5.2, 'small'],
    [48, 1005, 12, 10, 8.0, 'middle'],
    [-234, 912, 10, 9, 4.3, 'village'],
    [-234, 1055, 11, 9, 5.3, 'small'],
    [-234, 1175, 10, 9, 4.3, 'village'],
    [160, 805, 11, 9, 4.4, 'village'],
  ].forEach(([hx, hz, hw, hd, hh, st], i) => buildCityHouse(sonipatGroup, hx, hz, hw, hd, hh, i + 2, st, sPalette));

  const sonipatLamps = [];
  for (let lx = -65; lx <= 265; lx += 45) {
    sonipatLamps.push([lx, 932], [lx, 1032], [lx, 1137]);
  }
  const sParkTrees = [
    [-255, 865, 1.0],
    [-255, 920, 1.1],
    [195, 800, 1.05],
    [240, 800, 0.95],
    [190, 1195, 1.1],
    [235, 1195, 1.0],
    [-55, 865, 0.95],
    [-25, 865, 1.0],
    [35, 865, 1.05],
    [130, 865, 1.0],
    [182, 1065, 1.05],
    [230, 1065, 0.95],
    [-55, 1195, 1.0],
    [25, 1195, 1.05],
  ];
  populateCityUtilities(sonipatGroup, sonipatLamps, [-55, 25, 130, 185, 240, 275], 1052, sParkTrees);

  // Countryside Haryana Verge Greenery flanking Panipat<->Karnal & Panipat<->Sonipat Highways (safely clear of road/rail shoulders)
  const hwyTrees = [
    [-205, -540, 1.1],
    [-205, -620, 1.0],
    [-205, -730, 1.15],
    [18, -510, 1.0],
    [18, -625, 1.1],
    [18, -735, 1.0],
    [321, -485, 1.0],
    [321, -645, 1.05],
    [321, 275, 1.0],
    [321, 640, 1.05],
    [-198, 540, 1.05],
    [-198, 660, 1.1],
    [-198, 760, 1.0],
    [45, 535, 1.0],
    [45, 650, 1.15],
    [45, 745, 1.05],
  ];
  populateCityUtilities(highwayGroup, [], [], 0, hwyTrees);

  // =========================================================
  // 4. KARNAL–SONIPAT FLYOVER SURROUNDING TOWNSHIPS (NORTH & SOUTH ENCLAVES)
  // =========================================================
  // 4A. North Flyover Corridor — Gharaunda Highway Enclave (z = -730 .. -300)
  // Highway Dhaba & Tea Hub
  addBoxTo(highwayGroup, 22, 5.0, 14, makeMat(0x9a3412), 368, 2.5, -556, true);
  addBoxTo(highwayGroup, 24, 0.45, 16, makeMat(0xd97706), 368, 5.2, -556, false);
  addSignTo(highwayGroup, 'PAHALWAN NH-44 DHABA · चाय & खाना', 368, -563.6, Math.PI, '#7c2d12', '#fef08a', 4.6, 11, 1.3);
  interactionSystem?.addSpot?.({
    x: 368,
    z: -566,
    r: 4.5,
    label: '[E] Eat at Pahalwan NH-44 Dhaba',
    fn: () => callbacks?.openFood?.(),
  });

  // Petrol Pump + Fast EV Charging Plaza (North Flyover Corridor)
  buildPetrolPump(highwayGroup, 368, -468, 'INDIANOIL & EV CHARGE · GHARAUDA', '#0b6b3a');
  addBoxTo(highwayGroup, 0.8, 1.8, 0.7, makeMat(0x16a34a), 380, 0.9, -468, true, 'detail');
  addBoxTo(highwayGroup, 0.8, 1.8, 0.7, makeMat(0x16a34a), 383, 0.9, -468, true, 'detail');
  addSignTo(highwayGroup, 'FAST EV CHARGER', 381.5, -464, 0, '#14532d', '#4ade80', 2.9, 4.2, 0.75);

  // Gharaunda Flyover Bus Stop (facing x=332 Service Ave -> active Bus Duty pickup stop)
  buildBusStopShelter(highwayGroup, 340, -534, 0, 'GHARAUNDA FLYOVER BUS STOP · हरियाणा रोडवेज', '#15803d');

  // Commercial Market Strip (x = 352..446 along z = -602 & z = -418, clear of roads)
  [
    [354, -602, 'HARYANA TRACTOR & AUTO', 0x1d4ed8, true],
    [396, -602, 'GHARAUNDA KIRANA & DAIRY', 0x0f766e, true],
    [438, -602, 'ROYAL SWEETS & BAKERY', 0xb45309, true],
    [398, -418, 'SHARMA MEDICAL STORE', 0xdc2626, false],
    [438, -418, 'HIGHWAY TYRES & SPARES', 0x334155, false],
  ].forEach(([sx, sz, sName, sCol, facingN]) => {
    buildCityShop(highwayGroup, sx, sz, 15, 11, sName, sCol, '#0f766e', facingN);
  });

  // Landscaped Pocket Park in Gharaunda Enclave (412, -508)
  addBoxTo(highwayGroup, 36, 0.12, 32, makeMat(0x2e6f38), 412, 0.06, -508, false);
  addBoxTo(highwayGroup, 4, 0.45, 0.8, woodMat, 405, 0.25, -508, false, 'detail');
  addBoxTo(highwayGroup, 4, 0.45, 0.8, woodMat, 419, 0.25, -508, false, 'detail');

  // =========================================================
  // 4C. DISTRICT COURT PANIPAT & GOVERNMENT ADMINISTRATIVE COMPLEX (x = 188..278, z = -730..-588)
  // =========================================================
  const courtCream = makeMat(0xf3ece0);
  const courtSand = makeMat(0xb96c4a);
  const courtNavy = makeMat(0x1e3a5f);
  const courtWallMat = makeMat(0xe5ddd0);

  // Complex courtyard pavement & public parking apron (East gate parking x=246..272)
  addBoxTo(highwayGroup, 88, 0.06, 140, makeMat(0x475569), 233, 0.03, -660, false);
  addBoxTo(highwayGroup, 26, 0.08, 22, makeMat(0x282c34), 258, 0.04, -612, false);
  for (let px = 249; px <= 267; px += 4.5) {
    addBoxTo(highwayGroup, 0.16, 0.09, 5.2, makeMat(0xf8fafc), px, 0.045, -612, false, 'detail');
  }

  // Perimeter Boundary Walls + Main Entrance Gate & Security Cabin (South Front z = -591)
  addBoxTo(highwayGroup, 88, 1.9, 0.45, courtWallMat, 233, 0.95, -729, true);
  addBoxTo(highwayGroup, 0.45, 1.9, 138, courtWallMat, 190, 0.95, -660, true);
  addBoxTo(highwayGroup, 0.45, 1.9, 138, courtWallMat, 276, 0.95, -660, true);
  addBoxTo(highwayGroup, 34, 1.9, 0.45, courtWallMat, 207, 0.95, -591, true);
  addBoxTo(highwayGroup, 34, 1.9, 0.45, courtWallMat, 259, 0.95, -591, true);
  addBoxTo(highwayGroup, 1.1, 4.6, 1.1, courtSand, 224.5, 2.3, -591, true);
  addBoxTo(highwayGroup, 1.1, 4.6, 1.1, courtSand, 241.5, 2.3, -591, true);
  addBoxTo(highwayGroup, 18.2, 0.9, 1.0, courtSand, 233, 4.5, -591, false);
  addSignTo(highwayGroup, 'DISTRICT COURT & GOVT COMPLEX', 233, -590.3, 0, '#7c2d12', '#fef08a', 4.5, 15, 1.2);
  // Security Guard Cabin at Gate
  addBoxTo(highwayGroup, 4.2, 2.8, 3.6, courtCream, 220, 1.4, -595.5, true, 'detail');
  addSignTo(highwayGroup, 'SECURITY', 220, -593.6, 0, '#1e3a8a', '#fff', 2.4, 3.2, 0.55);
  npcManager?.spawnRolePerson?.('police', 223, 0, -593, 0);

  // 1) DISTRICT COURT Complex (x = 250, z = -686) — Heritage judicial portico, pilasters & pediment
  addBoxTo(highwayGroup, 34, 11.2, 22, courtCream, 250, 5.6, -686, true);
  addBoxTo(highwayGroup, 35.6, 0.9, 23.6, courtSand, 250, 11.6, -686, false);
  addBoxTo(highwayGroup, 20, 2.6, 12, courtSand, 250, 13.3, -686, false);
  addBoxTo(highwayGroup, 16, 0.6, 7.5, courtSand, 250, 5.8, -672, false); // Front portico canopy
  [-14, -10, 10, 14].forEach((px) => {
    addBoxTo(highwayGroup, 0.65, 11.0, 0.5, courtSand, 250 + px, 5.5, -674.8, false, 'detail');
  });
  [-6, -2, 2, 6].forEach((ox) => {
    addBoxTo(highwayGroup, 0.85, 5.6, 0.85, courtCream, 250 + ox, 2.8, -670, true, 'detail');
  });
  // Monumental front court staircase steps & glass entrance double doors
  addBoxTo(highwayGroup, 12, 0.28, 3.2, courtSand, 250, 0.14, -670.5, false, 'detail');
  addBoxTo(highwayGroup, 4.2, 3.2, 0.16, woodMat, 250, 1.85, -674.9, false, 'detail');
  addBoxTo(highwayGroup, 30, 1.5, 0.15, windowMat, 250, 4.2, -674.9, false, 'detail');
  addBoxTo(highwayGroup, 30, 1.5, 0.15, windowMat, 250, 8.2, -674.9, false, 'detail');
  addSignTo(highwayGroup, 'DISTRICT COURT · जिला न्यायालय पानीपत', 250, -668.1, 0, '#7c2d12', '#ffffff', 6.4, 15, 1.5);
  interactionSystem?.addSpot?.({
    x: 250,
    z: -666,
    r: 4.5,
    label: '[E] District Court Reception',
    fn: () => callbacks?.toast?.('District Court Complex: Hearing Timings 09:30 – 16:30'),
  });

  // 2) GOVERNMENT OFFICE / Administrative Bhawan (x = 207, z = -686)
  addBoxTo(highwayGroup, 28, 9.6, 22, makeMat(0xeae4d6), 207, 4.8, -686, true);
  addBoxTo(highwayGroup, 29.2, 0.8, 23.2, courtNavy, 207, 10.0, -686, false);
  addBoxTo(highwayGroup, 12, 0.5, 5.5, courtNavy, 207, 4.6, -672.5, false);
  addBoxTo(highwayGroup, 24, 1.3, 0.15, windowMat, 207, 3.6, -674.9, false, 'detail');
  addBoxTo(highwayGroup, 24, 1.3, 0.15, windowMat, 207, 7.2, -674.9, false, 'detail');
  addSignTo(highwayGroup, 'GOVERNMENT OFFICE · प्रशासनिक भवन', 207, -669.6, 0, '#1e3a8a', '#ffffff', 5.2, 13.5, 1.4);

  // 3) PUBLIC SERVICE CENTRE (x = 207, z = -640) & Public Waiting Area
  addBoxTo(highwayGroup, 22, 5.2, 14, makeMat(0xf8fafc), 207, 2.6, -640, true);
  addBoxTo(highwayGroup, 23.2, 0.6, 15.2, makeMat(0x0f766e), 207, 5.5, -640, false);
  addSignTo(highwayGroup, 'PUBLIC SERVICE CENTRE · जन सेवा केंद्र', 207, -632.8, 0, '#0f766e', '#ffffff', 4.4, 13, 1.25);
  interactionSystem?.addSpot?.({
    x: 207,
    z: -630,
    r: 4.5,
    label: '[E] Public Service Centre',
    fn: () => callbacks?.toast?.('Public Service Centre: Certificates & E-Services Open'),
  });

  // Public Waiting Shed & Benches (x = 207, z = -612)
  addBoxTo(highwayGroup, 12, 0.25, 4.5, courtNavy, 207, 3.2, -612, false, 'detail');
  addBoxTo(highwayGroup, 4.0, 0.45, 0.8, woodMat, 204, 0.25, -612, false, 'detail');
  addBoxTo(highwayGroup, 4.0, 0.45, 0.8, woodMat, 210, 0.25, -612, false, 'detail');
  callbacks?.addSeat?.(204, -612, 0, 0.5, '[E] Sit in Court Waiting Area');
  callbacks?.addSeat?.(210, -612, 0, 0.5, '[E] Sit in Court Waiting Area');

  // 4) POLICE ADMINISTRATIVE OFFICE (x = 256, z = -642)
  addBoxTo(highwayGroup, 18, 5.8, 12, makeMat(0xe5ddd0), 256, 2.9, -642, true);
  addBoxTo(highwayGroup, 19, 0.65, 13, makeMat(0x8b1e24), 256, 6.1, -642, false);
  addSignTo(highwayGroup, 'POLICE ADMIN OFFICE · पुलिस प्रशासन', 256, -635.8, 0, '#1e3a8a', '#fde047', 4.5, 11.5, 1.15);

  // Shops & Tea Stall facing Court Complex South Gate across z=-580 Blvd
  buildCityShop(highwayGroup, 214, -562, 14, 10, 'COURT TEA & SAMOSA STALL · चाय', 0xd97706, '#9a3412', true);
  buildCityShop(highwayGroup, 250, -562, 15, 10, 'ADVOCATE & NOTARY CHAMBERS', 0x334155, '#1e3a8a', true);
  interactionSystem?.addSpot?.({
    x: 214,
    z: -568,
    r: 4,
    label: '[E] Tea & Snacks Stall',
    fn: () => callbacks?.openFood?.(),
  });
  npcManager?.spawnRolePerson?.('office', 233, 0, -650, 0);
  npcManager?.spawnRolePerson?.('office', 208, 0, -626, 0.4);

  // Gharaunda Residential Colonies (West & East of x=295 Flyover)
  [
    [220, -495, 11, 10, 8.0, 'middle'],
    [254, -495, 12, 10, 10.6, 'kothi'],
    [220, -370, 10, 9, 5.2, 'small'],
    [254, -370, 11, 9, 7.8, 'middle'],
    [364, -692, 11, 10, 8.2, 'middle'],
    [402, -692, 12, 10, 10.5, 'kothi'],
    [438, -692, 10, 9, 5.4, 'small'],
    [364, -346, 12, 10, 10.4, 'kothi'],
    [402, -346, 11, 9, 7.8, 'middle'],
    [438, -346, 10, 9, 5.2, 'small'],
    [402, -646, 11, 9, 7.6, 'middle'],
    [438, -646, 10, 9, 5.2, 'small'],
  ].forEach(([hx, hz, hw, hd, hh, st], i) => buildCityHouse(highwayGroup, hx, hz, hw, hd, hh, i, st, kPalette));

  // 4B. South Flyover Corridor — Samalkha Township & Services (z = +240 .. +700)
  // Apna Haryana Dhaba & Chai Point
  addBoxTo(highwayGroup, 22, 5.0, 14, makeMat(0x9a3412), 372, 2.5, 490, true);
  addBoxTo(highwayGroup, 24, 0.45, 16, makeMat(0xd97706), 372, 5.2, 490, false);
  addSignTo(highwayGroup, 'APNA HARYANA DHABA · चाय & परांठा', 372, 482.4, Math.PI, '#7c2d12', '#fef08a', 4.6, 11.5, 1.3);
  interactionSystem?.addSpot?.({
    x: 372,
    z: 480,
    r: 4.5,
    label: '[E] Eat at Apna Haryana Dhaba',
    fn: () => callbacks?.openFood?.(),
  });

  // Bharat Petroleum + EV Supercharging Hub (South Flyover Corridor)
  buildPetrolPump(highwayGroup, 372, 392, 'BHARAT FUEL & EV HUB · SAMALKHA', '#ca8a04');
  addBoxTo(highwayGroup, 0.8, 1.8, 0.7, makeMat(0x16a34a), 384, 0.9, 392, true, 'detail');
  addBoxTo(highwayGroup, 0.8, 1.8, 0.7, makeMat(0x16a34a), 387, 0.9, 392, true, 'detail');
  addSignTo(highwayGroup, 'EV FAST CHARGE', 385.5, 396, 0, '#14532d', '#4ade80', 2.9, 4.2, 0.75);

  // Samalkha Flyover Bus Stop (facing x=332 Service Ave -> active Bus Duty pickup stop)
  buildBusStopShelter(highwayGroup, 340, 514, 0, 'SAMALKHA FLYOVER BUS STOP · हरियाणा रोडवेज', '#15803d');

  // Commercial Shops & Showrooms along Samalkha Service & Market Streets
  [
    [354, 438, 'SAMALKHA AUTO SHOWROOM', 0x1d4ed8, false],
    [408, 438, 'HARYANA HANDLOOM EMPORIUM', 0x7e22ce, false],
    [438, 438, 'LAXMI MEDICAL & KIRANA', 0xdc2626, false],
    [354, 566, 'BIKANER SWEETS & LASSI', 0xb45309, true],
    [398, 566, 'FLYOVER TEA STALL · चाय', 0xd97706, true],
    [438, 566, 'SAMALKHA SABZI & FRUIT SHOP', 0x16a34a, true],
  ].forEach(([sx, sz, sName, sCol, facingN]) => {
    buildCityShop(highwayGroup, sx, sz, 15, 11, sName, sCol, '#9a3412', facingN);
  });

  // Landscaped Park in Samalkha Enclave (422, 395)
  addBoxTo(highwayGroup, 30, 0.12, 26, makeMat(0x2e6f38), 422, 0.06, 395, false);
  addBoxTo(highwayGroup, 4, 0.45, 0.8, woodMat, 422, 0.25, 395, false, 'detail');

  // Samalkha Residential Enclaves (East & West of x=295 Flyover, clear of Airport z=220..308 & Sewah Bus Stand)
  [
    [364, 265, 11, 10, 8.0, 'middle'],
    [402, 265, 12, 10, 10.6, 'kothi'],
    [438, 265, 10, 9, 5.2, 'small'],
    [364, 312, 10, 9, 5.4, 'small'],
    [402, 312, 11, 9, 7.8, 'middle'],
    [438, 312, 12, 10, 10.4, 'kothi'],
    [235, 395, 11, 10, 7.8, 'middle'],
    [260, 520, 10, 9, 5.2, 'small'],
    [364, 650, 12, 10, 10.6, 'kothi'],
    [402, 650, 11, 10, 8.0, 'middle'],
    [438, 650, 10, 9, 4.4, 'village'],
    [245, 650, 11, 9, 5.4, 'small'],
  ].forEach(([hx, hz, hw, hd, hh, st], i) => buildCityHouse(highwayGroup, hx, hz, hw, hd, hh, i + 1, st, sPalette));

  // Streetlights & Instanced Park Trees across both Flyover Enclaves
  const flyCorridorLamps = [];
  for (let lz = -715; lz <= -305; lz += 48) {
    flyCorridorLamps.push([282, lz], [324, lz], [454, lz]);
  }
  for (let lz = 215; lz <= 695; lz += 48) {
    flyCorridorLamps.push([324, lz], [454, lz]);
  }
  const flyCorridorTrees = [
    [196, -620, 1.05],
    [196, -660, 1.0],
    [270, -656, 1.05],
    [233, -714, 1.1],
    [400, -502, 1.05],
    [424, -514, 0.95],
    [388, -516, 1.0],
    [348, -662, 1.05],
    [348, -382, 0.95],
    [412, 388, 1.05],
    [430, 402, 0.95],
    [348, 290, 1.0],
    [348, 622, 1.05],
    [230, 622, 0.95],
    [230, -540, 1.0],
    [230, -405, 0.95],
  ];
  populateCityUtilities(highwayGroup, flyCorridorLamps, [345, 385, 425, 455], -530, flyCorridorTrees);

  return {
    karnalGroup,
    sonipatGroup,
    highwayGroup,
    updateVisibility(camZ) {
      karnalGroup.visible = camZ < -390;
      sonipatGroup.visible = camZ > 390;
    },
  };
}
