import * as THREE from 'three';
import {
  DIALOGUE_NPCS,
  NPC_ROLES,
  PEDESTRIAN_COLORS,
  SKIN_TONES,
} from '@/game/data/characters/npcsData';
import { MANDI_CENTER } from '@/constants/gameConstants';
import { createSeededRandom, normalizeAngle } from '@/utils/math';
import { createCanvasTexture } from '@/utils/proceduralTextures';

const NPC_MAT_CACHE = new Map();
const makeMat = (c, opts = {}) => {
  if (!opts.emissive && !opts.map) {
    const key = `${c}|${opts.roughness ?? 0.78}`;
    if (NPC_MAT_CACHE.has(key)) return NPC_MAT_CACHE.get(key);
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, ...opts });
    NPC_MAT_CACHE.set(key, m);
    return m;
  }
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, ...opts });
};

const getFaceMaterial = (skinHex, variant = 0, stubble = false) => {
  const key = `face|${skinHex}|${variant % 3}|${stubble ? 1 : 0}`;
  if (NPC_MAT_CACHE.has(key)) return NPC_MAT_CACHE.get(key);
  const col = new THREE.Color(skinHex);
  const baseCss = `#${col.getHexString()}`;
  const shadeCss = `#${col.clone().multiplyScalar(0.76).getHexString()}`;
  const lipCss = `#${col.clone().lerp(new THREE.Color(0x9a4c44), 0.55).getHexString()}`;
  const tex = createCanvasTexture(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = baseCss;
      g.fillRect(0, 0, w, h);
      const cx = w * 0.25; // +Z forward face meridian on SphereGeometry UV
      const cy = h * 0.52;

      // Subtle cheekbone warmth & under-jaw shading
      const cheekGrad = g.createRadialGradient(cx, cy - 2, 3, cx, cy, 22);
      cheekGrad.addColorStop(0, baseCss);
      cheekGrad.addColorStop(1, shadeCss);
      g.globalAlpha = 0.26;
      g.fillStyle = cheekGrad;
      g.fillRect(cx - 22, cy - 18, 44, 38);
      g.globalAlpha = 1;

      if (stubble) {
        g.fillStyle = 'rgba(28, 22, 18, 0.22)';
        g.beginPath();
        g.ellipse(cx, cy + 12, 13, 9, 0, 0, Math.PI * 2);
        g.fill();
      }

      // Almond eyes: sclera + brown/dark iris + highlight catchlight + arched eyebrows
      [-5.2, 5.2].forEach((ox) => {
        const ex = cx + ox;
        const ey = cy - 4;
        g.fillStyle = '#f3ece4';
        g.beginPath();
        g.ellipse(ex, ey, 3.0, 1.8, 0, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = '#24160e';
        g.beginPath();
        g.arc(ex, ey, 1.45, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = '#ffffff';
        g.fillRect(ex - 0.5, ey - 0.8, 0.8, 0.8);

        g.strokeStyle = '#1b1410';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(ex - 3.2, ey - 3.4);
        g.quadraticCurveTo(ex, ey - 4.7, ex + 3.2, ey - 3.4);
        g.stroke();
      });

      // Nose bridge shadow
      g.strokeStyle = shadeCss;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(cx, cy - 4);
      g.lineTo(cx, cy + 3);
      g.stroke();

      // Natural expressive mouth / lips (smile, relaxed neutral, thoughtful)
      g.strokeStyle = lipCss;
      g.lineWidth = 1.9;
      g.beginPath();
      if (variant % 3 === 0) {
        g.moveTo(cx - 4.0, cy + 8.0);
        g.quadraticCurveTo(cx, cy + 10.6, cx + 4.0, cy + 8.0);
      } else if (variant % 3 === 1) {
        g.moveTo(cx - 3.8, cy + 8.6);
        g.quadraticCurveTo(cx, cy + 9.2, cx + 3.8, cy + 8.6);
      } else {
        g.moveTo(cx - 3.6, cy + 8.8);
        g.quadraticCurveTo(cx, cy + 8.2, cx + 3.6, cy + 8.8);
      }
      g.stroke();
    },
    key
  );
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 });
  NPC_MAT_CACHE.set(key, mat);
  return mat;
};

const NPC_GEO_CACHE = new Map();
const getCachedGeo = (key, factory) => {
  let g = NPC_GEO_CACHE.get(key);
  if (!g) {
    g = factory();
    NPC_GEO_CACHE.set(key, g);
  }
  return g;
};

const makeMesh = (g, m, x = 0, y = 0, z = 0, sh = false) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  return o;
};

const ROLE_STYLES = {
  casual: (c) => ({ shirt: c, pants: 0x263248, shoe: 0x222222, hair: 0x111111, collar: true }),
  salwar: (c) => ({ shirt: c, pants: 0xf0ece0, shoe: 0x6b4423, hair: 0x111111, tunic: true, dupatta: 0xe5a93c, bindi: true }),
  saree: (c) => ({ shirt: c, pants: c, shoe: 0x6b4423, hair: 0x111111, saree: true, dupatta: 0xf4d06f, bindi: true }),
  student: () => ({ shirt: 0xf2f4f8, pants: 0x1e2c4a, shoe: 0x111111, hair: 0x111111, backpack: 0x2563eb, collar: true }),
  office: () => ({ shirt: 0xd8e0ea, pants: 0x1f242d, shoe: 0x1a1512, hair: 0x181818, tie: 0x8b1e24, collar: true }),
  police: () => ({ shirt: 0xc29b61, pants: 0x9e7b47, shoe: 0x1a1512, hair: 0x111111, cap: 0x8b6a3c, collar: true }),
  railway: () => ({ shirt: 0xeaf0f6, pants: 0x1d2b44, shoe: 0x181818, hair: 0x181818, vest: 0xea7a1a, cap: 0x1d2b44 }),
  shopkeeper: () => ({ shirt: 0xf4efe4, pants: 0x8a7d6a, shoe: 0x6b4423, hair: 0x444444, tunic: true }),
  delivery: () => ({ shirt: 0xe85a20, pants: 0x202630, shoe: 0x181818, hair: 0x111111, backpack: 0xe85a20, cap: 0xe85a20 }),
  haryanvi: (c) => ({ shirt: 0xf7f5ee, pants: 0xf2efe6, shoe: 0x6b3e1b, hair: 0x222222, tunic: true, pagri: c || 0xe5a93c, moustache: true }),
  kid: (c) => ({ shirt: c, pants: 0x1e3a5f, shoe: 0x181818, hair: 0x111111, heightScale: 0.72, backpack: 0xef4444 }),
};

export function createPersonRig(scene, shirtColor, pantsColor, skinColor, phaseOffset = 0, options = {}) {
  const {
    role = 'casual',
    bodyScale = 1.0,
    elder = false,
    usingPhone = false,
    idleBehavior = 'stand',
  } = options;

  const styleFn = ROLE_STYLES[role] || ROLE_STYLES.casual;
  const st = styleFn(shirtColor);
  const finalPants = pantsColor || st.pants;
  const hairCol = elder ? 0xc2c6cc : st.hair;
  const hScale = st.heightScale || (elder ? 0.96 : 1.0);

  const g = new THREE.Group();
  g.userData.isNpc = true;
  const shirtM = makeMat(st.shirt);
  const pantsM = makeMat(finalPants);
  const skinM = makeMat(skinColor, { roughness: 0.6 });
  const shoeM = makeMat(st.shoe, { roughness: 0.6 });
  const unitBox = getCachedGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const scaledBox = (w, h, d, mat, x, y, z, sh = false) => {
    const m = makeMesh(unitBox, mat, x, y, z, sh);
    m.scale.set(w, h, d);
    return m;
  };

  // Natural shoulder & chest/waist shaping + collar trim (reusing 1 shared BoxGeometry VBO across all NPCs)
  const torso = new THREE.Group();
  torso.position.set(0, 1.24, 0);
  torso.add(
    scaledBox(0.44 * bodyScale, 0.28, 0.24 * bodyScale, shirtM, 0, 0.16, 0),
    scaledBox(0.36 * bodyScale, 0.18, 0.21 * bodyScale, shirtM, 0, -0.04, 0),
    scaledBox(0.38 * bodyScale, 0.2, 0.21 * bodyScale, st.tunic || st.saree ? shirtM : pantsM, 0, -0.22, 0)
  );
  if (st.collar) {
    torso.add(scaledBox(0.2 * bodyScale, 0.06, 0.22 * bodyScale, makeMat(0xf8fafc), 0, 0.31, 0.01, false));
  }

  if (st.tunic) {
    torso.add(scaledBox(0.41 * bodyScale, 0.26, 0.24 * bodyScale, shirtM, 0, -0.14, 0));
  }
  if (st.dupatta) {
    const sash = scaledBox(0.11, 0.56, 0.26, makeMat(st.dupatta), 0.04, 0.05, 0, false);
    sash.rotation.z = -0.35;
    torso.add(sash);
  }
  if (st.saree) {
    const skirt = makeMesh(getCachedGeo('sareeSkirt', () => new THREE.CylinderGeometry(0.2, 0.24, 0.72, 10)), shirtM, 0, -0.52, 0);
    skirt.scale.set(bodyScale, 1, bodyScale);
    torso.add(skirt);
  }
  if (st.tie) {
    torso.add(scaledBox(0.06, 0.28, 0.02, makeMat(st.tie), 0, 0.12, 0.125, false));
  }
  if (st.vest) {
    torso.add(scaledBox(0.44 * bodyScale, 0.34, 0.25 * bodyScale, makeMat(st.vest), 0, 0.1, 0, false));
  }
  if (st.backpack) {
    torso.add(scaledBox(0.32, 0.38, 0.18, makeMat(st.backpack), 0, 0.08, -0.19));
  }

  // Head + Textured Realistic Facial Features (eyes, eyebrows, nose bridge, expressive lips) + Hair Styles
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.76, 0);
  const exprVar = Math.floor(phaseOffset * 10) % 3;
  const hasStubble = !elder && !st.saree && role !== 'salwar' && role !== 'kid' && exprVar === 1;
  const faceMat = getFaceMaterial(skinColor, exprVar, hasStubble);
  const cranium = makeMesh(getCachedGeo('cranium', () => new THREE.SphereGeometry(0.175, 14, 12)), faceMat, 0, 0, 0, true);
  cranium.scale.set(0.92, 1.08, 0.96);
  const hairVariant = Math.floor(phaseOffset * 7) % 3;
  const hairMesh = makeMesh(
    getCachedGeo(
      `hair_${hairVariant}`,
      () => new THREE.SphereGeometry(0.186, 12, 9, 0, Math.PI * 2, 0, hairVariant === 1 ? Math.PI * 0.58 : Math.PI * 0.52)
    ),
    makeMat(hairCol),
    hairVariant === 2 ? 0.012 : 0,
    0.032,
    -0.012
  );
  headGroup.add(cranium, hairMesh);
  const detailMeshes = [];
  const scleraGeo = getCachedGeo('sclera', () => new THREE.SphereGeometry(0.025, 6, 5));
  const pupilGeo = getCachedGeo('pupil', () => new THREE.SphereGeometry(0.015, 5, 4));
  const earGeo = getCachedGeo('ear', () => new THREE.SphereGeometry(0.032, 6, 5));
  const noseGeo = getCachedGeo('nose', () => new THREE.ConeGeometry(0.022, 0.052, 6));
  const browGeo = getCachedGeo('brow', () => new THREE.BoxGeometry(0.048, 0.012, 0.014));
  const lipGeo = getCachedGeo('lip', () => new THREE.BoxGeometry(0.052, 0.014, 0.014));
  const scleraMat = makeMat(0xf4eee6);
  const eyeMat = makeMat(0x1f140d);
  const lipMat = makeMat(0x9a5149);
  [-1, 1].forEach((s) => {
    const scl = makeMesh(scleraGeo, scleraMat, s * 0.058, 0.022, 0.148, false);
    const iris = makeMesh(pupilGeo, eyeMat, s * 0.058, 0.022, 0.163, false);
    const brow = makeMesh(browGeo, makeMat(hairCol), s * 0.058, 0.058, 0.156, false);
    brow.rotation.z = s * -0.06;
    const ear = makeMesh(earGeo, skinM, s * 0.164, -0.01, 0, false);
    detailMeshes.push(scl, iris, brow, ear);
    headGroup.add(scl, iris, brow, ear);
  });
  const nose = makeMesh(noseGeo, skinM, 0, -0.008, 0.172, false);
  nose.rotation.x = Math.PI / 2;
  const lip = makeMesh(lipGeo, lipMat, 0, -0.068, 0.158, false);
  detailMeshes.push(nose, lip);
  headGroup.add(nose, lip);
  if (st.bindi) {
    const bindi = makeMesh(getCachedGeo('bindi', () => new THREE.SphereGeometry(0.013, 4, 4)), makeMat(0xdc2626), 0, 0.055, 0.168, false);
    detailMeshes.push(bindi);
    headGroup.add(bindi);
  }
  if (st.moustache || elder) {
    const stache = makeMesh(getCachedGeo('stache', () => new THREE.BoxGeometry(0.085, 0.018, 0.022)), makeMat(hairCol), 0, -0.048, 0.168, false);
    detailMeshes.push(stache);
    headGroup.add(stache);
  }
  if (st.pagri) {
    const pagriMat = makeMat(st.pagri, { roughness: 0.75 });
    headGroup.add(
      makeMesh(getCachedGeo('pagriBase', () => new THREE.CylinderGeometry(0.205, 0.195, 0.13, 10)), pagriMat, 0, 0.09, 0, false),
      makeMesh(getCachedGeo('pagriCrown', () => new THREE.SphereGeometry(0.195, 10, 6)), pagriMat, 0, 0.14, 0, false)
    );
  }
  if (st.cap) {
    headGroup.add(
      makeMesh(getCachedGeo('cap', () => new THREE.CylinderGeometry(0.17, 0.18, 0.09, 10)), makeMat(st.cap), 0, 0.13, 0, false),
      makeMesh(getCachedGeo('visor', () => new THREE.BoxGeometry(0.22, 0.02, 0.14)), eyeMat, 0, 0.1, 0.16, false)
    );
  }
  if (st.saree || role === 'salwar') {
    headGroup.add(makeMesh(getCachedGeo('bun', () => new THREE.SphereGeometry(0.075, 6, 5)), makeMat(hairCol), 0, -0.02, -0.19, false));
  }

  const neck = makeMesh(getCachedGeo('neck', () => new THREE.CylinderGeometry(0.058, 0.068, 0.12, 6)), skinM, 0, 1.6, 0, false);

  // Articulated Arms (shared cylinder/hand geometries)
  const upperArmGeo = getCachedGeo('uarm', () => new THREE.CylinderGeometry(0.056, 0.05, 0.26, 6));
  const forearmGeo = getCachedGeo('farm', () => new THREE.CylinderGeometry(0.048, 0.04, 0.25, 6));
  const handGeo = getCachedGeo('hand', () => new THREE.SphereGeometry(0.048, 6, 5));
  const makeArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.28 * bodyScale, 1.48, 0);
    sh.add(makeMesh(upperArmGeo, shirtM, 0, -0.13, 0));
    const el = new THREE.Group();
    el.position.set(0, -0.26, 0);
    el.add(
      makeMesh(forearmGeo, role === 'office' || role === 'police' ? shirtM : skinM, 0, -0.125, 0),
      makeMesh(handGeo, skinM, 0, -0.27, 0)
    );
    sh.add(el);
    return { sh, el };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  let phoneMesh = null;
  if (usingPhone) {
    phoneMesh = makeMesh(
      getCachedGeo('phone', () => new THREE.BoxGeometry(0.06, 0.11, 0.014)),
      makeMat(0x11141c, { emissive: 0x47c1eb, emissiveIntensity: 0.9 }),
      0,
      -0.28,
      0.06,
      false
    );
    rightArm.el.add(phoneMesh);
  }

  // Articulated Legs (shared geometries)
  const thighGeo = getCachedGeo('thigh', () => new THREE.CylinderGeometry(0.08, 0.066, 0.42, 7));
  const calfGeo = getCachedGeo('calf', () => new THREE.CylinderGeometry(0.064, 0.05, 0.39, 7));
  const shoeGeo = getCachedGeo('shoe', () => new THREE.BoxGeometry(0.11, 0.08, 0.23));
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115 * bodyScale, 0.86, 0);
    hip.add(makeMesh(thighGeo, pantsM, 0, -0.21, 0, true));
    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    knee.add(
      makeMesh(calfGeo, pantsM, 0, -0.195, 0),
      makeMesh(shoeGeo, shoeM, 0, -0.4, 0.04)
    );
    hip.add(knee);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  g.add(
    torso,
    headGroup,
    neck,
    leftArm.sh,
    rightArm.sh,
    leftLeg.hip,
    rightLeg.hip
  );
  if (elder && !usingPhone) {
    const cane = makeMesh(getCachedGeo('cane', () => new THREE.CylinderGeometry(0.018, 0.016, 0.88, 6)), makeMat(0x6b4423), 0, -0.42, 0.22, false);
    rightArm.el.add(cane);
  }
  if (hScale !== 1.0) {
    g.scale.set(hScale, hScale, hScale);
  }
  scene.add(g);

  return {
    g,
    torso,
    head: headGroup,
    a: leftArm.sh,
    b: rightArm.sh,
    aEl: leftArm.el,
    bEl: rightArm.el,
    c: leftLeg.hip,
    d: rightLeg.hip,
    cKn: leftLeg.knee,
    dKn: rightLeg.knee,
    ph: phaseOffset,
    usingPhone,
    idleBehavior,
    detailMeshes,
    _lodDetail: true,
  };
}

function setNpcDetailLod(o, showDetail) {
  if (!o?.detailMeshes || o._lodDetail === showDetail) return;
  o._lodDetail = showDetail;
  const arr = o.detailMeshes;
  for (let i = 0; i < arr.length; i++) {
    arr[i].visible = showDetail;
  }
}

function animateWalkPose(o, t, speedScale = 1) {
  const s = Math.sin(t * 6 * speedScale + o.ph) * 0.55;
  o.c.rotation.x = s;
  o.d.rotation.x = -s;
  o.cKn.rotation.x = Math.max(0, -Math.cos(t * 6 * speedScale + o.ph)) * 0.48;
  o.dKn.rotation.x = Math.max(0, Math.cos(t * 6 * speedScale + o.ph)) * 0.48;
  o.a.rotation.x = -s * 0.78;
  o.b.rotation.x = s * 0.78;
  o.aEl.rotation.x = -0.25;
  o.bEl.rotation.x = -0.25;
  o.torso.rotation.y = Math.cos(t * 6 * speedScale + o.ph) * 0.05;
  o.head.rotation.y = Math.sin(t * 0.9 + o.ph) * 0.1;
}

export class NPCManager {
  constructor(scene) {
    this.scene = scene;
    this.rnd = createSeededRandom(55);
    this.people = [];
    this.mandiWalkers = [];
    this.districtWalkers = [];
    this.staticPeople = [];
    this.stationPassengers = [];
    this.npcDensity = 1;
    this.npcCullDist = 185;
    this.frameCounter = 0;
    this._hittableCache = null;

    // Story NPCs with distinct roles & idle behaviors
    Object.entries(DIALOGUE_NPCS).forEach(([key, d]) => {
      const o = createPersonRig(
        scene,
        d.c,
        null,
        key === 'sharma' ? 0xa5703f : 0xb98462,
        this.rnd() * 6,
        {
          role: d.role || 'casual',
          elder: key === 'sharma',
          idleBehavior: key === 'sharma' ? 'work' : 'talk',
        }
      );
      o.g.position.set(d.x, 0, d.z);
      this.people.push({ o, key, x: d.x, z: d.z });
    });

    // Diverse ambient city walkers
    for (let i = 0; i < 14; i++) {
      const role = NPC_ROLES[i % NPC_ROLES.length];
      const o = createPersonRig(
        scene,
        PEDESTRIAN_COLORS[i % PEDESTRIAN_COLORS.length],
        null,
        SKIN_TONES[i % SKIN_TONES.length],
        this.rnd() * 6,
        {
          role,
          bodyScale: 0.92 + this.rnd() * 0.16,
          elder: i % 5 === 0,
          usingPhone: i % 4 === 0,
        }
      );
      this.people.push({
        o,
        ax: i % 2,
        line: (Math.floor(this.rnd() * 5) - 2) * 44 + (this.rnd() < 0.5 ? 2.5 : -2.5),
        pos: (this.rnd() - 0.5) * 200,
        dir: this.rnd() < 0.5 ? 1 : -1,
        speed: 1.25 + this.rnd() * 0.45,
      });
    }

    // Sabzi Mandi walkers
    const { x: MX, z: MZ } = MANDI_CENTER;
    for (let i = 0; i < 5; i++) this.addMandiWalker(MX - 19, MX + 19, MZ - 5, false);
    for (let i = 0; i < 5; i++) this.addMandiWalker(MX - 19, MX + 19, MZ + 3, false);
    this.addMandiWalker(MX + 14, MX + 24, MZ + 10, true);
    this.addMandiWalker(MX + 14, MX + 24, MZ + 11.5, true);

    // Civic district & Mall walkers
    for (let i = 0; i < 3; i++) this.addDistrictWalker(181, -148, 183, -104);
    for (let i = 0; i < 4; i++) this.addDistrictWalker(181, -80, 183, -52);
    for (let i = 0; i < 3; i++) this.addDistrictWalker(181, -36, 183, -8);
    for (let i = 0; i < 5; i++) this.addDistrictWalker(196.5, -148, 199, -102);
    for (let i = 0; i < 3; i++) this.addDistrictWalker(196.5, -80, 199, -52);
    for (let i = 0; i < 4; i++) this.addDistrictWalker(203, -34, 234, -9);
    for (let i = 0; i < 3; i++) this.addDistrictWalker(205, -135, 233, -135);
    for (let i = 0; i < 2; i++) this.addDistrictWalker(205, -118, 233, -118);

    // Karnal City pedestrians (Kunjpura Market, Mall Road, Karna Lake Park, Karnal Bus Stand & Sec 7 Colony)
    for (let i = 0; i < 4; i++) this.addDistrictWalker(-95, -953, 105, -953);
    for (let i = 0; i < 2; i++) this.addDistrictWalker(-182, -1025, -182, -975);
    for (let i = 0; i < 2; i++) this.addDistrictWalker(168, -1158, 202, -1158);
    for (let i = 0; i < 3; i++) this.addDistrictWalker(236, -1135, 236, -885);

    // Sonipat City pedestrians (Murthal Hub, Atlas Market, Subhash Chowk, Sonipat Bus Stand & Sec 14 Colony)
    for (let i = 0; i < 4; i++) this.addDistrictWalker(-60, 947, 155, 947);
    for (let i = 0; i < 2; i++) this.addDistrictWalker(40, 825, 72, 825);
    for (let i = 0; i < 2; i++) this.addDistrictWalker(-132, 1158, -104, 1158);
    for (let i = 0; i < 3; i++) this.addDistrictWalker(244, 880, 244, 1125);
  }

  addMandiWalker(x0, x1, z, carry) {
    const role = carry ? 'delivery' : NPC_ROLES[Math.floor(this.rnd() * NPC_ROLES.length)];
    const o = createPersonRig(
      this.scene,
      PEDESTRIAN_COLORS[Math.floor(this.rnd() * PEDESTRIAN_COLORS.length)],
      null,
      SKIN_TONES[Math.floor(this.rnd() * SKIN_TONES.length)],
      this.rnd() * 6,
      { role }
    );
    if (carry) {
      o.a.rotation.x = o.b.rotation.x = -1.1;
      o.aEl.rotation.x = o.bEl.rotation.x = -0.6;
      o.g.add(makeMesh(new THREE.BoxGeometry(0.65, 0.36, 0.45), makeMat(0xc0392b), 0, 1.18, 0.45, false));
    }
    this.mandiWalkers.push({
      o,
      x0,
      x1,
      z,
      x: x0 + this.rnd() * (x1 - x0),
      d: this.rnd() < 0.5 ? 1 : -1,
      ph: this.rnd() * 6,
      carry,
    });
    // Barsat Road & Karnal–Sonipat Flyover Enclave + Court Pedestrians (distance-culled cleanly)
    this.addDistrictWalker(212, -622, 260, -622);
    this.addDistrictWalker(228, -662, 228, -604);
    this.addDistrictWalker(350, -586, 442, -586);
    this.addDistrictWalker(338, -545, 338, -460);
    this.addDistrictWalker(350, -434, 440, -434);
    this.addDistrictWalker(348, 452, 442, 452);
    this.addDistrictWalker(338, 360, 338, 520);
    this.addDistrictWalker(350, 582, 440, 582);

    // Everyday Indian street life: shop visitors browsing counters & seated public visitors
    this.spawnRolePerson('salwar', 21.5, 0, -28.4, Math.PI);
    this.spawnRolePerson('student', 23.0, 0, -28.6, Math.PI - 0.3);
    this.spawnRolePerson('casual', 215.5, 0, -567.2, Math.PI);
    this.spawnStaticPerson(0x2563eb, 0x1e293b, SKIN_TONES[0], -12, 0, 12, 0.2, true);
    this.spawnStaticPerson(0xd97706, 0x334155, SKIN_TONES[1], 12, 0, -12, -0.4, true);
  }

  addDistrictWalker(x0, z0, x1, z1) {
    const role = NPC_ROLES[Math.floor(this.rnd() * NPC_ROLES.length)];
    const o = createPersonRig(
      this.scene,
      PEDESTRIAN_COLORS[Math.floor(this.rnd() * PEDESTRIAN_COLORS.length)],
      null,
      SKIN_TONES[Math.floor(this.rnd() * SKIN_TONES.length)],
      this.rnd() * 6,
      { role, usingPhone: this.rnd() < 0.25 }
    );
    this.districtWalkers.push({
      o,
      x0,
      z0,
      x1,
      z1,
      t: this.rnd(),
      d: this.rnd() < 0.5 ? 1 : -1,
      L: Math.hypot(x1 - x0, z1 - z0) || 1,
      ph: this.rnd() * 6,
    });
  }

  spawnRolePerson(role, x, y, z, rotY = 0) {
    const o = createPersonRig(
      this.scene,
      0xffffff,
      null,
      SKIN_TONES[Math.floor(this.rnd() * SKIN_TONES.length)],
      this.rnd() * 6,
      { role, idleBehavior: 'work' }
    );
    o.g.position.set(x, y, z);
    o.g.rotation.y = rotY;
    this.staticPeople.push(o);
    return o;
  }

  spawnStaticPerson(shirt, pants, skin, x, y, z, rotY = 0, seated = false) {
    const o = createPersonRig(this.scene, shirt, pants, skin, this.rnd() * 6, { role: 'casual' });
    o.g.position.set(x, y, z);
    o.g.rotation.y = rotY;
    if (seated) {
      o.c.rotation.x = o.d.rotation.x = -1.45;
      o.cKn.rotation.x = o.dKn.rotation.x = 1.4;
    }
    this.staticPeople.push(o);
    return o;
  }

  spawnStationPassenger(hx, hz, dx, dz, y) {
    const role = NPC_ROLES[Math.floor(this.rnd() * NPC_ROLES.length)];
    const o = createPersonRig(
      this.scene,
      PEDESTRIAN_COLORS[Math.floor(this.rnd() * PEDESTRIAN_COLORS.length)],
      null,
      SKIN_TONES[Math.floor(this.rnd() * SKIN_TONES.length)],
      this.rnd() * 6,
      { role, usingPhone: this.rnd() < 0.35, idleBehavior: 'wait' }
    );
    o.g.position.set(hx, y, hz);
    const entry = { o, hx, hz, dx, dz, y, s: 'w', _culled: false };
    this.stationPassengers.push(entry);
    return entry;
  }

  stepStationPassenger(p, ph, dt) {
    if (p._culled) return;
    if (ph === 1 && p.s === 'h') {
      p.s = 'o';
      p.o.g.visible = true;
      p.o.g.position.set(p.dx, p.y, p.dz);
    }
    if (ph === 2 && p.s === 'w') p.s = 'b';
    if (p.s === 'b' || p.s === 'o') {
      const tx = p.s === 'b' ? p.dx : p.hx;
      const tz = p.s === 'b' ? p.dz : p.hz;
      const gx = tx - p.o.g.position.x;
      const gz = tz - p.o.g.position.z;
      const d = Math.hypot(gx, gz);
      if (d < 0.35) {
        if (p.s === 'b') {
          p.s = 'h';
          p.o.g.visible = false;
        } else {
          p.s = 'w';
        }
      } else {
        p.o.g.position.x += (gx / d) * 1.35 * dt;
        p.o.g.position.z += (gz / d) * 1.35 * dt;
        p.o.g.rotation.y = Math.atan2(gx, gz);
        animateWalkPose(p.o, performance.now() / 1000, 1);
      }
    } else if (p.s === 'w') {
      // Waiting on platform: subtle phone check or breathing
      const t = performance.now() / 1000;
      p.o.c.rotation.x = p.o.d.rotation.x = p.o.cKn.rotation.x = p.o.dKn.rotation.x = 0;
      if (p.o.usingPhone) {
        p.o.b.rotation.x = -0.6;
        p.o.bEl.rotation.x = -1.1;
        p.o.head.rotation.x = 0.25;
      } else {
        p.o.head.rotation.y = Math.sin(t * 0.8 + p.o.ph) * 0.25;
      }
    }
  }

  setQualityProfile({ npcDensity = 1, npcCullDist = 185 } = {}) {
    this.npcDensity = Math.max(0.2, Math.min(1, npcDensity));
    this.npcCullDist = Math.max(55, npcCullDist);
  }

  getAllHittablePedestrians() {
    if (!this._hittableCache) {
      this._hittableCache = [
        ...this.people.filter((p) => !p.key),
        ...this.mandiWalkers,
        ...this.districtWalkers,
      ];
    }
    return this._hittableCache;
  }

  update(dt, playerX, playerZ, extra = {}) {
    const t = performance.now() / 1000;
    this.frameCounter++;
    const cullSq = this.npcCullDist * this.npcCullDist;
    const nearAnimSq = 42 * 42;
    const lodSq = Math.min(24, this.npcCullDist * 0.52) ** 2;
    const { drivingCar = null, collisionSystem = null } = extra;
    let nearNpc = null;

    const avoidVehiclesAndWalls = (walker, curX, curZ, vxDir, vzDir) => {
      let ax = curX;
      let az = curZ;
      if (drivingCar) {
        const dx = ax - drivingCar.position.x;
        const dz = az - drivingCar.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 6.2 && d > 0.05) {
          // Step aside laterally onto the footpath clear of moving vehicles
          const push = Math.min(2.4, (6.2 - d) * 0.5);
          ax += (dx / d) * push;
          az += (dz / d) * push;
        }
      }
      if (collisionSystem?.resolveEntity) {
        const probe = { x: ax, y: 0, z: az, h: walker.h || 0 };
        if (collisionSystem.resolveEntity(probe, 0.45, false) && Math.hypot(probe.x - ax, probe.z - az) > 0.08) {
          ax = probe.x;
          az = probe.z;
          walker._wallFlip = (walker._wallFlip || 0) + dt;
          if (walker._wallFlip > 0.35) {
            walker.d = walker.d !== undefined ? -walker.d : walker.dir ? -walker.dir : 1;
            if (walker.dir !== undefined) walker.dir = walker.d;
            walker._wallFlip = 0;
          }
        } else {
          walker._wallFlip = 0;
        }
      }
      return [ax, az, Math.atan2(vxDir, vzDir)];
    };

    const peopleLen = this.people.length || 1;
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i];
      const g = p.o.g;

      if (p.key) {
        const dx = playerX - p.x;
        const dz = playerZ - p.z;
        const dSq = dx * dx + dz * dz;
        g.visible = dSq <= cullSq;
        if (!g.visible) continue;
        setNpcDetailLod(p.o, dSq <= lodSq);

        const d = Math.sqrt(dSq);
        if (d < 10) {
          const a = normalizeAngle(Math.atan2(dx, dz) - g.rotation.y);
          g.rotation.y += a * Math.min(1, dt * 5);
        }
        if (d < 3.2 && (!nearNpc || d < nearNpc.d)) {
          nearNpc = { k: p.key, d };
        }
        if (dSq <= nearAnimSq) {
          p.o.torso.scale.y = 1 + Math.sin(t * 2 + p.o.ph) * 0.015;
          if (d < 6) {
            p.o.b.rotation.x = -0.4 + Math.sin(t * 3.5 + p.o.ph) * 0.25;
            p.o.bEl.rotation.x = -0.8;
          } else {
            p.o.b.rotation.x = -0.1;
            p.o.bEl.rotation.x = -0.2;
          }
        }
        continue;
      }

      if (i / peopleLen > this.npcDensity) {
        g.visible = false;
        continue;
      }
      if (p.down) continue;

      const rawPreX = p.ax ? p.pos : p.line;
      const rawPreZ = p.ax ? p.line : p.pos;
      // Pedestrians pause cautiously before stepping into moving car lanes when crossing roads
      const nearCarYield =
        drivingCar &&
        Math.abs(drivingCar.userData?.v || 0) > 2.2 &&
        Math.hypot(drivingCar.position.x - rawPreX, drivingCar.position.z - rawPreZ) < 11.5;
      const curbOffset = Math.abs((p.ax ? rawPreX : rawPreZ) % 44);
      const waitingAtCurb = nearCarYield && curbOffset > 4.5 && curbOffset < 7.5;
      if (!waitingAtCurb) {
        p.pos += p.dir * (p.speed || 1.4) * dt;
        if (Math.abs(p.pos) > 120) p.dir *= -1;
      }
      const rawPx = p.ax ? p.pos : p.line;
      const rawPz = p.ax ? p.line : p.pos;
      const dSq = (rawPx - playerX) ** 2 + (rawPz - playerZ) ** 2;
      g.visible = dSq <= cullSq;
      if (!g.visible) continue;
      setNpcDetailLod(p.o, dSq <= lodSq);

      const [px, pz] = avoidVehiclesAndWalls(p, rawPx, rawPz, p.ax ? p.dir : 0, p.ax ? 0 : p.dir);
      g.position.set(px, 0, pz);
      g.rotation.y = p.ax ? (p.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : p.dir > 0 ? 0 : Math.PI;
      if (waitingAtCurb) {
        p.o.c.rotation.x = p.o.d.rotation.x = p.o.cKn.rotation.x = p.o.dKn.rotation.x = 0;
        p.o.a.rotation.x = p.o.b.rotation.x = 0;
        p.o.head.rotation.y = Math.sin(t * 2.5 + p.o.ph) * 0.35;
      } else if (dSq <= nearAnimSq || (this.frameCounter + i) % 3 === 0) {
        animateWalkPose(p.o, t, 1);
        if (p.o.usingPhone && dSq <= nearAnimSq) {
          p.o.b.rotation.x = -0.55;
          p.o.bEl.rotation.x = -1.05;
          p.o.head.rotation.x = 0.2;
        }
      }
    }

    const mandiLen = this.mandiWalkers.length || 1;
    for (let i = 0; i < this.mandiWalkers.length; i++) {
      const w = this.mandiWalkers[i];
      if (w.down) continue;
      if (i / mandiLen > this.npcDensity) {
        w.o.g.visible = false;
        continue;
      }
      w.x += w.d * 1.4 * dt;
      if (w.x > w.x1 || w.x < w.x0) w.d *= -1;
      const dSq = (w.x - playerX) ** 2 + (w.z - playerZ) ** 2;
      w.o.g.visible = dSq <= cullSq;
      if (!w.o.g.visible) continue;
      setNpcDetailLod(w.o, dSq <= lodSq);

      const [wxM, wzM] = avoidVehiclesAndWalls(w, w.x, w.z, w.d, 0);
      w.o.g.position.set(wxM, 0, wzM);
      w.o.g.rotation.y = w.d > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (dSq <= nearAnimSq || (this.frameCounter + i) % 3 === 0) {
        animateWalkPose(w.o, t, 1);
        if (w.carry) {
          w.o.a.rotation.x = w.o.b.rotation.x = -1.1;
          w.o.aEl.rotation.x = w.o.bEl.rotation.x = -0.6;
        }
      }
    }

    const distLen = this.districtWalkers.length || 1;
    for (let i = 0; i < this.districtWalkers.length; i++) {
      const w = this.districtWalkers[i];
      if (w.down) continue;
      if (i / distLen > this.npcDensity) {
        w.o.g.visible = false;
        continue;
      }
      const rawWxPre = w.x0 + (w.x1 - w.x0) * w.t;
      const rawWzPre = w.z0 + (w.z1 - w.z0) * w.t;
      const preDSq = (rawWxPre - playerX) ** 2 + (rawWzPre - playerZ) ** 2;
      if (preDSq > cullSq) {
        w.o.g.visible = false;
        if ((this.frameCounter + i) % 4 !== 0) continue;
        w.t += (w.d * 1.3 * (dt * 4)) / w.L;
        if (w.t > 1 || w.t < 0) {
          w.d *= -1;
          w.t = Math.max(0, Math.min(1, w.t));
        }
        continue;
      }
      w.t += (w.d * 1.3 * dt) / w.L;
      if (w.t > 1 || w.t < 0) {
        w.d *= -1;
        w.t = Math.max(0, Math.min(1, w.t));
      }
      const rawWx = w.x0 + (w.x1 - w.x0) * w.t;
      const rawWz = w.z0 + (w.z1 - w.z0) * w.t;
      const dSq = (rawWx - playerX) ** 2 + (rawWz - playerZ) ** 2;
      w.o.g.visible = dSq <= cullSq;
      if (!w.o.g.visible) continue;
      setNpcDetailLod(w.o, dSq <= lodSq);

      // Personal-space spread from nearby fellow pedestrians + vehicle/wall avoidance
      let sepX = rawWx;
      let sepZ = rawWz;
      for (let j = i + 1; j < Math.min(distLen, i + 6); j++) {
        const peer = this.districtWalkers[j];
        if (!peer.o.g.visible) continue;
        const pdx = sepX - peer.o.g.position.x;
        const pdz = sepZ - peer.o.g.position.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd > 0.02 && pd < 0.85) {
          sepX += (pdx / pd) * (0.85 - pd) * 0.45;
          sepZ += (pdz / pd) * (0.85 - pd) * 0.45;
        }
      }
      const [wx, wz] = avoidVehiclesAndWalls(w, sepX, sepZ, (w.x1 - w.x0) * w.d, (w.z1 - w.z0) * w.d);
      w.o.g.position.set(wx, 0, wz);
      w.o.g.rotation.y = Math.atan2((w.x1 - w.x0) * w.d, (w.z1 - w.z0) * w.d);
      if (dSq <= nearAnimSq || (this.frameCounter + i) % 3 === 0) {
        animateWalkPose(w.o, t, 1);
        if (w.o.usingPhone && dSq <= nearAnimSq) {
          w.o.b.rotation.x = -0.55;
          w.o.bEl.rotation.x = -1.05;
        }
      }
    }

    // Distance-cull static NPCs & station/bus-stand passengers + apply subtle idle & face-detail LOD
    for (let i = 0; i < this.staticPeople.length; i++) {
      const sp = this.staticPeople[i];
      const dSq = (sp.g.position.x - playerX) ** 2 + (sp.g.position.z - playerZ) ** 2;
      const vis = dSq <= cullSq;
      sp.g.visible = vis;
      if (vis) {
        setNpcDetailLod(sp, dSq <= lodSq);
        if (dSq <= nearAnimSq) {
          sp.torso.scale.y = 1 + Math.sin(t * 2.1 + sp.ph) * 0.015;
          sp.head.rotation.y = Math.sin(t * 0.65 + sp.ph) * 0.18;
        }
      }
    }
    for (let i = 0; i < this.stationPassengers.length; i++) {
      const st = this.stationPassengers[i];
      const dSq = (st.o.g.position.x - playerX) ** 2 + (st.o.g.position.z - playerZ) ** 2;
      st._culled = dSq > cullSq;
      const vis = !st._culled && st.s !== 'h';
      st.o.g.visible = vis;
      if (vis) setNpcDetailLod(st.o, dSq <= lodSq);
    }

    return nearNpc;
  }

  resetDowned() {
    [...this.people, ...this.mandiWalkers, ...this.districtWalkers].forEach((n) => {
      if (n.down) {
        n.down = false;
        n.o.g.rotation.x = 0;
        n.o.g.visible = true;
      }
    });
  }
}
