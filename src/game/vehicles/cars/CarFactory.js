import * as THREE from 'three';
import { CAR_TYPES } from '@/game/data/vehicles/vehicleSpecs';
import { createSignTexture } from '@/utils/proceduralTextures';

const CAR_MAT_CACHE = new Map();
const makeMat = (c, opts = {}) => {
  if (!opts.map && opts.emissive === undefined && !opts.transparent) {
    const k = `${c}|${opts.roughness ?? 0.75}|${opts.metalness ?? 0}`;
    if (CAR_MAT_CACHE.has(k)) return CAR_MAT_CACHE.get(k);
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...opts });
    CAR_MAT_CACHE.set(k, m);
    return m;
  }
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...opts });
};

const CAR_GEO_CACHE = new Map();
const boxG = (w, h, d) => {
  const k = `b|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
  let g = CAR_GEO_CACHE.get(k);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); CAR_GEO_CACHE.set(k, g); }
  return g;
};
const cylG = (rt, rb, h, seg = 8) => {
  const k = `c|${rt.toFixed(3)}|${rb.toFixed(3)}|${h.toFixed(3)}|${seg}`;
  let g = CAR_GEO_CACHE.get(k);
  if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); CAR_GEO_CACHE.set(k, g); }
  return g;
};
const sphG = (r, w = 8, h = 6) => {
  const k = `s|${r.toFixed(3)}|${w}|${h}`;
  let g = CAR_GEO_CACHE.get(k);
  if (!g) { g = new THREE.SphereGeometry(r, w, h); CAR_GEO_CACHE.set(k, g); }
  return g;
};
const coneG = (r, h, seg = 6) => {
  const k = `cn|${r.toFixed(3)}|${h.toFixed(3)}|${seg}`;
  let g = CAR_GEO_CACHE.get(k);
  if (!g) { g = new THREE.ConeGeometry(r, h, seg); CAR_GEO_CACHE.set(k, g); }
  return g;
};
const planeG = (w, h) => {
  const k = `p|${w.toFixed(3)}|${h.toFixed(3)}`;
  let g = CAR_GEO_CACHE.get(k);
  if (!g) { g = new THREE.PlaneGeometry(w, h); CAR_GEO_CACHE.set(k, g); }
  return g;
};

const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = false;
  return o;
};

export const SHARED_AI_LIGHTS = {
  hl: makeMat(0xfff6d0, { emissive: 0xffeeaa, emissiveIntensity: 0 }),
  bl: makeMat(0x550000, { emissive: 0xff0000, emissiveIntensity: 0.2 }),
  ind: makeMat(0x664000, { emissive: 0xff9f1a, emissiveIntensity: 0 }),
  rev: makeMat(0x555555, { emissive: 0xffffff, emissiveIntensity: 0 }),
};

// Shared geometry & material pools across all spawned vehicles to minimize draw-call/VRAM churn
const SHARED_MATS = {
  tire: makeMat(0x14161a, { roughness: 0.9 }),
  rim: makeMat(0xcfd6de, { metalness: 0.85, roughness: 0.2 }),
  hub: makeMat(0x222222, { metalness: 0.8 }),
  trim: makeMat(0x1d2026, { roughness: 0.65 }),
  frame: makeMat(0x2a2e36, { metalness: 0.6, roughness: 0.4 }),
  chrome: makeMat(0xdce2e8, { metalness: 0.9, roughness: 0.15 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0x162436,
    roughness: 0.08,
    metalness: 0.65,
    transparent: true,
    opacity: 0.72,
  }),
  seat: makeMat(0x3a322e, { roughness: 0.85 }),
  bikeSeat: makeMat(0x1c1a1a, { roughness: 0.85 }),
};

const WHEEL_GEO_CACHE = new Map();
const PLATE_MAT_CACHE = new Map();
const PLATE_GEO = new THREE.PlaneGeometry(0.46, 0.12);
const IND_BOX_GEO = new THREE.BoxGeometry(0.12, 0.12, 0.08);
const REV_BOX_GEO = new THREE.BoxGeometry(0.14, 0.1, 0.08);
const HL_BOX_GEO = new THREE.BoxGeometry(0.36, 0.16, 0.08);
const BL_BOX_GEO = new THREE.BoxGeometry(0.38, 0.16, 0.08);

function getWheelGeos(radius, width) {
  const key = `${radius.toFixed(2)}|${width.toFixed(2)}`;
  let entry = WHEEL_GEO_CACHE.get(key);
  if (!entry) {
    entry = {
      tire: cylG(radius, radius, width, 12),
      rim: cylG(radius * 0.58, radius * 0.58, width + 0.02, 10),
      hub: cylG(radius * 0.2, radius * 0.2, width + 0.04, 6),
    };
    WHEEL_GEO_CACHE.set(key, entry);
  }
  return entry;
}

function addWheel(g, x, y, z, radius, width, tireMat = SHARED_MATS.tire, rimMat = SHARED_MATS.rim, isFront = false, registry = null) {
  const steerPivot = new THREE.Group();
  steerPivot.position.set(x, y, z);
  const spinGroup = new THREE.Group();
  const geos = getWheelGeos(radius, width);
  const tire = makeMesh(geos.tire, tireMat);
  tire.rotation.z = Math.PI / 2;
  const rim = makeMesh(geos.rim, rimMat, 0, 0, 0, false);
  rim.rotation.z = Math.PI / 2;
  const hub = makeMesh(geos.hub, SHARED_MATS.hub, 0, 0, 0, false);
  hub.rotation.z = Math.PI / 2;
  spinGroup.add(tire, rim, hub);
  // Multi-spoke alloy bars so tire spin & steering are visibly crisp up close (LOD-hidden far away)
  const spokeGeo = boxG(width + 0.03, radius * 1.1, 0.042);
  for (let sp = 0; sp < 3; sp++) {
    const spoke = makeMesh(spokeGeo, SHARED_MATS.hub, 0, 0, 0, false);
    spoke.rotation.x = (sp * Math.PI) / 3;
    spinGroup.add(spoke);
  }
  steerPivot.add(spinGroup);
  g.add(steerPivot);
  if (registry) {
    registry.spinGroups.push(spinGroup);
    registry.wheelRadii.push(radius);
    if (isFront) registry.frontPivots.push(steerPivot);
    registry.dynamicNodes.add(steerPivot);
    registry.dynamicNodes.add(spinGroup);
  }
  return steerPivot;
}

function getSculptedHullGeo(type, T, bodyY, bodyH, cabinH, cabinZ, cabinL) {
  const key = `hull|${type}|${T.w.toFixed(2)}|${T.l.toFixed(2)}`;
  let g = CAR_GEO_CACHE.get(key);
  if (g) return g;

  const isSUV = type === 'suv' || type === 'mpv';
  const isMPV = type === 'mpv';
  const isSport = type === 'sport';
  const isHatch = type === 'hatch';
  const L = T.l;
  const bottomY = bodyY - bodyH * 0.45;
  const beltY = bodyY + bodyH * 0.48;
  const roofY = bodyY + bodyH * 0.5 + cabinH;
  const noseZ = L * 0.47;
  const hoodZ = L * 0.24;
  const tailZ = -L * 0.47;
  const windTopZ = cabinZ + cabinL * 0.22;
  const rearTopZ = cabinZ - cabinL * (isSUV || isHatch || isMPV ? 0.4 : 0.28);

  const s = new THREE.Shape();
  s.moveTo(tailZ + 0.06, bottomY);
  s.lineTo(noseZ - 0.08, bottomY);
  s.quadraticCurveTo(noseZ, bottomY + 0.06, noseZ - 0.02, bodyY + 0.04);
  s.quadraticCurveTo(noseZ - 0.05, beltY - 0.08, hoodZ, beltY);
  s.lineTo(windTopZ, roofY);
  s.lineTo(rearTopZ, roofY);
  if (isSUV || isHatch || isMPV) {
    s.lineTo(tailZ + 0.06, beltY);
  } else {
    s.lineTo(cabinZ - cabinL * 0.48, beltY + 0.04);
    s.lineTo(tailZ + 0.05, beltY - (isSport ? 0.02 : 0.05));
  }
  s.lineTo(tailZ, bodyY - 0.04);
  s.quadraticCurveTo(tailZ, bottomY + 0.04, tailZ + 0.06, bottomY);

  const width = T.w * 0.88;
  g = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 6,
  });
  g.translate(0, 0, -width * 0.5);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  CAR_GEO_CACHE.set(key, g);
  return g;
}

function addPlate(g, x, y, z, rotY, text = 'HR 06 BT 4021') {
  let mat = PLATE_MAT_CACHE.get(text);
  if (!mat) {
    const tex = createSignTexture(text, 128, 32, '#f4f4f0', '#111111', 16);
    mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    PLATE_MAT_CACHE.set(text, mat);
  }
  const m = makeMesh(PLATE_GEO, mat, x, y, z, false);
  m.rotation.y = rotY;
  g.add(m);
}

function buildPassengerCar(type, T, pm, hl, bl, indL, indR, revL) {
  const g = new THREE.Group();
  const dynamicNodes = new Set();
  const wheelReg = { spinGroups: [], frontPivots: [], wheelRadii: [], dynamicNodes };
  const tireMat = SHARED_MATS.tire;
  const rimMat = SHARED_MATS.rim;
  const trimMat = SHARED_MATS.trim;
  const chromeMat = SHARED_MATS.chrome;
  const glassMat = SHARED_MATS.glass;
  const seatMat = SHARED_MATS.seat;

  const isSUV = type === 'suv' || type === 'mpv';
  const isMPV = type === 'mpv';
  const isEV = type === 'ev_sedan';
  const isSport = type === 'sport';
  const isHatch = type === 'hatch';

  const bodyY = isSUV ? 0.68 : isSport ? 0.48 : 0.56;
  const bodyH = isSUV ? 0.56 : isSport ? 0.38 : 0.44;
  const cabinH = isMPV ? 0.58 : isSUV ? 0.54 : isSport ? 0.36 : 0.44;
  const cabinL = isMPV ? T.l * 0.68 : isHatch ? T.l * 0.56 : isSUV ? T.l * 0.62 : T.l * 0.48;
  const cabinZ = isMPV ? -T.l * 0.08 : isHatch ? -T.l * 0.1 : isSUV ? -T.l * 0.12 : -T.l * 0.04;

  // Sculpted continuous side-silhouette extruded hull (hood -> A-pillar -> roof -> C-pillar -> deck)
  const hullGeo = getSculptedHullGeo(type, T, bodyY, bodyH, cabinH, cabinZ, cabinL);
  const hullMesh = makeMesh(hullGeo, pm, 0, 0, 0, true);
  const frontDam = makeMesh(boxG(T.w * 0.94, 0.12, 0.2), trimMat, 0, bodyY - bodyH * 0.43, T.l * 0.47, false);
  const grilleRecess = makeMesh(boxG(T.w * 0.58, bodyH * 0.38, 0.08), trimMat, 0, bodyY - 0.03, T.l * 0.475, false);
  const grilleBar = makeMesh(boxG(T.w * 0.5, 0.035, 0.1), chromeMat, 0, bodyY + 0.01, T.l * 0.486, false);
  const grilleBar2 = makeMesh(boxG(T.w * 0.44, 0.025, 0.1), chromeMat, 0, bodyY - 0.07, T.l * 0.484, false);
  const badge = makeMesh(cylG(0.055, 0.055, 0.04, 8), chromeMat, 0, bodyY + 0.02, T.l * 0.492, false);
  badge.rotation.x = Math.PI / 2;

  g.add(
    hullMesh,
    makeMesh(boxG(T.w * 0.97, bodyH * 0.5, T.l * 0.88), pm, 0, bodyY - bodyH * 0.06, 0, false),
    makeMesh(boxG(T.w * 0.99, bodyH * 0.22, T.l * 0.68), trimMat, 0, bodyY - bodyH * 0.36, 0, false),
    frontDam,
    // Sculpted Front & Rear contoured bumpers with lower diffuser trim
    makeMesh(boxG(T.w * 0.99, 0.17, 0.18), trimMat, 0, bodyY - bodyH * 0.31, T.l * 0.475),
    makeMesh(boxG(T.w * 0.99, 0.19, 0.18), trimMat, 0, bodyY - bodyH * 0.31, -T.l * 0.475),
    grilleRecess,
    grilleBar,
    grilleBar2,
    badge
  );

  // Dual Chrome Exhaust Tips + Rear Diffuser Accent
  [-1, 1].forEach((s) => {
    const tip = makeMesh(cylG(0.042, 0.042, 0.14, 7), chromeMat, s * T.w * 0.32, bodyY - bodyH * 0.36, -T.l * 0.495, false);
    tip.rotation.x = Math.PI / 2;
    g.add(tip);
  });

  // Flared Wheel Arch Fenders over all 4 wheel wells (gives crisp realistic car silhouette)
  const wzArch = T.l * 0.32;
  const archR = isSUV ? 0.44 : 0.38;
  [-1, 1].forEach((s) => {
    [wzArch, -wzArch].forEach((az) => {
      g.add(
        makeMesh(
          boxG(0.08, 0.09, archR * 1.55),
          trimMat,
          s * (T.w * 0.485),
          bodyY - bodyH * 0.05,
          az,
          false
        )
      );
    });
  });

  // Rear Sport spoiler
  if (isSport) {
    g.add(
      makeMesh(boxG(T.w * 0.88, 0.055, 0.24), trimMat, 0, bodyY + bodyH * 0.84, -T.l * 0.43, false),
      makeMesh(boxG(0.075, 0.2, 0.08), trimMat, -T.w * 0.32, bodyY + bodyH * 0.64, -T.l * 0.43, false),
      makeMesh(boxG(0.075, 0.2, 0.08), trimMat, T.w * 0.32, bodyY + bodyH * 0.64, -T.l * 0.43, false)
    );
  }

  if (isSUV) {
    // Roof rails
    [-1, 1].forEach((s) =>
      g.add(makeMesh(boxG(0.06, 0.06, cabinL * 0.84), trimMat, s * T.w * 0.38, bodyY + bodyH / 2 + cabinH + 0.05, cabinZ, false))
    );
  }

  // Interior: Dashboard, Rotating Steering Wheel, Front & Rear seats
  const dashY = bodyY + bodyH * 0.4;
  const steeringWheel = makeMesh(
    new THREE.TorusGeometry(0.14, 0.025, 6, 14),
    trimMat,
    -T.w * 0.22,
    dashY + 0.14,
    cabinZ + cabinL * 0.24,
    false
  );
  dynamicNodes.add(steeringWheel);
  g.add(
    makeMesh(boxG(T.w * 0.78, 0.18, 0.32), trimMat, 0, dashY, cabinZ + cabinL * 0.32, false),
    steeringWheel,
    makeMesh(boxG(0.42, 0.42, 0.36), seatMat, -T.w * 0.22, bodyY + 0.22, cabinZ, false),
    makeMesh(boxG(0.42, 0.42, 0.36), seatMat, T.w * 0.22, bodyY + 0.22, cabinZ, false),
    makeMesh(boxG(T.w * 0.72, 0.38, 0.36), seatMat, 0, bodyY + 0.22, cabinZ - cabinL * 0.32, false)
  );

  // Sloped windshields + side greenhouse windows slightly recessed around extruded roof shell
  const cabCenterY = bodyY + bodyH / 2 + cabinH * 0.48;
  const fWind = makeMesh(boxG(T.w * 0.82, cabinH * 1.12, 0.06), glassMat, 0, cabCenterY, cabinZ + cabinL * 0.44, false);
  fWind.rotation.x = -0.52;
  const rWind = makeMesh(boxG(T.w * 0.8, cabinH * 1.06, 0.06), glassMat, 0, cabCenterY, cabinZ - cabinL * 0.44, false);
  rWind.rotation.x = isSUV || isHatch ? 0.28 : 0.56;
  g.add(
    makeMesh(boxG(T.w * 0.91, cabinH * 0.86, cabinL * 0.72), glassMat, 0, cabCenterY - 0.01, cabinZ, false),
    fWind,
    rWind
  );
  // Slanted A/B/C Pillars + Body-colored Side Mirrors + Chrome door handles & beltline
  [-1, 1].forEach((s) => {
    const aPillar = makeMesh(boxG(0.06, cabinH * 1.12, 0.07), trimMat, s * T.w * 0.43, cabCenterY, cabinZ + cabinL * 0.42, false);
    aPillar.rotation.x = -0.52;
    const cPillar = makeMesh(boxG(0.075, cabinH * 1.04, 0.1), pm, s * T.w * 0.43, cabCenterY, cabinZ - cabinL * 0.42, false);
    cPillar.rotation.x = isSUV || isHatch ? 0.28 : 0.56;
    g.add(
      aPillar,
      makeMesh(boxG(0.055, cabinH * 0.92, 0.07), trimMat, s * T.w * 0.44, cabCenterY, cabinZ - 0.02, false),
      cPillar,
      makeMesh(boxG(0.18, 0.095, 0.11), pm, s * (T.w * 0.49 + 0.08), bodyY + bodyH * 0.46, cabinZ + cabinL * 0.34, false),
      makeMesh(boxG(0.035, 0.04, 0.15), chromeMat, s * (T.w * 0.49 + 0.01), bodyY + 0.09, cabinZ + 0.12, false),
      makeMesh(boxG(0.035, 0.04, 0.15), chromeMat, s * (T.w * 0.49 + 0.01), bodyY + 0.09, cabinZ - 0.42, false),
      makeMesh(boxG(0.02, 0.035, T.l * 0.42), trimMat, s * (T.w * 0.49), bodyY - bodyH * 0.12, -0.05, false)
    );
  });

  // Wheels & wheel radius (front wheels steer + all wheels spin cleanly)
  const wr = isSUV ? 0.41 : 0.35;
  const wz = T.l * 0.32;
  [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ].forEach(([a, b]) => addWheel(g, a * (T.w * 0.46), wr, b * wz, wr, 0.24, tireMat, rimMat, b > 0, wheelReg));

  // Angled Wrap-around Headlights, Taillights, Indicators, Reverse Lights & Plates
  [-1, 1].forEach((a) => {
    const hlM = makeMesh(boxG(0.36, 0.14, 0.09), hl, a * T.w * 0.33, bodyY + 0.04, T.l * 0.47, false);
    hlM.rotation.y = a * 0.14;
    const blM = makeMesh(boxG(0.38, 0.14, 0.09), bl, a * T.w * 0.33, bodyY + 0.06, -T.l * 0.47, false);
    blM.rotation.y = -a * 0.12;
    g.add(
      hlM,
      blM,
      makeMesh(boxG(0.14, 0.09, 0.08), revL, a * T.w * 0.21, bodyY + 0.05, -T.l * 0.475, false)
    );
  });
  g.add(
    makeMesh(boxG(0.11, 0.11, 0.08), indL, T.w * 0.43, bodyY + 0.04, T.l * 0.46, false),
    makeMesh(boxG(0.11, 0.11, 0.08), indL, T.w * 0.43, bodyY + 0.06, -T.l * 0.46, false),
    makeMesh(boxG(0.11, 0.11, 0.08), indR, -T.w * 0.43, bodyY + 0.04, T.l * 0.46, false),
    makeMesh(boxG(0.11, 0.11, 0.08), indR, -T.w * 0.43, bodyY + 0.06, -T.l * 0.46, false)
  );
  addPlate(g, 0, bodyY - 0.12, T.l * 0.485, 0);
  addPlate(g, 0, bodyY - 0.12, -T.l * 0.485, Math.PI);

  g.userData._wheelReg = wheelReg;
  g.userData._steeringWheel = steeringWheel;
  g.userData._dynamicNodes = dynamicNodes;
  return g;
}

function buildTwoWheeler(type, T, pm, hl, bl, indL, indR) {
  const g = new THREE.Group();
  const tireMat = SHARED_MATS.tire;
  const rimMat = SHARED_MATS.rim;
  const frameMat = SHARED_MATS.frame;
  const chromeMat = SHARED_MATS.chrome;
  const seatMat = SHARED_MATS.bikeSeat;
  const discMat = SHARED_MATS.disc || (SHARED_MATS.disc = makeMat(0x94a3b8, { metalness: 0.9, roughness: 0.25 }));
  const pannierMat = SHARED_MATS.pannier || (SHARED_MATS.pannier = makeMat(0x272a30, { roughness: 0.6, metalness: 0.4 }));

  const isScooter = type === 'scooter';
  const isSport = type === 'sportbike';
  const isNaked = type === 'nakedbike';
  const isAdv = type === 'advbike';
  const wr = isScooter ? 0.23 : isAdv ? 0.34 : 0.32;
  const wb = isScooter ? 0.65 : isAdv ? 0.82 : 0.78;

  // Front & Rear wheels + front/rear disc brake rotors & calipers
  addWheel(g, 0, wr, wb, wr, 0.12, tireMat, rimMat);
  addWheel(g, 0, wr, -wb, wr, 0.14, tireMat, rimMat);
  if (!isScooter) {
    const discGeo = getWheelGeos(wr * 0.58, 0.025).rim;
    const fDisc = makeMesh(discGeo, discMat, 0.08, wr, wb, false);
    fDisc.rotation.z = Math.PI / 2;
    const rDisc = makeMesh(discGeo, discMat, -0.08, wr, -wb, false);
    rDisc.rotation.z = Math.PI / 2;
    g.add(
      fDisc,
      rDisc,
      makeMesh(boxG(0.16, 0.06, 0.34), frameMat, 0, wr * 1.45, wb, false),
      makeMesh(boxG(0.16, 0.06, 0.32), frameMat, 0, wr * 1.42, -wb, false)
    );
  }

  // Twin Front Forks & Rear Swingarm + Rear Shock Spring
  [-0.075, 0.075].forEach((fx) => {
    const fork = makeMesh(cylG(0.026, 0.028, 0.68, 7), chromeMat, fx, wr + 0.28, wb - 0.1);
    fork.rotation.x = 0.28;
    g.add(fork);
  });
  g.add(makeMesh(boxG(0.16, 0.07, 0.65), frameMat, 0, wr + 0.05, -wb * 0.45));
  const shock = makeMesh(cylG(0.032, 0.032, 0.32, 6), makeMat(0xd8343a), 0, wr + 0.26, -wb * 0.42, false);
  shock.rotation.x = -0.35;
  g.add(shock);

  if (isScooter) {
    // Scooter apron, floorboard, seat & handlebar cowl
    g.add(
      makeMesh(boxG(0.42, 0.62, 0.3), pm, 0, 0.62, 0.46),
      makeMesh(boxG(0.42, 0.08, 0.72), frameMat, 0, 0.32, 0.05),
      makeMesh(boxG(0.44, 0.36, 0.85), pm, 0, 0.52, -0.38),
      makeMesh(boxG(0.34, 0.12, 0.72), seatMat, 0, 0.76, -0.35),
      makeMesh(boxG(0.56, 0.12, 0.22), pm, 0, 1.02, 0.42),
      makeMesh(cylG(0.09, 0.09, 0.08, 10), hl, 0, 1.02, 0.54, false)
    );
  } else {
    // Motorcycle engine block, belly pan, sculpted fuel tank, seat & exhaust
    g.add(
      makeMesh(boxG(0.28, 0.36, 0.44), frameMat, 0, 0.5, 0.06),
      makeMesh(boxG(0.34, 0.25, 0.56), pm, 0, isAdv ? 0.9 : 0.82, 0.18),
      makeMesh(boxG(0.26, 0.11, 0.72), seatMat, 0, isAdv ? 0.84 : 0.76, -0.35)
    );
    const exh = makeMesh(cylG(0.044, 0.056, 0.86, 7), chromeMat, 0.19, isAdv ? 0.48 : 0.36, -0.45);
    exh.rotation.x = Math.PI / 2 - (isAdv ? 0.24 : 0.1);
    g.add(exh);

    if (isSport) {
      const cowl = makeMesh(boxG(0.38, 0.4, 0.56), pm, 0, 0.84, 0.52);
      cowl.rotation.x = 0.25;
      const screen = makeMesh(boxG(0.26, 0.18, 0.22), SHARED_MATS.glass, 0, 1.04, 0.58, false);
      screen.rotation.x = -0.5;
      g.add(cowl, screen);
    } else if (isNaked) {
      // Exposed streetfighter tank shrouds + belly pan + twin under-tail exhaust tip
      g.add(
        makeMesh(boxG(0.4, 0.22, 0.3), pm, 0, 0.78, 0.28),
        makeMesh(boxG(0.26, 0.12, 0.36), pannierMat, 0, 0.3, 0.14, false)
      );
      const exhL = makeMesh(cylG(0.04, 0.05, 0.74, 7), chromeMat, -0.19, 0.38, -0.42);
      exhL.rotation.x = Math.PI / 2 - 0.12;
      g.add(exhL);
    } else if (isAdv) {
      // Tall adventure windscreen, front beak fender, engine bash guard & twin aluminum pannier boxes
      const beak = makeMesh(boxG(0.22, 0.08, 0.36), pm, 0, 0.88, 0.66, false);
      beak.rotation.x = 0.18;
      const tallScreen = makeMesh(boxG(0.32, 0.32, 0.04), SHARED_MATS.glass, 0, 1.18, 0.58, false);
      tallScreen.rotation.x = -0.32;
      g.add(
        beak,
        tallScreen,
        makeMesh(boxG(0.28, 0.12, 0.34), chromeMat, 0, 0.32, 0.16, false),
        makeMesh(boxG(0.2, 0.34, 0.44), pannierMat, -0.32, 0.74, -0.54),
        makeMesh(boxG(0.2, 0.34, 0.44), pannierMat, 0.32, 0.74, -0.54)
      );
    }

    // Wide Handlebars, LED Headlight Pod & Mirrors
    const bar = makeMesh(cylG(0.02, 0.02, isAdv || isNaked ? 0.76 : 0.68, 6), frameMat, 0, isAdv ? 1.06 : 0.98, 0.46);
    bar.rotation.z = Math.PI / 2;
    g.add(
      bar,
      makeMesh(boxG(0.18, 0.13, 0.08), hl, 0, isAdv ? 0.98 : 0.9, 0.68, false)
    );
  }

  [-1, 1].forEach((s) =>
    g.add(makeMesh(boxG(0.11, 0.07, 0.03), chromeMat, s * 0.28, isAdv ? 1.15 : 1.08, 0.46, false))
  );
  g.add(
    makeMesh(boxG(0.14, 0.08, 0.05), bl, 0, 0.68, -wb - 0.12, false),
    makeMesh(boxG(0.08, 0.06, 0.05), indL, 0.14, 0.68, -wb - 0.12, false),
    makeMesh(boxG(0.08, 0.06, 0.05), indR, -0.14, 0.68, -wb - 0.12, false)
  );
  addPlate(g, 0, 0.54, -wb - 0.14, Math.PI, 'HR 06 MK 1190');

  return g;
}

function buildAutoRickshaw(T, pm, hl, bl) {
  const g = new THREE.Group();
  const tireMat = SHARED_MATS.tire;
  const rimMat = SHARED_MATS.rim;
  const greenMat = SHARED_MATS.autoGreen || (SHARED_MATS.autoGreen = makeMat(0x1b6b3a));
  const canopyMat = SHARED_MATS.trim;
  const glassMat = SHARED_MATS.glass;

  g.add(
    makeMesh(boxG(1.26, 0.55, 2.2), greenMat, 0, 0.55, -0.05),
    makeMesh(boxG(1.18, 0.7, 0.75), pm, 0, 0.82, 0.72),
    makeMesh(boxG(1.06, 0.55, 0.06), glassMat, 0, 1.38, 0.95, false),
    makeMesh(boxG(1.3, 0.12, 2.05), canopyMat, 0, 1.78, -0.1),
    makeMesh(boxG(1.1, 0.45, 0.45), makeMat(0x2a2420), 0, 0.75, -0.65, false)
  );
  [-1, 1].forEach((s) => {
    g.add(
      makeMesh(cylG(0.03, 0.03, 1.1, 6), canopyMat, s * 0.56, 1.25, 0.85, false),
      makeMesh(cylG(0.03, 0.03, 1.1, 6), canopyMat, s * 0.58, 1.25, -0.95, false)
    );
  });

  addWheel(g, 0, 0.25, 0.98, 0.25, 0.15, tireMat, rimMat);
  addWheel(g, -0.62, 0.25, -0.78, 0.25, 0.16, tireMat, rimMat);
  addWheel(g, 0.62, 0.25, -0.78, 0.25, 0.16, tireMat, rimMat);

  g.add(
    makeMesh(cylG(0.11, 0.11, 0.06, 10), hl, 0, 0.72, 1.12, false),
    makeMesh(boxG(0.18, 0.1, 0.05), bl, -0.46, 0.58, -1.16, false),
    makeMesh(boxG(0.18, 0.1, 0.05), bl, 0.46, 0.58, -1.16, false)
  );
  addPlate(g, 0, 0.42, -1.17, Math.PI, 'HR 06 AR 2208');
  return g;
}

function buildHaryanaRoadwaysBus(T, hl, bl, indL, indR, revL) {
  const g = new THREE.Group();
  const tireMat = SHARED_MATS.tire;
  const rimMat = SHARED_MATS.rim;
  const darkMat = SHARED_MATS.trim;
  const chromeMat = SHARED_MATS.chrome;
  const glassMat = SHARED_MATS.glass;

  // Authentic Haryana Roadways Reference Colors: Pearl White upper/front + Cerulean Sky Blue skirt & bumpers
  const whiteMat = SHARED_MATS.hrWhite || (SHARED_MATS.hrWhite = makeMat(0xf4f5f7, { roughness: 0.4, metalness: 0.12 }));
  const blueMat = SHARED_MATS.hrBlue || (SHARED_MATS.hrBlue = makeMat(0x1b8fd1, { roughness: 0.45, metalness: 0.15 }));
  const floorMat = SHARED_MATS.hrFloor || (SHARED_MATS.hrFloor = makeMat(0x4b5563, { roughness: 0.9 }));
  const seatMat = SHARED_MATS.busSeat || (SHARED_MATS.busSeat = makeMat(0x1f5ca8));
  const reflectorMat = SHARED_MATS.hrRefl || (SHARED_MATS.hrRefl = makeMat(0xdc2626, { emissive: 0x7f1d1d, emissiveIntensity: 0.45 }));

  const halfW = T.w / 2;
  const halfL = T.l / 2;

  // 1. Floor chassis + Cerulean Sky Blue side skirt & front/rear bumpers (reference matches HR Blue bottom band)
  g.add(
    makeMesh(boxG(T.w - 0.06, 0.12, T.l - 0.1), floorMat, 0, 0.52, 0),
    makeMesh(boxG(T.w + 0.06, 0.44, T.l + 0.08), blueMat, 0, 0.62, 0),
    // Black rubber bumper trim corner rubbers
    makeMesh(boxG(T.w + 0.1, 0.08, 0.14), darkMat, 0, 0.45, halfL + 0.04, false),
    makeMesh(boxG(T.w + 0.1, 0.08, 0.14), darkMat, 0, 0.45, -halfL - 0.04, false),
    // White middle & lower-front apron above blue bumper
    makeMesh(boxG(T.w, 0.85, T.l), whiteMat, 0, 1.24, 0),
    // Thin cerulean blue beltline stripe along sides
    makeMesh(boxG(T.w + 0.03, 0.08, T.l + 0.01), blueMat, 0, 1.62, 0, false),
    // Curved upper white roof cap + white window pillars
    makeMesh(boxG(T.w, 0.24, T.l), whiteMat, 0, 2.74, 0),
    makeMesh(boxG(T.w * 0.92, 0.1, T.l * 0.94), whiteMat, 0, 2.88, 0, false),
    // Front header cowl & rear cap
    makeMesh(boxG(T.w, 1.05, 0.18), whiteMat, 0, 2.15, halfL - 0.09),
    makeMesh(boxG(T.w, 1.05, 0.18), whiteMat, 0, 2.15, -halfL + 0.09)
  );

  // 2. Reference Split Dual-Pane Front Windshield + Black Gasket Border + Center Divider + Wiper Arm
  g.add(
    // Black outer rubber gasket border
    makeMesh(boxG(T.w * 0.92, 0.98, 0.06), darkMat, 0, 2.18, halfL - 0.01, false),
    // Left & Right split glass panes
    makeMesh(boxG(T.w * 0.42, 0.86, 0.08), glassMat, -halfW * 0.46, 2.18, halfL + 0.01, false),
    makeMesh(boxG(T.w * 0.42, 0.86, 0.08), glassMat, halfW * 0.46, 2.18, halfL + 0.01, false),
    // Black vertical center mullion
    makeMesh(boxG(0.08, 0.94, 0.09), darkMat, 0, 2.18, halfL + 0.02, false)
  );
  // Diagonal wiper blade on driver (right in India RHD) windshield
  const wiper = makeMesh(boxG(0.03, 0.56, 0.02), darkMat, halfW * 0.32, 2.02, halfL + 0.06, false);
  wiper.rotation.z = 0.55;
  g.add(wiper);

  // Reference Header Banners ("HARYANA" above left glass | "ROADWAYS" above right glass)
  const addCachedLabel = (txt, x, y, z, ry, w, h, bg, fg, px) => {
    const key = `${txt}|${bg}|${fg}`;
    let mat = PLATE_MAT_CACHE.get(key);
    if (!mat) {
      const tex = createSignTexture(txt, 256, 48, bg, fg, px);
      mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      PLATE_MAT_CACHE.set(key, mat);
    }
    const m = makeMesh(planeG(w, h), mat, x, y, z, false);
    m.rotation.y = ry;
    g.add(m);
  };
  addCachedLabel('HARYANA', -halfW * 0.44, 2.52, halfL + 0.06, 0, 0.96, 0.16, '#f4f5f7', '#0f4c81', 30);
  addCachedLabel('ROADWAYS', halfW * 0.44, 2.52, halfL + 0.06, 0, 0.96, 0.16, '#f4f5f7', '#0f4c81', 30);
  // Inside-windshield route destination card
  addCachedLabel('पानीपत ↔ चण्डीगढ़', -halfW * 0.25, 1.82, halfL + 0.05, 0, 0.72, 0.18, '#f8fafc', '#1e293b', 20);
  // Side "हरियाणा राज्य परिवहन" branding panel behind front wheel
  addCachedLabel('HR · हरियाणा रोडवेज', -halfW - 0.02, 1.24, halfL * 0.46, -Math.PI / 2, 1.5, 0.28, '#f4f5f7', '#1b8fd1', 22);
  addCachedLabel('HR · हरियाणा रोडवेज', halfW + 0.02, 1.24, halfL * 0.46, Math.PI / 2, 1.5, 0.28, '#f4f5f7', '#1b8fd1', 22);

  // 3. Trapezoidal Front Radiator Grille with Horizontal Slats & Blue Center Panel (from reference!)
  g.add(
    makeMesh(boxG(1.42, 0.56, 0.06), darkMat, 0, 1.25, halfL - 0.01, false),
    makeMesh(boxG(0.62, 0.52, 0.07), blueMat, 0, 1.25, halfL + 0.005, false),
    makeMesh(cylG(0.08, 0.08, 0.08, 12), chromeMat, 0, 1.24, halfL + 0.02, false),
    makeMesh(boxG(0.95, 0.06, 0.04), chromeMat, 0, 1.6, halfL + 0.02, false)
  );
  g.children[g.children.length - 2].rotation.x = Math.PI / 2;
  for (let slat = 0; slat < 5; slat++) {
    g.add(makeMesh(boxG(1.36, 0.032, 0.08), whiteMat, 0, 1.04 + slat * 0.105, halfL + 0.01, false));
  }

  // 4. Twin-Round Headlight Pods in Blue Bezels + Outer Vertical Amber Indicators + Bumper Steps
  [-1, 1].forEach((s) => {
    const podX = s * 0.92;
    g.add(
      makeMesh(boxG(0.56, 0.22, 0.06), blueMat, podX, 1.0, halfL + 0.01, false),
      makeMesh(cylG(0.08, 0.08, 0.07, 10), hl, podX - s * 0.14, 1.0, halfL + 0.03, false),
      makeMesh(cylG(0.08, 0.08, 0.07, 10), hl, podX + s * 0.05, 1.0, halfL + 0.03, false),
      makeMesh(boxG(0.08, 0.16, 0.07), s > 0 ? indR : indL, podX + s * 0.21, 1.0, halfL + 0.02, false)
    );
    const l1 = g.children[g.children.length - 3];
    const l2 = g.children[g.children.length - 2];
    l1.rotation.x = l2.rotation.x = Math.PI / 2;

    // Rear lights (red brake/tail + reverse white + indicator + red triangle safety reflector!)
    g.add(
      makeMesh(boxG(0.32, 0.16, 0.07), bl, s * (halfW - 0.34), 0.96, -halfL - 0.01, false),
      makeMesh(boxG(0.12, 0.12, 0.07), revL, s * (halfW - 0.6), 0.96, -halfL - 0.01, false),
      makeMesh(boxG(0.1, 0.16, 0.07), s > 0 ? indR : indL, s * (halfW - 0.13), 0.96, -halfL - 0.01, false),
      makeMesh(coneG(0.14, 0.22, 3), reflectorMat, s * (halfW - 0.42), 1.32, -halfL - 0.01, false)
    );
  });

  // Yellow Commercial Haryana Registration Plates (off-center front-left on bumper matching photo!)
  addCachedLabel('HR 06 GV 5725', -halfW * 0.56, 0.62, halfL + 0.06, 0, 0.48, 0.18, '#f59e0b', '#111111', 26);
  addCachedLabel('HR 06 GV 5725', 0, 0.62, -halfL - 0.06, Math.PI, 0.52, 0.16, '#f59e0b', '#111111', 26);

  // 5. Side Sliding Windows + Mullions + Tall Arm Mirrors + Functional Boarding Door
  g.add(
    makeMesh(boxG(0.06, 0.95, T.l * 0.84), glassMat, -halfW + 0.02, 2.15, -0.25, false),
    makeMesh(boxG(0.06, 0.95, T.l * 0.72), glassMat, halfW - 0.02, 2.15, -0.75, false),
    makeMesh(boxG(T.w * 0.78, 0.82, 0.06), glassMat, 0, 2.15, -halfL + 0.01, false)
  );
  for (let pz = -halfL + 1.05; pz < halfL - 1.2; pz += 1.35) {
    g.add(
      makeMesh(boxG(0.08, 0.96, 0.09), darkMat, -halfW + 0.01, 2.15, pz, false),
      makeMesh(boxG(0.08, 0.96, 0.09), darkMat, halfW - 0.01, 2.15, pz, false)
    );
  }
  [-1, 1].forEach((s) => {
    g.add(
      makeMesh(boxG(0.24, 0.04, 0.04), darkMat, s * (halfW + 0.12), 2.38, halfL - 0.2, false),
      makeMesh(boxG(0.11, 0.34, 0.09), darkMat, s * (halfW + 0.22), 2.22, halfL - 0.18, false)
    );
  });

  // Functional Passenger Door (pivots cleanly at front curb side when dwelling at bus stops)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(halfW - 0.02, 0.55, halfL - 1.45);
  const doorPanel = makeMesh(boxG(0.08, 1.9, 0.92), whiteMat, 0, 0.95, 0.46, false);
  const doorGlass = makeMesh(boxG(0.1, 0.82, 0.68), glassMat, 0, 1.42, 0.46, false);
  const doorSkirt = makeMesh(boxG(0.09, 0.36, 0.92), blueMat, 0, 0.18, 0.46, false);
  doorPivot.add(doorPanel, doorGlass, doorSkirt);
  g.add(doorPivot);
  g.userData = g.userData || {};
  g.userData._doorPivot = doorPivot;

  // 6. Detailed Interior: Seat Rows, Driver Cab & Visible Passengers
  g.add(
    makeMesh(boxG(0.75, 0.54, T.l * 0.66), seatMat, -T.w * 0.28, 1.45, -0.35, false),
    makeMesh(boxG(0.75, 0.54, T.l * 0.62), seatMat, T.w * 0.28, 1.45, -0.55, false),
    // Dashboard & steering wheel (RHD driver side +X)
    makeMesh(boxG(T.w * 0.85, 0.45, 0.42), darkMat, 0, 1.35, halfL - 0.55, false),
    makeMesh(new THREE.TorusGeometry(0.18, 0.025, 6, 12), darkMat, halfW * 0.45, 1.68, halfL - 0.82, false)
  );
  // Driver figure + 3 seated passengers inside bus
  const skinM = makeMat(0x9a6b48, { roughness: 0.6 });
  const khakiM = makeMat(0xb8965c, { roughness: 0.8 });
  g.add(
    makeMesh(boxG(0.36, 0.44, 0.22), khakiM, halfW * 0.45, 1.72, halfL - 1.08, false),
    makeMesh(sphG(0.14, 8, 6), skinM, halfW * 0.45, 2.06, halfL - 1.08, false)
  );
  [
    [-T.w * 0.28, 1.2, 0xd8343a],
    [T.w * 0.28, -0.4, 0x2f4f7a],
    [-T.w * 0.28, -2.0, 0xf59e0b],
  ].forEach(([px, pz, shirtCol]) => {
    g.add(
      makeMesh(boxG(0.34, 0.4, 0.22), makeMat(shirtCol), px, 1.72, pz, false),
      makeMesh(sphG(0.13, 7, 5), skinM, px, 2.02, pz, false)
    );
  });

  // Wheels
  [T.l * 0.31, -T.l * 0.29].forEach((wz) => {
    [-1, 1].forEach((s) => addWheel(g, s * (halfW - 0.06), 0.46, wz, 0.46, 0.3, tireMat, rimMat));
  });

  return g;
}

function buildElectricBus(T, pm, hl, bl, indL, indR, revL) {
  const g = new THREE.Group();
  const tireMat = SHARED_MATS.tire;
  const rimMat = SHARED_MATS.rim;
  const darkMat = SHARED_MATS.trim;
  const glassMat = SHARED_MATS.glass;
  const greenMat = makeMat(0x28963c, { roughness: 0.3, metalness: 0.35 });
  const roofPodMat = makeMat(0xf1f5f9, { roughness: 0.45 });
  const seatMat = SHARED_MATS.busSeat || (SHARED_MATS.busSeat = makeMat(0x2a4e8c));
  const halfW = T.w * 0.5;
  const halfL = T.l * 0.5;

  // Lower & upper modern green electric bus shell (Reference Image 1)
  g.add(
    makeMesh(boxG(T.w, 1.0, T.l), greenMat, 0, 0.92, 0),
    makeMesh(boxG(T.w + 0.04, 0.14, T.l * 0.98), darkMat, 0, 0.46, 0, false),
    makeMesh(boxG(T.w, 0.22, T.l), greenMat, 0, 2.74, 0),
    // White rooftop EV battery / HVAC pod
    makeMesh(boxG(T.w * 0.72, 0.24, T.l * 0.56), roofPodMat, 0, 2.94, 0.2, false),
    // Gloss black seamless panoramic front & side glass surround
    makeMesh(boxG(T.w * 0.96, 1.4, 0.12), darkMat, 0, 2.04, halfL - 0.04, false),
    makeMesh(boxG(T.w * 0.88, 1.15, 0.06), glassMat, 0, 2.02, halfL + 0.03, false),
    makeMesh(boxG(T.w, 1.2, 0.18), darkMat, 0, 2.08, -halfL + 0.09),
    makeMesh(boxG(0.06, 1.08, T.l * 0.86), glassMat, -halfW + 0.02, 2.08, -0.1, false),
    makeMesh(boxG(0.06, 1.08, T.l * 0.76), glassMat, halfW - 0.02, 2.08, -0.55, false),
    // Seats visible inside
    makeMesh(boxG(0.74, 0.5, T.l * 0.66), seatMat, -T.w * 0.28, 1.48, -0.25, false),
    makeMesh(boxG(0.74, 0.5, T.l * 0.62), seatMat, T.w * 0.28, 1.48, -0.45, false)
  );

  // Side "eBUS" green branding strip & LED destination header
  const addCachedLabel = (txt, x, y, z, ry, w, h, bg, fg, px) => {
    const key = `ebus|${txt}|${bg}|${fg}`;
    let mat = PLATE_MAT_CACHE.get(key);
    if (!mat) {
      const tex = createSignTexture(txt, 384, 64, bg, fg, px);
      mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      PLATE_MAT_CACHE.set(key, mat);
    }
    const m = makeMesh(planeG(w, h), mat, x, y, z, false);
    m.rotation.y = ry;
    g.add(m);
  };
  addCachedLabel('Panipat e-Bus · Gharaunda', 0, 2.58, halfL + 0.07, 0, 1.85, 0.28, '#10141a', '#facc15', 22);
  addCachedLabel('eBUS · GREEN PANIPAT', -halfW - 0.02, 1.05, 0, -Math.PI / 2, 2.4, 0.34, '#28963c', '#ffffff', 24);
  addCachedLabel('eBUS · GREEN PANIPAT', halfW + 0.02, 1.05, 0, Math.PI / 2, 2.4, 0.34, '#28963c', '#ffffff', 24);

  // Functional curbside door pivot
  const doorPivot = new THREE.Group();
  doorPivot.position.set(halfW - 0.02, 0.5, halfL - 1.35);
  doorPivot.add(
    makeMesh(boxG(0.08, 1.9, 0.94), greenMat, 0, 0.95, 0.47, false),
    makeMesh(boxG(0.1, 1.0, 0.72), glassMat, 0, 1.35, 0.47, false)
  );
  g.add(doorPivot);
  g.userData = g.userData || {};
  g.userData._doorPivot = doorPivot;

  // Modern angular LED headlights & rear tail pods
  [-1, 1].forEach((a) => {
    g.add(
      makeMesh(boxG(0.42, 0.16, 0.08), hl, a * T.w * 0.34, 0.76, halfL + 0.03, false),
      makeMesh(boxG(0.12, 0.14, 0.08), a > 0 ? indR : indL, a * T.w * 0.45, 0.76, halfL + 0.03, false),
      makeMesh(boxG(0.36, 0.2, 0.08), bl, a * T.w * 0.34, 0.85, -halfL - 0.02, false),
      makeMesh(boxG(0.12, 0.12, 0.08), revL, a * T.w * 0.2, 0.85, -halfL - 0.02, false)
    );
  });

  // Wheels + Mirrors
  [T.l * 0.31, -T.l * 0.29].forEach((wz) => {
    [-1, 1].forEach((s) => addWheel(g, s * (halfW - 0.05), 0.46, wz, 0.46, 0.3, tireMat, rimMat));
  });
  [-1, 1].forEach((s) => {
    g.add(makeMesh(boxG(0.14, 0.28, 0.1), darkMat, s * (halfW + 0.18), 2.1, halfL - 0.25, false));
  });
  addPlate(g, 0, 0.56, halfL + 0.05, 0, 'HR 06 EV 2026');
  addPlate(g, 0, 0.56, -halfL - 0.05, Math.PI, 'HR 06 EV 2026');
  return g;
}

function buildHaryanaRoadwaysGreenBus(T, hl, bl, indL, indR, revL) {
  const g = new THREE.Group();
  const tireMat = SHARED_MATS.tire;
  const rimMat = SHARED_MATS.rim;
  const darkMat = SHARED_MATS.trim;
  const glassMat = SHARED_MATS.glass;
  const greenMat = makeMat(0x15803d, { roughness: 0.32, metalness: 0.35 });
  const limeStripeMat = makeMat(0xfacc15, { roughness: 0.45 });
  const whiteMat = makeMat(0xf4f7f5, { roughness: 0.42 });
  const seatMat = SHARED_MATS.busSeat || (SHARED_MATS.busSeat = makeMat(0x2a4e8c));
  const halfW = T.w * 0.5;
  const halfL = T.l * 0.5;

  // Lower deep Haryana emerald green skirt + silver-white upper body + yellow express stripe
  g.add(
    makeMesh(boxG(T.w, 0.98, T.l), greenMat, 0, 0.9, 0),
    makeMesh(boxG(T.w + 0.03, 0.14, T.l + 0.02), limeStripeMat, 0, 1.38, 0, false),
    makeMesh(boxG(T.w + 0.04, 0.22, T.l * 0.98), darkMat, 0, 0.45, 0, false),
    // Front & rear lower green contoured bumpers
    makeMesh(boxG(T.w + 0.06, 0.34, 0.2), greenMat, 0, 0.48, halfL + 0.04),
    makeMesh(boxG(T.w + 0.06, 0.34, 0.2), greenMat, 0, 0.48, -halfL - 0.04),
    // Silver-white passenger deck + green header + rooftop luggage/AC pods
    makeMesh(boxG(T.w, 0.26, T.l), whiteMat, 0, 2.75, 0),
    makeMesh(boxG(T.w * 0.72, 0.2, T.l * 0.52), greenMat, 0, 2.94, 0.1, false),
    // Front & rear pillars + blacked-out flush glass surround
    makeMesh(boxG(T.w * 0.96, 1.36, 0.14), darkMat, 0, 2.02, halfL - 0.04, false),
    makeMesh(boxG(T.w * 0.88, 1.12, 0.06), glassMat, 0, 2.0, halfL + 0.03, false),
    makeMesh(boxG(T.w, 1.22, 0.2), greenMat, 0, 2.08, -halfL + 0.1),
    makeMesh(boxG(0.06, 1.04, T.l * 0.84), glassMat, -halfW + 0.02, 2.08, -0.1, false),
    makeMesh(boxG(0.06, 1.04, T.l * 0.74), glassMat, halfW - 0.02, 2.08, -0.5, false),
    // Interior seats, driver & passengers
    makeMesh(boxG(0.75, 0.52, T.l * 0.66), seatMat, -T.w * 0.28, 1.48, -0.25, false),
    makeMesh(boxG(0.75, 0.52, T.l * 0.62), seatMat, T.w * 0.28, 1.48, -0.45, false)
  );

  // Side pillars between window bays
  for (let i = -3; i <= 3; i++) {
    g.add(makeMesh(boxG(0.08, 1.08, 0.12), whiteMat, -halfW - 0.01, 2.08, i * 1.15, false));
    if (i < 3) {
      g.add(makeMesh(boxG(0.08, 1.08, 0.12), whiteMat, halfW + 0.01, 2.08, i * 1.15 - 0.4, false));
    }
  }

  // Haryana Roadways bilingual signage
  const addCachedLabel = (txt, x, y, z, ry, w, h, bg, fg, px) => {
    const key = `hrg|${txt}|${bg}|${fg}`;
    let mat = PLATE_MAT_CACHE.get(key);
    if (!mat) {
      const tex = createSignTexture(txt, 512, 72, bg, fg, px);
      mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      PLATE_MAT_CACHE.set(key, mat);
    }
    const m = makeMesh(planeG(w, h), mat, x, y, z, false);
    m.rotation.y = ry;
    g.add(m);
  };
  addCachedLabel('हरियाणा रोडवेज · PANIPAT - KARNAL - SONIPAT', 0, 2.58, halfL + 0.06, 0, 2.15, 0.28, '#0b3b1e', '#fde047', 22);
  addCachedLabel('HARYANA ROADWAYS · इंटरसिटी एक्सप्रेस', -halfW - 0.02, 1.02, 0, -Math.PI / 2, 3.6, 0.38, '#15803d', '#ffffff', 24);
  addCachedLabel('HARYANA ROADWAYS · इंटरसिटी एक्सप्रेस', halfW + 0.02, 1.02, 0, Math.PI / 2, 3.6, 0.38, '#15803d', '#ffffff', 24);

  // Curbside animated door pivot
  const doorPivot = new THREE.Group();
  doorPivot.position.set(halfW - 0.02, 0.5, halfL - 1.38);
  doorPivot.add(
    makeMesh(boxG(0.08, 1.9, 0.94), greenMat, 0, 0.95, 0.47, false),
    makeMesh(boxG(0.1, 0.95, 0.72), glassMat, 0, 1.35, 0.47, false)
  );
  g.add(doorPivot);
  g.userData = g.userData || {};
  g.userData._doorPivot = doorPivot;

  [-1, 1].forEach((a) => {
    g.add(
      makeMesh(boxG(0.42, 0.16, 0.08), hl, a * T.w * 0.34, 0.78, halfL + 0.04, false),
      makeMesh(boxG(0.12, 0.14, 0.08), a > 0 ? indR : indL, a * T.w * 0.45, 0.78, halfL + 0.04, false),
      makeMesh(boxG(0.36, 0.2, 0.08), bl, a * T.w * 0.34, 0.85, -halfL - 0.03, false),
      makeMesh(boxG(0.12, 0.12, 0.08), revL, a * T.w * 0.2, 0.85, -halfL - 0.03, false),
      makeMesh(boxG(0.14, 0.28, 0.1), darkMat, a * (halfW + 0.18), 2.1, halfL - 0.25, false)
    );
  });

  [T.l * 0.31, -T.l * 0.29].forEach((wz) => {
    [-1, 1].forEach((s) => addWheel(g, s * (halfW - 0.05), 0.46, wz, 0.46, 0.3, tireMat, rimMat));
  });
  addPlate(g, 0, 0.56, halfL + 0.16, 0, 'HR 06 GV 4401');
  addPlate(g, 0, 0.56, -halfL - 0.16, Math.PI, 'HR 06 GV 4401');
  return g;
}

function buildBus(T, pm, hl, bl, indL, indR, revL) {
  if ((T.livery || 'roadways') === 'roadways') {
    return buildHaryanaRoadwaysBus(T, hl, bl, indL, indR, revL);
  }
  if (T.livery === 'hrgreen') {
    return buildHaryanaRoadwaysGreenBus(T, hl, bl, indL, indR, revL);
  }
  if (T.livery === 'ebus') {
    return buildElectricBus(T, pm, hl, bl, indL, indR, revL);
  }
  const g = new THREE.Group();
  const tireMat = SHARED_MATS.tire;
  const rimMat = SHARED_MATS.rim;
  const darkMat = SHARED_MATS.trim;
  const glassMat = SHARED_MATS.glass;
  const seatMat = SHARED_MATS.busSeat || (SHARED_MATS.busSeat = makeMat(0x2a4e8c));
  const livery = T.livery || 'city';
  const stripeCol = livery === 'city' ? 0xe5a93c : 0xd96b27;

  // Lower body + roof + side window pillars
  g.add(
    makeMesh(boxG(T.w, 1.15, T.l), pm, 0, 0.95, 0),
    makeMesh(boxG(T.w + 0.02, 0.22, T.l + 0.01), makeMat(stripeCol), 0, 1.38, 0, false),
    makeMesh(boxG(T.w, 0.28, T.l), SHARED_MATS.roofCream || (SHARED_MATS.roofCream = makeMat(0xf0ece0)), 0, 2.72, 0),
    // Front & Rear corner pillars
    makeMesh(boxG(T.w, 1.15, 0.2), pm, 0, 2.08, T.l / 2 - 0.1),
    makeMesh(boxG(T.w, 1.15, 0.2), pm, 0, 2.08, -T.l / 2 + 0.1),
    // Panoramic Windshield
    makeMesh(boxG(T.w * 0.88, 1.0, 0.08), glassMat, 0, 2.1, T.l / 2 + 0.01, false),
    // Side windows
    makeMesh(boxG(0.06, 0.95, T.l * 0.88), glassMat, -T.w / 2 + 0.02, 2.1, 0, false),
    makeMesh(boxG(0.06, 0.95, T.l * 0.88), glassMat, T.w / 2 - 0.02, 2.1, 0, false),
    // Front & Rear bumpers
    makeMesh(boxG(T.w + 0.06, 0.24, 0.18), darkMat, 0, 0.45, T.l / 2 + 0.05),
    makeMesh(boxG(T.w + 0.06, 0.24, 0.18), darkMat, 0, 0.45, -T.l / 2 - 0.05),
    // Merged left & right interior seat rows visible through tinted windows (cuts 12 draw calls per bus)
    makeMesh(boxG(0.75, 0.52, T.l * 0.68), seatMat, -T.w * 0.28, 1.48, 0, false),
    makeMesh(boxG(0.75, 0.52, T.l * 0.68), seatMat, T.w * 0.28, 1.48, 0, false)
  );

  // Destination board above windshield
  const destTxt = livery === 'roadways' ? 'हरियाणा रोडवेज · पानीपत' : livery === 'city' ? 'PANIPAT CITY BUS' : 'DELUXE COACH';
  let destMat = PLATE_MAT_CACHE.get(destTxt);
  if (!destMat) {
    const destTex = createSignTexture(destTxt, 384, 64, '#111419', '#ffd070', 26);
    destMat = new THREE.MeshBasicMaterial({ map: destTex });
    PLATE_MAT_CACHE.set(destTxt, destMat);
  }
  const destM = makeMesh(planeG(1.75, 0.32), destMat, 0, 2.72, T.l / 2 + 0.02, false);
  g.add(destM);

  // Side mirrors & entry doors
  [-1, 1].forEach((s) => {
    g.add(makeMesh(boxG(0.14, 0.28, 0.1), darkMat, s * (T.w / 2 + 0.18), 2.1, T.l / 2 - 0.25, false));
  });
  g.add(makeMesh(boxG(0.08, 1.85, 0.95), darkMat, T.w / 2 + 0.01, 1.35, T.l * 0.32, false));

  // Wheels
  [T.l * 0.32, -T.l * 0.3].forEach((wz) => {
    [-1, 1].forEach((s) => addWheel(g, s * (T.w / 2 - 0.05), 0.46, wz, 0.46, 0.3, tireMat, rimMat));
  });

  // Headlights, Taillights & Plates
  [-1, 1].forEach((a) => {
    g.add(
      makeMesh(boxG(0.38, 0.18, 0.08), hl, a * T.w * 0.34, 0.78, T.l / 2 + 0.02, false),
      makeMesh(boxG(0.38, 0.22, 0.08), bl, a * T.w * 0.34, 0.85, -T.l / 2 - 0.02, false)
    );
  });
  addPlate(g, 0, 0.62, T.l / 2 + 0.06, 0, 'HR 06 PA 0108');
  addPlate(g, 0, 0.62, -T.l / 2 - 0.06, Math.PI, 'HR 06 PA 0108');
  return g;
}

function buildTruckOrTractor(type, T, pm, hl, bl) {
  const g = new THREE.Group();
  const tireMat = SHARED_MATS.tire;
  const rimMat = SHARED_MATS.rim;
  const darkMat = SHARED_MATS.trim;
  const glassMat = SHARED_MATS.glass;

  if (type === 'tractor') {
    g.add(
      makeMesh(boxG(0.92, 0.75, 1.55), pm, 0, 0.95, 0.45),
      makeMesh(boxG(1.1, 0.35, 0.95), darkMat, 0, 0.78, -0.55),
      makeMesh(boxG(0.55, 0.32, 0.45), makeMat(0x222), 0, 1.1, -0.65),
      makeMesh(cylG(0.05, 0.06, 0.95, 8), darkMat, 0.35, 1.55, 0.65, false)
    );
    addWheel(g, -0.68, 0.34, 0.95, 0.34, 0.22, tireMat, rimMat);
    addWheel(g, 0.68, 0.34, 0.95, 0.34, 0.22, tireMat, rimMat);
    addWheel(g, -0.78, 0.65, -0.72, 0.65, 0.34, tireMat, rimMat);
    addWheel(g, 0.78, 0.65, -0.72, 0.65, 0.34, tireMat, rimMat);
    [-1, 1].forEach((a) =>
      g.add(
        makeMesh(sphG(0.1, 8, 6), hl, a * 0.36, 0.95, 1.24, false),
        makeMesh(boxG(0.16, 0.1, 0.06), bl, a * 0.45, 0.85, -1.05, false)
      )
    );
    return g;
  }

  const style = T.truckStyle || 'cargo';
  const cabZ = T.l * 0.34;
  const cabL = 1.95;

  // Chassis frame + Cab
  g.add(
    makeMesh(boxG(T.w * 0.8, 0.26, T.l * 0.94), darkMat, 0, 0.56, 0),
    makeMesh(boxG(T.w * 0.94, 1.65, cabL), pm, 0, 1.48, cabZ),
    makeMesh(boxG(T.w * 0.84, 0.68, 0.08), glassMat, 0, 1.78, cabZ + cabL / 2 + 0.01, false),
    makeMesh(boxG(T.w, 0.26, 0.2), darkMat, 0, 0.52, T.l / 2, false)
  );
  [-1, 1].forEach((s) =>
    g.add(makeMesh(boxG(0.12, 0.32, 0.08), darkMat, s * (T.w * 0.52), 1.65, cabZ + cabL * 0.35, false))
  );

  // Cargo Body
  const bedL = T.l - cabL - 0.45;
  const bedZ = -T.l / 2 + bedL / 2;
  if (style === 'container') {
    g.add(makeMesh(boxG(T.w, 2.05, bedL), makeMat(0x28548a, { metalness: 0.4, roughness: 0.5 }), 0, 1.72, bedZ));
  } else if (style === 'delivery') {
    g.add(makeMesh(boxG(T.w, 1.65, bedL), makeMat(0xf4f4f0), 0, 1.52, bedZ));
  } else {
    // Decorated Indian cargo truck open bed + painted top carrier
    g.add(
      makeMesh(boxG(T.w, 1.25, bedL), makeMat(0x8a4a24), 0, 1.32, bedZ),
      makeMesh(boxG(T.w + 0.02, 0.22, bedL + 0.02), makeMat(0xe8c32a), 0, 1.85, bedZ, false),
      makeMesh(boxG(T.w * 0.88, 0.35, 0.8), makeMat(0xc0392b), 0, 2.45, cabZ)
    );
  }

  // Wheels (Front + Rear axles)
  addWheel(g, -T.w * 0.46, 0.45, cabZ, 0.45, 0.28, tireMat, rimMat);
  addWheel(g, T.w * 0.46, 0.45, cabZ, 0.45, 0.28, tireMat, rimMat);
  [-T.l * 0.28, -T.l * 0.42].forEach((rz) => {
    if (style === 'delivery' && rz < -T.l * 0.35) return;
    addWheel(g, -T.w * 0.46, 0.45, rz, 0.45, 0.32, tireMat, rimMat);
    addWheel(g, T.w * 0.46, 0.45, rz, 0.45, 0.32, tireMat, rimMat);
  });

  [-1, 1].forEach((a) =>
    g.add(
      makeMesh(boxG(0.32, 0.16, 0.08), hl, a * T.w * 0.34, 0.82, T.l / 2 + 0.02, false),
      makeMesh(boxG(0.32, 0.16, 0.08), bl, a * T.w * 0.34, 0.72, -T.l / 2 - 0.01, false)
    )
  );
  addPlate(g, 0, 0.52, T.l / 2 + 0.11, 0, 'HR 06 TR 8812');
  addPlate(g, 0, 0.56, -T.l / 2 - 0.02, Math.PI, 'HR 06 TR 8812');
  return g;
}

export function createCarMesh(type, x, z, heading, paintHex = null, opts = {}) {
  const T = CAR_TYPES[type] || CAR_TYPES.hatch;
  const sharedLights = !!opts.sharedLights;
  const paintOpts = {
    roughness: T.category === 'car' ? 0.22 : 0.32,
    metalness: T.category === 'car' ? 0.62 : 0.55,
  };
  const pm = sharedLights
    ? makeMat(paintHex !== null ? paintHex : T.c, paintOpts)
    : new THREE.MeshStandardMaterial({ color: paintHex !== null ? paintHex : T.c, ...paintOpts });
  const hl = sharedLights ? SHARED_AI_LIGHTS.hl : makeMat(0xfff6d0, { emissive: 0xffeeaa, emissiveIntensity: 0 });
  const bl = sharedLights ? SHARED_AI_LIGHTS.bl : makeMat(0x550000, { emissive: 0xff0000, emissiveIntensity: 0.2 });
  const indL = sharedLights ? SHARED_AI_LIGHTS.ind : makeMat(0x664000, { emissive: 0xff9f1a, emissiveIntensity: 0 });
  const indR = sharedLights ? SHARED_AI_LIGHTS.ind : makeMat(0x664000, { emissive: 0xff9f1a, emissiveIntensity: 0 });
  const revL = sharedLights ? SHARED_AI_LIGHTS.rev : makeMat(0x555555, { emissive: 0xffffff, emissiveIntensity: 0 });

  let g;
  if (T.category === 'bike') {
    g = buildTwoWheeler(type, T, pm, hl, bl, indL, indR);
  } else if (T.category === 'auto') {
    g = buildAutoRickshaw(T, pm, hl, bl);
  } else if (T.category === 'bus') {
    g = buildBus(T, pm, hl, bl, indL, indR, revL);
  } else if (T.category === 'truck' || T.category === 'tractor') {
    g = buildTruckOrTractor(type, T, pm, hl, bl);
  } else {
    g = buildPassengerCar(type, T, pm, hl, bl, indL, indR, revL);
  }

  const doorPivot = g.userData?._doorPivot || null;
  const wheelReg = g.userData?._wheelReg || null;
  const steeringWheel = g.userData?._steeringWheel || null;
  const dynamicNodes = g.userData?._dynamicNodes || null;
  const detailMeshes = [];
  // Freeze static child mesh matrices while keeping dynamic steering/wheel pivots live
  g.traverse((ch) => {
    const isDynamic = dynamicNodes?.has(ch) || dynamicNodes?.has(ch.parent);
    if (ch !== g && ch !== doorPivot && ch.parent !== doorPivot && !isDynamic) {
      ch.updateMatrix();
      ch.matrixAutoUpdate = false;
      if (ch.isMesh && ch.geometry) {
        if (!ch.geometry.boundingBox) ch.geometry.computeBoundingBox?.();
        const box = ch.geometry.boundingBox;
        if (box) {
          if (sharedLights && ch.castShadow && box.max.z - box.min.z < 1.2) {
            ch.castShadow = false;
          }
          const span = Math.max(
            (box.max.x - box.min.x) * Math.abs(ch.scale.x),
            (box.max.y - box.min.y) * Math.abs(ch.scale.y),
            (box.max.z - box.min.z) * Math.abs(ch.scale.z)
          );
          if (
            span < 0.68 &&
            ch.geometry.type !== 'CylinderGeometry' &&
            ch.material !== pm &&
            ch.material !== hl &&
            ch.material !== bl
          ) {
            detailMeshes.push(ch);
          }
        }
      }
    }
  });
  g.rotation.order = 'YXZ';
  g.position.set(x, 0, z);
  g.rotation.y = heading;
  g.userData = {
    isVehicle: true,
    _sharedLights: sharedLights,
    _detailMeshes: detailMeshes,
    _lodDetail: true,
    type,
    T,
    pm,
    hl,
    bl,
    indL,
    indR,
    revL,
    doorPivot,
    wheelReg,
    steeringWheel,
    h: heading,
    v: 0,
    pi: 0,
    fuel: 100,
    cond: 100,
    eng: false,
    gear: 'N',
    home: { x, z, h: heading },
  };
  return g;
}

export function setVehicleLod(car, showDetail) {
  const ud = car?.userData;
  if (!ud?._detailMeshes || ud._lodDetail === showDetail) return;
  ud._lodDetail = showDetail;
  const arr = ud._detailMeshes;
  for (let i = 0; i < arr.length; i++) {
    arr[i].visible = showDetail;
  }
}
