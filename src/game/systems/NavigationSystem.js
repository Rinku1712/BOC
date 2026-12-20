import * as THREE from 'three';

export class NavigationSystem {
  constructor(scene) {
    this.scene = scene;
    this.waypoint = null;
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 60, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff7a2b,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.beam.visible = false;
    this.beam.userData.dynamic = true;
    this.scene.add(this.beam);
  }

  setWaypoint(x, z, label = null) {
    this.waypoint = { x, z, label };
    this.beam.visible = true;
    this.beam.position.set(x, 30, z);
  }

  clearWaypoint() {
    this.waypoint = null;
    this.beam.visible = false;
  }

  checkArrival(playerX, playerZ) {
    if (!this.waypoint) return null;
    const d = Math.hypot(playerX - this.waypoint.x, playerZ - this.waypoint.z);
    if (d < 8) {
      this.clearWaypoint();
      return { arrived: true, distance: 0 };
    }
    return { arrived: false, distance: Math.round(d) };
  }
}
