import * as THREE from 'three';

const textureCache = new Map();

export function createCanvasTexture(width, height, drawFn, cacheKey = null) {
  if (cacheKey && textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawFn(ctx, width, height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  if (cacheKey) {
    textureCache.set(cacheKey, texture);
  }
  return texture;
}

let muktaFontReadyPromise = null;
function getMuktaFontReady() {
  if (!muktaFontReadyPromise && typeof document !== 'undefined' && document.fonts?.load) {
    muktaFontReadyPromise = document.fonts.load('700 32px Mukta', 'पानीपत').catch(() => {});
  }
  return muktaFontReadyPromise;
}

export function createSignTexture(text, width, height, bg, fg, fontPx) {
  const key = `sign|${text}|${width}x${height}|${bg}|${fg}|${fontPx}`;
  if (textureCache.has(key)) {
    return textureCache.get(key);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    textureCache.set(key, tex);
    return tex;
  }
  const draw = () => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = fg;
    ctx.font = `700 ${fontPx}px Inter, Mukta, "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2 + 2);
  };
  draw();
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  textureCache.set(key, texture);
  // Only re-render once Mukta loads for signs with non-ASCII / Devanagari text
  if (/[^\x00-\x7F]/.test(text)) {
    const p = getMuktaFontReady();
    if (p) {
      p.then(() => {
        draw();
        texture.needsUpdate = true;
      });
    }
  }
  return texture;
}

export function createPBRTextures() {
  if (textureCache.has('__pbr_bundle')) {
    return textureCache.get('__pbr_bundle');
  }

  // Asphalt road albedo + bump/roughness
  const asphaltMap = createCanvasTexture(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#252830';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) {
        const v = 28 + ((i * 37) % 24);
        g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
        g.fillRect((i * 73) % w, (i * 139) % h, 2, 2);
      }
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, 0, 6, h);
      g.fillRect(w - 6, 0, 6, h);
    },
    'pbr-asphalt'
  );
  asphaltMap.wrapS = asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(1, 24);

  const asphaltRoughness = createCanvasTexture(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#d8d8d8';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1200; i++) {
        const v = 180 + ((i * 29) % 60);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect((i * 53) % w, (i * 97) % h, 2, 2);
      }
    },
    'pbr-asphalt-rough'
  );
  asphaltRoughness.wrapS = asphaltRoughness.wrapT = THREE.RepeatWrapping;
  asphaltRoughness.repeat.set(1, 24);

  // Grass terrain albedo
  const grassMap = createCanvasTexture(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#436d34';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        const gVal = 92 + ((i * 41) % 36);
        g.fillStyle = `rgb(${Math.round(gVal * 0.62)},${gVal},${Math.round(gVal * 0.45)})`;
        g.fillRect((i * 89) % w, (i * 113) % h, 3, 3);
      }
    },
    'pbr-grass'
  );
  grassMap.wrapS = grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(48, 48);

  // Ballast crushed stone texture
  const ballastMap = createCanvasTexture(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#5c5852';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const v = 64 + ((i * 19) % 58);
        g.fillStyle = `rgb(${v + 4},${v},${v - 4})`;
        g.fillRect((i * 47) % w, (i * 83) % h, 3, 2);
      }
    },
    'pbr-ballast'
  );
  ballastMap.wrapS = ballastMap.wrapT = THREE.RepeatWrapping;
  ballastMap.repeat.set(1, 40);

  // Building facade plaster/concrete bump
  const facadeBump = createCanvasTexture(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#6c6c6c';
      g.lineWidth = 1;
      for (let y = 0; y < h; y += 16) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      for (let i = 0; i < 500; i++) {
        const v = 115 + ((i * 17) % 30);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect((i * 37) % w, (i * 61) % h, 2, 2);
      }
    },
    'pbr-facade-bump'
  );
  facadeBump.wrapS = facadeBump.wrapT = THREE.RepeatWrapping;
  facadeBump.repeat.set(3, 4);

  const bundle = {
    asphaltMap,
    asphaltRoughness,
    grassMap,
    ballastMap,
    facadeBump,
  };
  textureCache.set('__pbr_bundle', bundle);
  return bundle;
}
