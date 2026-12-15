import * as THREE from 'three';
import { createSeededRandom } from '@/utils/math';

const RAIN_COUNT = 900;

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
  }

  setDensity(factor = 1) {
    this.activeCount = Math.max(120, Math.min(RAIN_COUNT, Math.round(RAIN_COUNT * factor)));
    this.geometry.setDrawRange(0, this.activeCount);
  }

  update(dt, isRaining, playerX, playerZ) {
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
