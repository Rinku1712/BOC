import React, { useEffect, useMemo, useState } from 'react';
import { GameContext } from '@/context/GameContext';
import { GameManager } from '@/game/core/GameManager';
import { gameEvents } from '@/game/core/EventSystem';
import { useKeyboardControls } from '@/hooks/useKeyboardControls';

export function GameProvider({ children }) {
  const gameManager = useMemo(() => new GameManager(), []);
  const [state, setState] = useState(() => gameManager.getSnapshot());
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [loadingVisible, setLoadingVisible] = useState(false);
  const [cinematicState, setCinematicState] = useState({
    active: false,
    caption: '',
    showTitle: false,
    fadeIn: false,
  });

  useKeyboardControls(gameManager);

  useEffect(() => {
    let toastTimer = null;

    const unsubState = gameEvents.on('stateUpdate', (snap) => {
      setState(snap);
    });

    const unsubToast = gameEvents.on('toast', (msg) => {
      setToastMsg(msg);
      setToastVisible(true);
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => setToastVisible(false), 2600);
    });

    const unsubLoad = gameEvents.on('loadingScreen', (vis) => {
      setLoadingVisible(!!vis);
    });

    const unsubCine = gameEvents.on('cinematicState', (patch) => {
      setCinematicState((prev) => {
        if (!patch.active) {
          return { active: false, caption: '', showTitle: false, fadeIn: false };
        }
        return { ...prev, ...patch };
      });
    });

    const handleVisibility = () => {
      const hidden = !!document.hidden;
      gameManager.tabHidden = hidden;
      if (hidden) {
        gameManager.keys = {};
        gameManager.joy.x = 0;
        gameManager.joy.y = 0;
        if (gameManager.audio?.ctx?.state === 'running') {
          gameManager.audio.ctx.suspend?.().catch(() => {});
        }
      } else if (gameManager.started && gameManager.audio?.ctx?.state === 'suspended') {
        gameManager.audio.ctx.resume?.().catch(() => {});
      }
    };

    const handleBlur = () => {
      gameManager.keys = {};
      gameManager.joy.x = 0;
      gameManager.joy.y = 0;
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);

    return () => {
      unsubState();
      unsubToast();
      unsubLoad();
      unsubCine();
      clearTimeout(toastTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
    };
  }, [gameManager]);

  const value = useMemo(
    () => ({
      gameManager,
      state,
      toastMsg,
      toastVisible,
      loadingVisible,
      cinematicState,
    }),
    [gameManager, state, toastMsg, toastVisible, loadingVisible, cinematicState]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
