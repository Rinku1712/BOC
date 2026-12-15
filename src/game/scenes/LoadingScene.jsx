import React, { useEffect, useState } from 'react';
import { LOADING_TIPS } from '@/constants/gameConstants';

export function LoadingScene({ visible }) {
  const [tipIndex, setTipIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!visible) {
      setProgress(0);
      return;
    }
    setTipIndex(Math.floor(Math.random() * LOADING_TIPS.length));
    const startTimer = setTimeout(() => setProgress(100), 40);
    const tipTimer = setInterval(() => {
      setTipIndex((i) => (i + 1) % LOADING_TIPS.length);
    }, 1800);
    return () => {
      clearTimeout(startTimer);
      clearInterval(tipTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="btc-loading-screen">
      <div className="btc-loading-content">
        <div className="btc-brand-kicker">PANIPAT · CHAPTER I</div>
        <h2 className="btc-loading-title">BEYOND THE CITY</h2>
        <div className="btc-loading-bar">
          <div className="btc-loading-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="btc-loading-tip">{LOADING_TIPS[tipIndex]}</p>
      </div>
    </div>
  );
}
