import * as THREE from 'three';

const CAM_DISTANCES = [1, 0.45, 1.8];

export class CameraSystem {
  constructor() {
    this.yaw = 0;
    this.pitch = 0.35;
    this.camIndex = 0;
    this.zoomFactor = CAM_DISTANCES[0];
    this.sensitivity = 1.0;
    this.invertY = 1;
    this._desiredPos = new THREE.Vector3();
  }

  applySettings(sensitivity, invertY) {
    this.sensitivity = sensitivity;
    this.invertY = invertY ? -1 : 1;
  }

  cycleDistance() {
    this.camIndex = (this.camIndex + 1) % 3;
    this.zoomFactor = CAM_DISTANCES[this.camIndex];
    return this.camIndex + 1;
  }

  rotateFromMouse(movementX, movementY) {
    this.yaw -= movementX * 0.0025 * this.sensitivity;
    this.pitch = Math.max(-0.2, Math.min(1.1, this.pitch + movementY * 0.002 * this.sensitivity * this.invertY));
  }

  rotateFromTouch(dx, dy) {
    this.yaw -= dx * 0.006 * this.sensitivity;
    this.pitch = Math.max(-0.2, Math.min(1.1, this.pitch + dy * 0.004 * this.sensitivity * this.invertY));
  }

  update(camera, dt, { started, cinematic, player, fly, boat, activeRoom }) {
    if (cinematic || !started) {
      const a = performance.now() / 5000;
      camera.position.set(Math.cos(a) * 95, 40 + Math.sin(a * 0.7) * 8, Math.sin(a) * 95);
      camera.lookAt(0, 12, 0);
      return;
    }

    if (activeRoom) {
      this.pitch = Math.max(this.pitch, 0.95);
    }

    const baseDist = fly ? fly.cd : boat ? 12 : 7;
    const dist = baseDist * this.zoomFactor;
    const cx = player.x + Math.sin(this.yaw) * Math.cos(this.pitch) * dist;
    const cz = player.z + Math.cos(this.yaw) * Math.cos(this.pitch) * dist;
    const cy = player.y + 1.6 + Math.sin(this.pitch) * dist;

    this._desiredPos.set(cx, cy, cz);
    camera.position.lerp(this._desiredPos, Math.min(1, dt * 10));
    camera.lookAt(player.x, player.y + 1.5, player.z);
  }
}
