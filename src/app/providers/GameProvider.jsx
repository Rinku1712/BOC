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
  const [loadingState, setLoadingState] = useState({
    loading: true,
    progress: 8,
    stage: 'Initializing Engine…',
    error: null,
  });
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

    const unsubLoad = gameEvents.on('loadingScreen', (payload) => {
      if (typeof payload === 'boolean') {
        setLoadingState((prev) => ({ ...prev, loading: payload }));
      } else if (payload && typeof payload === 'object') {
        setLoadingState((prev) => ({ ...prev, ...payload }));
      }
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
      gameManager.dispose?.();
    };
  }, [gameManager]);

  const value = useMemo(
    () => ({
      gameManager,
      state,
      toastMsg,
      toastVisible,
      loadingVisible: !!loadingState.loading,
      loadingState,
      cinematicState,
    }),
    [gameManager, state, toastMsg, toastVisible, loadingState, cinematicState]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
