import * as THREE from 'three';
import { GRID_RANGE, GRID_STEP, LAKE_CENTER, MANDI_CENTER, RAIL_LOOP, RAILWAY_STATIONS } from '@/constants/gameConstants';
import { LANDMARKS, ORB_SPOTS, ROOM_LOCATIONS, riverCenterX, riverHalfWidth } from '@/constants/worldLocations';
import { PANIPAT_FLYOVERS } from '@/game/systems/CollisionSystem';
import { createSeededRandom } from '@/utils/math';
import { createPBRTextures, createSignTexture } from '@/utils/proceduralTextures';
import { isBlockedRegionalVegetation, REGIONAL_ROAD_SEGMENTS } from '@/game/world/buildings/RegionalCitiesBuilder';

const MAT_CACHE = new Map();
const makeMat = (c, opts = {}) => {
  const hasDynamicProps = opts.map || opts.roughnessMap || opts.emissive !== undefined || opts.transparent;
  if (!hasDynamicProps) {
    const key = `${c}|${opts.roughness ?? 0.85}|${opts.metalness ?? 0}|${opts.bumpMap ? `b${opts.bumpScale ?? 0}` : ''}`;
    if (MAT_CACHE.has(key)) return MAT_CACHE.get(key);
    const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
    MAT_CACHE.set(key, mat);
    return mat;
  }
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...opts });
};

const UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const ROOF_TANK_GEO = new THREE.CylinderGeometry(0.65, 0.65, 1.35, 8);
const KOTHI_PILLAR_GEO = new THREE.CylinderGeometry(0.18, 0.2, 3.4, 7);
const VILLAGE_POST_GEO = new THREE.CylinderGeometry(0.14, 0.16, 2.9, 6);
const MATKA_GEO = new THREE.SphereGeometry(0.32, 8, 6);

const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true, tier = null) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  if (tier) o.userData.lodTier = tier;
  return o;
};

// Canonical Panipat driveable road centerlines + half-widths (prevents trees/vegetation on asphalt & intersections)
export const PANIPAT_ROAD_SEGMENTS = [
  ...GRID_RANGE.flatMap((i) => {
    const p = i * GRID_STEP;
    return [
      { x0: p, z0: -137, x1: p, z1: 137, hw: 5 },
      { x0: -137, z0: p, x1: 137, z1: p, hw: 5 },
    ];
  }),
  // Civic Spine, Airport & River Bridges
  { x0: 190, z0: -172, x1: 190, z1: 137, hw: 5 },
  { x0: 127, z0: -88, x1: 249, z1: -88, hw: 5 },
  { x0: 127, z0: -44, x1: 249, z1: -44, hw: 5 },
  { x0: 127, z0: 0, x1: 249, z1: 0, hw: 5 },
  { x0: 127, z0: 132, x1: 249, z1: 132, hw: 5 },
  { x0: 190, z0: -12, x1: 208, z1: -12, hw: 4 },
  { x0: 0, z0: 128, x1: 0, z1: 254, hw: 5 },
  { x0: 0, z0: 250, x1: 208, z1: 250, hw: 5 },
  { x0: -432, z0: 44, x1: -132, z1: 44, hw: 6 },
  { x0: -334, z0: 132, x1: -132, z1: 132, hw: 6 },
  // Station access & North/East/West perimeter loops
  { x0: -137, z0: -172, x1: 249, z1: -172, hw: 5 },
  { x0: 44, z0: -280, x1: 44, z1: -167, hw: 5 },
  { x0: 132, z0: -280, x1: 132, z1: -127, hw: 5.5 },
  { x0: -4, z0: -238, x1: 48, z1: -238, hw: 5 },
  { x0: 0, z0: -275, x1: 0, z1: -217, hw: 5 },
  { x0: 234, z0: 0, x1: 300, z1: 0, hw: 5 },
  { x0: 295, z0: -280, x1: 295, z1: 180, hw: 5 },
  { x0: 280, z0: -66, x1: 296, z1: -66, hw: 5 },
  { x0: -191, z0: 0, x1: -129, z1: 0, hw: 5 },
  { x0: -188, z0: -75, x1: -188, z1: 49, hw: 5 },
  { x0: -189, z0: -70, x1: -173, z1: -70, hw: 5 },
  // Bypasses, South Ring & Sewah Highway
  { x0: 244, z0: -173, x1: 244, z1: 245, hw: 5 },
  { x0: 200, z0: 240, x1: 248, z1: 240, hw: 5 },
  { x0: 205, z0: 236, x1: 205, z1: 465, hw: 5 },
  { x0: -195, z0: 128, x1: -195, z1: 354, hw: 5 },
  { x0: -200, z0: 350, x1: 210, z1: 350, hw: 5 },
  { x0: 0, z0: 345, x1: 0, z1: 465, hw: 6 },
  { x0: -53, z0: 460, x1: 365, z1: 460, hw: 7.5 },
  // Barsat Road & East Panipat Arterials
  { x0: 295, z0: 0, x1: 537, z1: 0, hw: 11.5 }, // road + 3m footpaths each side
  { x0: 360, z0: -170, x1: 360, z1: 465, hw: 5 },
  { x0: 440, z0: -170, x1: 440, z1: 180, hw: 5 },
  { x0: 462, z0: -280, x1: 462, z1: -165, hw: 5 },
  { x0: 395, z0: -182, x1: 395, z1: -164, hw: 7 },
  { x0: 515, z0: -170, x1: 515, z1: 180, hw: 5 },
  { x0: 514, z0: -78, x1: 546, z1: -78, hw: 5 },
  { x0: 514, z0: 78, x1: 546, z1: 78, hw: 5 },
  { x0: 292, z0: -90, x1: 518, z1: -90, hw: 5 },
  { x0: 292, z0: -165, x1: 518, z1: -165, hw: 5 },
  { x0: 292, z0: 90, x1: 518, z1: 90, hw: 5 },
  { x0: 292, z0: 175, x1: 518, z1: 175, hw: 5 },
  { x0: -425, z0: -275, x1: 467, z1: -275, hw: 5.5 },
  // North & West Plains Rural Loop (extended north for Karnal Road Toll Plaza & NW closed loop)
  { x0: -120, z0: -446, x1: -120, z1: -128, hw: 6 },
  { x0: -425, z0: -440, x1: -120, z1: -440, hw: 5 },
  { x0: -425, z0: -446, x1: -425, z1: 49, hw: 5 },
  { x0: -330, z0: 39, x1: -330, z1: 137, hw: 4.5 },
];

export function isPointOnPanipatRoad(x, z, clearance = 4.5) {
  for (let i = 0; i < PANIPAT_ROAD_SEGMENTS.length; i++) {
    const s = PANIPAT_ROAD_SEGMENTS[i];
    const minX = Math.min(s.x0, s.x1) - s.hw - clearance;
    const maxX = Math.max(s.x0, s.x1) + s.hw + clearance;
    const minZ = Math.min(s.z0, s.z1) - s.hw - clearance;
    const maxZ = Math.max(s.z0, s.z1) + s.hw + clearance;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return true;
  }
  for (let i = 0; i < REGIONAL_ROAD_SEGMENTS.length; i++) {
    const s = REGIONAL_ROAD_SEGMENTS[i];
    const minX = Math.min(s.x0, s.x1) - s.hw - clearance;
    const maxX = Math.max(s.x0, s.x1) + s.hw + clearance;
    const minZ = Math.min(s.z0, s.z1) - s.hw - clearance;
    const maxZ = Math.max(s.z0, s.z1) + s.hw + clearance;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return true;
  }
  return false;
}

export function isBlockedForVegetation(x, z) {
  // 1. All Panipat driveable roads, footpaths & flyovers (strict zero-tree buffer)
  if (isPointOnPanipatRoad(x, z, 4.8)) return true;

  for (let i = 0; i < PANIPAT_FLYOVERS.length; i++) {
    const f = PANIPAT_FLYOVERS[i];
    const fx0 = f.axis === 'x' ? f.rampStart - 6 : f.crossCenter - f.halfWidth - 6;
    const fx1 = f.axis === 'x' ? f.rampEnd + 6 : f.crossCenter + f.halfWidth + 6;
    const fz0 = f.axis === 'z' ? f.rampStart - 6 : f.crossCenter - f.halfWidth - 6;
    const fz1 = f.axis === 'z' ? f.rampEnd + 6 : f.crossCenter + f.halfWidth + 6;
    if (x >= fx0 && x <= fx1 && z >= fz0 && z <= fz1) return true;
  }

  // Roundabouts & Central Plaza
  if (Math.hypot(x, z) < 26) return true;
  if (Math.hypot(x - 0, z - 205) < 19 || Math.hypot(x - 360, z) < 19 || Math.hypot(x - 360, z - 460) < 19) return true;

  // 2. Dual-track perimeter railway loop & all 4 stations
  const railPad = 24;
  if (Math.abs(x - RAIL_LOOP.westX) < railPad && z > RAIL_LOOP.northZ - 26 && z < RAIL_LOOP.southZ + 26) return true;
  if (Math.abs(x - RAIL_LOOP.eastX) < railPad && z > RAIL_LOOP.northZ - 26 && z < RAIL_LOOP.southZ + 26) return true;
  if (Math.abs(z - RAIL_LOOP.northZ) < railPad && x > RAIL_LOOP.westX - 26 && x < RAIL_LOOP.eastX + 26) return true;
  if (Math.abs(z - RAIL_LOOP.southZ) < railPad && x > RAIL_LOOP.westX - 26 && x < RAIL_LOOP.eastX + 26) return true;
  for (let i = 0; i < RAILWAY_STATIONS.length; i++) {
    const st = RAILWAY_STATIONS[i];
    if (Math.hypot(x - st.x, z - st.z) < 42 || Math.hypot(x - st.buildingPos.x, z - st.buildingPos.z) < 34) {
      return true;
    }
  }

  // 3. Lake, River, Bridges & Ghat
  if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < LAKE_CENTER.sandRadius + 9) return true;
  if (z > -110 && Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) + 12) return true;

  // 4. All Buildings, Parking Lots, Airport, Park, Showrooms, Mandi & Neighbourhoods
  for (let i = 0; i < ROOM_LOCATIONS.length; i++) {
    const r = ROOM_LOCATIONS[i];
    if (Math.abs(x - r.cx) < r.w / 2 + 12 && Math.abs(z - r.cz) < r.d / 2 + 12) return true;
  }
  if (Math.abs(x - MANDI_CENTER.x) < 30 && Math.abs(z - MANDI_CENTER.z) < 22) return true;
  if (Math.abs(x) < 176 && Math.abs(z) < 176) return true; // Dense inner city blocks (have yards)
  if (x > -145 && x < 225 && z > 215 && z < 320) return true; // Panipat Airport runway & apron
  if (x > 290 && x < 620 && Math.abs(z) < 118) return true; // Barsat Rd + Unity Mall + BYE MOTORS + SUPER BIKE
  if (x > 290 && x < 520 && z > -175 && z < 200) return true; // Model Town East & Industrial
  if (Math.abs(x - 395) < 66 && Math.abs(z - -225) < 56) return true; // Tau Devi Lal Park (has dedicated park trees)
  if (x > -10 && x < 310 && z < -232 && z > -340) return true; // Sector 11-12 North houses
  if (x > -65 && x < 385 && z > 350 && z < 540) return true; // Sewah Bus Stand, ANDHIERA MOTORS & NH-44 apron
  if (Math.abs(x - -120) < 22 && z < -280 && z > -452) return true; // Karnal Road Toll Plaza flared apron & NH-44 lane approaches
  if (Math.hypot(x - -320, z - -225) < 52) return true; // Babarpur village & Johad pond
  if (x > -235 && x < -145 && z > 152 && z < 238) return true; // Old Village & farms
  if (isBlockedRegionalVegetation(x, z)) return true; // Karnal, Sonipat & Regional Rail/Toll aprons
  return false;
}

export function buildEnvironment(scene, collisionSystem) {
  const rnd = createSeededRandom(7);
  const mmItems = [];
  const pbr = createPBRTextures();
  if (pbr.grassMap?.repeat) pbr.grassMap.repeat.set(95, 95);

  // Expanded Haryana Plains PBR Ground (3100x3100 covering Karnal, Panipat & Sonipat seamlessly)
  const ground = makeMesh(
    new THREE.PlaneGeometry(3100, 3100),
    new THREE.MeshStandardMaterial({ map: pbr.grassMap, roughness: 0.96, metalness: 0.02 }),
    0,
    0,
    0,
    false
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const box = (x, z, w, d, h, col) => {
    const b = makeMesh(
      UNIT_BOX_GEO,
      makeMat(col, { bumpMap: pbr.facadeBump, bumpScale: 0.04, roughness: 0.82 }),
      x,
      h / 2,
      z
    );
    b.scale.set(w, h, d);
    scene.add(b);
    collisionSystem.addBox(x, z, w, d, 60);
    mmItems.push([x, z, w, d, '#3b4252']);
    return b;
  };

  // PBR Asphalt Road Grid
  const roadMat = new THREE.MeshStandardMaterial({
    map: pbr.asphaltMap,
    roughnessMap: pbr.asphaltRoughness,
    roughness: 0.88,
    metalness: 0.06,
  });
  const lineMat = makeMat(0xe8d36a, { roughness: 0.6 });
  const footpathMat = makeMat(0x90959c, { roughness: 0.9 });

  for (const i of GRID_RANGE) {
    const p = i * GRID_STEP;
    // Grid runs cleanly between outer boulevards [-132..+132] with zero dead-end stubs into rail/lake
    const rx = makeMesh(new THREE.PlaneGeometry(10, 274), roadMat, p, 0.02, 0, false);
    rx.rotation.x = -Math.PI / 2;
    const rz = makeMesh(new THREE.PlaneGeometry(274, 10), roadMat, 0, 0.021, p, false);
    rz.rotation.x = -Math.PI / 2;
    const lx = makeMesh(new THREE.PlaneGeometry(0.28, 274), lineMat, p, 0.03, 0, false);
    lx.rotation.x = -Math.PI / 2;
    const lz = makeMesh(new THREE.PlaneGeometry(274, 0.28), lineMat, 0, 0.031, p, false);
    lz.rotation.x = -Math.PI / 2;
    scene.add(rx, rz, lx, lz);
  }

  const addRoad = (w, d, x, z, withCenterLine = true) => {
    const p = makeMesh(new THREE.PlaneGeometry(w, d), roadMat, x, 0.022, z, false);
    p.rotation.x = -Math.PI / 2;
    scene.add(p);
    if (withCenterLine) {
      const horiz = w > d;
      const cl = makeMesh(
        new THREE.PlaneGeometry(horiz ? w : 0.25, horiz ? 0.25 : d),
        lineMat,
        x,
        0.028,
        z,
        false
      );
      cl.rotation.x = -Math.PI / 2;
      scene.add(cl);
    }
  };

  // 1. CIVIC DISTRICT, AIRPORT & RIVER BRIDGE CONNECTORS (All endpoints joined cleanly)
  addRoad(10, 310, 190, -18); // Civic Spine road (connects z=-168 North Connector -> z=+132 South Central)
  [-88, -44, 0].forEach((z) => addRoad(122, 10, 188, z)); // Connects x=132 Central Grid <-> x=190 Spine <-> x=244 East Inner Bypass
  addRoad(122, 10, 188, 132); // Connects Central Grid South (x=132, z=132) -> Civic Spine & East Inner Bypass (x=244)
  addRoad(10, 126, 0, 191); // Airport main approach (z=132 Central Plaza South -> z=250 Airport)
  addRoad(18, 8, 199, -12); // Bus stand forecourt link to Civic Spine
  addRoad(178, 10, -221, 44); // River bridge road 1 (links x=-132 Central Grid West across x=-154 crossing & bridge to x=-310)
  addRoad(208, 10, -231, 132); // River bridge road 2 (links x=-132 Central Grid SW across bridge to x=-330 West Agri Rd)

  // 2. STATION ACCESS ROADS & CONNECTED CITY PERIMETER (zero overlap with Sabzi Mandi or Park)
  addRoad(386, 10, 56, -172); // North City Connector (z=-172 clears Sabzi Mandi wall -165.5 & inner rail -182)
  addRoad(10, 113, 44, -223.5); // North-East Ave (z=-275 Sector 11-12 across north_e_x fatak -> z=-172 Connector; clear of Mandi)
  addRoad(10, 153, 132, -203.5); // North-East ROB Avenue & Flyover Corridor (x=132: z=-132 Grid -> z=-275 Sector 11-12)
  addRoad(52, 10, 22, -238); // North Station forecourt <-> x=44 Avenue
  addRoad(10, 58, 0, -246); // North Station forecourt -> Sector 11-12 North Blvd (z=-275)
  addRoad(66, 10, 267, 0); // Barsat Rd East crossing (x=244..295 across East Crossing x=260, z=0)
  addRoad(10, 460, 295, -50); // East Station Spine (continuous z=-275 Sector 11-12 -> East Stn -> Barsat -> +175 Industrial)
  addRoad(16, 10, 288, -66); // East Station forecourt entry from x=295
  addRoad(62, 10, -160, 0); // West Station Link (connects x=-132 Central Grid <-> west_c_x (-154,0) <-> x=-188 West Spine)
  addRoad(10, 124, -188, -13); // West Station Spine (z=-70 West Station forecourt -> z=0 -> z=44 River Bridge Rd!)
  addRoad(16, 10, -181, -70); // West Station forecourt entry from x=-188

  // 3. EAST INNER BYPASS, AIRPORT & SOUTH RING CORRIDOR
  addRoad(10, 418, 244, 36); // East Inner Bypass (z=-172 North Connector -> z=0 -> z=240 Airport Bypass)
  addRoad(48, 10, 224, 240); // Connects x=244 East Inner Bypass -> x=205 South Bypass
  addRoad(10, 224, 205, 348); // South-East Arterial (z=240 -> z=350 South Ring -> z=460 Sewah NH-44)
  addRoad(10, 226, -195, 241); // West Outer Bypass (z=132 River Bridge Rd 2 -> z=350 South Ring)
  addRoad(410, 10, 5, 350); // South Ring Road (links x=-195 West Outer -> South Station -> x=205)
  addRoad(208, 10, 104, 250); // Airport Apron Bypass (links x=0 Airport -> x=205)

  // 4. EXPANDED PANIPAT ROAD NETWORK (Barsat Rd clean & accessible to PVR/Mall, zero road through Tau Devi Lal Park)
  // Barsat Road (z = 0, x = 295..535): 16m wide divided boulevard straight to UNITY ONE MORE & PVR
  addRoad(242, 16, 416, 0, false);
  for (let segX = 315; segX <= 495; segX += 46) {
    scene.add(
      makeMesh(new THREE.BoxGeometry(34, 0.28, 0.8), makeMat(0xb8bcc2), segX, 0.14, 0, false),
      makeMesh(new THREE.BoxGeometry(34, 0.06, 0.22), makeMat(0xe5a93c), segX, 0.29, 0, false)
    );
    collisionSystem.addBox(segX, 0, 34, 0.82, 1.0, { vehicleOnly: true });
  }
  [-9.5, 9.5].forEach((fz) => {
    const fp = makeMesh(new THREE.PlaneGeometry(236, 3), footpathMat, 415, 0.032, fz, false);
    fp.rotation.x = -Math.PI / 2;
    scene.add(fp);
  });

  // East Panipat Arterials (bypass around Tau Devi Lal Park x=340..450, z=-269..-181)
  addRoad(10, 635, 360, 147.5); // Main East-North-South Avenue (z=-165 Park South Blvd -> z=460 Sewah NH-44)
  addRoad(10, 350, 440, 5); // Model Town East Avenue (z=-165 Park South Blvd -> z=+175 Industrial South)
  addRoad(10, 120, 462, -220); // Park East Bypass Blvd (z=-275 Sector 11-12 -> z=-165 Park South Blvd, east of Park wall)
  addRoad(14, 18, 395, -173); // Tau Devi Lal Park Grand Entrance Driveway (z=-165 -> Park Gate z=-181)
  addRoad(10, 350, 515, 5); // Unity One More / BYE MOTORS / SUPER BIKE Frontage Ave (z=-165..+175)
  addRoad(32, 10, 530, -78); // BYE MOTORS driveway spur
  addRoad(32, 10, 530, 78); // SUPER BIKE driveway spur
  addRoad(225, 10, 405, -90); // Model Town East Road (x=295..515)
  addRoad(225, 10, 405, -165); // Park South Boulevard (x=295..515)
  addRoad(472, 10, 231, -275); // Sector 11-12 North Boulevard (links x=0 -> x=462 Park East Blvd along North edge)
  addRoad(225, 10, 405, 90); // Industrial North Road (x=295..515)
  addRoad(225, 10, 405, 175); // Industrial South Road (x=295..515)

  // 5. SEWAH NH-44 HIGHWAY & BUS STAND CORRIDOR (zero stray overhang past endpoints)
  addRoad(12, 120, 0, 405); // South Station (z=350) -> Sewah NH-44 Highway (z=460)
  addRoad(418, 14, 156, 460); // Sewah NH-44 Highway (x=-48 ANDHIERA MOTORS -> x=0 -> x=120 Sewah Bus Stand -> x=205 -> x=360 East Ave)

  // 6. NORTH & WEST HARYANA PLAINS RURAL LOOP (closed loop, zero dead-end stubs, extended for Karnal Toll Plaza)
  addRoad(12, 316, -120, -286); // GT Road North / Karnal Highway (z=-128 across Rail & NW Link through Karnal Toll Plaza -355 to z=-444)
  addRoad(315, 10, -272.5, -440); // North Karnal Bypass Loop (x=-425 Babarpur North <-> x=-120 Karnal Highway)
  addRoad(430, 10, -210, -275); // North-West Rural Link (x=-425 Babarpur West -> x=-120 GT Rd -> x=0 North Blvd)
  addRoad(10, 494, -425, -198); // Babarpur West Agricultural Link (z=-445 North Loop <-> z=+49 Canal Rd)
  addRoad(135, 8, -365, 44); // West Canal Farm Road (x=-425 <-> x=-300 River Bridge 1)
  addRoad(8, 98, -330, 88); // West Haryana Agricultural Link (z=44 Canal Rd <-> z=132 River Bridge 2)

  // Shared materials for day/night emissive (declared before flyover lamps)
  const windowMat = makeMat(0x7f9bb5, { roughness: 0.25, metalness: 0.5, emissive: 0xffb040, emissiveIntensity: 0 });
  const lampMat = makeMat(0xfff2c0, { emissive: 0xffd070, emissiveIntensity: 0 });

  // =====================================
  // 2 REALISTIC DRIVEABLE PANIPAT FLYOVERS
  // =====================================
  const concreteMat = makeMat(0x9ca3af, { roughness: 0.85, bumpMap: pbr.facadeBump, bumpScale: 0.02 });
  const barrierMat = makeMat(0xd1d5db, { roughness: 0.8 });
  const buildFlyover = (f) => {
    const isX = f.axis === 'x';
    const deckLen = f.deckEnd - f.deckStart;
    const deckMid = (f.deckStart + f.deckEnd) / 2;
    const ramp1Len = f.deckStart - f.rampStart;
    const ramp2Len = f.rampEnd - f.deckEnd;
    const w = f.halfWidth * 2;
    const h = f.deckHeight;

    const addDeckPart = (cx, cy, cz, len, thick, rotAxisAngle, isBarrier = false) => {
      const bw = isX ? len : w;
      const bd = isX ? w : len;
      const m = makeMesh(new THREE.BoxGeometry(bw, thick, bd), isBarrier ? barrierMat : concreteMat, cx, cy, cz);
      if (rotAxisAngle) {
        if (isX) m.rotation.z = rotAxisAngle;
        else m.rotation.x = rotAxisAngle;
      }
      scene.add(m);

      // Asphalt surface + yellow center stripe
      const surf = makeMesh(
        new THREE.BoxGeometry(isX ? len : w - 0.8, 0.06, isX ? w - 0.8 : len),
        roadMat,
        cx,
        cy + thick / 2 + 0.02,
        cz,
        false
      );
      const line = makeMesh(
        new THREE.BoxGeometry(isX ? len : 0.22, 0.07, isX ? 0.22 : len),
        lineMat,
        cx,
        cy + thick / 2 + 0.03,
        cz,
        false
      );
      if (rotAxisAngle) {
        if (isX) {
          surf.rotation.z = rotAxisAngle;
          line.rotation.z = rotAxisAngle;
        } else {
          surf.rotation.x = rotAxisAngle;
          line.rotation.x = rotAxisAngle;
        }
      }
      scene.add(surf, line);
    };

    const addBarrierSegments = (startAlong, endAlong, sideOff, gaps = []) => {
      const spans = [];
      let cur = startAlong;
      const sortedGaps = [...gaps].sort((a, b) => a[0] - b[0]);
      for (const [g0, g1] of sortedGaps) {
        if (g0 > cur) spans.push([cur, g0]);
        cur = Math.max(cur, g1);
      }
      if (cur < endAlong) spans.push([cur, endAlong]);

      spans.forEach(([s0, s1]) => {
        const sLen = s1 - s0;
        if (sLen < 0.5) return;
        const mid = (s0 + s1) * 0.5;
        scene.add(
          makeMesh(
            new THREE.BoxGeometry(isX ? sLen : 0.36, 0.9, isX ? 0.36 : sLen),
            barrierMat,
            isX ? mid : f.crossCenter + sideOff,
            h + 0.45,
            isX ? f.crossCenter + sideOff : mid
          )
        );
      });
    };

    // Main Elevated Deck + Side Crash Barriers (respecting open interchange ramp throats)
    addDeckPart(isX ? deckMid : f.crossCenter, h - 0.4, isX ? f.crossCenter : deckMid, deckLen, 0.8, 0);
    [-f.halfWidth + 0.18, f.halfWidth - 0.18].forEach((sideOff) => {
      const gaps = !isX && sideOff > 0 && f.eastBarrierGaps ? f.eastBarrierGaps : [];
      addBarrierSegments(f.deckStart, f.deckEnd, sideOff, gaps);
    });
    // Physical concrete Jersey center median divider along Haryana Elevated Expressway main spans
    if (f.id === 'haryana_elevated_main') {
      [
        [f.deckStart, -32],
        [32, f.deckEnd],
      ].forEach(([m0, m1]) => {
        const mLen = m1 - m0;
        const mMid = (m0 + m1) * 0.5;
        scene.add(
          makeMesh(new THREE.BoxGeometry(0.42, 0.78, mLen), barrierMat, f.crossCenter, h + 0.39, mMid, false),
          makeMesh(new THREE.BoxGeometry(0.44, 0.08, mLen), lineMat, f.crossCenter, h + 0.79, mMid, false)
        );
      });
    }

    // Instanced Streetlights along elevated deck (minimal draw calls)
    const lampStep = deckLen > 400 ? 52 : 26;
    const lampLocs = [];
    for (let p = f.deckStart + 14; p < f.deckEnd - 8; p += lampStep) {
      if (f.openStartCap && Math.abs(p - f.deckStart) < 16) continue;
      lampLocs.push(p);
    }
    if (lampLocs.length) {
      const fPoleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.12, 5, 5), makeMat(0x333333), lampLocs.length);
      const fBulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.38, 6, 5), lampMat, lampLocs.length);
      const dmFly = new THREE.Object3D();
      lampLocs.forEach((p, idx) => {
        const lx = isX ? p : f.crossCenter - f.halfWidth + 0.35;
        const lz = isX ? f.crossCenter - f.halfWidth + 0.35 : p;
        dmFly.position.set(lx, h + 2.5, lz);
        dmFly.rotation.set(0, 0, 0);
        dmFly.scale.setScalar(1);
        dmFly.updateMatrix();
        fPoleInst.setMatrixAt(idx, dmFly.matrix);
        dmFly.position.set(lx, h + 5.1, lz);
        dmFly.updateMatrix();
        fBulbInst.setMatrixAt(idx, dmFly.matrix);
      });
      scene.add(fPoleInst, fBulbInst);
    }

    // Sloped Entry/Exit Ramps + Matching Sloped Crash Barriers (prevent falling off ramp edges)
    const addRampBarriers = (midPos, hyp, slopeAng) => {
      [-f.halfWidth + 0.18, f.halfWidth - 0.18].forEach((sideOff) => {
        const b = makeMesh(
          new THREE.BoxGeometry(isX ? hyp : 0.36, 0.85, isX ? 0.36 : hyp),
          barrierMat,
          isX ? midPos : f.crossCenter + sideOff,
          h / 2 + 0.42,
          isX ? f.crossCenter + sideOff : midPos,
          false
        );
        if (isX) b.rotation.z = slopeAng;
        else b.rotation.x = slopeAng;
        scene.add(b);
      });
    };
    if (ramp1Len > 0.5) {
      const hyp1 = Math.hypot(ramp1Len, h);
      const ang1 = Math.atan2(h, ramp1Len);
      const mid1 = (f.rampStart + f.deckStart) / 2;
      addDeckPart(isX ? mid1 : f.crossCenter, h / 2 - 0.4, isX ? f.crossCenter : mid1, hyp1, 0.8, isX ? ang1 : -ang1);
      addRampBarriers(mid1, hyp1, isX ? ang1 : -ang1);
    }
    if (ramp2Len > 0.5) {
      const hyp2 = Math.hypot(ramp2Len, h);
      const ang2 = Math.atan2(h, ramp2Len);
      const mid2 = (f.deckEnd + f.rampEnd) / 2;
      addDeckPart(isX ? mid2 : f.crossCenter, h / 2 - 0.4, isX ? f.crossCenter : mid2, hyp2, 0.8, isX ? -ang2 : ang2);
      addRampBarriers(mid2, hyp2, isX ? -ang2 : ang2);
    }

    // Concrete Support Piers (h: 5.0 collider so elevated vehicles pass unobstructed overhead)
    // Skip East Station forecourt (-92..-50), Barsat Interchange throat (-36..+36), and all cross-roads
    if (f.usePortalPiers) {
      const busyZ = [-740, -685, -580, -440, -275, -172, -165, -90, 0, 90, 175, 240, 350, 460, 590, 690];
      const portalZ = [];
      for (let z = f.deckStart + 14; z <= f.deckEnd - 14; z += 48) {
        if (z > -94 && z < -46) continue;
        if (z > -38 && z < 38) continue;
        if (busyZ.some((bz) => Math.abs(z - bz) < 18)) continue;
        portalZ.push(z);
      }
      if (portalZ.length) {
        const pierInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 0.72, h - 0.4, 8), concreteMat, portalZ.length * 2);
        const capInst = new THREE.InstancedMesh(new THREE.BoxGeometry(w + 1.8, 0.7, 1.3), concreteMat, portalZ.length);
        const dmP = new THREE.Object3D();
        portalZ.forEach((pz, idx) => {
          [-f.halfWidth - 0.35, f.halfWidth + 0.35].forEach((xOff, sideI) => {
            const px = f.crossCenter + xOff;
            dmP.position.set(px, (h - 0.4) * 0.5, pz);
            dmP.rotation.set(0, 0, 0);
            dmP.scale.setScalar(1);
            dmP.updateMatrix();
            pierInst.setMatrixAt(idx * 2 + sideI, dmP.matrix);
            collisionSystem.addCollider({ x0: px - 0.7, x1: px + 0.7, z0: pz - 0.7, z1: pz + 0.7, h: 5.0 });
          });
          dmP.position.set(f.crossCenter, h - 0.75, pz);
          dmP.updateMatrix();
          capInst.setMatrixAt(idx, dmP.matrix);
        });
        scene.add(pierInst, capInst);
      }
    } else {
      f.pillarPositions.forEach((pos) => {
        const px = isX ? pos : f.crossCenter;
        const pz = isX ? f.crossCenter : pos;
        scene.add(makeMesh(new THREE.CylinderGeometry(0.75, 0.95, h - 0.4, 10), concreteMat, px, (h - 0.4) / 2, pz));
        collisionSystem.addCollider({ x0: px - 0.85, x1: px + 0.85, z0: pz - 0.85, z1: pz + 0.85, h: 4.8 });
      });
    }

    // Overhead Highway Direction Boards
    const addFlySign = (txt, posAlong, bg = '#0b6b3a', fg = '#ffffff') => {
      const gx = isX ? posAlong : f.crossCenter;
      const gz = isX ? f.crossCenter : posAlong;
      const gTex = createSignTexture(txt, 512, 96, bg, fg, 28);
      const gm = makeMesh(new THREE.PlaneGeometry(8.2, 1.5), new THREE.MeshBasicMaterial({ map: gTex, side: THREE.DoubleSide }), gx, h + 4.4, gz, false);
      if (isX) gm.rotation.y = Math.PI / 2;
      scene.add(gm);
    };

    if (f.id === 'north_rail_flyover') {
      addFlySign('RAILWAY OVERBRIDGE · SEC 11–12 / NORTH STN', f.deckStart + 18);
    } else if (f.id === 'city_spine_flyover') {
      addFlySign('FLYOVER · AIRPORT / SEWAH', f.deckStart + 18);
    } else if (f.id === 'haryana_elevated_main') {
      addFlySign('KARNAL ↑ · NH-44 ELEVATED EXPRESSWAY · SONIPAT ↓', -730);
      addFlySign('← BARSAT RD INTERCHANGE · KARNAL ↑ | SONIPAT ↓', -38, '#1e3a8a', '#ffffff');
      addFlySign('SONIPAT ↓ · MURTHAL / DELHI HIGHWAY', 710);
    } else if (f.id === 'panipat_entry_ramp') {
      addFlySign('ELEVATED EXPRESSWAY · KARNAL ↑ / SONIPAT ↓', f.deckEnd + 16, '#1e3a8a', '#ffffff');
    } else if (f.id === 'panipat_exit_ramp') {
      addFlySign('PANIPAT EXIT · BARSAT RD / CITY CENTER ↓', f.deckEnd + 16);
    }
  };
  PANIPAT_FLYOVERS.forEach(buildFlyover);

  // =====================================
  // AUTHENTIC INDIAN HOUSES, MARKETS & BUILDINGS
  // =====================================
  const wallCols = [0xf2ece0, 0xe8d5b8, 0xd9c2a3, 0xc97b58, 0xd8e2e8, 0xe5d3b3, 0xe8dfd1, 0xdde5dc];
  const trimCols = [0x8b4532, 0x2f4f7a, 0x4b5563, 0x1b6b4a, 0x6d4c3d];
  const matCache = new Map();
  const cachedMat = (hex, opts = {}) => {
    const key = `${hex}_${opts.roughness ?? 0.8}_${opts.metalness ?? 0.1}_${opts.emissive ?? 0}`;
    if (!matCache.has(key)) matCache.set(key, makeMat(hex, opts));
    return matCache.get(key);
  };
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const addDetailBox = (sx, sy, sz, mat, x, y, z) => {
    const m = makeMesh(unitBoxGeo, mat, x, y, z, false, 'detail');
    m.scale.set(sx, sy, sz);
    m.updateMatrix();
    scene.add(m);
  };
  const tankMat = makeMat(0x181c22, { roughness: 0.5 });
  const blueTankMat = makeMat(0x1b4e8a, { roughness: 0.45 });
  const gateMat = makeMat(0x2a2f38, { metalness: 0.65, roughness: 0.35 });
  const shutterMat = makeMat(0x7a8492, { metalness: 0.55, roughness: 0.45 });
  const brickMat = makeMat(0x9e4c36, { roughness: 0.92 });
  const woodMat = makeMat(0x6e472b, { roughness: 0.85 });
  const acUnitMat = makeMat(0xe5e7eb, { roughness: 0.42, metalness: 0.15 });
  const grillMat = makeMat(0x334155, { metalness: 0.6, roughness: 0.4 });
  const lawnMat = makeMat(0x4b7d39, { roughness: 0.95 });
  const porchSconceMat = makeMat(0xffe094, { emissive: 0xffb347, emissiveIntensity: 0.45 });

  const buildIndianBuilding = (x, z, w, d, h, idx, styleHint = 'auto') => {
    const absIdx = Math.abs(idx);
    const col = wallCols[absIdx % wallCols.length];
    const trim = trimCols[absIdx % trimCols.length];
    const isCommercial = styleHint === 'commercial' || (styleHint === 'auto' && (absIdx % 3 === 0 || (Math.abs(x) < 60 && Math.abs(z) < 60)));
    const isKothi = styleHint === 'kothi';
    const isSmallHouse = !isCommercial && !isKothi && h < 7.2;

    box(x, z, w, d, h, col);

    // Granite/brick ground plinth dado & rooftop terrace parapet + overhead water tank
    addDetailBox(w + 0.14, 0.72, d + 0.14, isSmallHouse ? brickMat : cachedMat(0x7b756b), x, 0.36, z);
    addDetailBox(w + 0.3, 0.55, d + 0.3, cachedMat(trim), x, h + 0.25, z);
    scene.add(
      makeMesh(
        ROOF_TANK_GEO,
        absIdx % 2 ? blueTankMat : tankMat,
        x - w * 0.22,
        h + 1.0,
        z - d * 0.22,
        false,
        'detail'
      )
    );

    if (!isCommercial && !isSmallHouse) {
      // Terrace staircase room (mumty) on middle-class 2-3 story houses & large kothis
      addDetailBox(w * 0.3, 2.2, d * 0.3, cachedMat(col), x + w * 0.22, h + 1.1, z - d * 0.2);
      addDetailBox(w * 0.36, 0.22, d * 0.36, cachedMat(trim), x + w * 0.22, h + 2.25, z - d * 0.2);
    }

    // Windows + Chajja sunshades / Safety Grilles / Balconies / Split AC condensers per floor
    const floors = Math.max(1, Math.floor(h / 3.8));
    for (let s = 0; s < floors; s++) {
      const fy = 2.4 + s * 3.7;
      if (s === 0 && isCommercial) {
        addDetailBox(w * 0.72, 2.2, d + 0.14, shutterMat, x, 1.3, z);
        addDetailBox(w * 0.85, 0.65, d + 0.2, cachedMat(trim), x, 2.85, z);
        // Painted commercial awning overhang
        addDetailBox(w * 0.82, 0.14, 1.5, cachedMat(trim), x, 2.68, z + d / 2 + 0.75);
      } else {
        addDetailBox(w + 0.12, 1.0, d + 0.12, windowMat, x, fy, z);
        addDetailBox(w + 0.52, 0.16, d + 0.52, cachedMat(0xd6d2c8), x, fy + 0.65, z);
        // Window horizontal safety grille bar + balcony + split AC condenser on upper floors
        if (!isCommercial && w >= 7) {
          addDetailBox(w * 0.45, 0.08, 0.08, grillMat, x, fy, z + d / 2 + 0.08);
        }
        if (s > 0 && w >= 8) {
          addDetailBox(w * 0.58, 0.72, 0.95, isKothi ? cachedMat(0xcbd5e1) : cachedMat(0xc8c2b6), x, fy - 0.52, z + d / 2 + 0.45);
          addDetailBox(w * 0.58, 0.1, 0.95, isKothi ? grillMat : cachedMat(trim), x, fy - 0.15, z + d / 2 + 0.45);
          if (!isSmallHouse && s === 1) {
            addDetailBox(0.85, 0.56, 0.34, acUnitMat, x + w * 0.34, fy - 0.4, z + d / 2 + 0.18);
          }
        }
      }
    }

    // Sloped terracotta gable eaves on alternating Indian houses for skyline silhouette variety
    if (!isCommercial && !isKothi && absIdx % 2 === 1) {
      addDetailBox(w + 0.75, 0.32, d + 0.75, brickMat, x, h + 0.45, z);
    }

    // House Archetype Front Entrances, Porticos, Gardens & Iron Compound Gates
    if (isKothi) {
      addDetailBox(w * 0.45, 0.3, 4.4, cachedMat(0xe2ddd2), x - w * 0.22, 3.4, z + d / 2 + 2.2);
      scene.add(
        makeMesh(KOTHI_PILLAR_GEO, cachedMat(0xd6d2c8), x - w * 0.4, 1.7, z + d / 2 + 4.0, false, 'detail'),
        makeMesh(KOTHI_PILLAR_GEO, cachedMat(0xd6d2c8), x - w * 0.04, 1.7, z + d / 2 + 4.0, false, 'detail')
      );
      addDetailBox(w * 0.3, h * 0.85, 0.14, cachedMat(0x8d5b3c), x + w * 0.25, h * 0.45, z + d / 2 + 0.06);
      // Small front green lawn strip inside compound + illuminated gate pillars
      addDetailBox(w * 0.46, 0.1, 3.4, lawnMat, x + w * 0.22, 0.05, z + d / 2 + 2.6);
      addDetailBox(w + 3.6, 1.35, 0.28, cachedMat(0xe5dfd4), x - w * 0.15, 0.68, z + d / 2 + 4.8);
      addDetailBox(3.4, 1.45, 0.2, gateMat, x + w * 0.35, 0.72, z + d / 2 + 4.8);
      addDetailBox(0.32, 0.32, 0.32, porchSconceMat, x + w * 0.14, 1.65, z + d / 2 + 4.8);
      addDetailBox(0.32, 0.32, 0.32, porchSconceMat, x + w * 0.56, 1.65, z + d / 2 + 4.8);
    } else if (!isCommercial) {
      // Teak main front entrance door + warm porch lamp + compound wall & iron gate
      addDetailBox(1.3, 2.25, 0.12, woodMat, x + w * 0.18, 1.18, z + d / 2 + 0.06);
      addDetailBox(0.24, 0.24, 0.18, porchSconceMat, x + w * 0.18, 2.45, z + d / 2 + 0.12);
      if (isSmallHouse) {
        addDetailBox(w + 0.4, 0.14, 1.7, brickMat, x, 0.07, z + d / 2 + 0.85);
      }
      addDetailBox(w + 1.2, 1.1, 0.25, cachedMat(0xd8cfc0), x - w * 0.2, 0.55, z + d / 2 + 1.1);
      addDetailBox(2.0, 1.25, 0.18, gateMat, x + w * 0.3, 0.62, z + d / 2 + 1.1);
    }
  };

  const buildHaryanaVillageHouse = (vx, vz, idx) => {
    const col = idx % 2 ? 0xd4b483 : 0xe5d3b3;
    box(vx, vz, 9, 8, 4.0, col);
    addDetailBox(9.4, 0.42, 8.4, brickMat, vx, 4.2, vz);
    // Shaded rural veranda (chabutra platform + sloped terracotta awning + 3 timber pillars + charpai)
    addDetailBox(8.8, 0.22, 3.0, brickMat, vx, 0.11, vz + 5.5);
    addDetailBox(9.0, 0.18, 3.2, cachedMat(0x8a3b2c), vx, 3.1, vz + 5.5);
    addDetailBox(1.9, 0.38, 0.95, cachedMat(0xc29b61), vx - 2.0, 0.41, vz + 5.6);
    // Terracotta water matka stand + traditional courtyard entrance wall
    addDetailBox(10.4, 0.95, 0.25, brickMat, vx, 0.48, vz + 7.6);
    addDetailBox(1.3, 1.8, 0.14, woodMat, vx + 1.4, 1.1, vz + 4.05);
    scene.add(
      makeMesh(VILLAGE_POST_GEO, woodMat, vx - 3.6, 1.65, vz + 6.7, false, 'detail'),
      makeMesh(VILLAGE_POST_GEO, woodMat, vx, 1.65, vz + 6.7, false, 'detail'),
      makeMesh(VILLAGE_POST_GEO, woodMat, vx + 3.6, 1.65, vz + 6.7, false, 'detail'),
      makeMesh(MATKA_GEO, brickMat, vx + 3.1, 0.65, vz + 5.5, false, 'detail')
    );
  };

  const clearsFlyovers = (bx, bz, bw, bd) => {
    const padX = bw * 0.5 + 3.2;
    const padZ = bd * 0.5 + 3.2;
    for (const f of PANIPAT_FLYOVERS) {
      if (f.axis === 'z') {
        if (bz + padZ > f.rampStart - 3 && bz - padZ < f.rampEnd + 3 && Math.abs(bx - f.crossCenter) < f.halfWidth + padX) {
          return false;
        }
      } else if (bx + padX > f.rampStart - 3 && bx - padX < f.rampEnd + 3 && Math.abs(bz - f.crossCenter) < f.halfWidth + padZ) {
        return false;
      }
    }
    return true;
  };

  for (let i = -3; i < 3; i++) {
    for (let j = -3; j < 3; j++) {
      const cx = i * 44 + 22;
      const cz = j * 44 + 22;
      if (Math.abs(cx) < 30 && Math.abs(cz) < 30) continue;
      const n = 2 + Math.floor(rnd() * 2);
      for (let k = 0; k < n; k++) {
        const w = 8 + rnd() * 5.2;
        const d = 8 + rnd() * 5.0;
        const h = (k % 3 === 1 && Math.abs(cx) > 75)
          ? 5.2 + rnd() * 1.4 // Small Indian Houses in residential colonies
          : 7.5 + rnd() * (Math.abs(cx) < 70 && Math.abs(cz) < 70 ? 32 : 12);
        let x = Math.max(cx - 14.2 + w / 2, Math.min(cx + 14.2 - w / 2, cx + (k % 2 ? -1 : 1) * (6 + rnd() * 2.5)));
        const z = Math.max(cz - 14 + d / 2, Math.min(cz + 13 - d / 2, cz + (k > 1 ? 7 : -6) + (rnd() - 0.5) * 4));
        if (!clearsFlyovers(x, z, w, d)) {
          // Shift slightly away from neighboring flyover corridor while keeping inside block curb
          x += x < 88 ? -4.5 : 4.5;
          x = Math.max(cx - 14.5 + w / 2, Math.min(cx + 14.5 - w / 2, x));
          if (!clearsFlyovers(x, z, w, d)) continue;
        }
        buildIndianBuilding(x, z, w, d, h, i * 7 + j * 3 + k);
      }
    }
  }

  // =====================================
  // EXPANDED NEIGHBOURHOODS (Small Houses, Middle-Class Duplexes, Large Kothis & Factories)
  // =====================================
  // 1) Model Town East Residential Colony (x = 310..495, z = -150..-52)
  [
    [325, -62],
    [345, -62],
    [382, -62],
    [405, -62],
    [462, -62],
    [486, -62],
    [325, -122],
    [345, -122],
    [382, -122],
    [405, -122],
    [462, -122],
    [486, -122],
    [325, -142],
    [385, -142],
    [465, -142],
  ].forEach(([hx, hz], idx) => {
    const isKothi = idx % 3 === 0;
    const isSmall = idx % 3 === 2;
    const hHeight = isKothi ? 10.8 : isSmall ? 5.2 : 8.0;
    const hw = isKothi ? 13 : isSmall ? 9.5 : 11;
    buildIndianBuilding(hx, hz, hw, 10, hHeight, idx + 1, isKothi ? 'kothi' : 'residential');
  });

  // 2) Sector 11-12 North Residential Zone (x = 55..280, z = -320..-252, clear of x=132 ROB)
  [
    [55, -252],
    [95, -252],
    [154, -252],
    [185, -252],
    [235, -252],
    [70, -305],
    [110, -305],
    [180, -305],
    [245, -305],
  ].forEach(([hx, hz], idx) => {
    const isKothi = idx % 2 === 0;
    const hHeight = isKothi ? 10.6 : 7.8;
    buildIndianBuilding(hx, hz, isKothi ? 14 : 12, 11, hHeight, idx + 2, isKothi ? 'kothi' : 'residential');
  });

  // 2b) South-West Civil Residential Colony (x = -125..-60, z = 372..424, clear of runway & West Rail)
  [
    [-118, 376],
    [-92, 376],
    [-66, 376],
    [-118, 418],
    [-92, 418],
  ].forEach(([hx, hz], idx) => {
    const isKothi = idx % 3 === 0;
    const hHeight = isKothi ? 10.4 : idx % 2 ? 7.6 : 5.2;
    buildIndianBuilding(hx, hz, isKothi ? 12.5 : 10, 10, hHeight, idx + 4, isKothi ? 'kothi' : 'residential');
  });

  // Panipat Curbside City & Intercity Bus Stops (clear of driveable lanes)
  [
    { x: 14, z: 53, ry: 0, label: 'PANIPAT CENTRAL BUS STOP · पानीपत चौक' },
    { x: 335, z: 12, ry: 0, label: 'BARSAT ROAD BUS STOP · बरसात रोड' },
  ].forEach((bs) => {
    box(bs.x, bs.z, 7.2, 2.2, 0.14, 0x64748b);
    scene.add(
      makeMesh(new THREE.BoxGeometry(6.8, 0.18, 2.4), makeMat(0x15803d), bs.x, 2.85, bs.z, false),
      makeMesh(new THREE.BoxGeometry(6.4, 2.6, 0.16), makeMat(0x1e3a5f), bs.x, 1.4, bs.z + 1.0, false),
      makeMesh(new THREE.BoxGeometry(4.2, 0.42, 0.6), makeMat(0xd97706), bs.x, 0.35, bs.z + 0.4, false)
    );
    const bTex = createSignTexture(bs.label, 384, 64, '#14532d', '#fde047', 22);
    const bSign = makeMesh(
      new THREE.PlaneGeometry(5.6, 0.72),
      new THREE.MeshBasicMaterial({ map: bTex, side: THREE.DoubleSide }),
      bs.x,
      2.85,
      bs.z - 1.25,
      false
    );
    bSign.rotation.y = bs.ry;
    scene.add(bSign);
  });

  // 3) Panipat Textile & Industrial Area (x = 315..495, z = 62..195)
  [
    [328, 122, 22, 18, 8],
    [392, 122, 26, 20, 9],
    [468, 122, 24, 18, 8],
    [328, 152, 20, 14, 7],
    [398, 152, 24, 16, 10],
    [470, 152, 22, 16, 8],
  ].forEach(([fx, fz, fw, fd, fh], idx) => {
    box(fx, fz, fw, fd, fh, idx % 2 ? 0x64748b : 0x7c6f64);
    scene.add(
      makeMesh(new THREE.CylinderGeometry(0.6, 0.8, 6, 8), makeMat(0x475569), fx + fw * 0.3, fh + 3, fz - fd * 0.25)
    );
  });

  // Central Plaza & Fountain
  const plaza = makeMesh(new THREE.CylinderGeometry(22, 22, 0.1, 32), makeMat(0x9a9a9a), 0, 0.05, 0, false);
  scene.add(
    plaza,
    makeMesh(new THREE.CylinderGeometry(3, 3.4, 1, 16), makeMat(0xb8c4d0), 0, 0.5, 0),
    makeMesh(new THREE.CylinderGeometry(2.6, 2.6, 0.2, 16), makeMat(0x3b8fd0, { emissive: 0x0a2a4a }), 0, 1.05, 0, false)
  );
  collisionSystem.addCollider({ x0: -3.4, x1: 3.4, z0: -3.4, z1: 3.4, h: 60 });

  // Airport roundabout & East Barsat Road roundabout
  [
    [0, 205],
    [360, 0],
    [360, 460],
  ].forEach(([rx, rz]) => {
    const rd = makeMesh(new THREE.CylinderGeometry(14, 14, 0.05, 32), roadMat, rx, 0.03, rz, false);
    scene.add(
      rd,
      makeMesh(new THREE.CylinderGeometry(5.5, 5.5, 0.4, 24), makeMat(0x3f7a3a), rx, 0.2, rz, false),
      makeMesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 6), makeMat(0x333333), rx, 3, rz, false),
      makeMesh(new THREE.SphereGeometry(0.5, 8, 8), lampMat, rx, 6.2, rz, false)
    );
  });

  // Flat Haryana Plains: Agricultural Fields, Rural Villages, Johad Pond & Outskirt Plots
  // (Replaces all non-authentic mountain cones with flat North Indian Haryana plains)
  const fieldColors = [0x5e8f3b, 0xb8a23e, 0x765c3e, 0x4b7a36, 0x89a845];
  const addFieldPlot = (fx, fz, fw, fd, color) => {
    const plot = makeMesh(new THREE.PlaneGeometry(fw, fd), makeMat(color, { roughness: 0.96 }), fx, 0.035, fz, false);
    plot.rotation.x = -Math.PI / 2;
    scene.add(plot);
    // Low earthy field bund (0.14m high, realistic Haryana khet border)
    const bundMat = makeMat(0x6b5439, { roughness: 0.95 });
    scene.add(
      makeMesh(new THREE.BoxGeometry(fw, 0.14, 0.45), bundMat, fx, 0.07, fz - fd / 2, false),
      makeMesh(new THREE.BoxGeometry(fw, 0.14, 0.45), bundMat, fx, 0.07, fz + fd / 2, false)
    );
  };

  // North-West Haryana Plains (Babarpur & Karnal Highway fields, clear of x=-120, z=-275, z=-440 & x=-425)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const fx = -485 + col * 84;
      const fz = -435 + row * 68;
      if (Math.abs(fx - -120) < 42) continue;
      if (Math.abs(fx - -425) < 40) continue;
      if (Math.abs(fz - -275) < 34 || Math.abs(fz - -440) < 34) continue;
      if (Math.hypot(fx - -320, fz - -235) < 58) continue;
      addFieldPlot(fx, fz, 60, 48, fieldColors[(row * 3 + col) % fieldColors.length]);
    }
  }

  // West & South-West Haryana Plains (across Yamuna Canal, clear of Canal Rd z=44 & River Bridge Rd z=132)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      const fx = -485 + col * 92;
      const fz = -70 + row * 120;
      if (Math.abs(fx - -425) < 42 || Math.abs(fx - -330) < 40) continue;
      if (Math.abs(fz - 44) < 50 || Math.abs(fz - 132) < 50) continue;
      addFieldPlot(fx, fz, 62, 68, fieldColors[(row + col + 1) % fieldColors.length]);
    }
  }

  // South-East & North-East Outer Plains
  [
    [470, 290, 74, 60],
    [470, 365, 74, 60],
    [545, 290, 62, 60],
    [495, -330, 76, 60],
    [575, -330, 64, 60],
  ].forEach(([fx, fz, fw, fd], idx) => {
    addFieldPlot(fx, fz, fw, fd, fieldColors[idx % fieldColors.length]);
  });

  // Babarpur NW Village Houses & Village Pond (Johad)
  const johad = makeMesh(
    new THREE.CylinderGeometry(20, 20, 0.12, 24),
    makeMat(0x2d7aa8, { roughness: 0.25, metalness: 0.15 }),
    -320,
    0.04,
    -205,
    false
  );
  scene.add(
    johad,
    makeMesh(new THREE.CylinderGeometry(24, 24, 0.06, 24), makeMat(0xc4b17f), -320, 0.02, -205, false)
  );
  for (let i = 0; i < 6; i++) {
    const vx = -345 + (i % 3) * 18;
    const vz = -261 + Math.floor(i / 3) * 18;
    buildHaryanaVillageHouse(vx, vz, i);
  }

  // GT Road North Gate Archway at (-120, -230)
  scene.add(
    makeMesh(new THREE.BoxGeometry(1.6, 6, 1.6), makeMat(0xd9a86c), -128, 3, -230),
    makeMesh(new THREE.BoxGeometry(1.6, 6, 1.6), makeMat(0xd9a86c), -112, 3, -230),
    makeMesh(new THREE.BoxGeometry(18, 1.5, 1.6), makeMat(0x0b6b3a), -120, 6.2, -230)
  );
  const gtTex = createSignTexture('GT ROAD · KARNAL HIGHWAY', 512, 128, '#0b6b3a', '#ffffff', 42);
  const gtSign = makeMesh(
    new THREE.PlaneGeometry(14, 1.3),
    new THREE.MeshBasicMaterial({ map: gtTex, side: THREE.DoubleSide }),
    -120,
    6.2,
    -229.1,
    false
  );
  scene.add(gtSign);

  // Instanced Multi-Species Trees & Ornamental Shrubs (up to 480 trees + 180 shrubs)
  // Placed strictly on grass, parks, fields & green strips (NEVER on roads, flyovers, rails or aprons)
  const CONE_TREES = 240;
  const NEEM_TREES = 240;
  const SHRUBS = 180;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.48, 3, 6), makeMat(0x5a3d22), CONE_TREES + NEEM_TREES);
  const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 5.8, 7), makeMat(0x2d6a34), CONE_TREES);
  const neemLeaves = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.35, 1), makeMat(0x3a7d38), NEEM_TREES);
  const shrubs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.9, 0), makeMat(0x4a8f3d), SHRUBS);
  trunks.castShadow = leaves.castShadow = neemLeaves.castShadow = shrubs.castShadow = false;
  const treePositions = [];
  const dm = new THREE.Object3D();
  let tcCone = 0;
  let tcNeem = 0;
  let scCount = 0;
  let attempts = 0;
  while (tcCone + tcNeem < CONE_TREES + NEEM_TREES && attempts < 7500) {
    attempts++;
    const x = (rnd() - 0.5) * 1240;
    const z = (rnd() - 0.5) * 1240;
    if (isBlockedForVegetation(x, z)) continue;

    const s = 0.8 + rnd() * 0.85;
    const isNeem = (tcCone + tcNeem) % 2 === 1 && tcNeem < NEEM_TREES;
    const trunkIdx = tcCone + tcNeem;
    dm.position.set(x, 1.5 * s, z);
    dm.rotation.set(0, rnd() * 6.28, 0);
    dm.scale.setScalar(s);
    dm.updateMatrix();
    trunks.setMatrixAt(trunkIdx, dm.matrix);

    if (isNeem) {
      dm.position.set(x, 4.4 * s, z);
      dm.scale.set(s * 1.18, s * 0.92, s * 1.18);
      dm.updateMatrix();
      neemLeaves.setMatrixAt(tcNeem++, dm.matrix);
    } else {
      dm.position.set(x, 5.2 * s, z);
      dm.updateMatrix();
      leaves.setMatrixAt(tcCone++, dm.matrix);
    }

    if (scCount < SHRUBS && rnd() < 0.45) {
      const bx = x + (rnd() - 0.5) * 3.8;
      const bz = z + (rnd() - 0.5) * 3.8;
      if (!isBlockedForVegetation(bx, bz)) {
        const bs = 0.7 + rnd() * 0.65;
        dm.position.set(bx, 0.55 * bs, bz);
        dm.scale.set(bs * 1.25, bs * 0.8, bs * 1.1);
        dm.updateMatrix();
        shrubs.setMatrixAt(scCount++, dm.matrix);
      }
    }

    if (rnd() < 0.45) {
      collisionSystem.addCollider({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5, h: 60 });
    }
    treePositions.push({ x, z });
  }
  const tc = tcCone + tcNeem;
  trunks.count = tc;
  leaves.count = tcCone;
  neemLeaves.count = tcNeem;
  shrubs.count = scCount;
  scene.add(trunks, leaves, neemLeaves, shrubs);

  // Southwest Village + Farmland (clear of West Outer Bypass Road at x=-195)
  [
    [-212, 166],
    [-212, 188],
    [-178, 166],
    [-178, 188],
    [-160, 166],
    [-160, 188],
  ].forEach(([vx, vz], i) => {
    buildHaryanaVillageHouse(vx, vz, i + 1);
  });
  for (let i = 0; i < 2; i++) {
    const f = makeMesh(new THREE.PlaneGeometry(24, 22), makeMat(i % 2 ? 0xb8a23a : 0x6d9a3a), -218 + i * 26, 0.04, 215, false);
    f.rotation.x = -Math.PI / 2;
    scene.add(f);
  }

  // Batched Instanced Zebra Crosswalks at key city intersections (1 single draw call)
  const crossStripes = [];
  [
    [0, -44],
    [0, 44],
    [-44, 0],
    [44, 0],
    [88, 0],
    [-88, 0],
  ].forEach(([ix, iz]) => {
    for (let s = -2; s <= 2; s++) {
      crossStripes.push([ix + s * 1.4, iz + 6.5, 0.72, 3.0]);
      crossStripes.push([ix + 6.5, iz + s * 1.4, 3.0, 0.72]);
    }
  });
  const zebraInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), makeMat(0xf1f5f9, { roughness: 0.75 }), crossStripes.length);
  zebraInst.receiveShadow = true;
  crossStripes.forEach(([cx, cz, sw, sd], idx) => {
    dm.position.set(cx, 0.036, cz);
    dm.rotation.set(-Math.PI / 2, 0, 0);
    dm.scale.set(sw, sd, 1);
    dm.updateMatrix();
    zebraInst.setMatrixAt(idx, dm.matrix);
  });
  scene.add(zebraInst);

  // Batched Instanced Streetlights (replaces 150+ individual draw calls with 2 InstancedMesh calls)
  const lampSpecs = [];
  for (let i = -3; i <= 3; i++) {
    for (let j = -3; j <= 3; j++) {
      const x = i * 44 + 6;
      const z = j * 44 + 6;
      if (Math.abs(x) > 140 || Math.abs(z) > 140) continue;
      lampSpecs.push([x, z, 6.0]);
    }
  }
  for (let bx = 310; bx <= 520; bx += 28) {
    lampSpecs.push([bx, -9.2, 6.5], [bx, 9.2, 6.5]);
  }
  for (let sx = -40; sx <= 340; sx += 38) {
    lampSpecs.push([sx, 452, 6.5]);
  }
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.15, 1, 5), makeMat(0x333333), lampSpecs.length);
  const bulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 6, 5), lampMat, lampSpecs.length);
  for (let i = 0; i < lampSpecs.length; i++) {
    const [lx, lz, lh] = lampSpecs[i];
    dm.position.set(lx, lh * 0.5, lz);
    dm.rotation.set(0, 0, 0);
    dm.scale.set(1, lh, 1);
    dm.updateMatrix();
    poleInst.setMatrixAt(i, dm.matrix);

    dm.position.set(lx, lh + 0.1, lz);
    dm.scale.setScalar(1);
    dm.updateMatrix();
    bulbInst.setMatrixAt(i, dm.matrix);
  }
  scene.add(poleInst, bulbInst);

  // Batched Indian Residential Electric Poles & Overhead Wires (Model Town East & Sector 11-12 roadside strips)
  const utilityPoles = [];
  const wireSpans = [];
  for (let px = 315; px <= 495; px += 45) {
    utilityPoles.push([px, -82]);
    if (px < 495) wireSpans.push([(px + px + 45) * 0.5, -82, 45]);
  }
  for (let px = 60; px <= 240; px += 45) {
    if (Math.abs(px - 132) < 18) continue; // Keep clear of North-East ROB
    utilityPoles.push([px, -267]);
    if (px < 240 && Math.abs(px + 22 - 132) >= 24) wireSpans.push([px + 22.5, -267, 45]);
  }
  const utilPoleInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 7.6, 0.22), makeMat(0x9ca3af), utilityPoles.length);
  const utilArmInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.14, 0.18), makeMat(0x475569), utilityPoles.length);
  const utilWireInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.04, 0.04), makeMat(0x1f2937), wireSpans.length * 2);
  utilityPoles.forEach(([ux, uz], idx) => {
    dm.position.set(ux, 3.8, uz);
    dm.rotation.set(0, 0, 0);
    dm.scale.set(1, 1, 1);
    dm.updateMatrix();
    utilPoleInst.setMatrixAt(idx, dm.matrix);
    dm.position.set(ux, 7.2, uz);
    dm.updateMatrix();
    utilArmInst.setMatrixAt(idx, dm.matrix);
  });
  wireSpans.forEach(([wx, wz, wl], idx) => {
    [-0.36, 0.36].forEach((offZ, k) => {
      dm.position.set(wx, 7.12, wz + offZ);
      dm.scale.set(wl, 1, 1);
      dm.updateMatrix();
      utilWireInst.setMatrixAt(idx * 2 + k, dm.matrix);
    });
  });
  scene.add(utilPoleInst, utilArmInst, utilWireInst);

  // Hindi Highway, Station & New Landmark Direction Boards
  const signGeo = new THREE.PlaneGeometry(6.5, 1.6);
  const signPostGeo = new THREE.CylinderGeometry(0.1, 0.1, 5, 5);
  const signPostMat = makeMat(0x444444);
  const addSign = (txt, x, z, ry, bg, fg) => {
    const t = createSignTexture(txt, 512, 128, bg, fg, 46);
    const m = makeMesh(signGeo, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }), x, 5, z, false, 'detail');
    m.rotation.y = ry;
    m.updateMatrix();
    scene.add(m, makeMesh(signPostGeo, signPostMat, x, 2.5, z, false, 'detail'));
  };
  const signs = [
    ['पानीपत में स्वागत है', '#0b6b3a', '#fff'],
    ['बरसत रोड · BARSAT RD →', '#0b6b3a', '#fff'],
    ['SEWAH BUS STAND ↓', '#1f4e8c', '#fff'],
    ['UNITY ONE MORE →', '#4a352c', '#ffd070'],
    ['ताऊ देवी लाल पार्क ↑', '#1b6b4a', '#fff'],
    ['करनाल 32 किमी', '#0b6b3a', '#fff'],
    ['दिल्ली 90 किमी', '#0b6b3a', '#fff'],
    ['पेट्रोल पंप', '#e8630a', '#fff'],
  ];
  for (let i = 0; i < 16; i++) {
    const s = signs[i % signs.length];
    const sx = (Math.floor(rnd() * 5) - 2) * 44 + (i % 2 ? 7 : -7);
    const sz = (Math.floor(rnd() * 5) - 2) * 44 + (i % 3 ? 7 : -7);
    if (Math.hypot(sx, sz) < 23 || Math.abs(sx - 88) < 10) continue;
    addSign(
      s[0],
      sx,
      sz,
      i % 2 ? 0 : Math.PI / 2,
      s[1],
      s[2]
    );
  }
  addSign('उत्तर रेलवे स्टेशन ↑', 7, -158, 0, '#1f4e8c', '#fff');
  addSign('पश्चिम रेलवे स्टेशन ←', -126, -37, Math.PI / 2, '#a65c1e', '#fff');
  addSign('पूर्व रेलवे स्टेशन →', 232, 7, -Math.PI / 2, '#9c2f2f', '#fff');
  addSign('दक्षिण रेलवे स्टेशन ↓', 212, 292, Math.PI, '#1b6b4a', '#fff');
  addSign('बरसत रोड · BARSAT ROAD →', 302, 10, -Math.PI / 2, '#0b6b3a', '#fff');
  addSign('UNITY ONE MORE · PVR →', 485, 10, -Math.PI / 2, '#2a2220', '#ffd070');
  addSign('ताऊ देवी लाल पार्क ↑', 368, -172, 0, '#1b6b4a', '#fff');
  addSign('SEWAH BUS STAND', 120, 450, 0, '#1f4e8c', '#fff');
  addSign('Panipat e-Bus Depot →', 202, 7, -Math.PI / 2, '#2e7d32', '#fff');
  addSign('करनाल टोल प्लाज़ा · NH-44 ↑', -112, -295, 0, '#1756b0', '#fff');

  // Collectible Blue Orbs
  const orbMat = makeMat(0x66e0ff, { emissive: 0x33bbff, emissiveIntensity: 1.2 });
  const orbGeo = new THREE.OctahedronGeometry(0.7);
  const orbs = ORB_SPOTS.map((p, i) => {
    const o = makeMesh(orbGeo, orbMat, p[0], 1.5, p[1], false);
    o.matrixAutoUpdate = true;
    o.userData = { id: i };
    scene.add(o);
    return o;
  });

  // Landmark Beams
  const markGeo = new THREE.CylinderGeometry(1.6, 1.6, 40, 12, 1, true);
  const markObjs = LANDMARKS.map((lm) => {
    const g = new THREE.Mesh(
      markGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffb547,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    g.position.set(lm.x, 20, lm.z);
    scene.add(g);
    return g;
  });

  return {
    mmItems,
    orbs,
    markObjs,
    treeMeshes: {
      trunks,
      leaves,
      coneCount: tcCone,
      neemLeaves,
      neemCount: tcNeem,
      shrubs,
      shrubCount: scCount,
      totalTrees: tc,
      positions: treePositions,
    },
    materials: { windowMat, lampMat, roadMat },
    pbr,
  };
}
