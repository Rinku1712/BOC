import * as THREE from 'three';

const CHUNK_SIZE = 80;

/**
 * Spatial chunk streamer and 3-tier LOD visibility manager.
 * Indexes static scene meshes once after world construction, freezes their
 * transform matrices, and dynamically culls distant detail/mid-tier meshes.
 */
export class WorldStreamingSystem {
  constructor() {
    this.chunks = new Map();
    this.indexedCount = 0;
    this.visibleDetailCount = 0;
    this.activeChunks = 0;
    this.lastCamX = 1e9;
    this.lastCamZ = 1e9;
    this.lastDetailDist = -1;
    this.lastUpdateMs = 0;
  }

  indexScene(scene, protectedObjects = new Set()) {
    this.chunks.clear();
    this.indexedCount = 0;
    if (!scene) return;

    scene.children.forEach((obj) => {
      if (!obj.isMesh || obj.isInstancedMesh || obj.isPoints || obj.isLight) return;
      if (protectedObjects.has(obj)) return;
      // Keep moving doors, crossing barriers, billboards, glints, orbs, and beacons managed by their own systems
      if (obj.userData?.id !== undefined || obj.userData?.dynamic || obj.userData?.isSky) return;
      if (!obj.geometry) return;

      if (!obj.geometry.boundingBox) {
        obj.geometry.computeBoundingBox();
      }
      const bb = obj.geometry.boundingBox;
      if (!bb) return;

      // Measure world-space XY/XZ span cleanly
      const sx = Math.abs(bb.max.x - bb.min.x) * Math.abs(obj.scale.x);
      const sy = Math.abs(bb.max.y - bb.min.y) * Math.abs(obj.scale.y);
      const sz = Math.abs(bb.max.z - bb.min.z) * Math.abs(obj.scale.z);
      const maxSpan = Math.max(sx, sy, sz);

      // Freeze static transform matrix for large CPU savings (buildings, roads, fields, props)
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;

      // Keep terrain, long highways, river ribbons, lake, and huge skyline structures always loaded
      if (maxSpan >= 34) return;

      const isDetail = obj.userData?.lodTier === 'detail' || maxSpan <= 7.5;
      const tier = isDetail ? 0 : 1; // 0 = detail, 1 = mid-size building/prop

      const cx = Math.floor(obj.position.x / CHUNK_SIZE);
      const cz = Math.floor(obj.position.z / CHUNK_SIZE);
      const key = `${cx},${cz}`;
      let bucket = this.chunks.get(key);
      if (!bucket) {
        bucket = {
          cx: (cx + 0.5) * CHUNK_SIZE,
          cz: (cz + 0.5) * CHUNK_SIZE,
          detail: [],
          mid: [],
          lastDetailVis: true,
          lastMidVis: true,
        };
        this.chunks.set(key, bucket);
      }

      if (tier === 0) bucket.detail.push(obj);
      else bucket.mid.push(obj);
      this.indexedCount++;
    });

    this.lastCamX = 1e9;
    this.lastCamZ = 1e9;
  }

  update(camX, camZ, detailCullDist = 115, nowMs = performance.now(), midCullDist = null) {
    if (this.chunks.size === 0) return;

    const movedSq = (camX - this.lastCamX) ** 2 + (camZ - this.lastCamZ) ** 2;
    const distChanged = Math.abs(detailCullDist - this.lastDetailDist) > 4;
    if (movedSq < 100 && !distChanged && nowMs - this.lastUpdateMs < 180) {
      return;
    }

    this.lastCamX = camX;
    this.lastCamZ = camZ;
    this.lastDetailDist = detailCullDist;
    this.lastUpdateMs = nowMs;

    const detailSq = (detailCullDist + CHUNK_SIZE * 0.7) ** 2;
    const effectiveMid = midCullDist ?? Math.max(200, detailCullDist * 2.15);
    const midSq = (effectiveMid + CHUNK_SIZE * 0.7) ** 2;

    let visibleCount = 0;
    let activeChunkCount = 0;
    this.chunks.forEach((chunk) => {
      const dx = chunk.cx - camX;
      const dz = chunk.cz - camZ;
      const dSq = dx * dx + dz * dz;

      const showDetail = dSq <= detailSq;
      if (showDetail !== chunk.lastDetailVis) {
        chunk.lastDetailVis = showDetail;
        const arr = chunk.detail;
        for (let i = 0; i < arr.length; i++) {
          arr[i].visible = showDetail;
        }
      }
      if (showDetail) visibleCount += chunk.detail.length;

      const showMid = dSq <= midSq;
      if (showMid !== chunk.lastMidVis) {
        chunk.lastMidVis = showMid;
        const arr = chunk.mid;
        for (let i = 0; i < arr.length; i++) {
          arr[i].visible = showMid;
        }
      }
      if (showMid) visibleCount += chunk.mid.length;
      if (showDetail || showMid) activeChunkCount++;
    });

    this.visibleDetailCount = visibleCount;
    this.activeChunks = activeChunkCount;
  }

  applyProfileToWorld(worldManager, weatherSystem, profile) {
    if (worldManager?.env?.treeMeshes) {
      const { trunks, leaves, totalTrees } = worldManager.env.treeMeshes;
      const activeTrees = Math.max(20, Math.round(totalTrees * (profile.treeDensity ?? 1)));
      trunks.count = activeTrees;
      leaves.count = activeTrees;
      const treeShadows = !!profile.shadows && (profile.presetKey === 'high' || profile.presetKey === 'ultra');
      trunks.castShadow = treeShadows;
      leaves.castShadow = treeShadows;
    }

    if (weatherSystem?.setDensity) {
      weatherSystem.setDensity(profile.particleDensity ?? 1);
    }
  }
}

export function disposeSceneObject(obj) {
  if (!obj) return;
  obj.traverse?.((child) => {
    if (child.geometry) child.geometry.dispose?.();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose?.());
      else child.material.dispose?.();
    }
  });
}
