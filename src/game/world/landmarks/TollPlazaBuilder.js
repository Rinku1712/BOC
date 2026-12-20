import * as THREE from 'three';
import { createSignTexture } from '@/utils/proceduralTextures';

export const KARNAL_TOLL_POS = { x: -120, z: -355 };
export const KARNAL_ENTRY_TOLL_POS = { x: -120, z: -685 };
export const SONIPAT_ENTRY_TOLL_POS = { x: 0, z: 690 };

const HEAVY_CATS = new Set(['bus', 'truck']);
const EXEMPT_CATS = new Set(['bike', 'scooter', 'bicycle']);

export function getTollFeeForVehicle(veh, carFee = 40, heavyFee = 80) {
  if (!veh) return 0;
  const vType = veh.userData?.type ?? veh.type;
  const vCat = veh.userData?.T?.category ?? veh.category;
  if (vType === 'police' || vType === 'ambulance' || EXEMPT_CATS.has(vCat)) return 0;
  if (HEAVY_CATS.has(vCat) || vType === 'bus' || vType === 'ebus' || vType === 'truck' || vType === 'tractor') {
    return heavyFee;
  }
  return carFee;
}

const TOLL_MAT_CACHE = new Map();
const TOLL_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

export function createHighwayTollPlaza({
  scene,
  collisionSystem,
  npcManager,
  id = 'karnal_toll',
  x = KARNAL_TOLL_POS.x,
  z = KARNAL_TOLL_POS.z,
  title = 'NHAI · KARNAL ROAD TOLL PLAZA · NH-44',
  shortName = 'Karnal Road Toll',
  canopyColor = 0x1756b0,
  canopyHex = '#1756b0',
  carFee = 40,
  heavyFee = 80,
  laneTitles = ['LANE 1 · FASTag ←', 'LANE 2 · CASH/FASTag', 'LANE 3 · FASTag →', 'LANE 4 · BUS/TRUCK'],
} = {}) {
  const CX = x;
  const CZ = z;

  const group = new THREE.Group();
  const unitBox = TOLL_UNIT_BOX;

  const makeMat = (hex, opts = {}) => {
    const k = `${hex}|${opts.roughness ?? 0.65}|${opts.metalness ?? 0.15}|${opts.emissive ?? 0}|${opts.emissiveIntensity ?? 0}|${opts.transparent ? opts.opacity : 1}`;
    if (TOLL_MAT_CACHE.has(k)) return TOLL_MAT_CACHE.get(k);
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: opts.roughness ?? 0.65,
      metalness: opts.metalness ?? 0.15,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
    });
    TOLL_MAT_CACHE.set(k, m);
    return m;
  };

  const cobaltMat = makeMat(canopyColor, { roughness: 0.42, metalness: 0.25 });
  const fasciaTrimMat = makeMat(0xf8fafc, { roughness: 0.45 });
  const steelMat = makeMat(0x1e293b, { roughness: 0.45, metalness: 0.65 });
  const concreteMat = makeMat(0x94a3b8, { roughness: 0.9 });
  const stripeDarkMat = makeMat(0x111827, { roughness: 0.85 });
  const boothGlassMat = makeMat(0x7dd3fc, { roughness: 0.15, metalness: 0.35, transparent: true, opacity: 0.72 });
  const bollardMat = makeMat(0xf59e0b, { roughness: 0.4 });
  const barrierRedMat = makeMat(0xdc2626, { roughness: 0.45 });
  const barrierWhiteMat = makeMat(0xf8fafc, { roughness: 0.45 });
  const apronMat = makeMat(0x3a414d, { roughness: 0.92 });
  const lampGlowMat = makeMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 0.85 });

  const addBox = (sx, sy, sz, mat, x, y, z) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    group.add(m);
    return m;
  };

  // 1. Flared NH-44 Concrete & Asphalt Toll Apron (28m x 64m)
  addBox(28, 0.08, 64, apronMat, CX, 0.04, CZ);
  // White lane divider stripes & yellow stop lines on all 4 toll lanes
  const laneOffsets = [-9.0, -3.0, 3.0, 9.0];
  laneOffsets.forEach((lxOff) => {
    const lx = CX + lxOff;
    addBox(3.4, 0.02, 0.45, apronMat, lx, 0.09, CZ);
    addBox(3.2, 0.02, 0.38, bollardMat, lx, 0.095, CZ + (lxOff < 0 ? 5.2 : -5.2));
  });

  // 2. Five Black-and-White Striped Concrete Median Islands + Yellow Approach Bollards
  const islandOffsets = [-12.2, -6.0, 0.0, 6.0, 12.2];
  islandOffsets.forEach((ixOff, iIdx) => {
    const ix = CX + ixOff;
    // Striped concrete curb segments (9 blocks x 2.0m = 18m)
    for (let s = 0; s < 9; s++) {
      const sz = CZ - 8 + s * 2.0;
      addBox(1.1, 0.55, 1.96, s % 2 === 0 ? fasciaTrimMat : stripeDarkMat, ix, 0.28, sz);
    }
    // Steel bumper rail & yellow bollards at North/South island noses
    [-10.2, 10.2].forEach((bzOff) => {
      addBox(0.18, 0.95, 0.18, bollardMat, ix, 0.48, CZ + bzOff);
    });
    // Glazed Toll Booth Cabins on first 4 islands + control house on 5th
    if (iIdx < 4) {
      const bx = ix;
      addBox(1.15, 1.15, 2.5, steelMat, bx, 1.12, CZ);
      addBox(1.08, 1.1, 2.2, boothGlassMat, bx, 2.2, CZ);
      addBox(1.3, 0.2, 2.7, cobaltMat, bx, 2.85, CZ);
      npcManager?.spawnRolePerson?.('security', bx, 0.65, CZ + 0.2, iIdx < 2 ? 0 : Math.PI);
    }
    // Heavy H-Pillars supporting canopy
    if (iIdx === 0 || iIdx === 2 || iIdx === 4) {
      addBox(0.45, 6.0, 0.45, steelMat, ix, 3.0, CZ - 4.2);
      addBox(0.45, 6.0, 0.45, steelMat, ix, 3.0, CZ + 4.2);
    }
  });

  // Central concrete toll median collider & outer apron pillars (keep 4 driveable lanes clear!)
  collisionSystem?.addCollider?.({ x0: CX - 0.6, x1: CX + 0.6, z0: CZ - 9.5, z1: CZ + 9.5, h: 60 });
  [-12.2, -6.0, 6.0, 12.2].forEach((ixOff) => {
    collisionSystem?.addCollider?.({ x0: CX + ixOff - 0.6, x1: CX + ixOff + 0.6, z0: CZ - 8.8, z1: CZ + 8.8, h: 60 });
  });

  // 3. Vibrant Cobalt-Blue Cantilevered Canopy (28.8m x 13.4m) + Overhead Signboards + Floodlights
  addBox(28.8, 0.35, 13.4, steelMat, CX, 5.95, CZ);
  addBox(29.0, 1.45, 13.6, cobaltMat, CX, 6.75, CZ);
  addBox(29.2, 0.14, 13.8, fasciaTrimMat, CX, 7.52, CZ);

  // Overhead white-framed lane signboards & canopy facade boards
  const canopyTex = createSignTexture(
    title,
    1024,
    140,
    canopyHex,
    '#ffffff',
    38
  );
  [-6.88, 6.88].forEach((zOff) => {
    const faceSign = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 1.35),
      new THREE.MeshBasicMaterial({ map: canopyTex, side: THREE.DoubleSide })
    );
    faceSign.position.set(CX, 6.8, CZ + zOff);
    group.add(faceSign);
  });

  // Individual Lane FASTag / Cash Display Boards + Roof Floodlight Masts
  laneOffsets.forEach((lxOff, idx) => {
    const lx = CX + lxOff;
    const isNorthbound = lxOff < 0;
    const signZ = CZ + (isNorthbound ? 6.95 : -6.95);
    const lTex = createSignTexture(laneTitles[idx], 512, 110, '#f8fafc', '#0f3b7a', 34);
    const lBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.95),
      new THREE.MeshBasicMaterial({ map: lTex, side: THREE.DoubleSide })
    );
    lBoard.position.set(lx, 5.45, signZ);
    group.add(lBoard);

    // Floodlight mast angled above fascia
    addBox(0.1, 1.4, 0.1, steelMat, lx, 8.15, signZ * 0.999);
    addBox(0.45, 0.2, 0.25, lampGlowMat, lx, 8.85, signZ);

    // Roadside toll booth fare LED mini-board
    const fareTxt = idx === 3 ? `₹${heavyFee} TRUCK / BUS · FREE 2W` : `₹${carFee} CAR · ₹${heavyFee} HEAVY · FREE 2W`;
    const fTex = createSignTexture(fareTxt, 512, 96, '#0f172a', '#4ade80', 30);
    const fBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.48),
      new THREE.MeshBasicMaterial({ map: fTex, side: THREE.DoubleSide })
    );
    fBoard.position.set(lx + 2.1, 3.35, CZ + (isNorthbound ? 2.2 : -2.2));
    group.add(fBoard);
  });

  // 4. Toll Operations Office Cabin safely East of apron (clear of lanes & road)
  addBox(7.2, 3.4, 9.5, fasciaTrimMat, CX + 19.5, 1.7, CZ);
  addBox(7.6, 0.45, 9.9, cobaltMat, CX + 19.5, 3.6, CZ);
  collisionSystem?.addCollider?.({ x0: CX + 15.8, x1: CX + 23.2, z0: CZ - 4.9, z1: CZ + 4.9, h: 60 });

  // 5. Dynamic Red-and-White Boom Barriers (4 lanes, physical gate collision synced with arm angle)
  const lanes = laneOffsets.map((lxOff, idx) => {
    const lx = CX + lxOff;
    const isNorthbound = lxOff < 0; // Lanes 0,1 go North (-Z); Lanes 2,3 go South (+Z)
    const pivot = new THREE.Group();
    pivot.userData.dynamic = true;
    pivot.position.set(lx + 2.15, 1.05, CZ);
    for (let s = 0; s < 6; s++) {
      const seg = new THREE.Mesh(unitBox, s % 2 === 0 ? barrierRedMat : barrierWhiteMat);
      seg.scale.set(0.72, 0.11, 0.11);
      seg.position.set(-0.36 - s * 0.72, 0, 0);
      pivot.add(seg);
    }
    group.add(pivot);

    const col = { x0: lx - 2.3, x1: lx + 2.3, z0: CZ - 0.7, z1: CZ + 0.7, h: 4, vehicleOnly: true };
    collisionSystem?.addCollider?.(col);

    return {
      idx,
      x: lx,
      z: CZ,
      isNorthbound,
      pivot,
      col,
      openProgress: 0,
      paidUntil: 0,
      aiHoldUntil: 0,
    };
  });

  scene.add(group);

  const findLaneForX = (x) => {
    let best = lanes[0];
    let bestD = Infinity;
    for (let i = 0; i < lanes.length; i++) {
      const d = Math.abs(x - lanes[i].x);
      if (d < bestD) {
        bestD = d;
        best = lanes[i];
      }
    }
    return best;
  };

  let lastPassedFeeTime = 0;

  return {
    id,
    x: CX,
    z: CZ,
    group,
    lanes,
    getPromptForDriver(drivingCar) {
      if (!drivingCar) return null;
      const dx = drivingCar.position?.x ?? drivingCar.x ?? 0;
      const dz = drivingCar.position?.z ?? drivingCar.z ?? 0;
      if (Math.abs(dx - CX) > 15 || Math.abs(dz - CZ) > 14) return null;
      const lane = findLaneForX(dx);
      if (lane.openProgress > 0.7 || performance.now() < lane.paidUntil) {
        return { label: `${shortName} Barrier Open · Drive Through`, canPay: false, lane };
      }
      const fee = getTollFeeForVehicle(drivingCar, carFee, heavyFee);
      if (fee === 0) {
        return { label: 'FASTag Exempt Lane · Barrier Lifting...', canPay: false, lane };
      }
      return {
        label: `[E] Pay ${shortName} ₹${fee} · Open Barrier`,
        canPay: true,
        fee,
        lane,
      };
    },

    tryPayToll(drivingCar, player, toast, audio) {
      const info = this.getPromptForDriver(drivingCar);
      if (!info || !info.canPay) return false;
      const now = performance.now();
      if (now - lastPassedFeeTime < 1500) return false;
      const fee = info.fee;

      if ((player.money ?? 0) >= fee) {
        player.money -= fee;
      } else if ((player.bank ?? 0) >= fee) {
        player.bank -= fee;
      } else {
        toast?.(`Need ₹${fee} cash or bank balance for ${shortName}!`);
        return false;
      }

      if (Array.isArray(player.bankLog)) {
        const vehName = drivingCar.userData?.T?.label || drivingCar.userData?.type || drivingCar.label || drivingCar.type || 'Vehicle';
        player.bankLog.unshift({
          id: `toll_${id}_${now}`,
          type: 'toll',
          label: `${shortName} (${vehName})`,
          amount: -fee,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
        if (player.bankLog.length > 20) player.bankLog.length = 20;
      }

      info.lane.paidUntil = now + 9000;
      lastPassedFeeTime = now;
      audio?.coin?.();
      toast?.(`Toll Paid: ₹${fee} · Barrier Open! Safe journey on NH-44`);
      return true;
    },

    update(dt, { drivingCar = null, aiVehicles = [] } = {}) {
      const now = performance.now();
      const dX = drivingCar ? drivingCar.position?.x ?? drivingCar.x ?? 0 : 0;
      const dY = drivingCar ? drivingCar.position?.y ?? drivingCar.y ?? 0 : 0;
      const dZ = drivingCar ? drivingCar.position?.z ?? drivingCar.z ?? 0 : 0;

      for (let i = 0; i < lanes.length; i++) {
        const lane = lanes[i];
        let wantOpen = now < lane.paidUntil;

        // Player auto-lift only for exempt 2-wheelers / police / ambulance
        if (
          drivingCar &&
          dY < 2 &&
          Math.abs(dX - lane.x) < 2.8 &&
          Math.abs(dZ - CZ) < 12 &&
          getTollFeeForVehicle(drivingCar, carFee, heavyFee) === 0
        ) {
          wantOpen = true;
        }

        // AI traffic FASTag approach: pause briefly then open lane barrier smoothly
        for (let k = 0; k < aiVehicles.length; k++) {
          const av = aiVehicles[k];
          if (!av || !av.active) continue;
          const ax = av.x ?? av.mesh?.position?.x ?? 0;
          const az = av.z ?? av.mesh?.position?.z ?? 0;
          if (Math.abs(ax - lane.x) < 2.6 && Math.abs(az - CZ) < 13) {
            wantOpen = true;
            break;
          }
        }

        const target = wantOpen ? 1 : 0;
        const rate = wantOpen ? 3.2 : 2.1;
        lane.openProgress += (target - lane.openProgress) * Math.min(1, dt * rate);
        if (Math.abs(lane.openProgress - target) < 0.01) lane.openProgress = target;

        lane.pivot.rotation.z = -lane.openProgress * (Math.PI * 0.44);
        lane.col.h = lane.openProgress > 0.55 ? -1 : 4;
      }
    },
  };
}

export function createKarnalTollPlaza(opts) {
  return createHighwayTollPlaza(opts);
}

export function createAllTollPlazas({ scene, collisionSystem, npcManager }) {
  const plazas = [
    createHighwayTollPlaza({
      scene,
      collisionSystem,
      npcManager,
      id: 'panipat_karnal',
      x: KARNAL_TOLL_POS.x,
      z: KARNAL_TOLL_POS.z,
      title: 'NHAI · KARNAL ROAD TOLL PLAZA · NH-44',
      shortName: 'Karnal Toll',
      canopyColor: 0x1756b0,
      canopyHex: '#1756b0',
      carFee: 40,
      heavyFee: 80,
    }),
    createHighwayTollPlaza({
      scene,
      collisionSystem,
      npcManager,
      id: 'karnal_entry',
      x: KARNAL_ENTRY_TOLL_POS.x,
      z: KARNAL_ENTRY_TOLL_POS.z,
      title: 'NHAI · KARNAL CITY ENTRANCE TOLL · NH-44',
      shortName: 'Karnal Entrance Toll',
      canopyColor: 0x0f766e,
      canopyHex: '#0f766e',
      carFee: 40,
      heavyFee: 80,
      laneTitles: ['LANE 1 · KARNAL ↑', 'LANE 2 · FASTag ↑', 'LANE 3 · PANIPAT ↓', 'LANE 4 · TRUCK/BUS'],
    }),
    createHighwayTollPlaza({
      scene,
      collisionSystem,
      npcManager,
      id: 'sonipat_entry',
      x: SONIPAT_ENTRY_TOLL_POS.x,
      z: SONIPAT_ENTRY_TOLL_POS.z,
      title: 'NHAI · SONIPAT CITY ENTRANCE TOLL · NH-44',
      shortName: 'Sonipat Entrance Toll',
      canopyColor: 0xb45309,
      canopyHex: '#b45309',
      carFee: 40,
      heavyFee: 80,
      laneTitles: ['LANE 1 · SONIPAT ↓', 'LANE 2 · FASTag ↓', 'LANE 3 · PANIPAT ↑', 'LANE 4 · TRUCK/BUS'],
    }),
  ];

  return {
    plazas,
    getPromptForDriver(drivingCar) {
      for (let i = 0; i < plazas.length; i++) {
        const p = plazas[i].getPromptForDriver(drivingCar);
        if (p) return p;
      }
      return null;
    },
    tryPayToll(drivingCar, player, toast, audio) {
      for (let i = 0; i < plazas.length; i++) {
        if (plazas[i].tryPayToll(drivingCar, player, toast, audio)) return true;
      }
      return false;
    },
    update(dt, { drivingCar = null, aiVehicles = [] } = {}) {
      for (let i = 0; i < plazas.length; i++) {
        plazas[i].update(dt, { drivingCar, aiVehicles });
      }
    },
  };
}
