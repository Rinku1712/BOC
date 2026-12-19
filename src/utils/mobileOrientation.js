export function isMobileDevice(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  const nav = win.navigator || {};
  const ua = nav.userAgent || '';
  const hasCoarse = !!win.matchMedia?.('(pointer: coarse)')?.matches;
  const noHover = !!win.matchMedia?.('(hover: none)')?.matches;
  const touchPts = Number(nav.maxTouchPoints || 0);
  const minSide = Math.min(Number(win.innerWidth || 0), Number(win.innerHeight || 0));
  const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);

  return hasCoarse || mobileUa || (noHover && touchPts > 0 && minSide > 0 && minSide <= 1024);
}

export function isPortraitViewport(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  const w = Number(win.innerWidth || 0);
  const h = Number(win.innerHeight || 0);
  if (w > 0 && h > 0) {
    return h > w;
  }
  const type = win.screen?.orientation?.type || '';
  if (type.startsWith('portrait')) return true;
  if (type.startsWith('landscape')) return false;
  return false;
}

export function detectMobileOrientationState(win = typeof window !== 'undefined' ? window : null) {
  const mobile = isMobileDevice(win);
  const portrait = isPortraitViewport(win);
  return {
    isMobile: mobile,
    isPortrait: portrait,
    shouldBlockPortrait: mobile && portrait,
  };
}

export async function requestLandscapeOrientation(allowFullscreenFallback = false) {
  if (typeof window === 'undefined') return { ok: false, reason: 'no-window' };
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;

  if (allowFullscreenFallback && docEl && !document.fullscreenElement && docEl.requestFullscreen) {
    try {
      await docEl.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      // Fullscreen may be declined or unsupported (e.g., iOS Safari)
    }
  }

  const orientation = window.screen?.orientation;
  if (orientation && typeof orientation.lock === 'function') {
    try {
      await orientation.lock('landscape');
      return { ok: true };
    } catch {
      try {
        await orientation.lock('landscape-primary');
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err?.message || 'lock-rejected' };
      }
    }
  }

  return { ok: false, reason: 'api-unsupported' };
}
