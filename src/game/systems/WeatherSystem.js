import * as THREE from 'three';
import { createSeededRandom } from '@/utils/math';
import { createCanvasTexture } from '@/utils/proceduralTextures';

const RAIN_COUNT = 900;
const DUST_COUNT = 42;
const CLOUD_COUNT = 14;

export class WeatherSystem {
  constructor(scene) {
    const rnd = createSeededRandom(99);
    this.geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      positions[i * 3] = (rnd() - 0.5) * 60;
      positions[i * 3 + 1] = rnd() * 30;
      positions[i * 3 + 2] = (rnd() - 0.5) * 60;
    }
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.activeCount = RAIN_COUNT;
    this.rain = new THREE.Points(
      this.geometry,
      new THREE.PointsMaterial({
        color: 0xaac8ff,
        size: 0.12,
        transparent: true,
        opacity: 0.7,
      })
    );
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);

    // Subtle drifting sky clouds (1 single InstancedMesh draw call)
    const cloudTex = createCanvasTexture(
      128,
      64,
      (g, w, h) => {
        const blobs = [
          [w * 0.34, h * 0.54, 24],
          [w * 0.52, h * 0.42, 28],
          [w * 0.68, h * 0.56, 22],
        ];
        blobs.forEach(([bx, by, r]) => {
          const gr = g.createRadialGradient(bx, by, 2, bx, by, r);
          gr.addColorStop(0, 'rgba(255,255,255,0.68)');
          gr.addColorStop(0.6, 'rgba(255,255,255,0.28)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(bx, by, r, 0, Math.PI * 2);
          g.fill();
        });
      },
      'sky-cloud'
    );
    this.cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.clouds = new THREE.InstancedMesh(new THREE.PlaneGeometry(78, 36), this.cloudMat, CLOUD_COUNT);
    this.clouds.frustumCulled = false;
    this.clouds.userData.isSky = true;
    this.cloudSpecs = [];
    this._cloudDummy = new THREE.Object3D();
    for (let i = 0; i < CLOUD_COUNT; i++) {
      this.cloudSpecs.push({
        x: (rnd() - 0.5) * 620,
        y: 138 + rnd() * 44,
        z: (rnd() - 0.5) * 620,
        sx: 0.85 + rnd() * 0.9,
        sp: 1.8 + rnd() * 2.2,
      });
    }
    scene.add(this.clouds);

    // Lightweight dry-road dust & tire haze points (only 1 draw call when driving fast in clear weather)
    this.dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      dustPos[i * 3] = (rnd() - 0.5) * 18;
      dustPos[i * 3 + 1] = rnd() * 1.4;
      dustPos[i * 3 + 2] = (rnd() - 0.5) * 18;
    }
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustActiveCount = DUST_COUNT;
    this.dustMat = new THREE.PointsMaterial({
      color: 0xd6c7a9,
      size: 0.34,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.dust = new THREE.Points(this.dustGeo, this.dustMat);
    this.dust.frustumCulled = false;
    this.dust.visible = false;
    scene.add(this.dust);
  }

  setDensity(factor = 1) {
    this.activeCount = Math.max(120, Math.min(RAIN_COUNT, Math.round(RAIN_COUNT * factor)));
    this.geometry.setDrawRange(0, this.activeCount);
    this.dustActiveCount = Math.max(12, Math.min(DUST_COUNT, Math.round(DUST_COUNT * factor)));
    this.dustGeo.setDrawRange(0, this.dustActiveCount);
  }

  update(dt, isRaining, playerX, playerZ, extra = {}) {
    const { drivingSpeed = 0, timeMinutes = 720 } = extra;

    // Gentle sky clouds (tinted subtly for sunrise/sunset/night/rain)
    const isNight = timeMinutes < 340 || timeMinutes > 1130;
    const isDusk = !isNight && (timeMinutes < 420 || timeMinutes > 1030);
    this.cloudMat.color.setHex(isRaining ? 0x64748b : isNight ? 0x24324d : isDusk ? 0xffcaa6 : 0xffffff);
    this.cloudMat.opacity = isRaining ? 0.72 : isNight ? 0.25 : 0.54;
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const c = this.cloudSpecs[i];
      c.x += c.sp * dt;
      if (c.x > 340) c.x = -340;
      this._cloudDummy.position.set(playerX + c.x, c.y, playerZ + c.z);
      this._cloudDummy.rotation.set(-Math.PI * 0.42, 0, 0);
      this._cloudDummy.scale.set(c.sx, c.sx, 1);
      this._cloudDummy.updateMatrix();
      this.clouds.setMatrixAt(i, this._cloudDummy.matrix);
    }
    this.clouds.instanceMatrix.needsUpdate = true;

    // Dry road dust haze behind speeding vehicles
    const absSpd = Math.abs(drivingSpeed);
    const showDust = !isRaining && absSpd > 9;
    this.dust.visible = showDust;
    if (showDust) {
      this.dustMat.opacity = Math.min(0.42, ((absSpd - 9) / 22) * 0.36);
      const dPos = this.dustGeo.attributes.position;
      for (let i = 0; i < this.dustActiveCount; i++) {
        let dy = dPos.getY(i) + dt * 1.45;
        if (dy > 1.65) dy = 0.08;
        dPos.setY(i, dy);
      }
      dPos.needsUpdate = true;
      this.dust.position.set(playerX, 0, playerZ);
    }

    this.rain.visible = isRaining;
    if (!isRaining) return;
    const pos = this.geometry.attributes.position;
    for (let i = 0; i < this.activeCount; i++) {
      let y = pos.getY(i) - dt * 28;
      if (y < 0) y += 30;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    this.rain.position.set(playerX, 0, playerZ);
  }
}
