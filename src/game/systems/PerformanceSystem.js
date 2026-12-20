import { GRAPHICS_PRESETS } from '@/constants/gameConstants';

/**
 * Hardware capability detector and rolling FPS / adaptive quality manager.
 * Ensures smooth playability across entry-level laptops, phones, tablets, and high-end PCs.
 */
export function detectDeviceCapabilities(gl = null) {
  const isBrowser = typeof window !== 'undefined' && typeof navigator !== 'undefined';
  const isTouch = isBrowser
    ? (navigator.maxTouchPoints || 0) > 0 || !!window.matchMedia?.('(pointer:coarse)')?.matches
    : false;
  const ua = isBrowser ? navigator.userAgent || '' : '';
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const mobile = isTouch || isMobileUA;

  const cores = isBrowser ? navigator.hardwareConcurrency || 4 : 4;
  const memoryGB = isBrowser ? navigator.deviceMemory || (mobile ? 3 : 8) : 8;
  const dpr = isBrowser ? window.devicePixelRatio || 1 : 1;
  const viewportMin = isBrowser ? Math.min(window.innerWidth || 1280, window.innerHeight || 720) : 720;

  let gpuRenderer = '';
  let isSoftwareOrLowGPU = false;
  let isIntegratedGPU = false;
  let isDedicatedGPU = false;

  if (gl && typeof gl.getContext === 'function') {
    try {
      const ctx = gl.getContext();
      const dbg = ctx?.getExtension?.('WEBGL_debug_renderer_info');
      if (dbg) {
        gpuRenderer = String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        isSoftwareOrLowGPU =
          /SwiftShader|llvmpipe|Microsoft Basic|Intel\(R\) HD Graphics|Intel\(R\) UHD|Mali-G5|Adreno \(TM\) 5|PowerVR/i.test(
            gpuRenderer
          );
        isIntegratedGPU = /Intel\(R\) Iris|Radeon\(TM\) Graphics|Mesa|Apple GPU/i.test(gpuRenderer);
        isDedicatedGPU = /RTX|GTX|Radeon RX|Apple M[1-9]|Intel\(R\) Arc|Adreno \(TM\) 7/i.test(gpuRenderer);
      }
    } catch {
      // Ignore restricted WebGL debug info
    }
  }

  let recommendedPreset = 'medium';
  if (isDedicatedGPU && !mobile && cores >= 6 && memoryGB >= 8) {
    recommendedPreset = 'high';
  } else if (
    (mobile && (cores <= 6 || memoryGB <= 4 || viewportMin < 520)) ||
    isSoftwareOrLowGPU ||
    cores <= 4 ||
    memoryGB <= 4
  ) {
    recommendedPreset = 'low';
  } else if (!mobile && cores >= 12 && memoryGB >= 16 && !isSoftwareOrLowGPU && !isIntegratedGPU) {
    recommendedPreset = 'high';
  }

  return {
    recommendedPreset,
    mobile,
    cores,
    memoryGB,
    dpr,
    gpuRenderer: gpuRenderer || (mobile ? 'Mobile GPU' : 'Integrated/Desktop GPU'),
  };
}

export function resolveEffectiveProfile(settings, deviceCaps) {
  const requested = settings?.preset || 'auto';
  const presetKey = requested === 'auto' ? deviceCaps.recommendedPreset : requested;
  const base = GRAPHICS_PRESETS[presetKey] || GRAPHICS_PRESETS.medium;

  const shadowQuality = settings?.shadowQuality || (base.shadows ? (presetKey === 'high' || presetKey === 'ultra' ? 'high' : 'medium') : 'off');
  const shadows = settings?.shadows === false || shadowQuality === 'off' ? false : base.shadows;
  const shadowMapSize =
    shadowQuality === 'high' ? Math.max(base.shadowMapSize, 2048) : shadowQuality === 'low' ? 512 : shadowQuality === 'medium' ? 1024 : base.shadowMapSize;

  const reflectionQuality =
    settings?.reflectionQuality && settings.reflectionQuality !== 'auto'
      ? settings.reflectionQuality
      : base.reflectionQuality;

  return {
    presetKey,
    base,
    pr: base.pr,
    shadows,
    shadowMapSize,
    viewDistMultiplier: base.viewDistMultiplier * (settings?.viewDistance || 1),
    cameraFar: base.cameraFar || 560,
    detailCullDist: base.detailCullDist * (settings?.viewDistance || 1),
    midCullDist: (base.midCullDist || 220) * (settings?.viewDistance || 1),
    npcCullDist: base.npcCullDist,
    npcDensity: Math.max(0.2, Math.min(1, (base.npcDensity || 1) * (settings?.npcDensity ?? 1))),
    trafficDensity: Math.max(0.2, Math.min(1, (base.trafficDensity || 1) * (settings?.trafficDensity ?? 1))),
    treeDensity: base.treeDensity ?? 1,
    particleDensity: base.particleDensity ?? 1,
    reflectionQuality,
    antialias: settings?.antialias !== undefined ? !!settings.antialias : base.antialias,
  };
}

export class PerformanceSystem {
  constructor() {
    this.deviceCaps = detectDeviceCapabilities(null);
    this.gl = null;
    this.frameCount = 0;
    this.elapsed = 0;
    this.fps = 60;
    this.frameMs = 16.7;
    this.drawCalls = 0;
    this.triangles = 0;
    this.activeObjects = 0;
    this.activeChunks = 0;
    this.totalChunks = 0;
    this.memoryMB = null;
    this.lowFpsStreak = 0;
    this.dynamicScaleOffset = 0;
    this.lastEmit = 0;
  }

  attachRenderer(gl) {
    this.gl = gl;
    this.deviceCaps = detectDeviceCapabilities(gl);
    return this.deviceCaps;
  }

  setStreamingStats({ activeObjects = 0, activeChunks = 0, totalChunks = 0 } = {}) {
    this.activeObjects = activeObjects;
    this.activeChunks = activeChunks;
    this.totalChunks = totalChunks;
  }

  resetAdaptiveScale() {
    this.lowFpsStreak = 0;
    this.dynamicScaleOffset = 0;
  }

  recordFrame(rawDt, isSimRunning, isAutoMode, onAdaptiveDrop) {
    if (!rawDt || rawDt <= 0) return false;
    this.frameCount++;
    this.elapsed += rawDt;

    if (this.elapsed < 1.0) return false;

    const fps = Math.round(this.frameCount / this.elapsed);
    const frameMs = Math.round((this.elapsed / this.frameCount) * 10000) / 10;
    this.fps = fps;
    this.frameMs = frameMs;
    this.frameCount = 0;
    this.elapsed = 0;

    if (this.gl?.info?.render) {
      this.drawCalls = this.gl.info.render.calls || 0;
      this.triangles = this.gl.info.render.triangles || 0;
    }

    if (typeof performance !== 'undefined' && performance.memory?.usedJSHeapSize) {
      this.memoryMB = Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
    }

    // Hysteresis thermal & laptop-protection downscale when framerate consistently drops below 22 FPS
    if (isSimRunning && isAutoMode) {
      if (fps < 22) {
        this.lowFpsStreak++;
        if (this.lowFpsStreak >= 3 && this.dynamicScaleOffset > -0.25) {
          this.lowFpsStreak = 0;
          this.dynamicScaleOffset = Math.max(-0.25, this.dynamicScaleOffset - 0.12);
          onAdaptiveDrop?.(this.dynamicScaleOffset);
        }
      } else if (fps >= 42) {
        this.lowFpsStreak = 0;
      }
    }

    return true;
  }

  getMetrics() {
    return {
      fps: this.fps,
      frameMs: this.frameMs,
      drawCalls: this.drawCalls,
      triangles: this.triangles,
      activeObjects: this.activeObjects,
      activeChunks: this.activeChunks,
      totalChunks: this.totalChunks,
      memoryMB: this.memoryMB,
      recommendedPreset: this.deviceCaps.recommendedPreset,
      mobile: this.deviceCaps.mobile,
      cores: this.deviceCaps.cores,
      gpuRenderer: this.deviceCaps.gpuRenderer,
      dynamicScaleOffset: this.dynamicScaleOffset,
    };
  }
}
