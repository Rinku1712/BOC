import React, { useEffect, useState } from 'react';
import { RotateCw, Smartphone } from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import {
  detectMobileOrientationState,
  requestLandscapeOrientation,
} from '@/utils/mobileOrientation';

export function OrientationLockOverlay() {
  const { gameManager } = useGame();
  const [orientState, setOrientState] = useState(() => detectMobileOrientationState());

  useEffect(() => {
    const syncOrientation = () => {
      const next = detectMobileOrientationState();
      setOrientState(next);
      gameManager?.setOrientationLocked?.(next.shouldBlockPortrait);
    };

    syncOrientation();
    if (detectMobileOrientationState().isMobile) {
      requestLandscapeOrientation(false);
    }

    const onFirstTouch = () => {
      if (detectMobileOrientationState().isMobile) {
        requestLandscapeOrientation(false);
      }
    };

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    window.screen?.orientation?.addEventListener?.('change', syncOrientation);
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });

    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      window.screen?.orientation?.removeEventListener?.('change', syncOrientation);
      window.removeEventListener('touchstart', onFirstTouch);
      gameManager?.setOrientationLocked?.(false);
    };
  }, [gameManager]);

  if (!orientState.shouldBlockPortrait) return null;

  return (
    <div
      className="btc-rotate-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Landscape orientation required"
    >
      <div className="btc-rotate-card">
        <div className="btc-rotate-icon-wrap" aria-hidden="true">
          <Smartphone size={44} className="btc-rotate-phone-svg" />
          <RotateCw size={22} className="btc-rotate-arrow-svg" />
        </div>
        <div className="btc-brand-kicker">LANDSCAPE MODE REQUIRED · 16:9</div>
        <h2>Please rotate your phone to Landscape Mode.</h2>
        <p>
          BEYOND THE CITY is optimized for horizontal mobile gameplay with widescreen HUD and dual-thumb controls.
        </p>
        <button
          type="button"
          className="btc-btn btc-btn--primary"
          onClick={() => requestLandscapeOrientation(true)}
        >
          Lock Landscape View
        </button>
      </div>
    </div>
  );
}
