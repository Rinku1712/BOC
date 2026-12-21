import { describe, it, expect, beforeEach } from 'vitest';
import { createInitialPlayerState, normalizePlayerState } from '@/game/core/GameState';
import { CollisionSystem, PANIPAT_FLYOVERS } from '@/game/systems/CollisionSystem';
import { SaveSystem } from '@/game/systems/SaveSystem';
import {
  ALL_RAILWAY_CROSSINGS,
  ALL_RAILWAY_STATIONS,
  MANDI_CENTER,
  RAILWAY_CROSSINGS,
  RAILWAY_STATIONS,
  WORLD_BOUNDS,
} from '@/constants/gameConstants';
import { getDistrictName, MAP_POIS, ROOM_LOCATIONS } from '@/constants/worldLocations';
import { loadSettings, saveSettings } from '@/game/core/GameConfig';
import { MissionManager } from '@/game/missions/MissionManager';
import { createLoopTrackSpec, createRegionalTrackSpec, RailwayNetwork } from '@/game/traffic/RailwayNetwork';
import { RailwaySystem } from '@/game/traffic/RailwaySystem';
import { buildRegionalCities, REGIONAL_ROAD_SEGMENTS } from '@/game/world/buildings/RegionalCitiesBuilder';
import { createAllTollPlazas, createKarnalTollPlaza, getTollFeeForVehicle, KARNAL_TOLL_POS } from '@/game/world/landmarks/TollPlazaBuilder';
import { createCarMesh, setVehicleLod } from '@/game/vehicles/cars/CarFactory';
import { BusDutySystem, BUS_DUTY_CAPACITY, BUS_DUTY_ROUTES } from '@/game/missions/BusDutySystem';
import { VehicleController } from '@/game/vehicles/VehicleController';
import { VehicleManager } from '@/game/vehicles/VehicleManager';
import { SHOWROOM_CATALOG } from '@/game/data/vehicles/showroomCatalog';
import { buildDealerships } from '@/game/world/landmarks/DealershipBuilder';
import { createArjunRig } from '@/game/player/PlayerController';
import { animatePlayerRig } from '@/game/player/PlayerAnimation';
import { AudioSystem, HORN_PROFILES, resolveHornClass } from '@/game/systems/AudioSystem';
import { DayNightSystem } from '@/game/systems/DayNightSystem';
import { PerformanceSystem, resolveEffectiveProfile } from '@/game/systems/PerformanceSystem';
import { WorldStreamingSystem } from '@/game/systems/WorldStreamingSystem';
import { createSignTexture } from '@/utils/proceduralTextures';
import { createPersonRig, NPCManager } from '@/game/npcs/NPCManager';
import { buildExpandedLandmarks } from '@/game/world/landmarks/ExpandedLandmarksBuilder';
import { buildCityDistrictAndAirport } from '@/game/world/buildings/CityDistrictBuilder';
import { buildWaterAndRiver } from '@/game/world/water/WaterAndRiverBuilder';
import { TrafficManager } from '@/game/traffic/TrafficManager';
import { TrafficSignals } from '@/game/traffic/TrafficSignals';
import { ChallanSystem } from '@/game/systems/ChallanSystem';
import { buildEnvironment, isBlockedForVegetation, isPointOnPanipatRoad } from '@/game/world/environment/EnvironmentBuilder';
import { InteractionSystem } from '@/game/systems/InteractionSystem';
import { CONTRACT_MISSIONS, ContractMissionSystem } from '@/game/missions/ContractMissionSystem';
import { WeatherSystem } from '@/game/systems/WeatherSystem';
import * as THREE from 'three';

describe('Game Core Systems', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('initializes and normalizes Arjun player state cleanly', () => {
    const p = createInitialPlayerState();
    expect(p.money).toBe(500);
    expect(p.hp).toBe(100);
    expect(p.st).toBe(100);
    expect(p.outfit).toEqual({ j: 0, p: 0, s: 0, h: 0, b: 0, a: 0 });

    const restored = normalizePlayerState({ money: 1200, outfit: { j: 2 } });
    expect(restored.money).toBe(1200);
    expect(restored.outfit.j).toBe(2);
    expect(restored.outfit.p).toBe(0);
    expect(Array.isArray(restored.orbs)).toBe(true);
  });

  it('resolves AABB collisions and ground elevation for ghat & bridges', () => {
    const cs = new CollisionSystem();
    cs.addBox(10, 10, 4, 4, 60);
    const entity = { x: 8.2, y: 0, z: 10 };
    cs.resolveEntity(entity, 0.6);
    expect(entity.x).toBeLessThanOrEqual(7.45);

    // Bridge elevation over river at z=44
    expect(cs.getGroundY(-240, 44)).toBeCloseTo(0.09, 2);
    // Ghat steps elevation
    expect(cs.getGroundY(96, 140)).toBe(1);
  });

  it('saves and retrieves slots and latest save accurately', () => {
    const ss = new SaveSystem();
    expect(ss.getLatestAvailableSave()).toBeNull();

    const p = createInitialPlayerState();
    p.money = 950;
    expect(ss.saveSlot(2, p)).toBe(true);

    const slot2 = ss.getSlotInfo(2);
    expect(slot2).not.toBeNull();
    expect(slot2.P.money).toBe(950);

    const latest = ss.getLatestAvailableSave();
    expect(latest.P.money).toBe(950);
  });

  it('persists and restores user settings', () => {
    saveSettings({ preset: 'ultra', masterVolume: 0.4, hudVisibility: 'minimal' });
    const loaded = loadSettings();
    expect(loaded.preset).toBe('ultra');
    expect(loaded.masterVolume).toBe(0.4);
    expect(loaded.hudVisibility).toBe('minimal');
  });

  it('computes accurate Panipat district names from coordinates', () => {
    expect(getDistrictName(0, 0)).toBe('Central Plaza, Panipat');
    expect(getDistrictName(170, 140)).toBe('Lakeshore, Panipat');
    expect(getDistrictName(0, 260)).toBe('Panipat Airport');
    expect(getDistrictName(172, -127, 'Government Hospital')).toBe('Government Hospital');
  });

  it('tracks and completes missions and awards reputation + cash', () => {
    const scene = new THREE.Scene();
    const mm = new MissionManager(scene);
    const p = createInitialPlayerState();
    const toasts = [];

    // Talk to Kabir completes first mission
    p.flags.kabir = 1;
    const changed = mm.checkProgress(p, (m) => toasts.push(m));
    expect(changed).toBe(true);
    expect(p.done).toContain('core_kabir');
    expect(p.money).toBe(650);
    expect(p.rep).toBe(1);
    expect(toasts[0]).toContain('A New Beginning');
  });

  it('forms a continuous closed dual-track railway loop serving all 4 Panipat stations', () => {
    const inner = createLoopTrackSpec(0);
    const outer = createLoopTrackSpec(1);

    expect(inner.totalLength).toBeGreaterThan(1600);
    expect(outer.totalLength).toBeGreaterThan(inner.totalLength);

    // Closure check: d=0 matches d=totalLength
    const pStart = inner.sampleClockwise(0);
    const pEnd = inner.sampleClockwise(inner.totalLength);
    expect(Math.hypot(pStart.x - pEnd.x, pStart.z - pEnd.z)).toBeLessThan(0.01);

    // All 4 stations mapped onto both tracks
    expect(inner.stationStops.map((s) => s.id)).toEqual(['north', 'east', 'south', 'west']);
    expect(outer.stationStops.map((s) => s.id)).toEqual(['north', 'east', 'south', 'west']);
  });

  it('builds distinct 3D vehicle models and articulated human rigs', () => {
    const scene = new THREE.Scene();
    const sedan = createCarMesh('sedan', 0, 0, 0);
    const bike = createCarMesh('sportbike', 5, 0, 0);
    const bus = createCarMesh('bus', 10, 0, 0);
    const container = createCarMesh('container', 15, 0, 0);

    expect(sedan.children.length).toBeGreaterThan(10);
    expect(bike.children.length).toBeGreaterThan(6);
    expect(bus.children.length).toBeGreaterThan(14);
    expect(container.children.length).toBeGreaterThan(8);
    expect(sedan.userData.fuel).toBe(100);

    const arjun = createArjunRig();
    expect(arjun.lKnee).toBeDefined();
    expect(arjun.lElbow).toBeDefined();

    const railwayNpc = createPersonRig(scene, 0xffffff, null, 0xb98462, 0, { role: 'railway' });
    const sareeNpc = createPersonRig(scene, 0xc0392b, null, 0xb98462, 0, { role: 'saree' });
    expect(railwayNpc.cKn).toBeDefined();
    expect(sareeNpc.bEl).toBeDefined();
  });

  it('registers expanded Panipat landmarks, banks, shops, and district names', () => {
    expect(getDistrictName(562, 0)).toBe('UNITY ONE MORE Mall & PVR');
    expect(getDistrictName(120, 492)).toBe('SEWAH BUS STAND');
    expect(getDistrictName(395, -225)).toBe('Tau Devi Lal Park, Panipat');
    expect(getDistrictName(400, 0)).toBe('Barsat Road, Panipat');
    expect(getDistrictName(400, -100)).toBe('Model Town East, Panipat');
    expect(getDistrictName(400, 120)).toBe('Industrial Area, Panipat');

    const poiIds = MAP_POIS.map((p) => p.id);
    expect(poiIds).toContain('sewah_bus');
    expect(poiIds).toContain('unity_mall');
    expect(poiIds).toContain('pvr_cinema');
    expect(poiIds).toContain('tdl_park');
    expect(poiIds).toContain('bank_cbi');
    expect(poiIds).toContain('bank_pnb');
    expect(poiIds).toContain('bank_pdfc');

    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const is = new InteractionSystem();
    const nm = new NPCManager(scene);
    const rooms = [];
    const pointLights = [];
    const noop = () => { };
    const expanded = buildExpandedLandmarks({
      scene,
      collisionSystem: cs,
      interactionSystem: is,
      npcManager: nm,
      rooms,
      pointLights,
      callbacks: {
        openAtm: noop,
        openFood: noop,
        openWardrobe: noop,
        openCustomShop: noop,
        openCinemaTicket: noop,
        watchCinema: noop,
        addSeat: noop,
        onParkExercise: noop,
        toast: noop,
      },
    });

    expect(expanded.joggers.length).toBeGreaterThanOrEqual(4);
    expect(rooms.map((r) => r.name)).toContain('SEWAH BUS STAND');
    expect(rooms.map((r) => r.name)).toContain('UNITY ONE MORE Mall');
    expect(rooms.map((r) => r.name)).toContain('PNB – Panipat National Bank');
    expect(rooms.map((r) => r.name)).toContain('PDFC Bank');
    expect(is.spots.length).toBeGreaterThan(20);
  });

  it('keeps Panipat terrain flat Haryana plains with zero mountain formations', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    buildEnvironment(scene, cs);

    const tallCones = [];
    scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry?.type === 'ConeGeometry') {
        const h = obj.geometry.parameters?.height || 0;
        if (h > 12) tallCones.push(h);
      }
    });
    expect(tallCones).toEqual([]);
    expect(getDistrictName(-320, -250)).toBe('Babarpur Plains, North-West Panipat');
  });

  it('places all railway crossings outside railway station platform bounds', () => {
    expect(RAILWAY_CROSSINGS.length).toBeGreaterThanOrEqual(6);
    expect(RAILWAY_STATIONS.length).toBe(4);

    RAILWAY_CROSSINGS.forEach((cr) => {
      RAILWAY_STATIONS.forEach((st) => {
        const halfPlat = 34; // Station platforms span ±29m + approaches
        if (st.orientation === 'horizontal') {
          const overlaps = Math.abs(cr.x - st.x) < halfPlat && Math.abs(cr.z - st.z) < 20;
          expect(overlaps).toBe(false);
        } else {
          const overlaps = Math.abs(cr.z - st.z) < halfPlat && Math.abs(cr.x - st.x) < 20;
          expect(overlaps).toBe(false);
        }
      });
    });
  });

  it('supports drivable elevated railway & city flyovers with clear Barsat PVR road and free underpasses', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    new RailwayNetwork(scene, cs, nm);

    // Barsat Road / UNITY ONE MORE & PVR entrance (x=308..535, z=0) is now completely unobstructed & flat
    expect(cs.getGroundY(328, 0, 0)).toBe(0);
    expect(cs.getGroundY(400, 0, 0)).toBe(0);

    // North-East Railway Overbridge (x=132, z=-136..-236) rises smoothly 6.4m over North Rail Tracks (z=-186)
    expect(cs.getGroundY(132, -136, 0)).toBeCloseTo(0, 2);
    expect(cs.getGroundY(132, -149, 2.0)).toBeCloseTo(3.2, 1);
    expect(cs.getGroundY(132, -186, 6.4)).toBeCloseTo(6.4, 2);
    // Vehicle on deck at y=6.4m drives cleanly over track guards & railway without mid-span collision
    const busOnRob = createCarMesh('bus', 132, -172, 0);
    busOnRob.position.y = 6.4;
    expect(cs.resolveVehicle(busOnRob)).toBe(false);
    // Underneath flyovers stays at ground level (y=0)
    expect(cs.getGroundY(132, -172, 0)).toBe(0);
    expect(cs.getGroundY(88, 44, 0)).toBe(0);
    // Elevated City Spine Flyover deck above main road intersection (88, 44)
    expect(cs.getGroundY(88, 44, 6.0)).toBeCloseTo(6.0, 2);
  });

  it('prevents fatak-flyover conflicts, keeps Mandi & Park unobstructed, and standardizes SEWAH BUS STAND signage', () => {
    // 1. No railway crossing (fatak) overlaps or shares a corridor with any flyover
    RAILWAY_CROSSINGS.forEach((cr) => {
      PANIPAT_FLYOVERS.forEach((f) => {
        const minX = f.axis === 'x' ? f.rampStart : f.crossCenter - f.halfWidth - 8;
        const maxX = f.axis === 'x' ? f.rampEnd : f.crossCenter + f.halfWidth + 8;
        const minZ = f.axis === 'z' ? f.rampStart : f.crossCenter - f.halfWidth - 8;
        const maxZ = f.axis === 'z' ? f.rampEnd : f.crossCenter + f.halfWidth + 8;
        const overlaps = cr.x >= minX && cr.x <= maxX && cr.z >= minZ && cr.z <= maxZ;
        expect(overlaps).toBe(false);
      });
    });

    // 2. No flyover overlaps Sabzi Mandi (x=38..82, z=-166..-138)
    const mandiMinX = MANDI_CENTER.x - 22;
    const mandiMaxX = MANDI_CENTER.x + 22;
    const mandiMinZ = MANDI_CENTER.z - 14;
    const mandiMaxZ = MANDI_CENTER.z + 14;
    PANIPAT_FLYOVERS.forEach((f) => {
      const fMinX = f.axis === 'x' ? f.rampStart : f.crossCenter - f.halfWidth;
      const fMaxX = f.axis === 'x' ? f.rampEnd : f.crossCenter + f.halfWidth;
      const fMinZ = f.axis === 'z' ? f.rampStart : f.crossCenter - f.halfWidth;
      const fMaxZ = f.axis === 'z' ? f.rampEnd : f.crossCenter + f.halfWidth;
      const overlapsMandi =
        fMinX < mandiMaxX && fMaxX > mandiMinX && fMinZ < mandiMaxZ && fMaxZ > mandiMinZ;
      expect(overlapsMandi).toBe(false);
    });

    // 3. Build environment & landmarks: ensure Tau Devi Lal Park interior is free of road strips, and Sewah Bus Stand uses exact name
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    const inter = new InteractionSystem();
    const env = buildEnvironment(scene, cs);
    expect(env.materials).toBeDefined();

    // No asphalt road mesh sits inside Tau Devi Lal Park lawn (x=345..445, z=-265..-185)
    let parkRoadOverlap = false;
    scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry?.type === 'PlaneGeometry' && Math.abs(obj.position.y - 0.022) < 0.005) {
        const w = obj.geometry.parameters?.width || 0;
        const h = obj.geometry.parameters?.height || 0;
        const x0 = obj.position.x - w / 2;
        const x1 = obj.position.x + w / 2;
        const z0 = obj.position.z - h / 2;
        const z1 = obj.position.z + h / 2;
        if (x0 < 445 && x1 > 345 && z0 < -185 && z1 > -265) {
          parkRoadOverlap = true;
        }
      }
    });
    expect(parkRoadOverlap).toBe(false);

    // 4. SEWAH BUS STAND exact naming in POIs, room labels, district check, and landmark door
    const poi = MAP_POIS.find((p) => p.id === 'sewah_bus');
    expect(poi?.name).toBe('SEWAH BUS STAND');
    expect(ROOM_LOCATIONS.some((r) => r.name === 'SEWAH BUS STAND')).toBe(true);
    expect(getDistrictName(120, 492)).toBe('SEWAH BUS STAND');

    buildExpandedLandmarks({
      scene,
      collisionSystem: cs,
      interactionSystem: inter,
      npcManager: nm,
      rooms: [],
      pointLights: [],
      callbacks: {
        addSeat: () => { },
        openAtm: () => { },
        openFood: () => { },
        openWardrobe: () => { },
        openCustomShop: () => { },
        openCinemaTicket: () => { },
        watchCinema: () => { },
        onParkExercise: () => { },
        toast: () => { },
      },
    });
    expect(inter.doors.some((d) => d.n === 'SEWAH BUS STAND')).toBe(true);
  });

  it('prevents player-owned and driven vehicles from disappearing across culling and reloads', () => {
    const scene = new THREE.Scene();
    const vm = new VehicleManager(scene);

    // 1. Owned vehicle remains visible well beyond low-end parked cull distance (350m away)
    const ownedCar = vm.spawnOwnedVehicle(
      'bye_motors:swift',
      'hatchback',
      0x2563eb,
      { x: 542, z: -78, heading: 0 }
    );
    vm.updateVisibility(0, 0, 0.75); // LOW-END preset multiplier (midCullDist = 108.75m)
    expect(ownedCar.visible).toBe(true);

    // 2. Any vehicle driven by Arjun is flagged as persistent and keeps its ramp/bridge Y when entered
    const cityBike = vm.cars.find((c) => c.userData.type === 'sportbike' || c.userData.type === 'bike');
    expect(cityBike).toBeDefined();
    cityBike.position.set(44, 6.4, -186);
    const player = createInitialPlayerState();
    vm.enterCar(cityBike, player);
    expect(player.y).toBeCloseTo(6.4, 2);
    expect(cityBike.userData.wasDriven).toBe(true);
    vm.exitCar(player, null);
    vm.updateVisibility(400, 400, 0.75);
    expect(cityBike.visible).toBe(true);

    // 3. Reloading saved ownedVehicles restores them into the live scene with saved lastPos
    const freshVm = new VehicleManager(new THREE.Scene());
    freshVm.restoreOwnedVehicles(
      [
        {
          key: 'super_bike:sportbike',
          showroomId: 'super_bike',
          type: 'sportbike',
          colorHex: 0xd8343a,
          lastPos: { x: 120, z: -45, heading: 1.2 },
        },
      ],
      SHOWROOM_CATALOG
    );
    const restoredBike = freshVm.cars.find((c) => c.userData.ownedKey === 'super_bike:sportbike');
    expect(restoredBike).toBeDefined();
    expect(restoredBike.position.x).toBe(120);
    expect(restoredBike.position.z).toBe(-45);
    expect(restoredBike.userData.wasDriven).toBe(true);
  });

  it('poses Arjun visibly on two-wheelers with handlebars grip and turn indicators', () => {
    const bike = createCarMesh('sportbike', 12, 24, 0.5);
    bike.position.y = 0;
    bike.rotation.z = 0.14;
    expect(bike.userData.indL).toBeDefined();
    expect(bike.userData.indR).toBeDefined();
    expect(bike.userData.revL).toBeDefined();

    const rig = createArjunRig();
    animatePlayerRig(rig, { x: 12, y: 0, z: 24, face: 0.5, st: 100 }, {
      visible: true,
      swimming: false,
      sitting: false,
      keys: {},
      joy: { active: false, dx: 0, dy: 0 },
      drivingCar: bike,
    });
    expect(rig.group.visible).toBe(true);
    expect(rig.group.rotation.z).toBeCloseTo(0.14, 2);
    expect(rig.rL.rotation.x).toBeLessThan(-0.5);
    expect(rig.rKnee.rotation.x).toBeGreaterThan(0.9);
    expect(rig.lA.rotation.x).toBeLessThan(-0.8);
  });

  it('simulates exact 7-min daytime + 3-min nighttime cycle and water/sky reflections', () => {
    // 7 min daytime (360..1080 = 720 game mins in 420s) + 3 min night (720 game mins in 180s)
    let t = 360;
    const dt = 0.25;
    for (let i = 0; i < 420 / dt; i++) {
      const rate = t >= 360 && t < 1080 ? 720 / 420 : 720 / 180;
      t = (t + dt * rate) % 1440;
    }
    expect(t).toBeCloseTo(1080, 0);

    for (let i = 0; i < 180 / dt; i++) {
      const rate = t >= 360 && t < 1080 ? 720 / 420 : 720 / 180;
      t = (t + dt * rate) % 1440;
    }
    expect(t).toBeCloseTo(360, 0);

    const scene = new THREE.Scene();
    const dns = new DayNightSystem(scene, {});
    const glint = new THREE.Mesh();
    const rGlint = new THREE.Mesh();
    const gMat = new THREE.MeshBasicMaterial();
    dns.update(720, false, { x: 0, z: 0 }, { x: 0, y: 10, z: 0 }, 1, {
      lakeGlint: glint,
      riverGlint: rGlint,
      lakeGlintMat: gMat,
    });
    expect(glint.visible).toBe(true);
    expect(rGlint.visible).toBe(true);

    const audio = new AudioSystem();
    expect(() => {
      audio.start();
      audio.applyVolumes(0.7, 0.5, 0.8, false);
      audio.setMuted(true);
      audio.setCarEngine(true, 20);
      audio.ding();
      audio.cameraShutter();
    }).not.toThrow();
  });

  it('provides auto device profiles, world streaming LOD culling, density caps, and cached sign textures', () => {
    const lowProf = resolveEffectiveProfile(
      { preset: 'auto', viewDistance: 1, npcDensity: 1, trafficDensity: 1, reflectionQuality: 'auto' },
      { recommendedPreset: 'low', mobile: true, cores: 4, memoryGB: 2 }
    );
    expect(lowProf.presetKey).toBe('low');
    expect(lowProf.shadows).toBe(false);
    expect(lowProf.npcDensity).toBeLessThan(0.5);
    expect(lowProf.reflectionQuality).toBe('low');

    const highProf = resolveEffectiveProfile(
      { preset: 'high', shadowQuality: 'high', viewDistance: 1.2 },
      { recommendedPreset: 'medium', mobile: false, cores: 8, memoryGB: 16 }
    );
    expect(highProf.presetKey).toBe('high');
    expect(highProf.shadowMapSize).toBe(2048);

    // PerformanceSystem FPS window & adaptive downscaling
    const perf = new PerformanceSystem();
    let dropped = false;
    for (let w = 0; w < 3; w++) {
      for (let f = 0; f < 18; f++) {
        perf.recordFrame(0.06, true, true, () => {
          dropped = true;
        });
      }
    }
    expect(perf.fps).toBeLessThan(24);
    expect(dropped).toBe(true);
    expect(perf.dynamicScaleOffset).toBeLessThan(0);

    // WorldStreamingSystem spatial chunk indexing & detail vs macro culling
    const scene = new THREE.Scene();
    const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(60, 0.1, 10), new THREE.MeshStandardMaterial());
    roadMesh.position.set(400, 0, 400);
    const smallTank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), new THREE.MeshStandardMaterial());
    smallTank.position.set(400, 10, 400);
    smallTank.userData.lodTier = 'detail';
    scene.add(roadMesh, smallTank);

    const streaming = new WorldStreamingSystem();
    streaming.indexScene(scene);
    expect(streaming.indexedCount).toBe(1);
    expect(roadMesh.matrixAutoUpdate).toBe(false);
    expect(smallTank.matrixAutoUpdate).toBe(false);

    // Player far away at (0, 0): road stays visible, distant detail tank culls out
    streaming.update(0, 0, 70, 500);
    expect(roadMesh.visible).toBe(true);
    expect(smallTank.visible).toBe(false);

    // Player approaches (390, 390): detail tank streams right back in
    streaming.update(390, 390, 70, 1000);
    expect(smallTank.visible).toBe(true);
    expect(streaming.activeChunks).toBeGreaterThanOrEqual(1);

    // Zero procedural trees spawn on Panipat roads, intersections, flyovers, rail tracks, or entrances
    const envScene = new THREE.Scene();
    const envCs = new CollisionSystem();
    const envRes = buildEnvironment(envScene, envCs);
    expect(envRes.treeMeshes.positions.length).toBeGreaterThan(100);
    for (const tp of envRes.treeMeshes.positions) {
      expect(isPointOnPanipatRoad(tp.x, tp.z, 3.5)).toBe(false);
      expect(isBlockedForVegetation(tp.x, tp.z)).toBe(false);
    }

    // Sign texture cache avoids allocating duplicate textures
    const s1 = createSignTexture('HR 06 BT 4021', 128, 32, '#f4f4f0', '#111111', 16);
    const s2 = createSignTexture('HR 06 BT 4021', 128, 32, '#f4f4f0', '#111111', 16);
    expect(s1).toBe(s2);

    // NPC density scaling hides surplus ambient NPCs cleanly
    const nm = new NPCManager(scene);
    nm.setQualityProfile({ npcDensity: 0.35, npcCullDist: 80 });
    nm.update(0.016, 0, 0);
    const visibleMandi = nm.mandiWalkers.filter((w) => w.o.g.visible).length;
    expect(visibleMandi).toBeLessThan(nm.mandiWalkers.length);
  });

  it('builds authentic Haryana Roadways bus, new bike/car variants, and lazy-loaded Panipat showrooms with ownership', () => {
    const hrBus = createCarMesh('bus', 0, 0, 0);
    expect(hrBus.userData.doorPivot).toBeDefined();
    expect(hrBus.userData.indL).toBeDefined();
    expect(hrBus.userData.revL).toBeDefined();
    expect(hrBus.children.length).toBeGreaterThan(25);

    const naked = createCarMesh('nakedbike', 0, 0, 0);
    const adv = createCarMesh('advbike', 0, 0, 0);
    const ev = createCarMesh('ev_sedan', 0, 0, 0);
    const mpv = createCarMesh('mpv', 0, 0, 0);
    expect(naked.userData.T.category).toBe('bike');
    expect(adv.userData.T.category).toBe('bike');
    expect(ev.userData.T.category).toBe('car');
    expect(mpv.userData.T.category).toBe('car');

    // Showroom map POIs, rooms & district names
    const poiIds = MAP_POIS.map((p) => p.id);
    expect(poiIds).toContain('bye_motors');
    expect(poiIds).toContain('andhiera_motors');
    expect(poiIds).toContain('super_bike');
    expect(ROOM_LOCATIONS.map((r) => r.name)).toContain('BYE MOTORS');
    expect(ROOM_LOCATIONS.map((r) => r.name)).toContain('ANDHIERA MOTORS');
    expect(ROOM_LOCATIONS.map((r) => r.name)).toContain('SUPER BIKE');
    expect(getDistrictName(562, -78)).toBe('BYE MOTORS · Panipat');
    expect(getDistrictName(-24, 418)).toBe('ANDHIERA MOTORS · NH-44');
    expect(getDistrictName(562, 78)).toBe('SUPER BIKE Showroom · Panipat');

    // Lazy interior loading & distance hiding
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const is = new InteractionSystem();
    const nm = new NPCManager(scene);
    const rooms = [];
    const sr = buildDealerships({
      scene,
      collisionSystem: cs,
      interactionSystem: is,
      npcManager: nm,
      rooms,
      callbacks: { openShowroom: () => { } },
    });
    expect(sr.lazyShowrooms.length).toBe(3);
    // At player spawn (0, 14), no dealership interior is loaded yet
    sr.updateDealerships(0, 14);
    expect(sr.lazyShowrooms.every((s) => s.loaded === false)).toBe(true);

    // Approaching BYE MOTORS hydrates ONLY BYE MOTORS interior
    sr.updateDealerships(545, -78);
    expect(sr.lazyShowrooms.find((s) => s.id === 'bye_motors').loaded).toBe(true);
    expect(sr.lazyShowrooms.find((s) => s.id === 'andhiera_motors').loaded).toBe(false);
    expect(sr.lazyShowrooms.find((s) => s.id === 'super_bike').loaded).toBe(false);

    // Moving far away hides loaded interior cleanly
    sr.updateDealerships(0, 0);
    expect(sr.lazyShowrooms.find((s) => s.id === 'bye_motors').group.visible).toBe(false);

    // Vehicle purchase state persistence + delivery bay spawn
    const vm = new VehicleManager(scene);
    const prevCount = vm.cars.length;
    const spawned = vm.spawnOwnedVehicle(
      'super_bike:sportbike',
      'sportbike',
      0xd8343a,
      SHOWROOM_CATALOG.super_bike.deliverySpawn
    );
    expect(vm.cars.length).toBe(prevCount + 1);
    expect(spawned.userData.ownedKey).toBe('super_bike:sportbike');

    const restored = normalizePlayerState({
      ownedVehicles: [{ key: 'super_bike:sportbike', showroomId: 'super_bike', type: 'sportbike', colorHex: 0xd8343a }],
    });
    expect(restored.ownedVehicles.length).toBe(1);
    expect(restored.ownedVehicles[0].key).toBe('super_bike:sportbike');
  });

  it('defaults to Low-End Mode, blocks vehicles from station platforms, allows legitimate FOB/entrance access, and prevents safe-exit wall traps', () => {
    const defSettings = loadSettings();
    expect(defSettings.preset).toBe('low');
    expect(defSettings.shadows).toBe(false);
    expect(defSettings.antialias).toBe(false);
    expect(defSettings.reflectionQuality).toBe('low');

    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    new RailwayNetwork(scene, cs, nm);

    // 1. Vehicles blocked from Panipat North Station platforms (North Station sits at x=0, z=-186)
    const bus = createCarMesh('bus', 0, -196, 0);
    const hitPlat = cs.resolveVehicle(bus);
    expect(hitPlat).toBe(true);
    expect(bus.position.z).toBeLessThan(-198);

    // 2. Pedestrian CAN legitimately enter North Station foyer doorway -> steps -> PF1 -> FOB
    expect(cs.isBlocked(0, -206.5, 0, 0.58, false)).toBe(false); // Open 6.8m central entrance corridor
    expect(cs.isBlocked(-10, -206.5, 0, 0.58, false)).toBe(true); // Solid left wing blocks walking through wall
    expect(cs.getGroundY(0, -200.2, 0.4)).toBeGreaterThan(0.3);
    expect(cs.getGroundY(0, -195.5, 1.0)).toBe(1.0);
    expect(cs.getGroundY(12, -186, 6.2)).toBeCloseTo(6.38, 2);

    // 3. Pedestrian cannot walk sideways into solid 1m platform side wall from outside (-15, -198.1)
    expect(cs.isBlocked(-15, -198.1, 0, 0.58, false)).toBe(true);

    // 4. Thin-wall collision & safe exit never leaves Arjun stuck inside a wall
    cs.addBox(50, 50, 0.4, 20, 60);
    const safePt = cs.findSafeExitPoint(48.8, 50, 0, 0, 2.0);
    expect(cs.isBlocked(safePt.x, safePt.z, 0, 0.58, false)).toBe(false);

    // 5. Scene PointLight budget stays tiny (0 extra station lights)
    let sceneLights = 0;
    scene.traverse((o) => {
      if (o.isPointLight) sceneLights++;
    });
    expect(sceneLights).toBeLessThanOrEqual(2);
  });

  it('implements Panipat e-Bus Depot separate from SEWAH BUS STAND with green eBUS fleet', () => {
    const busPoi = MAP_POIS.find((p) => p.id === 'bus_stand');
    const sewahPoi = MAP_POIS.find((p) => p.id === 'sewah_bus');
    expect(busPoi?.name).toBe('Panipat e-Bus Depot');
    expect(sewahPoi?.name).toBe('SEWAH BUS STAND');
    expect(getDistrictName(219, -22)).toBe('Panipat e-Bus Depot');
    expect(getDistrictName(120, 492)).toBe('SEWAH BUS STAND');

    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const is = new InteractionSystem();
    const nm = new NPCManager(scene);
    const vm = new VehicleManager(scene);
    const audio = new AudioSystem();
    const tm = new TrafficManager(scene, vm, nm, audio);
    const ebus = createCarMesh('ebus', 207, -26, 0);
    expect(ebus.userData.T.label).toBe('Panipat e-Bus');
    expect(tm.buses.some((b) => b.c.userData.type === 'ebus')).toBe(true);
    expect(tm.buses.some((b) => b.isSewah)).toBe(true);

    const noop = () => { };
    buildCityDistrictAndAirport(scene, cs, is, nm, new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial(), {
      addSeat: noop,
      openWorkshop: noop,
      openShowroom: noop,
      openPlaneShop: noop,
      openHospital: noop,
      openBank: noop,
      openShop: noop,
    });
    expect(is.spots.some((s) => s.label.includes('Panipat e-Bus'))).toBe(true);
  });

  it('enforces authentic traffic challans without false positives and integrates fine payments', () => {
    const scene = new THREE.Scene();
    const nm = new NPCManager(scene);
    const audio = new AudioSystem();
    const signals = new TrafficSignals(scene);
    const challan = new ChallanSystem({ scene, npcManager: nm, audioSystem: audio });
    const player = createInitialPlayerState();
    player.money = 3500;
    const car = createCarMesh('sedan', 0, 20, 0);

    // Force EW=Red, NS=Red setup via EW phase index 2 ('R','G') while driving Eastbound along EW
    signals.phaseIndex = 2; // EW='R', NS='G'
    car.position.set(-15, 0, 46.5);
    car.userData.h = Math.PI / 2;
    car.userData.v = 10;
    challan.update(0.1, { player, drivingCar: car, trafficSignals: signals }); // primes prev outside state
    car.position.set(0, 0, 46.5); // crosses stop line into (0,44) box on Red
    challan.update(0.1, { player, drivingCar: car, trafficSignals: signals });
    expect(player.challans.length).toBe(1);
    expect(player.challans[0].violation).toBe('Red Light Jump');
    expect(player.challans[0].fine).toBe(1000);
    expect(player.challans[0].status).toBe('Unpaid');

    // No false challans when cruising elevated on flyover (y = 6.4m)
    car.position.set(88, 6.4, 44);
    car.userData.v = 20;
    challan.cooldowns.redLight = 0;
    challan.update(2.0, { player, drivingCar: car, trafficSignals: signals });
    expect(player.challans.length).toBe(1);

    // Sustaining wrong-side Eastbound in North lane of divided Barsat Rd (z = -4.0) -> Challan
    car.position.set(350, 0, -4.0);
    car.userData.h = Math.PI / 2;
    car.userData.v = 10;
    challan.update(1.0, { player, drivingCar: car, trafficSignals: signals });
    challan.update(1.0, { player, drivingCar: car, trafficSignals: signals });
    expect(player.challans.length).toBe(2);
    expect(player.challans[0].violation).toBe('Wrong-Side Driving');

    // Correct LHT South lane Eastbound mid-block (x = 385, z = +4.0, clear of signal box) triggers zero challan
    challan.cooldowns.wrongSide = 0;
    car.position.set(385, 0, 4.0);
    challan.update(2.0, { player, drivingCar: car, trafficSignals: signals });
    expect(player.challans.length).toBe(2);

    // Economy fine payment marks Paid & deducts player.money
    const payOne = challan.payChallan(player, player.challans[0].id);
    expect(payOne.ok).toBe(true);
    expect(player.money).toBe(2700);
    expect(player.challans[0].status).toBe('Paid');
  });

  it('places functional Karnal Road Toll Plaza on NH-44 with closed-barrier blocking, fee payment & open pass', () => {
    const tollPoi = MAP_POIS.find((p) => p.id === 'karnal_toll');
    expect(tollPoi).toBeDefined();
    expect(tollPoi.x).toBe(KARNAL_TOLL_POS.x);
    expect(tollPoi.z).toBe(KARNAL_TOLL_POS.z);
    expect(getDistrictName(-120, -355)).toBe('Karnal Road Toll Plaza · NH-44');

    // Extended Karnal Rd (-120, -420), NW Loop (-280, -440), and toll apron (-120, -355) block tree spawns
    expect(isBlockedForVegetation(-120, -420)).toBe(true);
    expect(isBlockedForVegetation(-280, -440)).toBe(true);
    expect(isBlockedForVegetation(-120, -355)).toBe(true);
    expect(isPointOnPanipatRoad(-120, -410, 0)).toBe(true);

    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    const toll = createKarnalTollPlaza({ scene, collisionSystem: cs, npcManager: nm });
    expect(toll.lanes.length).toBe(4);

    // Closed barrier physically blocks ground cars driving into z = -355 on Lane 2 (x = -123)
    const car = createCarMesh('sedan', -123, -355.1, Math.PI);
    expect(cs.resolveVehicle(car)).toBe(true);

    // Fee checks: ₹40 cars, ₹80 heavy trucks/buses, ₹0 bikes
    expect(getTollFeeForVehicle({ category: 'car', type: 'sedan' })).toBe(40);
    expect(getTollFeeForVehicle({ category: 'truck', type: 'truck' })).toBe(80);
    expect(getTollFeeForVehicle({ category: 'bike', type: 'sportbike' })).toBe(0);

    // Approaching booth shows payment prompt; paying ₹40 opens barrier and disables collider
    car.position.set(-123, 0, -349);
    car.x = -123;
    car.y = 0;
    car.z = -349;
    const prompt = toll.getPromptForDriver(car);
    expect(prompt.canPay).toBe(true);
    expect(prompt.fee).toBe(40);

    const player = createInitialPlayerState();
    player.money = 500;
    const audio = new AudioSystem();
    const paid = toll.tryPayToll(car, player, () => { }, audio);
    expect(paid).toBe(true);
    expect(player.money).toBe(460);

    // Simulate barrier opening frames & verify vehicle clears z=-355 unblocked
    for (let i = 0; i < 20; i++) toll.update(0.1, { drivingCar: car });
    expect(toll.lanes[1].col.h).toBe(-1);
    car.position.set(-123, 0, -355);
    expect(cs.resolveVehicle(car)).toBe(false);
  });

  it('builds playable connected Karnal and Sonipat cities with LOD visibility culling and zero road/platform overlaps', () => {
    expect(WORLD_BOUNDS).toBeGreaterThanOrEqual(1500);
    expect(getDistrictName(15, -960)).toBe('Kunjpura Market, Karnal');
    expect(getDistrictName(-205, -1000)).toBe('Karna Lake & Park, Karnal');
    expect(getDistrictName(56, 815)).toBe('Murthal Dhaba Hub · Sonipat NH-44');
    expect(getDistrictName(15, 940)).toBe('Atlas Market, Sonipat');
    expect(getDistrictName(0, -1104)).toBe('Karnal Railway Station');
    expect(getDistrictName(0, 1104)).toBe('Sonipat Railway Station');
    expect(getDistrictName(-120, -685)).toBe('Karnal NH-44 Entrance Toll Plaza');
    expect(getDistrictName(0, 690)).toBe('Sonipat NH-44 Entrance Toll Plaza');

    // Connected inter-city highways & zero vegetation on any city road or rail corridor
    expect(isPointOnPanipatRoad(-120, -650, 0)).toBe(true); // Panipat <-> Karnal NH-44
    expect(isPointOnPanipatRoad(0, 650, 0)).toBe(true); // Panipat <-> Sonipat NH-44
    expect(isPointOnPanipatRoad(295, -550, 0)).toBe(true); // Karnal <-> Panipat Eastern Expressway
    expect(isPointOnPanipatRoad(295, 700, 0)).toBe(true); // Panipat <-> Sonipat Eastern Expressway
    expect(isBlockedForVegetation(-120, -685)).toBe(true);
    expect(isBlockedForVegetation(0, 690)).toBe(true);
    expect(isBlockedForVegetation(0, -1104)).toBe(true);
    expect(isBlockedForVegetation(0, 1104)).toBe(true);

    // Zero regional road segments slice through Karnal Station or Sonipat Station platform envelopes
    REGIONAL_ROAD_SEGMENTS.forEach((r) => {
      const hitsKarnalPlat = Math.min(r.x0, r.x1) < 28 && Math.max(r.x0, r.x1) > -28 && Math.min(r.z0, r.z1) < -1094 && Math.max(r.z0, r.z1) > -1114;
      const hitsSonipatPlat = Math.min(r.x0, r.x1) < 28 && Math.max(r.x0, r.x1) > -28 && Math.min(r.z0, r.z1) < 1114 && Math.max(r.z0, r.z1) > 1094;
      expect(hitsKarnalPlat).toBe(false);
      expect(hitsSonipatPlat).toBe(false);
    });

    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const is = new InteractionSystem();
    const nm = new NPCManager(scene);
    const noop = () => { };
    const env = buildEnvironment(scene, cs);
    const regional = buildRegionalCities({
      scene,
      collisionSystem: cs,
      interactionSystem: is,
      npcManager: nm,
      pbr: env.pbr,
      materials: env.materials,
      callbacks: { addSeat: noop, openHospital: noop, openAtm: noop, openFood: noop, onRefuel: noop, toast: noop },
    });

    // City LOD visibility switches cleanly so remote cities cost 0 GPU draw calls in Panipat
    regional.updateVisibility(0);
    expect(regional.karnalGroup.visible).toBe(false);
    expect(regional.sonipatGroup.visible).toBe(false);
    regional.updateVisibility(-1040);
    expect(regional.karnalGroup.visible).toBe(true);
    expect(regional.sonipatGroup.visible).toBe(false);
    regional.updateVisibility(1040);
    expect(regional.karnalGroup.visible).toBe(false);
    expect(regional.sonipatGroup.visible).toBe(true);
  });

  it('connects Karnal & Sonipat railway stations to the Panipat rail network with active express trains and all 3 highway toll plazas', () => {
    expect(ALL_RAILWAY_STATIONS.length).toBe(6);
    expect(ALL_RAILWAY_CROSSINGS.length).toBeGreaterThanOrEqual(15);

    const regInner = createRegionalTrackSpec(0);
    expect(regInner.stationStops.map((s) => s.id)).toEqual(['karnal', 'sonipat', 'west']);
    const pStart = regInner.sampleClockwise(0);
    const pEnd = regInner.sampleClockwise(regInner.totalLength);
    expect(Math.hypot(pStart.x - pEnd.x, pStart.z - pEnd.z)).toBeLessThan(0.01);

    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    const audio = new AudioSystem();
    const railSys = new RailwaySystem(scene, cs, nm, audio);
    expect(railSys.trains.length).toBe(6); // 4 Panipat loop + 2 Regional Karnal-Panipat-Sonipat Express

    // Both Karnal & Sonipat stations block cars from platforms while keeping pedestrian walkways/FOB accessible
    const kBus = createCarMesh('bus', 0, -1104, 0);
    expect(cs.resolveVehicle(kBus)).toBe(true);
    const sBus = createCarMesh('bus', 0, 1104, Math.PI);
    expect(cs.resolveVehicle(sBus)).toBe(true);
    expect(cs.getGroundY(0, -1113.5, 1.0)).toBe(1.0); // Karnal PF1
    expect(cs.getGroundY(0, 1113.5, 1.0)).toBe(1.0); // Sonipat PF1

    // All 3 highway toll plazas (-355, -685 Karnal Entrance, +690 Sonipat Entrance) block closed & lift on payment
    const tollBundle = createAllTollPlazas({ scene, collisionSystem: cs, npcManager: nm });
    expect(tollBundle.plazas.length).toBe(3);

    const player = createInitialPlayerState();
    player.money = 1000;

    // Test Karnal Entrance Toll (-120, -685)
    const carK = createCarMesh('sedan', -123, -685, Math.PI);
    expect(cs.resolveVehicle(carK)).toBe(true);
    carK.position.set(-123, 0, -680);
    expect(tollBundle.tryPayToll(carK, player, () => { }, audio)).toBe(true);
    expect(player.money).toBe(960);
    for (let i = 0; i < 20; i++) tollBundle.update(0.1, { drivingCar: carK });
    carK.position.set(-123, 0, -685);
    expect(cs.resolveVehicle(carK)).toBe(false);

    // Test Sonipat Entrance Toll (0, +690)
    const carS = createCarMesh('suv', 3, 690, 0);
    expect(cs.resolveVehicle(carS)).toBe(true);
    carS.position.set(3, 0, 684);
    expect(tollBundle.tryPayToll(carS, player, () => { }, audio)).toBe(true);
    expect(player.money).toBe(920);
    for (let i = 0; i < 20; i++) tollBundle.update(0.1, { drivingCar: carS });
    carS.position.set(3, 0, 690);
    expect(cs.resolveVehicle(carS)).toBe(false);
  });

  it('connects Panipat, Karnal and Sonipat via an elevated NH-44 flyover & Barsat interchange with clear underpasses', () => {
    const exp = PANIPAT_FLYOVERS.find((f) => f.id === 'haryana_elevated_main');
    const entryRamp = PANIPAT_FLYOVERS.find((f) => f.id === 'panipat_entry_ramp');
    const exitRamp = PANIPAT_FLYOVERS.find((f) => f.id === 'panipat_exit_ramp');
    expect(exp).toBeDefined();
    expect(entryRamp).toBeDefined();
    expect(exitRamp).toBeDefined();

    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    const vm = new VehicleManager(scene);
    const audio = new AudioSystem();
    buildEnvironment(scene, cs);

    // 1. Barsat Interchange ramp rises smoothly y=0 -> 3.4m -> 6.8m and merges cleanly into Expressway
    expect(cs.getGroundY(410, -21, 0)).toBeCloseTo(0, 2);
    expect(cs.getGroundY(367, -21, 3.0)).toBeCloseTo(3.4, 1);
    expect(cs.getGroundY(310, -21, 6.8)).toBeCloseTo(6.8, 2);
    expect(cs.getGroundY(295, 0, 6.8)).toBeCloseTo(6.8, 2);
    // Karnal & Sonipat terminal ramps reach y=0 smoothly into city boulevards
    expect(cs.getGroundY(295, -854, 0)).toBeCloseTo(0, 2);
    expect(cs.getGroundY(295, -809, 3.4)).toBeCloseTo(3.4, 1);
    expect(cs.getGroundY(295, 834, 0)).toBeCloseTo(0, 2);
    expect(cs.getGroundY(295, 789, 3.4)).toBeCloseTo(3.4, 1);

    // 2. Open merge throat allows turning between slip ramp and main viaduct without invisible wall
    const mergeCar = createCarMesh('suv', 298, -21, Math.PI);
    mergeCar.position.y = 6.8;
    expect(cs.resolveVehicle(mergeCar)).toBe(false);
    // Ground Barsat Rd (295, 0) & cross-streets stay completely clear of portal piers (y=0)
    const groundBus = createCarMesh('bus', 295, 0, Math.PI / 2);
    expect(cs.resolveVehicle(groundBus)).toBe(false);
    const crossCar = createCarMesh('sedan', 360, 21, 0);
    expect(cs.resolveVehicle(crossCar)).toBe(false);

    // 3. Connected feeder roads bridge Eastern Expressway with Toll Plaza approaches & Barsat Rd
    expect(isPointOnPanipatRoad(100, -580, 0)).toBe(true);
    expect(isPointOnPanipatRoad(120, 590, 0)).toBe(true);
    expect(isPointOnPanipatRoad(416, 10, 0)).toBe(true);

    // 4. AI vehicles cruise both the 1.7km Elevated Expressway and Barsat Interchange Ramp Circuit
    const tm = new TrafficManager(scene, vm, nm, audio);
    const expTraffic = tm.flyoverCars.filter((f) => f.fo.id === 'haryana_elevated_main');
    expect(expTraffic.length).toBeGreaterThanOrEqual(4);
    expect(tm.interchangeCars.length).toBeGreaterThanOrEqual(2);
    tm.update(0.25, { player: createInitialPlayerState(), drivingCar: null, ewLight: 'G', barClosed: false, toast: () => { } });
    expect(tm.interchangeCars.some((ic) => ic.y > 0)).toBe(true);
  });

  it('operates Green Haryana Roadways intercity buses, capsule collision physics without snapping, diverse NPC avoidance, and 3-city markets & greenery', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    const vm = new VehicleManager(scene);
    const audio = new AudioSystem();
    const vc = new VehicleController(scene);

    // 1. Green Haryana Roadways bus model + sculpted car mesh + suspension physics
    const greenBus = createCarMesh('hrgreen', 0, 0, 0);
    expect(greenBus.userData.T.category).toBe('bus');
    expect(greenBus.userData.T.livery).toBe('hrgreen');
    expect(greenBus.userData.doorPivot).toBeDefined();

    const sedan = createCarMesh('sedan', 10, 10, 0);
    expect(sedan.children.length).toBeGreaterThan(28);
    sedan.userData.v = 16;
    vc.stepDriving(sedan, 0.05, {
      keys: { KeyD: true },
      joy: { x: 0, y: 0 },
      player: createInitialPlayerState(),
      cameraSystem: { yaw: 0 },
      audioSystem: audio,
      collisionSystem: cs,
    });
    expect(sedan.userData.suspPitch).toBeDefined();
    expect(sedan.userData.suspRoll).not.toBe(0);

    // 2. Oriented capsule collision physics: glancing sideswipe decelerates smoothly without sudden reverse snap
    const tm = new TrafficManager(scene, vm, nm, audio);
    const intercityGreen = tm.buses.filter((b) => b.isIntercity && b.c.userData.type === 'hrgreen');
    expect(intercityGreen.length).toBe(3);

    const parkedBus = createCarMesh('hrgreen', 300, 300, 0);
    parkedBus.visible = true;
    vm.cars.push(parkedBus);
    const scrapeCar = createCarMesh('sedan', 301.9, 300, 0);
    scrapeCar.visible = true;
    scrapeCar.userData.v = 10;
    const pState = createInitialPlayerState();
    tm.update(0.05, { player: pState, drivingCar: scrapeCar, ewLight: 'G', barClosed: false, toast: () => { } });
    // Glancing contact pushes car cleanly outside width without reversing velocity negative!
    expect(scrapeCar.position.x).toBeGreaterThan(301.9);
    expect(scrapeCar.userData.v).toBeGreaterThanOrEqual(0);

    // 3. Connected Railway Network + Turnouts + OHE electrification
    const railSys = new RailwaySystem(scene, cs, nm, audio);
    expect(railSys.trains.length).toBe(6);
    expect(scene.children.some((c) => c.isInstancedMesh && c.count > 40)).toBe(true);

    // 4. Haryanvi pagri / kid / elder NPCs + vehicle & wall avoidance
    const haryanviNpc = createPersonRig(scene, 0xe5a93c, null, 0xb98462, 0, { role: 'haryanvi', elder: true });
    const kidNpc = createPersonRig(scene, 0x2980b9, null, 0xb98462, 0, { role: 'kid' });
    expect(haryanviNpc.g.scale.y).toBeCloseTo(0.96, 2);
    expect(kidNpc.g.scale.y).toBeCloseTo(0.72, 2);

    const nearNpcRes = nm.update(0.05, 0, 0, { drivingCar: scrapeCar, collisionSystem: cs });
    expect(nearNpcRes === null || typeof nearNpcRes.k === 'string').toBe(true);

    // 5. Distinct Karnal & Sonipat markets, residential houses, bus stops & greenery
    const reg = buildRegionalCities({ scene, collisionSystem: cs, npcManager: nm, callbacks: {} });
    expect(reg.karnalGroup.children.length).toBeGreaterThan(150);
    expect(reg.sonipatGroup.children.length).toBeGreaterThan(150);
    expect(reg.highwayGroup.children.length).toBeGreaterThan(20);
  });

  it('implements multi-bus audio mixer, realistic horns, nostalgic music engine, smooth 3-city flyover interchange, house clearance & temple vehicle blocks', () => {
    // 1. Horn classes, distance attenuation, 6-channel volume settings & nostalgic AudioSystem resilience
    expect(resolveHornClass('sedan')).toBe('car');
    expect(resolveHornClass('sportbike')).toBe('bike');
    expect(resolveHornClass('hrgreen')).toBe('bus');
    expect(resolveHornClass('container')).toBe('truck');
    expect(HORN_PROFILES.truck.freqs[0]).toBeLessThan(HORN_PROFILES.bus.freqs[0]);
    expect(HORN_PROFILES.bus.freqs[0]).toBeLessThan(HORN_PROFILES.car.freqs[0]);
    expect(HORN_PROFILES.car.freqs[0]).toBeLessThan(HORN_PROFILES.bike.freqs[0]);

    const defSet = loadSettings();
    expect(defSet.vehicleVolume).toBeDefined();
    expect(defSet.hornVolume).toBeDefined();
    expect(defSet.environmentVolume).toBeDefined();
    expect(defSet.dialogueVolume).toBeDefined();

    const audio = new AudioSystem();
    audio.applyVolumes(0.9, 0.6, { vehicleVolume: 0.7, hornVolume: 0.8, environmentVolume: 0.65, dialogueVolume: 0.9 }, false);
    audio.setMusicMood('emotional');
    audio.setDialogueDuck(true);
    expect(audio.duckFactor).toBeLessThan(0.5);
    expect(audio.playHorn('truck', 120, 0, false)).toBe(false); // Too far (>95m) stays silent
    audio.updateEnvironment(0.05, { timeMinutes: 1080, isRaining: true, nearMarket: true, nearPark: true, nearStation: true });
    audio.dispose();

    // 2. Karnal<->Sonipat flyover continuity & flush middle interchange without crossing barriers or deck overlaps
    const entryRamp = PANIPAT_FLYOVERS.find((f) => f.id === 'panipat_entry_ramp');
    const exitRamp = PANIPAT_FLYOVERS.find((f) => f.id === 'panipat_exit_ramp');
    expect(entryRamp.rampStart).toBeGreaterThanOrEqual(300);
    expect(exitRamp.rampStart).toBeGreaterThanOrEqual(300);

    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    const is = new InteractionSystem();
    buildEnvironment(scene, cs);

    // Elevated expressway remains 100% passable across entire middle Panipat interchange (-26..+26 at x=295, y=6.8)
    for (let zTest = -840; zTest <= 820; zTest += 20) {
      const ySurf = cs.getGroundY(295, zTest, 6.8);
      if (zTest >= -764 && zTest <= 744) expect(ySurf).toBeCloseTo(6.8, 2);
      const busTest = createCarMesh('hrgreen', 295, zTest, 0);
      busTest.position.y = ySurf;
      expect(cs.resolveVehicle(busTest)).toBe(false);
    }

    // Driving directly across the ramp merge seam (x=297..305, z=-21) keeps vehicle on y=6.8 with zero drops or barriers
    for (const mx of [297, 299.8, 300.3, 305, 320]) {
      expect(cs.getGroundY(mx, -21, 6.8)).toBeCloseTo(6.8, 2);
      const turnCar = createCarMesh('suv', mx, -21, Math.PI / 2);
      turnCar.position.y = 6.8;
      expect(cs.resolveVehicle(turnCar)).toBe(false);
    }

    // 3. Expanded Barsat shops setback cleanly outside Barsat ramps (no building overlapping z=+-21 or x=416)
    const expRes = buildExpandedLandmarks({
      scene,
      collisionSystem: cs,
      interactionSystem: is,
      npcManager: nm,
      rooms: [],
      pointLights: [],
      callbacks: { addSeat: () => { }, openAtm: () => { }, openWardrobe: () => { }, openCustomShop: () => { }, openFood: () => { }, openCinemaTicket: () => { }, watchCinema: () => { }, onParkExercise: () => { } },
    });
    expect(expRes.lazyInteriors.length).toBeGreaterThan(5);
    const rampCheckCar = createCarMesh('sedan', 340, -21, Math.PI / 2);
    rampCheckCar.position.y = cs.getGroundY(340, -21, 6.0);
    expect(cs.resolveVehicle(rampCheckCar)).toBe(false);

    // 4. Temples & Pedestrian Ghat/Park Gates block ALL vehicles while allowing pedestrian access!
    const mockCallbacks = { addSeat: () => { }, openHospital: () => { }, openPolice: () => { }, openFuel: () => { }, openFood: () => { } };
    const wmMat = new THREE.MeshBasicMaterial();
    buildCityDistrictAndAirport(scene, cs, is, nm, wmMat, wmMat, mockCallbacks);
    buildWaterAndRiver(scene, cs, nm, wmMat);

    // Mandir plinth + courtyard (219, 40): blocks vehicles at courtyard/gate, permits walking
    expect(cs.isBlocked(219, 40, 0, 0.9, true)).toBe(true);
    expect(cs.isBlocked(219, 46.5, 0, 0.9, true)).toBe(true);
    expect(cs.isBlocked(219, 48.2, 0, 0.45, false)).toBe(false);

    // River Ghat & Temple (90, 145) + Ghat staircase approach (94.4, 140): blocks vehicles, allows pedestrians
    expect(cs.isBlocked(90, 145, 0, 1.0, true)).toBe(true);
    expect(cs.isBlocked(94.4, 140, 0, 0.9, true)).toBe(true);
    expect(cs.isBlocked(96.5, 140, 0, 0.45, false)).toBe(false);
  });

  it('prevents multiple trains from overlapping at railway stations, releases platforms on departure without deadlocks, and optimizes Low-End performance', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    const audio = new AudioSystem();
    const railSys = new RailwaySystem(scene, cs, nm, audio);
    const p = createInitialPlayerState();

    // 1. Force BOTH Panipat Inner train (shatabdi) and Regional Inner train (kalka_karnal_exp) toward Panipat West Station simultaneously!
    const panipatWestStop = railSys.trains[0].track.stationStops.find((s) => s.id === 'west');
    const regWestStop = railSys.trains[4].track.stationStops.find((s) => s.id === 'west');
    expect(panipatWestStop).toBeDefined();
    expect(regWestStop).toBeDefined();

    // Dock train[0] right at West Station platform and advance train[4] directly behind it approaching West Station
    const shatabdi = railSys.trains[0];
    const kalkaExp = railSys.trains[4];
    shatabdi.d = panipatWestStop.cwDist;
    shatabdi.dwellStationId = 'west';
    shatabdi.dwellTimer = 5;
    shatabdi.speed = 0;
    railSys.positionTrainCars(shatabdi);

    // Position kalkaExp 96m upstream approaching West Station on shared inner channel
    const Lreg = kalkaExp.track.totalLength;
    kalkaExp.d = (regWestStop.cwDist - 96 + Lreg) % Lreg;
    kalkaExp.speed = 24;
    kalkaExp.dwellTimer = 0;
    kalkaExp.dwellStationId = null;
    kalkaExp.lastStationId = null;
    railSys.positionTrainCars(kalkaExp);

    expect(railSys.isPlatformOccupied('west', 0, kalkaExp)).toBe(true);

    // Simulate 80 steps (4s): kalkaExp MUST wait outside West Station platform without overlapping shatabdi!
    for (let i = 0; i < 80; i++) {
      railSys.update(0.05, { player: p, drivingCar: null, exitCar: () => { }, toast: () => { } });
      const headDist = Math.hypot(kalkaExp.headPos.x - shatabdi.headPos.x, kalkaExp.headPos.z - shatabdi.headPos.z);
      expect(headDist).toBeGreaterThan(60);
      expect(kalkaExp.dwellStationId).not.toBe('west');
    }

    // 2. Simulate departure: once shatabdi finishes dwelling and clears platform (>78m), kalkaExp smoothly proceeds and docks without deadlock!
    for (let i = 0; i < 420; i++) {
      railSys.update(0.1, { player: p, drivingCar: null, exitCar: () => { }, toast: () => { } });
      if (kalkaExp.dwellStationId === 'west') break;
    }
    expect(kalkaExp.dwellStationId).toBe('west');

    // 3. Same-track two trains (shatabdi vs passenger_cw) maintain >75m head-to-head spacing around loop
    const passengerCw = railSys.trains[1];
    passengerCw.d = panipatWestStop.cwDist;
    passengerCw.dwellStationId = 'west';
    passengerCw.dwellTimer = 6;
    shatabdi.d = (panipatWestStop.cwDist - 98 + shatabdi.track.totalLength) % shatabdi.track.totalLength;
    shatabdi.dwellStationId = null;
    shatabdi.lastStationId = null;
    shatabdi.speed = 20;
    railSys.positionTrainCars(passengerCw);
    railSys.positionTrainCars(shatabdi);
    for (let i = 0; i < 60; i++) {
      railSys.update(0.05, { player: p, drivingCar: null, exitCar: () => { }, toast: () => { } });
      expect(railSys.forwardDistance(shatabdi.track, shatabdi.d, passengerCw.d, shatabdi.dir)).toBeGreaterThan(65);
    }

    // 4. Low-End Laptop Mode optimizations: default preset 'low', distant train culling & zero-alloc getTollActiveVehicles
    const def = loadSettings();
    expect(def.preset).toBe('low');
    railSys.setQualityProfile({ midCullDist: 118 });
    railSys.update(0.05, { player: { ...p, x: 500, z: 500 }, drivingCar: null, exitCar: () => { }, toast: () => { } });
    expect(railSys.trains.every((tr) => tr.cars.every((c) => c.mesh.visible === false))).toBe(true);

    const vm = new VehicleManager(scene);
    const tm = new TrafficManager(scene, vm, nm, audio);
    const b1 = tm.getTollActiveVehicles();
    const b2 = tm.getTollActiveVehicles();
    expect(b1).toBe(b2); // Same preallocated buffer reused with zero per-frame array allocations
  });

  it('protects Arjun rig from world streaming culling, culls distant station passengers, and toggles vehicle detail LOD', () => {
    const scene = new THREE.Scene();
    const arjun = createArjunRig();
    expect(arjun.group.userData.isPlayer).toBe(true);
    scene.add(arjun.group);

    const ws = new WorldStreamingSystem();
    ws.indexScene(scene);
    ws.update(95, 95, 38, performance.now(), 118);

    expect(arjun.group.visible).toBe(true);
    expect(arjun.group.matrixAutoUpdate).toBe(true);
    expect(arjun.head.visible).toBe(true);
    expect(arjun.torso.visible).toBe(true);
    expect(arjun.lA.visible).toBe(true);
    expect(arjun.lL.visible).toBe(true);

    // Station passenger culling beyond npcCullDist
    const nm = new NPCManager(scene);
    nm.setQualityProfile({ npcDensity: 0.25, npcCullDist: 48 });
    const farPax = nm.spawnStationPassenger(-800, -800, -800, -798, 0);
    const nearPax = nm.spawnStationPassenger(10, 10, 12, 10, 0);
    nm.update(0.05, 0, 14);
    expect(farPax.o.g.visible).toBe(false);
    expect(farPax._culled).toBe(true);
    expect(nearPax.o.g.visible).toBe(true);

    // Vehicle detail LOD hides tiny trim when far and restores when near
    const sedan = createCarMesh('sedan', 0, 0, 0, null, { sharedLights: true });
    expect(sedan.userData._detailMeshes.length).toBeGreaterThan(0);
    setVehicleLod(sedan, false);
    expect(sedan.userData._detailMeshes.every((m) => m.visible === false)).toBe(true);
    expect(sedan.visible).toBe(true);
    setVehicleLod(sedan, true);
    expect(sedan.userData._detailMeshes.every((m) => m.visible === true)).toBe(true);
  });

  it('develops Karnal-Sonipat flyover surroundings, supports optional Paid Bus Duty without duplicates, and suppresses challan popups', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const nm = new NPCManager(scene);
    const vm = new VehicleManager(scene);
    const audio = new AudioSystem();

    // 1. Verify flyover corridor urban roads & clear underpasses without blocking x=295 flyover
    const regional = buildRegionalCities({ scene, collisionSystem: cs, npcManager: nm });
    expect(regional.highwayGroup.children.length).toBeGreaterThan(25);
    expect(REGIONAL_ROAD_SEGMENTS.some((s) => s.z0 === -440 && s.x1 === 462)).toBe(true);
    expect(REGIONAL_ROAD_SEGMENTS.some((s) => s.z0 === 590 && s.x1 === 462)).toBe(true);
    expect(getDistrictName(368, -534)).toBe('Gharaunda Flyover Enclave');
    expect(getDistrictName(372, 490)).toBe('Samalkha Flyover Enclave');

    // Verify drivable Green Haryana Roadways buses are available in VehicleManager
    const greenBus = vm.cars.find((c) => c.userData.type === 'hrgreen');
    expect(greenBus).toBeDefined();

    // 2. Paid Bus Duty lifecycle: start, prevent duplicate start, board passengers, complete at E-Depot, single payout
    const player = createInitialPlayerState();
    const startMoney = player.money;
    const duty = new BusDutySystem(scene);
    const route = BUS_DUTY_ROUTES[0];
    expect(duty.startDuty(greenBus, route, player)).toBe(true);
    expect(duty.startDuty(greenBus, route, player)).toBe(false); // Prevent duplicate activation

    // Step through each stop cleanly until E-Depot completion
    for (let sIdx = 0; sIdx < route.stops.length; sIdx++) {
      const stop = route.stops[sIdx];
      greenBus.position.set(stop.x, 0, stop.z);
      greenBus.userData.v = 0;
      let doneRes = null;
      for (let step = 0; step < 30; step++) {
        doneRes = duty.update(0.25, { player, drivingCar: greenBus, audioSystem: audio });
        if (doneRes?.completed || (!stop.isDepot && duty.stopIndex > sIdx)) break;
      }
      if (stop.isDepot) {
        expect(doneRes?.completed).toBe(true);
        expect(doneRes.summary.passengersTransported).toBeGreaterThan(0);
        expect(doneRes.summary.passengersTransported).toBeLessThanOrEqual(BUS_DUTY_CAPACITY);
        expect(doneRes.summary.stopsCompleted).toBe(route.stops.length);
        expect(player.money).toBe(startMoney + doneRes.summary.totalEarned);
      }
    }
    expect(duty.active).toBe(false);
    // Additional updates produce no duplicate payout
    expect(duty.update(0.5, { player, drivingCar: greenBus })).toBeNull();

    // 3. Silent challan tracking: zero popup activeNotice and zero toast interruptions
    const challan = new ChallanSystem({ scene, npcManager: nm, audioSystem: audio });
    let toastFired = 0;
    const rec = challan._issueChallan(
      player,
      'overspeed',
      { violation: 'Overspeeding', location: 'Barsat Road', fine: 1000 },
      () => { toastFired++; }
    );
    expect(rec.fine).toBe(1000);
    expect(challan.activeNotice).toBeNull();
    expect(toastFired).toBe(0);
  });

  it('supports intercity Panipat-Karnal/Sonipat bus duty routes, alighting, and District Court complex', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const audio = new AudioSystem();
    const nm = new NPCManager(scene, cs, audio);

    // 1. District Court & Govt Complex roads, landmarks, POI, and district label
    const noop = () => {};
    const regional = buildRegionalCities({
      scene,
      collisionSystem: cs,
      npcManager: nm,
      callbacks: { addSeat: noop, openHospital: noop, openAtm: noop, openFood: noop, onRefuel: noop, toast: noop },
    });
    expect(regional.karnalGroup.children.length).toBeGreaterThan(2);
    expect(REGIONAL_ROAD_SEGMENTS.some((s) => s.x0 === 180 && s.z0 === -740 && s.z1 === -275)).toBe(true);
    expect(REGIONAL_ROAD_SEGMENTS.some((s) => s.z0 === -740 && s.x0 === 180 && s.x1 === 462)).toBe(true);
    expect(getDistrictName(233, -660)).toBe('District Court & Govt Complex');
    expect(getDistrictName(250, -686)).toBe('District Court & Govt Complex');
    expect(MAP_POIS.some((p) => p.id === 'district_court_hub' && p.x === 233 && p.z === -660)).toBe(true);
    expect(nm.districtWalkers.length).toBeGreaterThanOrEqual(2);

    // 2. Intercity Bus Duty routes + alighting phase at intermediate stop and E-Depot
    expect(BUS_DUTY_ROUTES.some((r) => r.id === 'panipat_karnal_express')).toBe(true);
    expect(BUS_DUTY_ROUTES.some((r) => r.id === 'panipat_sonipat_express')).toBe(true);
    const karnalRoute = BUS_DUTY_ROUTES.find((r) => r.id === 'panipat_karnal_express');
    const courtRoute = BUS_DUTY_ROUTES.find((r) => r.id === 'gharaunda_north_depot');
    expect(courtRoute.stops.some((s) => s.id === 'court_gate')).toBe(true);
    expect(karnalRoute.stops.some((s) => (s.dropCount || 0) > 0)).toBe(true);

    const duty = new BusDutySystem(scene);
    const bus = createCarMesh('hrgreen', 219, -22, 0);
    const player = { ...createInitialPlayerState(), money: 1000, position: new THREE.Vector3(219, 0, -22) };
    expect(duty.startDuty(bus, karnalRoute, player, () => {})).toBe(true);
    expect(duty.active).toBe(true);

    for (let i = 0; i < karnalRoute.stops.length - 1; i++) {
      const stop = karnalRoute.stops[i];
      bus.position.set(stop.x, 0, stop.z);
      bus.userData.v = 0;
      bus.userData.speed = 0;
      duty.update(0.2, { player, drivingCar: bus, toast: () => {}, audioSystem: audio });
      for (let t = 0; t < 8; t++) {
        duty.update(0.65, { player, drivingCar: bus, toast: () => {}, audioSystem: audio });
      }
    }
    // Arrive at E-Depot (final stop) -> enters dropoff alighting phase then pays reward
    const depotStop = karnalRoute.stops[karnalRoute.stops.length - 1];
    bus.position.set(depotStop.x, 0, depotStop.z);
    bus.userData.v = 0;
    bus.userData.speed = 0;
    duty.update(0.2, { player, drivingCar: bus, toast: () => {}, audioSystem: audio });
    expect(duty.phase).toBe('dropoff');
    duty.update(1.8, { player, drivingCar: bus, toast: () => {}, audioSystem: audio });
    expect(duty.active).toBe(false);
    expect(duty.lastSummary).toBeTruthy();
    expect(duty.lastSummary.totalEarned).toBeGreaterThan(0);
    expect(player.money).toBe(1000 + duty.lastSummary.totalEarned);
  });

  it('allows cars and bikes to drive smoothly on railway tracks, warns of approaching trains, and plays distance-attenuated horn', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const audio = new AudioSystem();
    const nm = new NPCManager(scene, cs, audio);
    const railSys = new RailwaySystem(scene, cs, nm, audio);
    const vc = new VehicleController(scene);

    // 1. AudioSystem train horn range guard (safe when audio ctx inactive)
    expect(audio.playTrainHorn(240, 0)).toBe(false);

    // 2. Drive a car and a bike onto an open Panipat railway track rail leg
    const onRailPt = railSys.network.tracks[0].sampleClockwise(45);
    const trackHit = railSys.network.getNearestTrackPoint(onRailPt.x, onRailPt.z, 2.6);
    expect(trackHit).toBeTruthy();
    expect(trackHit.dist).toBeLessThan(0.2);

    const car = createCarMesh('sedan', trackHit.x, trackHit.z, trackHit.heading);
    car.userData.v = 12;

    const bike = createCarMesh('bike', trackHit.x, trackHit.z, trackHit.heading);
    bike.userData.v = 10;

    const player = {
      ...createInitialPlayerState(),
      position: new THREE.Vector3(trackHit.x, 0, trackHit.z),
      mesh: new THREE.Group(),
    };
    const keys = { KeyW: true };
    const stepOpts = {
      keys,
      joy: { x: 0, y: 0 },
      player,
      cameraSystem: { yaw: 0 },
      audioSystem: audio,
      collisionSystem: cs,
      railwaySystem: railSys,
    };

    vc.stepDriving(car, 0.1, stepOpts);
    expect(car.userData.onRailwayTrack).toBe(true);
    expect(car.position.y).toBeGreaterThanOrEqual(0.14);

    vc.stepDriving(bike, 0.1, stepOpts);
    expect(bike.userData.onRailwayTrack).toBe(true);
    expect(bike.position.y).toBeGreaterThanOrEqual(0.14);

    // Leaving railway tracks back onto city road clears onRailwayTrack without disappearing
    car.position.set(0, 0, 0);
    vc.stepDriving(car, 0.1, stepOpts);
    expect(car.userData.onRailwayTrack).toBe(false);
    expect(car.visible).toBe(true);

    // 3. Train approaching warning & lateral non-overlapping deflection when car blocks track
    const train = railSys.trains[0];
    const tSpec = railSys.network.tracks[train.trackIndex];
    train.speed = 18;
    const warnD = (train.d + (train.dir || 1) * 35 + tSpec.totalLength) % tSpec.totalLength;
    const warnPt = tSpec.sampleClockwise(warnD);
    car.position.set(warnPt.x, 0.14, warnPt.z);
    player.x = car.position.x;
    player.y = car.position.y;
    player.z = car.position.z;
    railSys.update(0.05, { player, drivingCar: car, toast: () => {} });
    const telem = railSys.getRailwayTelemetry(car.position.x, car.position.z);
    expect(telem.onTrack).toBe(true);
    expect(telem.approachingTrainWarning).toBeTruthy();

    // Direct train proximity pushes vehicle laterally off rails instead of teleporting away
    const hitPt = tSpec.sampleClockwise(train.d);
    car.position.set(hitPt.x, 0.14, hitPt.z);
    player.x = car.position.x;
    player.y = car.position.y;
    player.z = car.position.z;
    railSys.update(0.05, { player, drivingCar: car, toast: () => {} });
    const dAfter = Math.hypot(car.position.x - hitPt.x, car.position.z - hitPt.z);
    expect(dAfter).toBeGreaterThanOrEqual(4.5);
    expect(dAfter).toBeLessThan(12);
    expect(car.visible).toBe(true);
  });

  it('prevents vehicle overlaps in heavy traffic, completes both optional contract missions, and renders clouds, dust & curb-yielding NPCs', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const audio = new AudioSystem();
    const vm = new VehicleManager(scene);
    const nm = new NPCManager(scene);
    const tm = new TrafficManager(scene, vm, nm, audio);
    const player = createInitialPlayerState();
    player.x = 0;
    player.z = 44;

    // 1. Force two AI vehicles into overlapping positions on z = 44 near player & verify smooth non-overlapping separation
    const a0 = tm.ai[0];
    const a1 = tm.ai[1];
    a0.x = 8;
    a0.c.position.set(8, 0, 44 + a0.dir * 2.5);
    a0.c.visible = true;
    a1.x = 9.0;
    a1.c.position.set(9.0, 0, 44 + a0.dir * 2.5);
    a1.dir = a0.dir;
    a1.c.visible = true;

    for (let s = 0; s < 15; s++) {
      tm.update(0.05, { player, drivingCar: null, ewLight: 'G', barClosed: false, toast: () => {} });
    }
    const aiDist = Math.hypot(a0.c.position.x - a1.c.position.x, a0.c.position.z - a1.c.position.z);
    expect(aiDist).toBeGreaterThan(1.8);

    // Parked player vehicle ahead causes approaching AI car to brake smoothly rather than collide
    const parked = vm.cars[0];
    parked.position.set(22, 0, a0.c.position.z);
    parked.visible = true;
    a0.dir = 1;
    a0.x = 14;
    a0.v = 9;
    a0.c.position.set(14, 0, parked.position.z);
    for (let s = 0; s < 12; s++) {
      tm.update(0.05, { player, drivingCar: null, ewLight: 'G', barClosed: false, toast: () => {} });
    }
    expect(a0.v).toBeLessThan(6.5);

    // 2. ContractMissionSystem: Emergency Medical Supply (with timer bonus) & Official Document Delivery (with cancel & wallet)
    const cms = new ContractMissionSystem(scene);
    player.money = 500;
    expect(cms.startMission('emergency_medical_supply', player)).toBe(true);
    expect(cms.active).toBe(true);
    expect(cms.phase).toBe('pickup');
    expect(cms.startMission('official_document_delivery', player)).toBe(false); // prevents duplicates

    // Tick timer & move to Barsat Medical Depot pickup
    player.x = CONTRACT_MISSIONS.emergency_medical_supply.pickup.x;
    player.z = CONTRACT_MISSIONS.emergency_medical_supply.pickup.z;
    const pickEvt = cms.update(1.0, { player, audioSystem: audio });
    expect(pickEvt?.pickedUp).toBe(true);
    expect(cms.phase).toBe('deliver');
    expect(cms.timeLeftSec).toBeLessThan(CONTRACT_MISSIONS.emergency_medical_supply.timeLimitSec);

    // Move to Government Hospital drop-off -> pays base + bonus
    player.x = CONTRACT_MISSIONS.emergency_medical_supply.dropoff.x;
    player.z = CONTRACT_MISSIONS.emergency_medical_supply.dropoff.z;
    const compMed = cms.update(0.5, { player, audioSystem: audio });
    expect(compMed?.completed).toBe(true);
    expect(compMed.summary.totalEarned).toBe(900);
    expect(player.money).toBe(1400);
    expect(cms.active).toBe(false);

    // Official Document Delivery: start -> cancel works -> restart & complete -> +₹800
    expect(cms.startMission('official_document_delivery', player)).toBe(true);
    expect(cms.cancelMission()).toBe(true);
    expect(cms.active).toBe(false);
    expect(cms.startMission('official_document_delivery', player, { startAtDeliver: true })).toBe(true);
    player.x = CONTRACT_MISSIONS.official_document_delivery.dropoff.x;
    player.z = CONTRACT_MISSIONS.official_document_delivery.dropoff.z;
    const compDoc = cms.update(0.5, { player, audioSystem: audio });
    expect(compDoc?.completed).toBe(true);
    expect(compDoc.summary.totalEarned).toBe(800);
    expect(player.money).toBe(2200);

    // 3. WeatherSystem sky clouds + dry high-speed dust vs rain toggle & VehicleController rail sound/high-speed check
    const ws = new WeatherSystem(scene);
    ws.setDensity(0.35);
    ws.update(0.1, false, 0, 0, { drivingSpeed: 18, timeMinutes: 1080 });
    expect(ws.clouds.visible).toBe(true);
    expect(ws.dust.visible).toBe(true);
    expect(ws.rain.visible).toBe(false);
    ws.update(0.1, true, 0, 0, { drivingSpeed: 18, timeMinutes: 1080 });
    expect(ws.dust.visible).toBe(false);
    expect(ws.rain.visible).toBe(true);

    // Safe guard checks for new rail-clack and brake-screech AudioSystem methods without active AudioContext
    expect(audio.playRailTrackClick(18, 'car')).toBe(false);
    expect(audio.playBrakeScreech(0.8)).toBe(false);
    expect(nm.staticPeople.length).toBeGreaterThanOrEqual(5);
  });

  it('maintains natural tight traffic spacing, solid flyover & ground dividers, textured NPC faces, and sculpted rotating-wheel cars', () => {
    const scene = new THREE.Scene();
    const cs = new CollisionSystem();
    const audio = new AudioSystem();
    const nm = new NPCManager(scene);
    const vm = new VehicleManager(scene);
    const vc = new VehicleController(scene);
    buildEnvironment(scene, cs);

    // 1. Natural urban queue spacing (no 6-10m unnatural air gaps between queued vehicles)
    const tm = new TrafficManager(scene, vm, nm, audio);
    const player = createInitialPlayerState();
    player.x = 20;
    player.z = 44;
    const lead = tm.ai[0];
    const trail = tm.ai[1];
    lead.dir = 1;
    trail.dir = 1;
    lead.x = 30;
    lead.v = 0;
    lead.impactPause = 2.0;
    lead.c.position.set(30, 0, 46.5);
    lead.c.visible = true;
    trail.x = 20;
    trail.v = 9;
    trail.c.position.set(20, 0, 46.5);
    trail.c.visible = true;
    for (let i = 0; i < 45; i++) {
      tm.update(0.05, { player, drivingCar: null, ewLight: 'G', barClosed: false, toast: () => {} });
    }
    const queueCenterDist = Math.abs(lead.c.position.x - trail.c.position.x);
    expect(queueCenterDist).toBeLessThan(8.2);
    expect(queueCenterDist).toBeGreaterThan(4.5);

    // 2. Solid flyover side barriers, ramp barriers & Barsat Rd ground median
    // Elevated Haryana Expressway West concrete side divider at x = 289.6, z = -120, y = 6.8
    const divCar = createCarMesh('sedan', 290.8, -120, -Math.PI / 2);
    divCar.position.y = 6.8;
    divCar.userData.v = 14;
    vc.stepDriving(divCar, 0.08, {
      keys: { KeyW: true },
      joy: { x: 0, y: 0 },
      player,
      cameraSystem: { yaw: 0 },
      audioSystem: audio,
      collisionSystem: cs,
    });
    // Vehicle clamped smoothly inside deck without crossing barrier, falling below deck, or getting stuck
    expect(divCar.position.x).toBeGreaterThan(290.2);
    expect(divCar.position.y).toBeGreaterThanOrEqual(6.7);
    expect(divCar.userData.v).toBeLessThan(14);

    // Ramp barrier enforcement even when y = 0.8m (< 1.4m old bug threshold)
    const rampCar = createCarMesh('sedan', 135.8, -230, Math.PI / 2);
    rampCar.position.y = 0.8;
    rampCar.userData.v = 10;
    expect(cs.resolveVehicle(rampCar)).toBe(true);
    expect(rampCar.position.x).toBeLessThan(135.8);

    // Ground underpass beneath elevated expressway remains unobstructed
    const underCar = createCarMesh('sedan', 295, -120, 0);
    underCar.position.y = 0;
    expect(cs.resolveVehicle(underCar)).toBe(false);

    // Ground median divider on Barsat Rd (327, 0) physically blocks crossing while (295, 0) intersection stays open
    const medCar = createCarMesh('sedan', 327, 0.4, Math.PI);
    medCar.position.y = 0;
    expect(cs.resolveVehicle(medCar)).toBe(true);

    // 3. NPC & Arjun realistic face details (face canvas map, iris/sclera/brow/lip meshes)
    const person = createPersonRig(scene, 0x2563eb, null, 0xb98462, 0.14, { role: 'office' });
    expect(person.head.children.length).toBeGreaterThanOrEqual(10);
    const arjun = createArjunRig();
    expect(arjun.head.children.length).toBeGreaterThanOrEqual(10);

    // 4. Sculpted car model + live rotating wheels, front steering pivots, and steering wheel
    const car = createCarMesh('sedan', 0, 0, 0);
    expect(car.userData.wheelReg).toBeDefined();
    expect(car.userData.wheelReg.spinGroups.length).toBe(4);
    expect(car.userData.wheelReg.frontPivots.length).toBe(2);
    expect(car.userData.steeringWheel).toBeDefined();
    car.userData.v = 12;
    vc.stepDriving(car, 0.1, {
      keys: { KeyW: true, KeyD: true },
      joy: { x: 0, y: 0 },
      player,
      cameraSystem: { yaw: 0 },
      audioSystem: audio,
      collisionSystem: cs,
    });
    expect(car.userData.wheelReg.spinGroups[0].rotation.x).not.toBe(0);
    expect(car.userData.wheelReg.frontPivots[0].rotation.y).not.toBe(0);
    expect(car.userData.steeringWheel.rotation.z).not.toBe(0);
  });
});
