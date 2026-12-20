import * as THREE from 'three';

const CHUNK_SIZE = 48;
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();

/**
 * Spatial chunk streamer and 3-tier LOD visibility manager.
 * Recursively indexes static scene meshes (including buildings, stations & plazas inside Groups),
 * freezes their transform matrices, and dynamically culls distant detail/mid-tier meshes.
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

    const visit = (obj) => {
      if (!obj || protectedObjects.has(obj)) return;
      const ud = obj.userData;
      if (
        ud?.dynamic ||
        ud?.isVehicle ||
        ud?.isTrain ||
        ud?.isNpc ||
        ud?.isWildlife ||
        ud?.isPlayer ||
        ud?.isSky ||
        ud?.id !== undefined
      ) {
        return;
      }
      if (obj.isPoints || obj.isLight) return;

      if (obj.isMesh && !obj.isInstancedMesh) {
        if (!obj.geometry) return;
        if (!obj.geometry.boundingBox) {
          obj.geometry.computeBoundingBox();
        }
        const bb = obj.geometry.boundingBox;
        if (!bb) return;

        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
        obj.updateWorldMatrix(true, false);
        _tmpScale.setFromMatrixScale(obj.matrixWorld);

        const sx = Math.abs(bb.max.x - bb.min.x) * Math.abs(_tmpScale.x);
        const sy = Math.abs(bb.max.y - bb.min.y) * Math.abs(_tmpScale.y);
        const sz = Math.abs(bb.max.z - bb.min.z) * Math.abs(_tmpScale.z);
        const maxSpan = Math.max(sx, sy, sz);

        // Keep continuous ground terrain, 2km ribbons, and long flat road slabs (>=42m, <=0.6m high) always loaded;
        // stream 42m-109m 3D structures (platforms, mall wings, compound walls) in mid tier.
        if (maxSpan >= 110 || (maxSpan >= 42 && sy <= 0.6)) return;

        const isDetail = ud?.lodTier === 'detail' || maxSpan <= 7.5;
        const tier = isDetail ? 0 : 1; // 0 = detail, 1 = mid-size building/prop

        _tmpPos.setFromMatrixPosition(obj.matrixWorld);
        const cx = Math.floor(_tmpPos.x / CHUNK_SIZE);
        const cz = Math.floor(_tmpPos.z / CHUNK_SIZE);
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
        return;
      }

      if (obj.children && obj.children.length > 0 && !obj.isInstancedMesh) {
        if (obj !== scene) {
          obj.updateMatrix();
          obj.matrixAutoUpdate = false;
        }
        const ch = obj.children;
        for (let i = 0; i < ch.length; i++) {
          visit(ch[i]);
        }
      }
    };

    const top = scene.children;
    for (let i = 0; i < top.length; i++) {
      visit(top[i]);
    }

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
      const {
        trunks,
        leaves,
        coneCount,
        neemLeaves,
        neemCount,
        shrubs,
        shrubCount,
        totalTrees,
      } = worldManager.env.treeMeshes;
      const density = profile.treeDensity ?? 1;
      const activeTrees = Math.max(20, Math.min(totalTrees, Math.round(totalTrees * density)));
      trunks.count = activeTrees;
      const maxCone = coneCount ?? leaves.instanceMatrix?.count ?? activeTrees;
      leaves.count = Math.min(maxCone, Math.ceil(activeTrees * 0.5));
      if (neemLeaves) {
        const maxNeem = neemCount ?? neemLeaves.instanceMatrix?.count ?? 0;
        neemLeaves.count = Math.min(maxNeem, Math.floor(activeTrees * 0.5));
      }
      if (shrubs) {
        const maxShrub = shrubCount ?? shrubs.instanceMatrix?.count ?? 0;
        shrubs.count = Math.min(maxShrub, Math.round(maxShrub * density));
      }
      const treeShadows = !!profile.shadows && (profile.presetKey === 'high' || profile.presetKey === 'ultra');
      trunks.castShadow = treeShadows;
      leaves.castShadow = treeShadows;
      if (neemLeaves) neemLeaves.castShadow = treeShadows;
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
