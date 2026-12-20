import * as THREE from 'three';
import { LAKE_CENTER } from '@/constants/gameConstants';
import { riverCenterX } from '@/constants/worldLocations';
import { createCanvasTexture } from '@/utils/proceduralTextures';
import { createSeededRandom } from '@/utils/math';

export class DayNightSystem {
  constructor(scene, materials, gl = null) {
    this.scene = scene;
    this.materials = materials;
    this.gl = gl;
    this.skyColor = new THREE.Color();
    this.dayColor = new THREE.Color(0x88c2f2);
    this.nightColor = new THREE.Color(0x0b1229);
    this.duskColor = new THREE.Color(0xf28f52);
    this.rainColor = new THREE.Color(0x6b7685);
    this.tempSunColor = new THREE.Color();
    this._sunHotColor = new THREE.Color(0xfff2c0);
    this._sunSunsetColor = new THREE.Color(0xff7a30);
    this._moonGlintColor = new THREE.Color(0xc4dcff);
    this._envZenith = new THREE.Color();
    this._envHorizon = new THREE.Color();
    this._envGround = new THREE.Color();
    this._whiteColor = new THREE.Color(0xffffff);
    this._nightGroundColor = new THREE.Color(0x0a0d16);

    this.scene.fog = new THREE.Fog(0x88c2f2, 110, 360);

    this.hemiLight = new THREE.HemisphereLight(0xcce2ff, 0x455436, 0.72);
    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 1.35);
    this.sunLight.castShadow = false;
    this.sunLight.shadow.mapSize.set(512, 512);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    Object.assign(this.sunLight.shadow.camera, {
      left: -75,
      right: 75,
      top: 75,
      bottom: -75,
      near: 1,
      far: 240,
    });
    this.moonLight = new THREE.DirectionalLight(0xa4bcff, 0);
    this.scene.add(this.hemiLight, this.sunLight, this.sunLight.target, this.moonLight, this.moonLight.target);

    // Sun, Halo, Moon
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(16, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff2c0, fog: false })
    );
    this.haloMesh = new THREE.Mesh(
      new THREE.SphereGeometry(30, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffc060,
        transparent: true,
        opacity: 0.25,
        fog: false,
        depthWrite: false,
      })
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(11, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xdfe6f2, fog: false })
    );
    this.sunMesh.userData.isSky = true;
    this.haloMesh.userData.isSky = true;
    this.moonMesh.userData.isSky = true;
    this.scene.add(this.sunMesh, this.haloMesh, this.moonMesh);

    // Procedural sky/sun/moon PMREM environment map for glass, vehicle & water reflections
    this.pmrem = null;
    this.envTex = null;
    this.envCanvas = null;
    this.envCtx = null;
    this.envSourceTex = null;
    this.lastEnvMinute = -999;
    this.lastEnvRain = null;
    this.reflectionQuality = 'low';

    // Stars
    const rnd = createSeededRandom(42);
    const starPos = new Float32Array(2100);
    for (let i = 0; i < 700; i++) {
      const u = rnd() * 2 - 1;
      const a = rnd() * 6.283;
      const r = Math.sqrt(1 - u * u);
      starPos[i * 3] = r * Math.cos(a) * 420;
      starPos[i * 3 + 1] = Math.abs(u) * 380 + 10;
      starPos[i * 3 + 2] = r * Math.sin(a) * 420;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 1.8,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        fog: false,
        depthWrite: false,
      })
    );
    this.stars.frustumCulled = false;
    this.stars.userData.isSky = true;
    this.scene.add(this.stars);

    // Streetlight pools
    const poolTex = createCanvasTexture(
      64,
      64,
      (g, w, h) => {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, 'rgba(255,214,140,.85)');
        r.addColorStop(1, 'rgba(255,214,140,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, w, h);
      },
      'lamp-pool'
    );
    this.lampPoolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lampPools = new THREE.InstancedMesh(new THREE.PlaneGeometry(20, 20), this.lampPoolMat, 121);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = -5; i <= 5; i++) {
      for (let j = -5; j <= 5; j++) {
        dummy.position.set(i * 44 + 6, 0.06, j * 44 + 6);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        lampPools.setMatrixAt(idx++, dummy.matrix);
      }
    }
    this.scene.add(lampPools);
  }

  applyShadowSettings(castShadow, mapSize) {
    this.sunLight.castShadow = castShadow;
    if (this.sunLight.shadow.mapSize.x !== mapSize) {
      this.sunLight.shadow.mapSize.set(mapSize, mapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  setReflectionQuality(quality = 'low') {
    this.reflectionQuality = quality;
    if (quality === 'low') {
      if (this.scene.environment) this.scene.environment = null;
      return;
    }
    if (!this.pmrem && this.gl && typeof THREE.PMREMGenerator === 'function' && typeof document !== 'undefined') {
      try {
        this.pmrem = new THREE.PMREMGenerator(this.gl);
        this.pmrem.compileEquirectangularShader();
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 64;
        const ctx = c.getContext?.('2d');
        if (ctx) {
          this.envCanvas = c;
          this.envCtx = ctx;
          this.envSourceTex = new THREE.CanvasTexture(c);
          this.envSourceTex.mapping = THREE.EquirectangularReflectionMapping;
          this.envSourceTex.colorSpace = THREE.SRGBColorSpace;
        }
      } catch {
        this.pmrem = null;
      }
    }
  }

  dispose() {
    if (this.envTex) this.envTex.dispose();
    if (this.envSourceTex) this.envSourceTex.dispose();
    if (this.pmrem) this.pmrem.dispose();
  }

  updateEnvironmentMap(minutesOfDay, dy, dx, day, isRain) {
    if (this.reflectionQuality === 'low') {
      if (this.scene.environment) this.scene.environment = null;
      return;
    }
    if (!this.pmrem || !this.envCtx || !this.envSourceTex) return;
    const stepMins = this.reflectionQuality === 'medium' ? 28 : 10;
    const minDiff = Math.min(
      Math.abs(minutesOfDay - this.lastEnvMinute),
      1440 - Math.abs(minutesOfDay - this.lastEnvMinute)
    );
    if (minDiff < stepMins && this.lastEnvRain === isRain && this.envTex) return;
    this.lastEnvMinute = minutesOfDay;
    this.lastEnvRain = isRain;

    const g = this.envCtx;
    const w = this.envCanvas.width;
    const h = this.envCanvas.height;
    const zenith = this._envZenith.copy(this.skyColor).multiplyScalar(0.82);
    const horizon = this._envHorizon.copy(this.skyColor).lerp(this._whiteColor, 0.14 * day);
    const ground = this._envGround.setHex(0x283024).lerp(this._nightGroundColor, 1 - day);

    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#' + zenith.getHexString());
    grad.addColorStop(0.48, '#' + horizon.getHexString());
    grad.addColorStop(0.54, '#' + ground.getHexString());
    grad.addColorStop(1, '#101418');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Paint Sun or Moon celestial disc onto sky dome for metallic & water reflections
    if (!isRain) {
      if (dy > -0.08) {
        const sunAz = Math.atan2(0.16, dx);
        const sx = (((sunAz / (Math.PI * 2)) + 1) % 1) * w;
        const sy = Math.max(4, Math.min(h * 0.48, (0.5 - Math.max(0, dy) * 0.44) * h));
        const sunGlow = g.createRadialGradient(sx, sy, 1, sx, sy, 11);
        sunGlow.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
        sunGlow.addColorStop(0.4, 'rgba(255, 224, 150, 0.42)');
        sunGlow.addColorStop(1, 'rgba(255, 210, 120, 0)');
        g.fillStyle = sunGlow;
        g.beginPath();
        g.arc(sx, sy, 11, 0, Math.PI * 2);
        g.fill();
      }
      if (dy < 0.1) {
        const moonAz = Math.atan2(-0.16, -dx);
        const mx = (((moonAz / (Math.PI * 2)) + 1) % 1) * w;
        const my = Math.max(4, Math.min(h * 0.48, (0.5 - Math.max(0, -dy) * 0.44) * h));
        const moonGlow = g.createRadialGradient(mx, my, 1, mx, my, 8);
        moonGlow.addColorStop(0, 'rgba(224, 236, 255, 0.85)');
        moonGlow.addColorStop(0.5, 'rgba(170, 200, 255, 0.28)');
        moonGlow.addColorStop(1, 'rgba(160, 190, 255, 0)');
        g.fillStyle = moonGlow;
        g.beginPath();
        g.arc(mx, my, 8, 0, Math.PI * 2);
        g.fill();
      }
    }

    this.envSourceTex.needsUpdate = true;
    const rt = this.pmrem.fromEquirectangular(this.envSourceTex);
    if (this.envTex) this.envTex.dispose();
    this.envTex = rt.texture;
    this.scene.environment = this.envTex;
  }

  update(minutesOfDay, isRain, playerPos, camPos, viewDistanceMultiplier = 1, water = null) {
    const a = (minutesOfDay / 1440) * Math.PI * 2 - Math.PI / 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const day = Math.max(0, Math.min(1, dy * 3 + 0.4));

    this.sunLight.position.set(playerPos.x + dx * 90, Math.max(dy, 0.08) * 105, playerPos.z + 32);
    this.sunLight.target.position.set(playerPos.x, 0, playerPos.z);
    this.sunLight.intensity = Math.max(0, dy) * 1.45 * (isRain ? 0.55 : 1);
    this.hemiLight.intensity = 0.34 + day * 0.56;

    this.skyColor.copy(this.nightColor).lerp(this.dayColor, day);
    if (Math.abs(dy) < 0.25) {
      this.skyColor.lerp(this.duskColor, (0.25 - Math.abs(dy)) * 1.9);
    }
    if (isRain) {
      this.skyColor.lerp(this.rainColor, 0.58 * day + 0.28);
    }
    this.scene.background = this.skyColor;
    this.scene.fog.color.copy(this.skyColor);
    this.scene.fog.near = (isRain ? 75 : 145) * viewDistanceMultiplier;
    this.scene.fog.far = (isRain ? 245 : 620) * viewDistanceMultiplier;

    const night = 1 - day;
    if (this.materials.windowMat) {
      this.materials.windowMat.emissiveIntensity = night * 1.05;
    }
    if (this.materials.lampMat) {
      this.materials.lampMat.emissiveIntensity = night * 1.85;
    }

    this.sunMesh.position.set(camPos.x + dx * 420, camPos.y + dy * 370, camPos.z + 65);
    this.haloMesh.position.copy(this.sunMesh.position);
    this.sunMesh.visible = this.haloMesh.visible = dy > -0.08;
    this.tempSunColor.copy(this._sunHotColor).lerp(this._sunSunsetColor, 1 - Math.min(1, Math.abs(dy) * 3));
    this.sunMesh.material.color.copy(this.tempSunColor);
    this.haloMesh.material.color.copy(this.tempSunColor);

    this.moonMesh.position.set(camPos.x - dx * 420, camPos.y - dy * 370, camPos.z - 65);
    this.moonMesh.visible = dy < 0.12;
    this.stars.position.copy(camPos);
    this.stars.material.opacity = Math.max(0, Math.min(1, -dy * 4));

    this.moonLight.position.set(playerPos.x - dx * 70, Math.max(-dy, 0) * 85 + 8, playerPos.z - 35);
    this.moonLight.target.position.set(playerPos.x, 0, playerPos.z);
    this.moonLight.intensity = Math.max(0, -dy) * 0.52;
    this.lampPoolMat.opacity = Math.max(0, Math.min(1, -dy * 3)) * 0.92;

    this.updateEnvironmentMap(minutesOfDay, dy, dx, day, isRain);

    // Dynamic Sun / Moon reflections on Lake and River water surfaces
    if (water?.lakeGlint && water?.riverGlint && water?.lakeGlintMat) {
      const sunActive = dy > 0.02;
      const bodyHeight = sunActive ? dy : Math.max(0, -dy);
      const bx = sunActive ? dx : -dx;
      const bz = sunActive ? 0.15 : -0.15;
      const yaw = Math.atan2(bx, bz);
      const rainFade = isRain ? 0.25 : 1;

      water.lakeGlintMat.opacity = Math.min(0.62, bodyHeight * 0.72) * rainFade;
      water.lakeGlintMat.color.copy(sunActive ? this.tempSunColor : this._moonGlintColor);

      water.lakeGlint.rotation.z = -yaw;
      water.lakeGlint.position.set(LAKE_CENTER.x + bx * 14, 0.17, LAKE_CENTER.z + bz * 14);
      water.lakeGlint.visible = water.lakeGlintMat.opacity > 0.03;

      const rz = Math.max(-80, Math.min(320, camPos.z));
      water.riverGlint.rotation.z = -yaw;
      water.riverGlint.position.set(riverCenterX(rz) + bx * 4, 0.08, rz);
      water.riverGlint.visible = water.lakeGlint.visible;
    }
  }
}
