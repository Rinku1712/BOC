import * as THREE from 'three';
import { buildEnvironment } from './environment/EnvironmentBuilder';
import { buildWaterAndRiver } from './water/WaterAndRiverBuilder';
import { buildCityDistrictAndAirport } from './buildings/CityDistrictBuilder';
import { buildInteriors } from './interiors/InteriorsBuilder';
import { buildExpandedLandmarks } from './landmarks/ExpandedLandmarksBuilder';
import { buildDealerships } from './landmarks/DealershipBuilder';
import { createAllTollPlazas } from './landmarks/TollPlazaBuilder';
import { buildRegionalCities } from './buildings/RegionalCitiesBuilder';

export class WorldManager {
  constructor(opts) {
    this.opts = opts;
    this.scene = opts.scene;
    this.env = null;
    this.water = null;
    this.district = null;
    this.interiors = null;
    this.expanded = null;
    this.dealerships = null;
    this.cinemaEndTime = 0;
    this.cinemaWasPlaying = false;
    this.lastScreenDraw = 0;
    this.lastLazyCheck = 0;
    this.pooledLights = [];

    if (!opts.staged) {
      this.initStageEnvWater();
      this.initStageDistrict();
      this.initStageLandmarks();
      this.initStageDealershipsAndLights();
    }
  }

  initStageEnvWater() {
    if (this.env) return;
    const { scene, collisionSystem, npcManager } = this.opts;
    this.env = buildEnvironment(scene, collisionSystem);
    this.water = buildWaterAndRiver(scene, collisionSystem, npcManager, this.env.materials.lampMat);
  }

  initStageDistrict() {
    if (this.district) return;
    const { scene, collisionSystem, interactionSystem, npcManager, callbacks } = this.opts;
    this.district = buildCityDistrictAndAirport(
      scene,
      collisionSystem,
      interactionSystem,
      npcManager,
      this.env.materials.windowMat,
      this.env.materials.lampMat,
      callbacks
    );
    this.interiors = buildInteriors({
      scene,
      collisionSystem,
      interactionSystem,
      npcManager,
      windowMat: this.env.materials.windowMat,
      callbacks,
    });
  }

  initStageLandmarks() {
    if (this.expanded) return;
    const { scene, collisionSystem, interactionSystem, npcManager, callbacks } = this.opts;
    this.expanded = buildExpandedLandmarks({
      scene,
      collisionSystem,
      interactionSystem,
      npcManager,
      rooms: this.interiors.rooms,
      pointLights: this.interiors.pointLights,
      callbacks,
    });
    this.tollPlaza = createAllTollPlazas({
      scene,
      collisionSystem,
      npcManager,
    });
    this.regional = buildRegionalCities({
      scene,
      collisionSystem,
      interactionSystem,
      npcManager,
      pbr: this.env?.pbr || {},
      materials: this.env?.materials || {},
      callbacks,
    });
  }

  initStageDealershipsAndLights() {
    if (this.dealerships) return;
    const { scene, collisionSystem, interactionSystem, npcManager, callbacks } = this.opts;
    this.dealerships = buildDealerships({
      scene,
      collisionSystem,
      interactionSystem,
      npcManager,
      rooms: this.interiors.rooms,
      callbacks,
    });
    this.pooledLights = [0, 1].map(() => {
      const pl = new THREE.PointLight(0xfff4e0, 0, 28);
      scene.add(pl);
      return pl;
    });
    this.drawCinemaScreen(true);
  }

  updateLazyInteriors(px, pz) {
    this.interiors?.updateInteriors?.(px, pz);
    this.expanded?.updateInteriors?.(px, pz);
    this.dealerships?.updateDealerships?.(px, pz);
  }

  get materials() {
    return this.env?.materials || {};
  }

  get mmItems() {
    return this.env?.mmItems || [];
  }

  get orbs() {
    return this.env?.orbs || [];
  }

  getActiveRoom(player, isInVehicle) {
    if (isInVehicle || !this.interiors?.rooms) return null;
    return (
      this.interiors.rooms.find(
        (r) => Math.abs(player.x - r.cx) < r.w / 2 && Math.abs(player.z - r.cz) < r.d / 2 && player.y < 3
      ) || null
    );
  }

  startCinemaShow() {
    this.cinemaEndTime = performance.now() + 25000;
  }

  drawSingleScreen(ctx, tex, on, t, idleLabel) {
    if (!ctx) return;
    if (on) {
      const h = (t * 20) % 360;
      const gr = ctx.createLinearGradient(0, 0, 320, 180);
      gr.addColorStop(0, `hsl(${h},60%,35%)`);
      gr.addColorStop(1, `hsl(${(h + 90) % 360},60%,20%)`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = '#0a0d14';
      for (let i = 0; i < 9; i++) {
        const x = (((i * 50 - t * 30) % 360) + 360) % 360 - 30;
        ctx.fillRect(x, 110 - (i % 4) * 15, 30, 70 + (i % 4) * 15);
      }
      ctx.fillStyle = '#fff';
      ctx.font = '700 20px Mukta,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(['नया शहर', 'एक बैग। ₹500।', 'पहला कदम'][Math.floor(t / 3) % 3], 160, 40);
    } else {
      ctx.fillStyle = '#14161c';
      ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = '#8a8f9a';
      ctx.font = '700 18px Mukta,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(idleLabel, 160, 95);
    }
    tex.needsUpdate = true;
  }

  drawCinemaScreen(force = false, toast = null, px = 0, pz = 0) {
    if (!this.interiors?.cinemaScreen) return;
    const now = performance.now();
    const nearAnyCinema = force || Math.hypot(px - 219, pz - -66) < 95 || Math.hypot(px - 575, pz) < 95;
    if (!nearAnyCinema) return;
    if (!force && now - this.lastScreenDraw < 100) return;
    this.lastScreenDraw = now;

    const t = now / 1000;
    const on = this.cinemaEndTime > now;
    if (this.cinemaWasPlaying && !on && toast) {
      toast('The show is over');
    }
    this.cinemaWasPlaying = on;

    this.drawSingleScreen(this.interiors.cinemaScreen.ctx, this.interiors.cinemaScreen.tex, on, t, 'सिनेमा हॉल');
    if (this.expanded?.pvrScreen) {
      this.drawSingleScreen(this.expanded.pvrScreen.ctx, this.expanded.pvrScreen.tex, on, t, 'PVR CINEMAS · PANIPAT');
    }
  }

  update(dt, player, toast, enableInteriorLights = true, { drivingCar = null, tollVehicles = [] } = {}) {
    const now = performance.now();
    const t = now / 1000;

    // Orbs & Landmarks
    if (this.env?.orbs) {
      for (let i = 0; i < this.env.orbs.length; i++) {
        const o = this.env.orbs[i];
        o.visible = !player.orbs.includes(o.userData.id);
        if (o.visible) {
          o.rotation.y = t * 2;
          o.position.y = 1.5 + Math.sin(t * 2 + o.userData.id) * 0.25;
        }
      }
    }

    if (this.env?.markObjs) {
      for (let i = 0; i < this.env.markObjs.length; i++) {
        this.env.markObjs[i].material.opacity = player.marks.includes(i) ? 0.08 : 0.28 + Math.sin(t * 3) * 0.08;
      }
    }

    // Water ripples
    if (this.water) {
      this.water.rippleTex.offset.x += 0.014 * dt;
      this.water.rippleTex.offset.y += 0.01 * dt;
      this.water.rippleRiver.offset.y -= 0.08 * dt;
      if (this.water.priest) {
        this.water.priest.b.rotation.x = -1.5;
        this.water.priest.b.rotation.z = Math.sin(t * 3) * 0.5;
      }
    }

    // Tau Devi Lal Park joggers & fountain (only animate when near park!)
    if (this.expanded?.joggers && Math.hypot(player.x - 395, player.z - -225) < 150) {
      this.expanded.joggers.forEach((j) => {
        j.angle += j.speed * dt;
        const x = j.cx + Math.cos(j.angle) * j.r;
        const z = j.cz + Math.sin(j.angle) * j.r;
        j.o.g.position.set(x, 0, z);
        j.o.g.rotation.y = -j.angle;
        const s = Math.sin(t * 8 + j.o.ph) * 0.65;
        j.o.c.rotation.x = s;
        j.o.d.rotation.x = -s;
        j.o.a.rotation.x = -s * 0.85;
        j.o.b.rotation.x = s * 0.85;
        if (j.o.cKn) j.o.cKn.rotation.x = Math.max(0, -Math.cos(t * 8 + j.o.ph)) * 0.55;
        if (j.o.dKn) j.o.dKn.rotation.x = Math.max(0, Math.cos(t * 8 + j.o.ph)) * 0.55;
      });
    }
    if (this.expanded?.parkFountainWater && Math.hypot(player.x - 395, player.z - -225) < 120) {
      this.expanded.parkFountainWater.forEach((w) => {
        w.position.y = 0.85 + Math.sin(t * 3) * 0.04;
      });
    }

    // Room roofs & pooled interior light budget (max 2 active PointLights, 0 on Low mode)
    if (this.interiors?.rooms) {
      const rooms = this.interiors.rooms;
      for (let i = 0; i < rooms.length; i++) {
        const r = rooms[i];
        r.roof.visible = !(Math.abs(player.x - r.cx) < r.w / 2 && Math.abs(player.z - r.cz) < r.d / 2);
      }
    }
    if (!enableInteriorLights || !this.pooledLights.length) {
      for (let i = 0; i < this.pooledLights.length; i++) {
        this.pooledLights[i].intensity = 0;
      }
      if (this.water?.ghatLight) this.water.ghatLight.intensity = 0;
    } else if (this.interiors?.pointLights) {
      let best1 = null;
      let best2 = null;
      let d1 = Infinity;
      let d2 = Infinity;
      const specs = this.interiors.pointLights;
      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        const d = Math.hypot(sp.x - player.x, sp.z - player.z);
        if (d < (sp.r || 26) + 20) {
          if (d < d1) {
            best2 = best1;
            d2 = d1;
            best1 = sp;
            d1 = d;
          } else if (d < d2) {
            best2 = sp;
            d2 = d;
          }
        }
      }
      [best1, best2].forEach((sp, idx) => {
        const pl = this.pooledLights[idx];
        if (!pl) return;
        if (sp) {
          pl.position.set(sp.x, sp.y, sp.z);
          pl.distance = sp.r || 26;
          pl.intensity = sp.baseIntensity ?? 1;
        } else {
          pl.intensity = 0;
        }
      });
      if (this.water?.ghatLight) {
        const gd = Math.hypot(this.water.ghatLight.position.x - player.x, this.water.ghatLight.position.z - player.z);
        this.water.ghatLight.intensity = gd < 65 ? 1.3 : 0;
      }
    }

    if (now - this.lastLazyCheck > 160) {
      this.lastLazyCheck = now;
      this.updateLazyInteriors(player.x, player.z);
    }

    this.tollPlaza?.update(dt, { drivingCar, aiVehicles: tollVehicles });
    this.regional?.updateVisibility(player.z);

    this.drawCinemaScreen(false, toast, player.x, player.z);
  }

  reset() {
    this.cinemaEndTime = 0;
    this.cinemaWasPlaying = false;
    this.drawCinemaScreen(true);
  }
}
