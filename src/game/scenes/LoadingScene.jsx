import React, { useEffect, useState } from 'react';
import { LOADING_TIPS } from '@/constants/gameConstants';

export function LoadingScene({ visible, progress = 0, stage = 'Loading…', error = null, onRetryLow }) {
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setTipIndex(Math.floor(Math.random() * LOADING_TIPS.length));
    const tipTimer = setInterval(() => {
      setTipIndex((i) => (i + 1) % LOADING_TIPS.length);
    }, 2200);
    return () => clearInterval(tipTimer);
  }, [visible]);

  if (!visible) return null;

  const pct = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div className="btc-loading-screen">
      <div className="btc-loading-content">
        <div className="btc-brand-kicker">PANIPAT · CHAPTER I</div>
        <h2 className="btc-loading-title">BEYOND THE CITY</h2>
        {error ? (
          <div className="btc-loading-error">
            <p className="btc-loading-tip" style={{ color: '#fca5a5', marginBottom: 14 }}>
              Startup error: {error}
            </p>
            {onRetryLow && (
              <button type="button" className="btc-pill-btn btc-pill-btn--ok" onClick={onRetryLow}>
                Retry in LOW-END LAPTOP MODE
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="btc-loading-bar">
              <div className="btc-loading-fill" style={{ width: `${pct}%`, transition: 'width 0.16s ease' }} />
            </div>
            <div className="btc-loading-stage btc-mono">
              <span>{stage}</span>
              <span>{pct}%</span>
            </div>
            <p className="btc-loading-tip">{LOADING_TIPS[tipIndex]}</p>
          </>
        )}
      </div>
    </div>
  );
}
