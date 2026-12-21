import { gameEvents } from './EventSystem';
import { createInitialPlayerState, normalizePlayerState } from './GameState';
import { loadKeyBindings, loadSettings, saveKeyBindings, saveSettings } from './GameConfig';
import {
  FLIGHT_HELP_KEY,
  TUTORIAL_KEY,
} from '@/constants/gameConstants';
import {
  getDistrictName,
  isOnBridge,
  MAP_POIS,
  riverCenterX,
  riverHalfWidth,
} from '@/constants/worldLocations';
import { LAKE_CENTER } from '@/constants/gameConstants';
import { DIALOGUE_NPCS, PHONE_CONTACTS, PHONE_GREETINGS } from '@/game/data/characters/npcsData';
import { WARDROBE_CATALOG } from '@/game/data/characters/wardrobeData';
import { FOOD_COURT_ITEMS, SHOP_GOODS } from '@/game/data/world/shopGoods';
import { SHOWROOM_CATALOG } from '@/game/data/vehicles/showroomCatalog';
import { storageService } from '@/services/storageService';
import { AudioSystem } from '@/game/systems/AudioSystem';
import { CollisionSystem } from '@/game/systems/CollisionSystem';
import { DayNightSystem } from '@/game/systems/DayNightSystem';
import { WeatherSystem } from '@/game/systems/WeatherSystem';
import { CameraSystem } from '@/game/systems/CameraSystem';
import { NavigationSystem } from '@/game/systems/NavigationSystem';
import { SaveSystem } from '@/game/systems/SaveSystem';
import { InteractionSystem } from '@/game/systems/InteractionSystem';
import { PerformanceSystem, resolveEffectiveProfile } from '@/game/systems/PerformanceSystem';
import { WorldStreamingSystem, disposeSceneObject } from '@/game/systems/WorldStreamingSystem';
import { PlayerController } from '@/game/player/PlayerController';
import { clampPlayerToWorld, updatePlayerMovement } from '@/game/player/PlayerMovement';
import { getActivePrompt } from '@/game/player/PlayerInteraction';
import { VehicleManager } from '@/game/vehicles/VehicleManager';
import { NPCManager } from '@/game/npcs/NPCManager';
import { WildlifeManager } from '@/game/npcs/WildlifeManager';
import { TrafficSignals } from '@/game/traffic/TrafficSignals';
import { RailwaySystem } from '@/game/traffic/RailwaySystem';
import { TrafficManager } from '@/game/traffic/TrafficManager';
import { ChallanSystem } from '@/game/systems/ChallanSystem';
import { WorldManager } from '@/game/world/WorldManager';
import { MissionManager } from '@/game/missions/MissionManager';
import { BusDutySystem } from '@/game/missions/BusDutySystem';
import { CONTRACT_MISSIONS, ContractMissionSystem } from '@/game/missions/ContractMissionSystem';
import { PHONE_STORY_EVENTS } from '@/game/data/missions/missionsData';

const PHONE_EVENT_MAP = Object.fromEntries(PHONE_STORY_EVENTS.map((e) => [e.id, e]));

export class GameManager {
  constructor() {
    this.initialized = false;
    this.scene = null;
    this.camera = null;
    this.gl = null;

    this.settings = loadSettings();
    this.keyBindings = loadKeyBindings();
    this.player = createInitialPlayerState();
    this.menuTimeMinutes = 17 * 60 + 45;

    this.started = false;
    this.paused = false;
    this.cinematic = false;
    this.showIntroCard = false;
    this.activeModal = null; // null | 'map' | 'inventory' | 'character' | 'settings' | 'controls' | 'credits' | 'about' | 'saveSlots' | 'loadSlots' | 'shop' | 'mandi' | 'hospital' | 'atm' | 'cinema' | 'food' | 'flightHelp' | 'exitScreen'
    this.phoneOpen = false;
    this.dialogue = null;
    this.ringing = null;
    this.tutorialStep = -1;
    this.tutMetrics = { mv: 0, cam: 0, sp: 0, jp: 0, drv: 0, ly: 0 };

    this.keys = {};
    this.joy = { x: 0, y: 0 };

    this.audio = new AudioSystem();
    this.saveSystem = new SaveSystem();
    this.cameraSystem = new CameraSystem();
    this.collisionSystem = new CollisionSystem();
    this.interactionSystem = new InteractionSystem();
    this.performanceSystem = new PerformanceSystem();
    this.worldStreaming = new WorldStreamingSystem();
    this.effectiveProfile = resolveEffectiveProfile(this.settings, this.performanceSystem.deviceCaps);
    this.tabHidden = false;
    this.orientationLocked = false;
    this.bootState = {
      loading: false,
      coreReady: false,
      worldReady: false,
      progress: 0,
      stage: 'Initializing Engine…',
      error: null,
    };
    this._allCarsBuffer = [];
    this._headlightFrame = 0;

    this.worldManager = null;
    this.dayNightSystem = null;
    this.weatherSystem = null;
    this.navigationSystem = null;
    this.playerController = null;
    this.vehicleManager = null;
    this.npcManager = null;
    this.wildlifeManager = null;
    this.trafficSignals = null;
    this.railwaySystem = null;
    this.trafficManager = null;
    this.missionManager = null;
    this.busDutySystem = null;

    this.nearNpc = null;
    this.nearCar = null;
    this.nearPlane = null;
    this.nearBoat = null;
    this.nearSpot = null;
    this.nearDoor = null;
    this.nearLandmark = null;
    this.activeRoom = null;

    this.lastEventTime = performance.now();
    this.lastHudEmit = 0;
    this.lastAutosave = 0;
    this.lastPoiScan = 0;
    this.ringTimeout = null;
    this.cineTimers = [];
  }

  _emitBootState(patch) {
    this.bootState = { ...this.bootState, ...patch };
    gameEvents.emit('loadingScreen', this.bootState);
  }

  _nextFrameYield() {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => setTimeout(resolve, 0));
      } else {
        setTimeout(resolve, 0);
      }
    });
  }

  _indexWorldChunks() {
    if (!this.scene || !this.worldManager) return;
    const protectedSet = new Set([
      ...(this.worldManager.interiors?.rooms || []).map((r) => r.roof),
      ...(this.worldManager.env?.markObjs || []),
      this.playerController?.rig?.group,
      this.worldManager.water?.lakeGlint,
      this.worldManager.water?.riverGlint,
      this.dayNightSystem?.sunMesh,
      this.dayNightSystem?.haloMesh,
      this.dayNightSystem?.moonMesh,
      this.dayNightSystem?.stars,
    ].filter(Boolean));
    this.worldStreaming.indexScene(this.scene, protectedSet);
  }

  attachScene({ scene, camera, gl }) {
    if (this.initialized) return;
    this.initialized = true;
    this.scene = scene;
    this.camera = camera;
    this.gl = gl;

    this._runStagedBoot().catch((err) => {
      console.error('[BeyondTheCity] Boot error:', err);
      this._emitBootState({
        loading: true,
        error: err?.message || 'Failed to initialize 3D city scene',
      });
    });
  }

  retryBootInLowMode() {
    this.applySettings({
      preset: 'low',
      shadows: false,
      shadowQuality: 'off',
      antialias: false,
      resolutionScale: 0.65,
      viewDistance: 0.7,
      trafficDensity: 0.25,
      npcDensity: 0.25,
      reflectionQuality: 'low',
    });
    this._emitBootState({ loading: false, error: null });
    this.initialized = false;
    if (this.scene && this.camera && this.gl) {
      this.attachScene({ scene: this.scene, camera: this.camera, gl: this.gl });
    }
  }

  async _runStagedBoot() {
    const { scene, gl } = this;
    const worldCallbacks = {
      sitDown: (cfg) => {
        if (this.playerController) {
          this.playerController.sitDown(cfg, this.player, this.cameraSystem, (m) => this.toast(m));
        }
      },
      addSeat: (x, z, face, top, label) => {
        this.interactionSystem.addSpot({
          x,
          z,
          r: 1.2,
          label: label || '[E] Sit',
          fn: () => {
            if (this.playerController) {
              this.playerController.sitDown({ x, z, face, y: top }, this.player, this.cameraSystem, (m) => this.toast(m));
            }
          },
        });
      },
      openWardrobe: () => this.openModal('character', { tab: 'wardrobe' }),
      openDairyShop: () => this.openModal('shop', { shopType: 'dairy' }),
      openMandi: () => this.openModal('shop', { shopType: 'mandi' }),
      openCustomShop: (shopType) => this.openModal('shop', { shopType }),
      openHospital: () => this.openModal('hospital'),
      openAtm: () => this.openModal('atm'),
      openFood: () => this.openModal('shop', { shopType: 'food' }),
      openCinemaTicket: () => this.openModal('cinema'),
      openShowroom: (showroomId, vehicleIdx = 0) => this.openModal('showroom', { showroomId, vehicleIdx }),
      onParkExercise: () => {
        this.player.st = 100;
        this.player.hp = Math.min(100, this.player.hp + 15);
        this.toast('Workout complete at Tau Devi Lal Open Gym (+HP & Stamina)');
        this.emitSnapshot(true);
      },
      watchCinema: (x, z) => {
        if (!this.player.flags.ticket) {
          this.toast('Buy a ticket at the counter first');
          return;
        }
        this.player.flags.ticket = 0;
        this.worldManager?.startCinemaShow();
        this.playerController?.sitDown(
          { x, z, face: Math.PI / 2, y: 0.5, out: Math.PI },
          this.player,
          this.cameraSystem,
          (m) => this.toast(m)
        );
        this.toast('Now showing: Arjun, Pehla Kadam (Original Short)');
      },
      onRefuel: () => this.refuelActiveCar(),
      toast: (m) => this.toast(m),
    };

    // Stage 1: Lightweight core renderer, camera & player
    this._emitBootState({
      loading: true,
      coreReady: false,
      worldReady: false,
      progress: 14,
      stage: 'Stage 1/5 · Initializing Core Renderer & Low-End Profile…',
      error: null,
    });
    this.performanceSystem.attachRenderer(gl);
    this.applySettings(this.settings);
    this.npcManager = new NPCManager(scene);
    this.attachPlayer(scene);
    this.navigationSystem = new NavigationSystem(scene);
    this.weatherSystem = new WeatherSystem(scene);
    this.trafficSignals = new TrafficSignals(scene);
    this.missionManager = new MissionManager(scene);
    this.busDutySystem = new BusDutySystem(scene);
    this.contractMissionSystem = new ContractMissionSystem(scene);
    this.interactionSystem.addSpot({
      x: CONTRACT_MISSIONS.emergency_medical_supply.pickup.x,
      z: CONTRACT_MISSIONS.emergency_medical_supply.pickup.z,
      r: 5.5,
      label: '[E] Emergency Medical Supply Dispatch',
      fn: () => this.openContractOffer('emergency_medical_supply', true),
    });
    this.interactionSystem.addSpot({
      x: CONTRACT_MISSIONS.official_document_delivery.pickup.x,
      z: CONTRACT_MISSIONS.official_document_delivery.pickup.z,
      r: 5.5,
      label: '[E] Official Document Delivery Dispatch',
      fn: () => this.openContractOffer('official_document_delivery', true),
    });
    this.worldManager = new WorldManager({
      scene,
      collisionSystem: this.collisionSystem,
      interactionSystem: this.interactionSystem,
      npcManager: this.npcManager,
      callbacks: worldCallbacks,
      staged: true,
    });
    this.dayNightSystem = new DayNightSystem(scene, {}, gl);
    this.applySettings(this.settings);
    await this._nextFrameYield();

    // Stage 2: Panipat ground, connected road network, river & local vehicles
    this._emitBootState({
      progress: 38,
      stage: 'Stage 2/5 · Streaming Panipat Roads, Water & Vehicles…',
    });
    this.worldManager.initStageEnvWater();
    this.dayNightSystem.materials = this.worldManager.materials;
    this.vehicleManager = new VehicleManager(scene);
    await this._nextFrameYield();

    // Stage 3: District shells & local core buildings (Essential World Ready)
    this._emitBootState({
      progress: 64,
      stage: 'Stage 3/5 · Preparing City Core & Essential Buildings…',
    });
    this.worldManager.initStageDistrict();
    this._indexWorldChunks();
    this.worldStreaming.update(this.player.x, this.player.z, this.effectiveProfile.detailCullDist, performance.now(), this.effectiveProfile.midCullDist);
    this._emitBootState({ coreReady: true });
    this.emitSnapshot(true);
    await this._nextFrameYield();

    // Stage 4: Landmarks & lazy interior / showroom wrappers
    this._emitBootState({
      progress: 82,
      stage: 'Stage 4/5 · Streaming Parks, Bus Stand & Dealerships…',
    });
    this.worldManager.initStageLandmarks();
    this.worldManager.initStageDealershipsAndLights();
    this.wildlifeManager = new WildlifeManager(scene);
    await this._nextFrameYield();

    // Stage 5: Railway network, traffic & final chunk indexing
    this._emitBootState({
      progress: 96,
      stage: 'Stage 5/5 · Activating Railway & Ambient Traffic…',
    });
    this.railwaySystem = new RailwaySystem(scene, this.collisionSystem, this.npcManager, this.audio);
    this.trafficManager = new TrafficManager(scene, this.vehicleManager, this.npcManager, this.audio);
    this.challanSystem = new ChallanSystem({ scene, npcManager: this.npcManager, audioSystem: this.audio });
    this._indexWorldChunks();
    this.applySettings(this.settings);
    const prof = this.effectiveProfile;
    this.worldManager?.regional?.updateVisibility?.(this.player.z);
    this.vehicleManager?.updateVisibility?.(this.player.x, this.player.z, prof.midCullDist, prof.detailCullDist);
    this.npcManager?.update?.(0, this.player.x, this.player.z);
    this.wildlifeManager?.update?.(0, this.player.x, this.player.z);
    this.railwaySystem?.update?.(0, { player: this.player, drivingCar: null, exitCar: () => { }, toast: () => { } });
    this.trafficManager?.update?.(0, {
      player: this.player,
      drivingCar: null,
      ewLight: this.trafficSignals?.getEWState?.() || 'G',
      barClosed: false,
      toast: () => { },
    });
    this.worldStreaming.update(this.player.x, this.player.z, prof.detailCullDist, performance.now(), prof.midCullDist);
    this._emitBootState({
      loading: false,
      coreReady: true,
      worldReady: true,
      progress: 100,
      stage: 'Ready',
    });
    this.emitSnapshot(true);
  }

  attachPlayer(scene) {
    if (this.playerController || !scene) return;
    this.playerController = new PlayerController(scene);
    this.playerController.applyOutfit(this.player.outfit);
  }

  toast(message) {
    gameEvents.emit('toast', message);
  }

  applyPixelRatio(prof = this.effectiveProfile) {
    if (!this.gl || typeof window === 'undefined') return;
    const baseScale = this.settings.resolutionScale ?? 1;
    const effectiveScale = Math.max(0.45, Math.min(1.0, baseScale + this.performanceSystem.dynamicScaleOffset));
    const targetPR = Math.min(window.devicePixelRatio || 1, prof.pr) * effectiveScale;
    this.gl.setPixelRatio(Math.max(0.5, targetPR));
  }

  applySettings(next) {
    if (next?.preset !== undefined || next?.resolutionScale !== undefined) {
      this.performanceSystem.resetAdaptiveScale();
    }
    this.settings = { ...this.settings, ...next };
    saveSettings(this.settings);
    const prof = resolveEffectiveProfile(this.settings, this.performanceSystem.deviceCaps);
    this.effectiveProfile = prof;

    this.cameraSystem.applySettings(this.settings.mouseSensitivity, this.settings.invertY);
    this.audio.applyVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings,
      this.paused
    );

    if (this.gl) {
      this.applyPixelRatio(prof);
      this.gl.shadowMap.enabled = !!prof.shadows;
    }
    if (this.camera && prof.cameraFar && this.camera.far !== prof.cameraFar) {
      this.camera.far = prof.cameraFar;
      this.camera.updateProjectionMatrix();
    }
    if (this.dayNightSystem) {
      this.dayNightSystem.applyShadowSettings(!!prof.shadows, prof.shadowMapSize);
      this.dayNightSystem.setReflectionQuality(prof.reflectionQuality);
    }
    if (this.npcManager) {
      this.npcManager.setQualityProfile({
        npcDensity: prof.npcDensity,
        npcCullDist: prof.npcCullDist,
      });
    }
    if (this.trafficManager) {
      this.trafficManager.setQualityProfile({
        trafficDensity: prof.trafficDensity,
        vehicleCullDist: prof.midCullDist || prof.viewDistMultiplier * 250,
      });
    }
    if (this.railwaySystem) {
      this.railwaySystem.setQualityProfile(prof);
    }
    if (this.wildlifeManager) {
      this.wildlifeManager.setQualityProfile({
        density: prof.npcDensity,
        cullDist: prof.npcCullDist + 40,
      });
    }
    this.worldStreaming.applyProfileToWorld(this.worldManager, this.weatherSystem, prof);

    this.emitSnapshot(true);
  }

  updateKeyBindings(nextBindings) {
    this.keyBindings = { ...this.keyBindings, ...nextBindings };
    saveKeyBindings(this.keyBindings);
    this.emitSnapshot(true);
  }

  // ============================================
  // GAME FLOW: NEW GAME / CONTINUE / LOAD / PAUSE
  // ============================================
  hasAnySave() {
    return !!this.saveSystem.getLatestAvailableSave();
  }

  getSaveSlots() {
    return this.saveSystem.getAllSlots();
  }

  startNewGameStory() {
    this.resetPlayerAndWorldState(false);
    this.showIntroCard = true;
    this.activeModal = null;
    this.emitSnapshot(true);
  }

  beginIntroCinematic() {
    this.showIntroCard = false;
    this.started = true;
    this.paused = false;
    this.cinematic = true;
    this.player.t = 17 * 60 + 40;
    this.audio.start();

    this.clearCinematicTimers();
    gameEvents.emit('cinematicState', { active: true, caption: '', showTitle: false, fadeIn: false });

    this.cineTimers.push(
      setTimeout(() => {
        if (this.cinematic) gameEvents.emit('cinematicState', { active: true, fadeIn: true });
      }, 900),
      setTimeout(() => {
        if (this.cinematic) gameEvents.emit('cinematicState', { active: true, caption: 'Every city has a story.' });
      }, 1800),
      setTimeout(() => {
        if (this.cinematic) gameEvents.emit('cinematicState', { active: true, caption: 'Arjun, 22. One bag. ₹500.' });
      }, 5200),
      setTimeout(() => {
        if (this.cinematic) gameEvents.emit('cinematicState', { active: true, caption: 'He didn’t come here to survive.' });
      }, 8600),
      setTimeout(() => {
        if (this.cinematic) gameEvents.emit('cinematicState', { active: true, caption: '', showTitle: true });
      }, 12000),
      setTimeout(() => {
        if (this.cinematic) this.endIntroCinematic();
      }, 16500)
    );

    this.emitSnapshot(true);
  }

  clearCinematicTimers() {
    this.cineTimers.forEach((t) => clearTimeout(t));
    this.cineTimers = [];
  }

  endIntroCinematic() {
    this.clearCinematicTimers();
    this.cinematic = false;
    this.player.t = 8 * 60;
    gameEvents.emit('cinematicState', { active: false });
    if (!storageService.getItem(TUTORIAL_KEY)) {
      this.startTutorial(0);
    } else {
      this.toast('Chapter 1 — A New Beginning');
    }
    this.emitSnapshot(true);
  }

  continueLatestSave() {
    const latest = this.saveSystem.getLatestAvailableSave();
    if (!latest) {
      this.toast('No saved game found');
      return false;
    }
    this.applyLoadedSave(latest);
    this.launchLoadedSession();
    return true;
  }

  loadSaveSlot(slot) {
    const data = this.saveSystem.getSlotInfo(slot);
    if (!data) {
      this.toast('Save slot is empty');
      return false;
    }
    this.applyLoadedSave(data);
    this.activeModal = null;
    if (!this.started) {
      this.launchLoadedSession();
    } else {
      this.setPause(false);
      this.toast(`Loaded Slot ${slot}`);
    }
    this.emitSnapshot(true);
    return true;
  }

  saveToSlot(slot) {
    const ok = this.saveSystem.saveSlot(slot, this.player, this.activeRoom?.name || null);
    this.toast(ok ? `Saved to Slot ${slot}` : 'Save failed: storage unavailable');
    this.emitSnapshot(true);
    return ok;
  }

  applyLoadedSave(saveData) {
    this.resetWorldEntities();
    this.player = normalizePlayerState(saveData.P);
    this.vehicleManager?.restoreOwnedVehicles(this.player.ownedVehicles, SHOWROOM_CATALOG);
    this.missionManager?.syncWithPlayer(this.player);
    this.playerController?.applyOutfit(this.player.outfit);
  }

  launchLoadedSession() {
    this.started = true;
    this.paused = false;
    this.cinematic = false;
    this.showIntroCard = false;
    this.activeModal = null;
    this.audio.start();
    this.applySettings(this.settings);
    this.worldManager?.updateLazyInteriors?.(this.player.x, this.player.z);
    this.worldStreaming.update(
      this.player.x,
      this.player.z,
      this.effectiveProfile.detailCullDist,
      performance.now(),
      this.effectiveProfile.midCullDist
    );
    this.toast('Welcome back to Panipat, Arjun');
    this.emitSnapshot(true);
  }

  setPause(paused) {
    if (!this.started || this.cinematic) return;
    this.paused = paused;
    if (paused) {
      document.exitPointerLock?.();
      this.saveSystem.saveAutosave(this.player);
    }
    this.audio.applyVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings,
      this.paused
    );
    this.audio.setCarEngine(
      !paused && !!this.vehicleManager?.drivingCar,
      this.vehicleManager?.drivingCar?.userData.v || 0,
      this.vehicleManager?.drivingCar?.userData?.T?.category || 'car'
    );
    this.audio.setCraftSound(
      !paused && (!!this.vehicleManager?.sailingBoat || (!!this.vehicleManager?.flyingPlane && this.vehicleManager.flyingPlane.eng)),
      55
    );
    this.emitSnapshot(true);
  }

  returnToMainMenu() {
    this.saveSystem.saveAutosave(this.player);
    this.resetWorldEntities();
    this.started = false;
    this.paused = false;
    this.cinematic = false;
    this.showIntroCard = false;
    this.activeModal = null;
    this.phoneOpen = false;
    this.dialogue = null;
    this.tutorialStep = -1;
    this.audio.setCarEngine(false, 0);
    this.audio.setCraftSound(false, 50);
    this.emitSnapshot(true);
  }

  restartGame() {
    this.resetPlayerAndWorldState(true);
    this.setPause(false);
    this.toast('Game restarted');
  }

  restartCurrentMission() {
    if (this.missionManager?.restartCurrentMission(this.player, (m) => this.toast(m))) {
      this.setPause(false);
      this.emitSnapshot(true);
    }
  }

  resetWorldEntities() {
    this.vehicleManager?.resetAll(this.player, this.audio);
    this.trafficManager?.reset(this.player);
    this.railwaySystem?.reset();
    this.npcManager?.resetDowned();
    this.worldManager?.reset();
    if (this.playerController) {
      this.playerController.sitting = null;
      this.playerController.swimming = false;
    }
    this.navigationSystem?.clearWaypoint();
    this.busDutySystem?.cancelDuty(null, null);
    this.contractMissionSystem?.cancelMission(null, null);
    if (this.challanSystem) {
      this.challanSystem.activeNotice = null;
      this.challanSystem.noticeTimer = 0;
      this.challanSystem.overspeedTimer = 0;
      this.challanSystem.wrongSideTimer = 0;
      this.challanSystem.noParkingTimer = 0;
    }
    this.dialogue = null;
    this.cancelIncomingRing();
    this.lastEventTime = performance.now();
  }

  resetPlayerAndWorldState(keepStarted) {
    this.resetWorldEntities();
    this.player = createInitialPlayerState();
    this.missionManager?.syncWithPlayer(this.player);
    this.playerController?.applyOutfit(this.player.outfit);
    if (!keepStarted) {
      this.started = false;
    }
    this.emitSnapshot(true);
  }

  // ============================================
  // MODALS, MAP, PHONE, TUTORIAL
  // ============================================
  openModal(modalName, payload = null) {
    if (modalName) {
      document.exitPointerLock?.();
    }
    this.activeModal = modalName ? { name: modalName, payload } : null;
    this.emitSnapshot(true);
  }

  closeModal() {
    this.activeModal = null;
    this.emitSnapshot(true);
  }

  toggleMap(force) {
    if (!this.started || this.cinematic) return;
    const isCurrentlyMap = this.activeModal?.name === 'map';
    const next = force === undefined ? !isCurrentlyMap : force;
    if (next) {
      this.openModal('map');
    } else if (isCurrentlyMap) {
      this.closeModal();
    }
  }

  togglePhone(force) {
    if (!this.started || this.cinematic) return;
    const next = force === undefined ? !this.phoneOpen : force;
    this.phoneOpen = next;
    if (next) {
      document.exitPointerLock?.();
      this.player.msgs.forEach((m) => {
        m.read = 1;
      });
    }
    this.emitSnapshot(true);
  }

  setWaypoint(x, z, label = null) {
    this.navigationSystem?.setWaypoint(x, z, label);
    this.toast(label ? `Waypoint set: ${label}` : 'Waypoint set');
    this.emitSnapshot(true);
  }

  clearWaypoint() {
    this.navigationSystem?.clearWaypoint();
    this.busDutySystem?.cancelDuty(null, null);
    this.emitSnapshot(true);
  }

  startTutorial(step) {
    if (step >= 7) {
      this.endTutorial();
      return;
    }
    this.tutorialStep = step;
    this.tutMetrics = { mv: 0, cam: 0, sp: 0, jp: 0, drv: 0, ly: this.cameraSystem.yaw };
    this.emitSnapshot(true);
  }

  endTutorial() {
    this.tutorialStep = -1;
    storageService.setItem(TUTORIAL_KEY, '1');
    this.toast('Chapter 1 — A New Beginning');
    this.emitSnapshot(true);
  }

  // ============================================
  // DIALOGUE & PHONE INTERACTIONS
  // ============================================
  openDialogue(npcKey) {
    const npc = DIALOGUE_NPCS[npcKey];
    if (!npc) return;
    document.exitPointerLock?.();
    this.dialogue = { npcKey, npc, index: 0 };
    this.emitSnapshot(true);
  }

  advanceDialogue() {
    if (!this.dialogue) return;
    const { npc, index } = this.dialogue;
    if (index < npc.l.length - 1) {
      this.dialogue = { ...this.dialogue, index: index + 1 };
      this.emitSnapshot(true);
    } else if (!npc.ch) {
      this.closeDialogue();
    }
  }

  chooseDialogueOption(optIndex) {
    if (!this.dialogue) return;
    if (optIndex === 0) {
      this.player.money += 300;
      this.player.flags.rahulJob = 1;
      this.player.bankLog.unshift({ id: `job_${Date.now()}`, label: 'Rahul Logistics Payout', amount: 300, ts: Date.now() });
      this.toast('You took Rahul’s job  +₹300');
    } else {
      this.player.flags.rahulWary = 1;
      this.toast('Rahul smiles. He doesn’t like being questioned.');
    }
    this.closeDialogue();
  }

  closeDialogue() {
    if (!this.dialogue) return;
    this.player.flags[this.dialogue.npcKey] = 1;
    this.dialogue = null;
    this.missionManager?.checkProgress(this.player, (m) => this.toast(m));
    this.emitSnapshot(true);
  }

  callContact(contactKey) {
    const c = PHONE_CONTACTS[contactKey];
    const lines = PHONE_GREETINGS[contactKey] || ['Hello?'];
    const line = lines[Math.floor(Math.random() * lines.length)];
    this.player.calls.push({ who: c?.name || contactKey, r: 'outgoing', ts: Date.now() });
    this.toast(`${c?.name || contactKey}: “${line}”`);
    this.emitSnapshot(true);
  }

  respondToMessage(msgId, optIndex) {
    const msg = this.player.msgs.find((m) => m.id === msgId);
    if (!msg || msg.done) return;
    const ev = this.missionManager && PHONE_EVENT_MAP[msg.id];
    if (ev && ev.opts[optIndex]) {
      const opt = ev.opts[optIndex];
      if (opt.sideId) this.missionManager.addSideMission(opt.sideId, this.player, (m) => this.toast(m));
      if (opt.repDelta) this.player.rep += opt.repDelta;
    }
    msg.done = 1;
    this.emitSnapshot(true);
  }

  triggerIncomingCall(ev) {
    this.player.fired.push(ev.id);
    this.lastEventTime = performance.now();
    if (ev.type === 'msg') {
      this.pushPhoneMessage(ev, '');
      return;
    }
    this.ringing = { ev, answered: false };
    this.audio.ding();
    clearTimeout(this.ringTimeout);
    this.ringTimeout = setTimeout(() => this.missIncomingCall('missed'), 20000);
    this.emitSnapshot(true);
  }

  answerIncomingCall() {
    if (!this.ringing) return;
    clearTimeout(this.ringTimeout);
    this.player.calls.push({ who: this.ringing.ev.who, r: 'answered', ts: Date.now() });
    this.ringing = { ...this.ringing, answered: true };
    this.emitSnapshot(true);
  }

  chooseCallOption(optIndex) {
    if (!this.ringing) return;
    const opt = this.ringing.ev.opts[optIndex];
    if (opt) {
      if (opt.sideId) this.missionManager?.addSideMission(opt.sideId, this.player, (m) => this.toast(m));
      if (opt.repDelta) this.player.rep += opt.repDelta;
    }
    this.ringing = null;
    this.emitSnapshot(true);
  }

  missIncomingCall(reason) {
    if (!this.ringing) return;
    clearTimeout(this.ringTimeout);
    const ev = this.ringing.ev;
    this.player.calls.push({ who: ev.who, r: reason, ts: Date.now() });
    this.pushPhoneMessage(ev, reason === 'declined' ? '(Declined call) ' : '(Missed call) ');
    this.ringing = null;
    this.emitSnapshot(true);
  }

  cancelIncomingRing() {
    clearTimeout(this.ringTimeout);
    this.ringing = null;
  }

  pushPhoneMessage(ev, prefix) {
    this.player.msgs.push({
      id: ev.id,
      who: ev.who,
      txt: (prefix || '') + ev.line,
      read: 0,
      done: 0,
    });
    this.toast('Message from ' + ev.who);
    this.audio.ding();
    this.emitSnapshot(true);
  }

  // ============================================
  // INVENTORY, SHOPS, BANK, WARDROBE, CAMERA
  // ============================================
  buyShopItem(itemId) {
    const g = SHOP_GOODS.find((x) => x.id === itemId);
    if (!g) return;
    if (this.player.money < g.price) {
      this.toast('Not enough money');
      return;
    }
    this.player.money -= g.price;
    this.player.inv[g.id] = (this.player.inv[g.id] || 0) + 1;
    this.toast(`Bought ${g.name}`);
    this.emitSnapshot(true);
  }

  consumeInventoryItem(itemId) {
    const g = SHOP_GOODS.find((x) => x.id === itemId);
    if (!g || !g.edible) return;
    if (!(this.player.inv[itemId] > 0)) {
      this.toast('None left');
      return;
    }
    this.player.inv[itemId]--;
    this.player.st = Math.min(100, this.player.st + (g.st || 0));
    this.player.hp = Math.min(100, this.player.hp + (g.hp || 0));
    this.toast(itemId === 'firstaid' ? 'First-aid kit applied (+45 HP)' : `Used ${g.name}`);
    this.emitSnapshot(true);
  }

  eatFoodCourtItem(index) {
    const item = FOOD_COURT_ITEMS[index];
    if (!item) return;
    if (this.player.money < item.price) {
      this.toast('Not enough money');
      return;
    }
    this.player.money -= item.price;
    this.player.st = Math.min(100, this.player.st + item.st);
    this.player.hp = Math.min(100, this.player.hp + item.hp);
    this.toast(`Enjoyed the ${item.name}`);
    this.emitSnapshot(true);
  }

  hospitalTreat() {
    if (this.player.money < 150) {
      this.toast('Not enough money');
      return;
    }
    this.player.money -= 150;
    this.player.hp = 100;
    this.player.st = 100;
    this.toast('Treated. Health fully restored.');
    this.closeModal();
  }

  buyCinemaTicket() {
    if (this.player.flags.ticket) {
      this.toast('You already have a ticket');
      return;
    }
    if (this.player.money < 150) {
      this.toast('Not enough money');
      return;
    }
    this.player.money -= 150;
    this.player.flags.ticket = 1;
    this.toast('Ticket bought. Take a seat in the cinema hall.');
    this.closeModal();
  }

  bankWithdraw(amount) {
    if ((this.player.bank || 0) < amount) {
      this.toast('Insufficient bank balance');
      return;
    }
    this.player.bank -= amount;
    this.player.money += amount;
    this.player.bankLog.unshift({ id: `wd_${Date.now()}`, label: 'ATM Withdrawal', amount, ts: Date.now() });
    this.emitSnapshot(true);
  }

  bankDeposit(amount) {
    if (this.player.money < amount) {
      this.toast('Not enough cash');
      return;
    }
    this.player.money -= amount;
    this.player.bank = (this.player.bank || 0) + amount;
    this.player.bankLog.unshift({ id: `dp_${Date.now()}`, label: 'ATM Deposit', amount: -amount, ts: Date.now() });
    this.emitSnapshot(true);
  }

  purchaseShowroomVehicle(showroomId, vehicleIdx, colorHex) {
    const showroom = SHOWROOM_CATALOG[showroomId];
    const spec = showroom?.vehicles?.[vehicleIdx];
    if (!showroom || !spec) return false;

    if (!Array.isArray(this.player.ownedVehicles)) {
      this.player.ownedVehicles = [];
    }
    const ownedKey = `${showroomId}:${spec.type}`;
    const already = this.player.ownedVehicles.find((v) => v.key === ownedKey);
    if (already) {
      return this.deliverOwnedVehicle(showroomId, vehicleIdx, colorHex);
    }

    const cash = this.player.money || 0;
    const bank = this.player.bank || 0;
    if (cash + bank < spec.price) {
      this.toast(`Need ₹${spec.price.toLocaleString('en-IN')} (Cash + Bank)`);
      return false;
    }

    let remaining = spec.price;
    if (cash >= remaining) {
      this.player.money -= remaining;
    } else {
      remaining -= cash;
      this.player.money = 0;
      this.player.bank -= remaining;
    }
    this.player.bankLog.unshift({
      id: `veh_${Date.now()}`,
      label: `Bought ${spec.modelName}`,
      amount: -spec.price,
      ts: Date.now(),
    });
    const chosenHex = colorHex ?? spec.colors?.[0]?.hex;
    this.player.ownedVehicles.push({
      key: ownedKey,
      showroomId,
      type: spec.type,
      modelName: spec.modelName,
      colorHex: chosenHex,
    });
    this.vehicleManager?.spawnOwnedVehicle(ownedKey, spec.type, chosenHex, showroom.deliverySpawn);
    this.toast(`${spec.modelName} delivered outside ${showroom.name}!`);
    this.emitSnapshot(true);
    return true;
  }

  deliverOwnedVehicle(showroomId, vehicleIdx, colorHex) {
    const showroom = SHOWROOM_CATALOG[showroomId];
    const spec = showroom?.vehicles?.[vehicleIdx];
    if (!showroom || !spec) return false;

    const ownedKey = `${showroomId}:${spec.type}`;
    const entry = this.player.ownedVehicles?.find((v) => v.key === ownedKey);
    if (!entry) return false;
    const hex = colorHex ?? entry.colorHex ?? spec.colors?.[0]?.hex;
    entry.colorHex = hex;
    this.vehicleManager?.spawnOwnedVehicle(ownedKey, spec.type, hex, showroom.deliverySpawn);
    this.toast(`${spec.modelName} ready at ${showroom.name} Delivery Bay`);
    this.emitSnapshot(true);
    return true;
  }

  payChallan(challanId) {
    if (!this.challanSystem) return { ok: false };
    const res = this.challanSystem.payChallan(this.player, challanId, (m) => this.toast(m));
    this.emitSnapshot(true);
    return res;
  }

  payAllChallans() {
    if (!this.challanSystem) return { ok: false };
    const res = this.challanSystem.payAllChallans(this.player, (m) => this.toast(m));
    this.emitSnapshot(true);
    return res;
  }

  selectOutfitOption(categoryName, optionIndex) {
    const group = WARDROBE_CATALOG[categoryName];
    if (!group) return;
    const opt = group.options[optionIndex];
    if (!opt) return;
    const ownKey = group.key + optionIndex;
    if (opt.price > 0 && !this.player.owned.includes(ownKey)) {
      if (this.player.money < opt.price) {
        this.toast('Not enough money');
        return;
      }
      this.player.money -= opt.price;
      this.player.owned.push(ownKey);
    }
    this.player.outfit[group.key] = optionIndex;
    this.playerController?.applyOutfit(this.player.outfit);
    this.emitSnapshot(true);
  }

  refuelActiveCar() {
    const car = this.vehicleManager?.drivingCar || this.nearCar;
    if (!car) {
      this.toast('Bring a vehicle near the pump to refuel');
      return;
    }
    if (car.userData.fuel >= 99) {
      this.toast('Tank is already full');
      return;
    }
    if (this.player.money < 50) {
      this.toast('Need ₹50 to refuel');
      return;
    }
    this.player.money -= 50;
    car.userData.fuel = 100;
    car.userData.cond = 100;
    this.toast('Vehicle refueled and serviced (-₹50)');
    this.emitSnapshot(true);
  }

  sleepAndSave() {
    this.player.t = 7 * 60;
    this.player.hp = 100;
    this.player.st = 100;
    this.playerController?.standUp(this.player);
    this.saveSystem.saveAutosave(this.player);
    this.toast('Slept until 07:00. Game saved.');
    this.emitSnapshot(true);
  }

  capturePhoto() {
    if (!this.gl || !this.gl.domElement) return null;
    try {
      // Render one fresh frame before capturing
      this.gl.render(this.scene, this.camera);
      const dataUrl = this.gl.domElement.toDataURL('image/jpeg', 0.82);
      const loc = getDistrictName(this.player.x, this.player.z, this.activeRoom?.name || null);
      this.audio.cameraShutter();
      const gallery = this.saveSystem.savePhoto(dataUrl, loc);
      this.toast('Photo saved to Gallery');
      this.emitSnapshot(true);
      return gallery;
    } catch {
      this.toast('Unable to capture screenshot');
      return null;
    }
  }

  deletePhoto(id) {
    this.saveSystem.deletePhoto(id);
    this.emitSnapshot(true);
  }

  // ============================================
  // INPUT HANDLING
  // ============================================
  handleKeyDown(e) {
    this.keys[e.code] = 1;
    const kb = this.keyBindings;

    if (e.code === 'Escape') {
      if (this.dialogue) {
        this.closeDialogue();
        return;
      }
      if (this.activeModal) {
        this.closeModal();
        return;
      }
      if (this.phoneOpen) {
        this.togglePhone(false);
        return;
      }
      if (this.started && !this.cinematic) {
        this.setPause(!this.paused);
      }
      return;
    }

    if (!this.started || this.cinematic) return;

    if (e.code === kb.map && !e.repeat) {
      this.toggleMap();
      return;
    }
    if (e.code === kb.phone && !e.repeat) {
      this.togglePhone();
      return;
    }
    if (e.code === kb.inventory && !e.repeat) {
      e.preventDefault();
      if (this.activeModal?.name === 'inventory' || this.activeModal?.name === 'character') {
        this.closeModal();
      } else if (!this.paused) {
        this.openModal('inventory');
      }
      return;
    }

    if (this.paused || this.activeModal) return;

    if (e.code === kb.rain && !e.repeat) {
      this.player.rain = !this.player.rain;
      this.toast(this.player.rain ? 'Weather: Rain' : 'Weather: Clear');
      this.emitSnapshot(true);
    }

    if (e.code === kb.timeScale && !e.repeat) {
      const next = this.settings.timeScale === 1 ? 5 : this.settings.timeScale === 5 ? 0 : 1;
      this.applySettings({ timeScale: next });
      this.toast('Time ' + (next === 0 ? 'paused' : next + 'x'));
    }

    if (e.code === kb.camera && !e.repeat) {
      const idx = this.cameraSystem.cycleDistance();
      this.toast(`Camera ${idx} of 3`);
    }

    if (e.code === kb.paint && !e.repeat && this.vehicleManager?.drivingCar) {
      this.vehicleManager.carController.repaint(this.vehicleManager.drivingCar);
      this.toast('Vehicle repainted');
    }

    if (e.code === kb.headlights && !e.repeat && this.vehicleManager?.drivingCar) {
      const mode = this.vehicleManager.carController.cycleHeadlights();
      this.toast('Headlights: ' + mode);
      this.emitSnapshot(true);
    }

    if (e.code === (kb.horn || 'KeyB') && !e.repeat && this.vehicleManager?.drivingCar) {
      this.audio.playHorn(this.vehicleManager.drivingCar.userData?.type || 'car', 0, 0, true);
    }

    if (e.code === kb.interact && !e.repeat) {
      this.interact();
    }

    if (e.code === kb.enterExitSpecial && !e.repeat && !this.dialogue) {
      this.specialActionF();
    }

    // Plane controls
    const fly = this.vehicleManager?.flyingPlane;
    if (fly && !e.repeat) {
      if (e.code === 'Space' && !fly.eng && fly.y <= fly.T.h + 0.03) {
        if (fly.cond <= 0) this.toast('Aircraft is damaged');
        else if (fly.fuel <= 0) this.toast('No fuel');
        else {
          fly.eng = true;
          this.toast('Engine started');
        }
      }
      if (e.code === kb.gear) {
        if (fly.y <= fly.T.h + 0.03) this.toast('Gear can only retract in the air');
        else {
          fly.gearDown = !fly.gearDown;
          this.toast(fly.gearDown ? 'Landing gear down' : 'Landing gear up');
        }
      }
      if (e.code === kb.planeCamera) {
        fly.view = (fly.view + 1) % 3;
        fly.cd = fly.T.cd * [1, 0.45, 0.18][fly.view];
      }
    }

    if (e.code === 'Space') {
      e.preventDefault();
    }
  }

  handleKeyUp(e) {
    this.keys[e.code] = 0;
  }

  interact() {
    if (this.cinematic || this.activeModal || this.paused) return;
    if (this.dialogue) {
      this.advanceDialogue();
      return;
    }
    if (this.playerController?.sitting) {
      if (this.playerController.sitting.bed) {
        this.openModal('confirmSleep');
      } else {
        this.playerController.standUp(this.player);
      }
      return;
    }
    if (this.vehicleManager?.flyingPlane) return;
    if (this.nearPlane && !this.vehicleManager?.drivingCar) {
      this.enterSelectedPlane(this.nearPlane);
      return;
    }
    if (this.vehicleManager?.drivingCar) {
      const dc = this.vehicleManager.drivingCar;
      if (this.worldManager?.tollPlaza?.tryPayToll(dc, this.player, (m) => this.toast(m), this.audio)) {
        this.emitSnapshot(true);
        return;
      }
      const ownedKey = dc.userData?.ownedKey;
      this.vehicleManager.exitCar(this.player, this.audio, this.collisionSystem);
      if (ownedKey && Array.isArray(this.player.ownedVehicles)) {
        const entry = this.player.ownedVehicles.find((v) => v.key === ownedKey);
        if (entry) {
          entry.lastPos = { x: dc.position.x, z: dc.position.z, heading: dc.userData.h };
        }
      }
      this.emitSnapshot(true);
      return;
    }
    if (this.nearSpot) {
      this.nearSpot.fn();
      return;
    }
    if (this.nearNpc) {
      this.openDialogue(this.nearNpc.k);
      return;
    }
    if (this.nearCar) {
      this.enterVehicleCar(this.nearCar);
    }
  }

  specialActionF() {
    if (this.vehicleManager?.sailingBoat) {
      this.vehicleManager.exitBoat(this.player, this.audio, (m) => this.toast(m));
      this.emitSnapshot(true);
      return;
    }
    if (this.vehicleManager?.flyingPlane) {
      this.vehicleManager.exitPlane(this.player, this.audio, (m) => this.toast(m));
      this.emitSnapshot(true);
      return;
    }
    if (this.nearPlane && !this.vehicleManager?.drivingCar) {
      this.enterSelectedPlane(this.nearPlane);
      return;
    }
    if (this.nearBoat && !this.vehicleManager?.drivingCar) {
      this.vehicleManager?.enterBoat(this.nearBoat, (m) => this.toast(m));
      this.emitSnapshot(true);
      return;
    }
    if (this.nearDoor && !this.vehicleManager?.drivingCar) {
      const target = this.nearDoor.out ? this.nearDoor.d.i : this.nearDoor.d.o;
      this.player.x = target[0];
      this.player.z = target[1];
      this.player.y = this.collisionSystem.getGroundY(this.player.x, this.player.z, this.player.y);
      this.collisionSystem.resolveEntity(this.player, 0.58, false);
      this.player.face = this.nearDoor.out ? this.nearDoor.d.fe : this.nearDoor.d.fx;
      this.cameraSystem.yaw = this.player.face + Math.PI;
      this.toast(this.nearDoor.out ? `Entered ${this.nearDoor.d.n}` : 'Outside');
      this.emitSnapshot(true);
      return;
    }
    if (this.vehicleManager?.drivingCar) {
      const dc = this.vehicleManager.drivingCar;
      const ownedKey = dc.userData?.ownedKey;
      this.vehicleManager.exitCar(this.player, this.audio, this.collisionSystem);
      if (ownedKey && Array.isArray(this.player.ownedVehicles)) {
        const entry = this.player.ownedVehicles.find((v) => v.key === ownedKey);
        if (entry) {
          entry.lastPos = { x: dc.position.x, z: dc.position.z, heading: dc.userData.h };
        }
      }
      this.emitSnapshot(true);
      return;
    }
    if (this.nearCar) {
      this.enterVehicleCar(this.nearCar);
    }
  }

  enterVehicleCar(car) {
    if (!car) return;
    this.trafficManager?.claimVehicle(car);
    this.vehicleManager?.enterCar(car, this.player, (m) => this.toast(m));
    if (
      car.userData?.type === 'hrgreen' &&
      this.started &&
      !this.cinematic &&
      this.busDutySystem &&
      !this.busDutySystem.active &&
      !this.activeModal
    ) {
      const route = this.busDutySystem.pickBestRouteForBus(car.position.x, car.position.z);
      this.openModal('busDutyOffer', { route });
    }
    this.emitSnapshot(true);
  }

  startPaidBusDuty(selectedRoute = null) {
    const bus = this.vehicleManager?.drivingCar;
    if (bus && this.busDutySystem && !this.busDutySystem.active) {
      const route =
        selectedRoute ||
        (this.activeModal?.name === 'busDutyOffer' ? this.activeModal.payload?.route : null);
      this.busDutySystem.startDuty(bus, route, this.player, (m) => this.toast(m));
    }
    this.closeModal();
    this.emitSnapshot(true);
  }

  declinePaidBusDuty() {
    this.closeModal();
    this.emitSnapshot(true);
  }

  cancelPaidBusDuty() {
    this.busDutySystem?.cancelDuty((m) => this.toast(m), 'Paid Bus Duty ended');
    this.emitSnapshot(true);
  }

  openContractOffer(id, atPickup = false) {
    const def = CONTRACT_MISSIONS[id];
    if (!def || !this.contractMissionSystem) return false;
    if (this.contractMissionSystem.active) {
      this.toast(`Active mission: ${this.contractMissionSystem.mission.title}`);
      return false;
    }
    this.openModal('contractOffer', { ...def, atPickup });
    this.emitSnapshot(true);
    return true;
  }

  startContractMission(id, { fromPickupSpot = false } = {}) {
    if (!this.contractMissionSystem) return false;
    const def = CONTRACT_MISSIONS[id];
    const dPickup = def ? Math.hypot(this.player.x - def.pickup.x, this.player.z - def.pickup.z) : 999;
    const started = this.contractMissionSystem.startMission(id, this.player, {
      startAtDeliver: fromPickupSpot || dPickup <= 7.5,
      toast: (m) => this.toast(m),
      navigationSystem: this.navigationSystem,
    });
    this.closeModal();
    this.emitSnapshot(true);
    return started;
  }

  cancelContractMission() {
    const ok = this.contractMissionSystem?.cancelMission((m) => this.toast(m), this.navigationSystem);
    this.emitSnapshot(true);
    return !!ok;
  }

    enterSelectedPlane(plane) {
      this.vehicleManager.enterPlane(plane, this.player, (m) => this.toast(m), () => {
        if (!storageService.getItem(FLIGHT_HELP_KEY)) {
          storageService.setItem(FLIGHT_HELP_KEY, '1');
          this.openModal('flightHelp');
        }
      });
      this.emitSnapshot(true);
    }

    // ============================================
    // MAIN 60FPS FRAME TICK
    // ============================================
    setOrientationLocked(locked) {
      const next = !!locked;
      if (this.orientationLocked === next) return;
      this.orientationLocked = next;
      if (next) {
        this.keys = {};
        this.joy.x = 0;
        this.joy.y = 0;
        this.audio?.setCarEngine?.(false, 0);
        this.audio?.setCraftSound?.(false, 50);
      }
      this.emitSnapshot(true);
    }

    tick(rawDt) {
      if (!this.initialized) return;
      if (this.tabHidden || (typeof document !== 'undefined' && document.hidden)) return;
      const dt = Math.min(rawDt, 0.05);

      const isSimRunning =
        this.started &&
        !this.paused &&
        !this.orientationLocked &&
        !this.cinematic &&
        !this.dialogue &&
        !this.activeModal;

      if (
        this.performanceSystem.recordFrame(rawDt, isSimRunning, true, () => {
          this.applyPixelRatio(this.effectiveProfile);
        }) &&
        this.settings.showFps
      ) {
        this.emitSnapshot(false);
      }

      if (isSimRunning && this.bootState.coreReady) {
        this.stepSimulation(dt);
      } else if (this.cinematic) {
        this.npcManager?.update(dt, this.player.x, this.player.z);
      }

      // Update visuals & camera (keep Arjun visible on two-wheelers)
      const drivingCar = this.vehicleManager?.drivingCar || null;
      const flyingPlane = this.vehicleManager?.flyingPlane || null;
      const sailingBoat = this.vehicleManager?.sailingBoat || null;
      const isRidingBike = drivingCar?.userData?.T?.category === 'bike';
      const isVisible = (!drivingCar || isRidingBike) && !flyingPlane;
      this.playerController?.updateVisuals(this.player, isVisible, drivingCar);

    this.cameraSystem.update(this.camera, dt, {
      started: this.started,
      cinematic: this.cinematic,
      player: this.player,
      fly: flyingPlane,
      boat: sailingBoat,
      activeRoom: this.activeRoom,
      drivingSpeed: drivingCar ? drivingCar.userData.v || 0 : 0,
    });

      const prof = this.effectiveProfile;
      const viewDist = prof.viewDistMultiplier;
      const displayMinutes = this.started ? this.player.t : this.menuTimeMinutes;

    this.worldStreaming.update(
      this.camera.position.x,
      this.camera.position.z,
      prof.detailCullDist,
      performance.now(),
      prof.midCullDist
    );
    this.performanceSystem.setStreamingStats({
      activeObjects: this.worldStreaming.visibleDetailCount,
      activeChunks: this.worldStreaming.activeChunks,
      totalChunks: this.worldStreaming.chunks.size,
    });
    this.vehicleManager?.updateVisibility(this.player.x, this.player.z, prof.midCullDist, prof.detailCullDist);
    this.dayNightSystem?.update(
      displayMinutes,
      this.player.rain,
      this.player,
      this.camera.position,
      viewDist,
      this.worldManager?.water || null
    );
    this.weatherSystem?.update(dt, this.started && this.player.rain, this.player.x, this.player.z, {
      drivingSpeed: drivingCar ? drivingCar.userData.v || 0 : 0,
      timeMinutes: displayMinutes,
    });
    this.worldManager?.update(dt, this.player, (m) => this.toast(m), prof.presetKey !== 'low', {
      drivingCar,
      tollVehicles: this.trafficManager?.getTollActiveVehicles?.() || [],
    });

      if (isSimRunning) {
        const now = performance.now();
        const emitInterval = prof.presetKey === 'low' ? 160 : 95;
        if (now - this.lastHudEmit > emitInterval) {
          this.lastHudEmit = now;
          this.emitSnapshot(false);
        }
        if (now - this.lastAutosave > 10000) {
          this.lastAutosave = now;
          this.saveSystem.saveAutosave(this.player);
        }
      }
    }

    stepSimulation(dt) {
      const P = this.player;
      // Exact 10-minute cycle at 1x: 7 min daytime (06:00-18:00) + 3 min nighttime (18:00-06:00)
      const dayNightRate = P.t >= 360 && P.t < 1080 ? 720 / 420 : 720 / 180;
      P.t = (P.t + dt * dayNightRate * this.settings.timeScale) % 1440;

      // Stand up on movement
      if (
        this.playerController.sitting &&
        (this.keys.KeyW || this.keys.KeyA || this.keys.KeyS || this.keys.KeyD)
      ) {
        this.playerController.standUp(P);
      }

      const driving = this.vehicleManager.drivingCar;
      const flying = this.vehicleManager.flyingPlane;
      const sailing = this.vehicleManager.sailingBoat;
      const inAnyVehicle = !!(driving || flying || sailing);

      // Swimming check
      const wasSwimming = this.playerController.swimming;
      const isSwimming =
        !inAnyVehicle &&
        !this.playerController.sitting &&
        (Math.hypot(P.x - LAKE_CENTER.x, P.z - LAKE_CENTER.z) < 51 ||
          (P.z > -100 && !isOnBridge(P.z) && Math.abs(P.x - riverCenterX(P.z)) < riverHalfWidth(P.z) - 3));
      this.playerController.swimming = isSwimming;
      if (isSwimming && !wasSwimming) {
        this.toast('Swimming (slower)');
      }

      // Player movement
      updatePlayerMovement({
        player: P,
        keys: this.keys,
        joy: this.joy,
        yaw: this.cameraSystem.yaw,
        dt,
        isVehicleControlled: inAnyVehicle,
        sitting: this.playerController.sitting,
        swimming: isSwimming,
        collisionSystem: this.collisionSystem,
      });

      // Vehicles
      if (driving) {
        this.vehicleManager.carController.stepDriving(driving, dt, {
          keys: this.keys,
          joy: this.joy,
          player: P,
          cameraSystem: this.cameraSystem,
          audioSystem: this.audio,
          collisionSystem: this.collisionSystem,
          railwaySystem: this.railwaySystem,
        });
      }
      if (flying) {
        this.vehicleManager.aircraftController.step(flying, dt, {
          keys: this.keys,
          player: P,
          cameraSystem: this.cameraSystem,
          audioSystem: this.audio,
          toast: (m) => this.toast(m),
        });
      }
      if (sailing) {
        this.vehicleManager.boatController.stepSailing(sailing, dt, {
          keys: this.keys,
          player: P,
          cameraSystem: this.cameraSystem,
          audioSystem: this.audio,
          toast: (m) => this.toast(m),
        });
      }

      // Colliders & water barrier
      if (driving) {
        if (this.collisionSystem.resolveVehicle(driving)) {
          driving.userData.v *= 0.45;
        }
        P.x = driving.position.x;
        P.z = driving.position.z;
        this.vehicleManager.carController.checkWaterBarrier(
          driving,
          () => this.vehicleManager.exitCar(P, this.audio, this.collisionSystem),
          P,
          (m) => this.toast(m)
        );
      } else if (!flying && !sailing) {
        this.collisionSystem.resolveEntity(P, 0.58, false);
      }
      this.vehicleManager.carController.stepSinking(dt);
      this.vehicleManager.boatController.stepWake(dt);
      this.vehicleManager.boatController.stepIdleBobbing(sailing);

      clampPlayerToWorld(P);

      // NPCs, wildlife, signals, trains, traffic
      this.nearNpc =
        this.npcManager?.update(dt, P.x, P.z, {
          drivingCar: driving,
          collisionSystem: this.collisionSystem,
        }) || null;
      this.wildlifeManager?.update(dt, P.x, P.z);
      this.trafficSignals?.update(dt);
      this.railwaySystem?.update(dt, {
        player: P,
        drivingCar: driving,
        exitCar: () => this.vehicleManager.exitCar(P, this.audio, this.collisionSystem),
        toast: (m) => this.toast(m),
      });
      this.trafficManager?.update(dt, {
        player: P,
        drivingCar: driving,
        ewLight: this.trafficSignals.getEWState(),
        barClosed: this.railwaySystem ? this.railwaySystem.barClosed : false,
        toast: (m) => this.toast(m),
      });
      this.challanSystem?.update(dt, {
        player: P,
        drivingCar: driving,
        trafficSignals: this.trafficSignals,
        railwayNetwork: this.railwaySystem,
        toast: (m) => this.toast(m),
      });

      const busDutyRes = this.busDutySystem?.update(dt, {
        player: P,
        drivingCar: driving,
        toast: (m) => this.toast(m),
        audioSystem: this.audio,
      });
      if (busDutyRes?.completed) {
        this.openModal('busDutySummary', busDutyRes.summary);
        this.emitSnapshot(true);
      }

      // Headlights on visible cars only (reuse pre-allocated buffer & throttle when not driving)
      this._headlightFrame++;
      if (driving || this._headlightFrame % 4 === 0) {
        const buf = this._allCarsBuffer;
        buf.length = 0;
        const vmCars = this.vehicleManager.cars;
        for (let i = 0; i < vmCars.length; i++) {
          if (vmCars[i].visible || vmCars[i] === driving) buf.push(vmCars[i]);
        }
        if (this.trafficManager) {
          const pushVis = (arr) => {
            if (!arr) return;
            for (let i = 0; i < arr.length; i++) {
              if (arr[i].c.visible) buf.push(arr[i].c);
            }
          };
          pushVis(this.trafficManager.ai);
          pushVis(this.trafficManager.ai2);
          pushVis(this.trafficManager.buses);
          pushVis(this.trafficManager.flyoverCars);
          pushVis(this.trafficManager.interchangeCars);
          pushVis(this.trafficManager.tollCars);
        }
        this.vehicleManager.carController.updateHeadlights(driving, buf, P.t);
      }

      // Proximity checks for interactions
      this.nearCar = driving
        ? null
        : this.vehicleManager.cars.find(
          (c) => Math.hypot(c.position.x - P.x, c.position.z - P.z) < 4.5 && Math.abs((c.position.y || 0) - P.y) < 2.4
        ) || this.trafficManager?.findNearTrafficCar(P.x, P.z, P.y) || null;
      this.nearPlane = !driving && !flying ? this.vehicleManager.aircraftController.findNearest(P.x, P.z) : null;
      this.nearBoat = !driving && !flying && !sailing ? this.vehicleManager.boatController.findNearest(P.x, P.z) : null;
      this.nearSpot = !inAnyVehicle ? this.interactionSystem.findNearSpot(P.x, P.z) : null;
      this.nearDoor = !inAnyVehicle ? this.interactionSystem.findNearDoor(P.x, P.z) : null;

      // Room detection
      const nextRoom = this.worldManager.getActiveRoom(P, inAnyVehicle);
      if (nextRoom !== this.activeRoom) {
        this.activeRoom = nextRoom;
        if (nextRoom && nextRoom.name) {
          this.toast('Entered ' + nextRoom.name);
        }
      }

    const contractRes = this.contractMissionSystem?.update(dt, {
      player: P,
      toast: (m) => this.toast(m),
      audioSystem: this.audio,
      navigationSystem: this.navigationSystem,
    });
    if (contractRes?.pickedUp) {
      this.emitSnapshot(true);
    } else if (contractRes?.completed) {
      this.openModal('contractSummary', contractRes.summary);
      this.emitSnapshot(true);
    }

      // Pickups, Landmarks, Missions, Waypoint
      const { changed, nearLandmark } = this.missionManager.checkPickupsAndLandmarks(
        P,
        this.worldManager.orbs,
        (m) => this.toast(m)
      );
      this.nearLandmark = nearLandmark;
      const missionChanged = this.missionManager.checkProgress(P, (m) => this.toast(m));
      if (changed || missionChanged) {
        this.emitSnapshot(true);
      }

      const wpStatus = this.navigationSystem.checkArrival(P.x, P.z);
      if (wpStatus?.arrived) {
        this.toast('You have arrived at your waypoint');
        this.emitSnapshot(true);
      }

      // POI discovery + phone story trigger (throttled ~500ms)
      const now = performance.now();
      if (now - this.lastPoiScan > 500) {
        this.lastPoiScan = now;
        MAP_POIS.forEach((poi) => {
          if (!P.flags['d_' + poi.name] && Math.hypot(P.x - poi.x, P.z - poi.z) < 45) {
            P.flags['d_' + poi.name] = 1;
            this.toast('Discovered: ' + poi.name);
          }
        });

        if (!this.dialogue && !this.ringing && now - this.lastEventTime > 75000) {
          const ev = this.missionManager.findNextStoryEvent(P);
          if (ev) this.triggerIncomingCall(ev);
        }
      }

      // Contextual Nostalgic Music Mood, Dialogue Ducking & Spatial Environmental Audio
      const nearMarket =
        Math.hypot(P.x - 60, P.z - -152) < 60 ||
        (P.x > 315 && P.x < 485 && Math.abs(P.z) < 48) ||
        (P.z > -1010 && P.z < -915 && Math.abs(P.x) < 110) ||
        (P.z > 900 && P.z < 990 && Math.abs(P.x) < 190);
      const nearPark =
        Math.hypot(P.x - 395, P.z - -225) < 75 ||
        Math.hypot(P.x - -205, P.z - -1000) < 65 ||
        Math.hypot(P.x - 170, P.z - 140) < 80;
      const railTel = this.railwaySystem?.getRailwayTelemetry?.(P.x, P.z);
      const nearStation = !!(railTel && railTel.nearestStationDist < 55);
      const isSunsetOrNight = P.t >= 1030 || P.t <= 360;
      this.audio.setDialogueDuck(!!this.dialogue);
      this.audio.setMusicMood(this.dialogue || isSunsetOrNight ? 'emotional' : driving && Math.abs(driving.userData.v || 0) > 6 ? 'driving' : 'exploration');
      this.audio.updateEnvironment(dt, {
        timeMinutes: P.t,
        isRaining: !!P.rain,
        nearMarket,
        nearPark,
        nearStation,
        nearTraffic: !!(driving || Math.abs(P.z) < 180 || Math.abs(P.z - -1000) < 220 || Math.abs(P.z - 1000) < 220),
        drivingSpeed: driving ? driving.userData.v || 0 : 0,
      });

      // Tutorial progression
      this.stepTutorial(dt);
    }

    stepTutorial(dt) {
      if (this.tutorialStep < 0) return;
      const ti = this.tutorialStep;
      const tt = this.tutMetrics;
      if (
        ti === 0 &&
        (this.keys.KeyW || this.keys.KeyA || this.keys.KeyS || this.keys.KeyD || Math.abs(this.joy.x) + Math.abs(this.joy.y) > 0.3)
      ) {
        tt.mv += dt;
      }
      if (ti === 1) {
        tt.cam += Math.abs(this.cameraSystem.yaw - tt.ly);
        tt.ly = this.cameraSystem.yaw;
      }
      if (ti === 2) {
        if (this.keys.ShiftLeft || this.keys.ShiftRight) tt.sp = 1;
        if (this.keys.Space) tt.jp = 1;
      }
      if (ti === 4 && this.vehicleManager?.drivingCar) {
        tt.drv = 1;
      }

      const checks = [
        () => tt.mv > 1.2,
        () => tt.cam > 1.5,
        () => tt.sp && tt.jp,
        () => !!this.player.flags.kabir,
        () => !!tt.drv,
        () => this.player.marks.length > 0,
        () => false,
      ];

      if (checks[ti] && checks[ti]()) {
        this.startTutorial(ti + 1);
      }
    }

    // ============================================
    // SNAPSHOT FOR REACT UI
    // ============================================
    getSnapshot() {
      const P = this.player;
      const wp = this.navigationSystem?.waypoint || null;
      const wpDist = wp ? Math.round(Math.hypot(P.x - wp.x, P.z - wp.z)) : null;

      return {
        started: this.started,
        paused: this.paused,
        orientationLocked: this.orientationLocked,
        cinematic: this.cinematic,
        showIntroCard: this.showIntroCard,
        activeModal: this.activeModal,
        phoneOpen: this.phoneOpen,
        dialogue: this.dialogue,
        ringing: this.ringing,
        tutorialStep: this.tutorialStep,
        hasSave: this.hasAnySave(),
        settings: this.settings,
        bootState: this.bootState,
        effectiveProfileKey: this.effectiveProfile.presetKey,
        effectiveProfileLabel: this.effectiveProfile.base?.label || this.effectiveProfile.presetKey,
        performance: this.performanceSystem.getMetrics(),
        keyBindings: this.keyBindings,
        muted: this.audio.muted,
        player: {
          x: P.x,
          y: P.y,
          z: P.z,
          face: P.face,
          hp: Math.round(P.hp),
          st: Math.round(P.st),
          money: P.money,
          bank: P.bank || 0,
          bankLog: P.bankLog || [],
          rep: P.rep,
          wanted: P.wanted || 0,
          t: P.t,
          rain: P.rain,
          orbs: [...P.orbs],
          marks: [...P.marks],
          done: [...P.done],
          flags: { ...P.flags },
          outfit: { ...P.outfit },
          owned: [...P.owned],
          ownedVehicles: [...(P.ownedVehicles || [])],
          inv: { ...P.inv },
          msgs: [...P.msgs],
          calls: [...P.calls],
          challans: [...(P.challans || [])],
        },
        challanNotice: null,
        locationName: getDistrictName(P.x, P.z, this.activeRoom?.name || null),
        waypoint: wp ? { ...wp, distance: wpDist } : null,
        openMissions: this.missionManager ? this.missionManager.getOpenMissions(P) : [],
        completedMissions: this.missionManager ? this.missionManager.getCompletedMissions(P) : [],
        busDuty: this.busDutySystem ? this.busDutySystem.getSnapshot() : { active: false },
        vehicleTelemetry: this.vehicleManager ? this.vehicleManager.getTelemetry() : null,
        railwayTelemetry: this.railwaySystem ? this.railwaySystem.getRailwayTelemetry(P.x, P.z) : null,
        interactionPrompt: getActivePrompt({
          dlgOn: !!this.dialogue,
          menuOpen: !!this.activeModal,
          cinematic: this.cinematic,
          drivingCar: this.vehicleManager?.drivingCar,
          flyingPlane: this.vehicleManager?.flyingPlane,
          sailingBoat: this.vehicleManager?.sailingBoat,
          sitting: this.playerController?.sitting,
          nearBoat: this.nearBoat,
          nearDoor: this.nearDoor,
          nearSpot: this.nearSpot,
          nearPlane: this.nearPlane,
          nearNpc: this.nearNpc,
          nearCar: this.nearCar,
          nearLandmark: this.nearLandmark,
          npcDialogues: DIALOGUE_NPCS,
          tollPrompt: this.worldManager?.tollPlaza?.getPromptForDriver(this.vehicleManager?.drivingCar) || null,
        }),
        mmItems: this.worldManager ? this.worldManager.mmItems : [],
        orbsPositions: this.worldManager
          ? this.worldManager.orbs.filter((o) => o.visible).map((o) => ({ id: o.userData.id, x: o.position.x, z: o.position.z }))
          : [],
        gallery: this.saveSystem.getGallery(),
      };
    }

    emitSnapshot(immediate = false) {
      if (immediate) {
        this.lastHudEmit = performance.now();
      }
      gameEvents.emit('stateUpdate', this.getSnapshot());
    }

  // ============================================
  // SNAPSHOT FOR REACT UI
  // ============================================
  getSnapshot() {
    const P = this.player;
    const wp = this.navigationSystem?.waypoint || null;
    const wpDist = wp ? Math.round(Math.hypot(P.x - wp.x, P.z - wp.z)) : null;

    return {
      started: this.started,
      paused: this.paused,
      orientationLocked: this.orientationLocked,
      cinematic: this.cinematic,
      showIntroCard: this.showIntroCard,
      activeModal: this.activeModal,
      phoneOpen: this.phoneOpen,
      dialogue: this.dialogue,
      ringing: this.ringing,
      tutorialStep: this.tutorialStep,
      hasSave: this.hasAnySave(),
      settings: this.settings,
      bootState: this.bootState,
      effectiveProfileKey: this.effectiveProfile.presetKey,
      effectiveProfileLabel: this.effectiveProfile.base?.label || this.effectiveProfile.presetKey,
      performance: this.performanceSystem.getMetrics(),
      keyBindings: this.keyBindings,
      muted: this.audio.muted,
      player: {
        x: P.x,
        y: P.y,
        z: P.z,
        face: P.face,
        hp: Math.round(P.hp),
        st: Math.round(P.st),
        money: P.money,
        bank: P.bank || 0,
        bankLog: P.bankLog || [],
        rep: P.rep,
        wanted: P.wanted || 0,
        t: P.t,
        rain: P.rain,
        orbs: [...P.orbs],
        marks: [...P.marks],
        done: [...P.done],
        flags: { ...P.flags },
        outfit: { ...P.outfit },
        owned: [...P.owned],
        ownedVehicles: [...(P.ownedVehicles || [])],
        inv: { ...P.inv },
        msgs: [...P.msgs],
        calls: [...P.calls],
        challans: [...(P.challans || [])],
      },
      challanNotice: null,
      locationName: getDistrictName(P.x, P.z, this.activeRoom?.name || null),
      waypoint: wp ? { ...wp, distance: wpDist } : null,
      openMissions: this.missionManager ? this.missionManager.getOpenMissions(P) : [],
      completedMissions: this.missionManager ? this.missionManager.getCompletedMissions(P) : [],
      busDuty: this.busDutySystem ? this.busDutySystem.getSnapshot() : { active: false },
      contractMission: this.contractMissionSystem ? this.contractMissionSystem.getSnapshot(P) : { active: false },
      vehicleTelemetry: this.vehicleManager ? this.vehicleManager.getTelemetry() : null,
      railwayTelemetry: this.railwaySystem ? this.railwaySystem.getRailwayTelemetry(P.x, P.z) : null,
      interactionPrompt: getActivePrompt({
        dlgOn: !!this.dialogue,
        menuOpen: !!this.activeModal,
        cinematic: this.cinematic,
        drivingCar: this.vehicleManager?.drivingCar,
        flyingPlane: this.vehicleManager?.flyingPlane,
        sailingBoat: this.vehicleManager?.sailingBoat,
        sitting: this.playerController?.sitting,
        nearBoat: this.nearBoat,
        nearDoor: this.nearDoor,
        nearSpot: this.nearSpot,
        nearPlane: this.nearPlane,
        nearNpc: this.nearNpc,
        nearCar: this.nearCar,
        nearLandmark: this.nearLandmark,
        npcDialogues: DIALOGUE_NPCS,
        tollPrompt: this.worldManager?.tollPlaza?.getPromptForDriver(this.vehicleManager?.drivingCar) || null,
      }),
      mmItems: this.worldManager ? this.worldManager.mmItems : [],
      orbsPositions: this.worldManager
        ? this.worldManager.orbs.filter((o) => o.visible).map((o) => ({ id: o.userData.id, x: o.position.x, z: o.position.z }))
        : [],
      gallery: this.saveSystem.getGallery(),
    };
  }

  emitSnapshot(immediate = false) {
    if (immediate) {
      this.lastHudEmit = performance.now();
    }
    gameEvents.emit('stateUpdate', this.getSnapshot());
  }

  dispose() {
    this.clearCinematicTimers();
    clearTimeout(this.ringTimeout);
    this.dayNightSystem?.dispose?.();
    this.audio?.dispose?.();
    disposeSceneObject(this.scene);
    this.initialized = false;
  }
}
