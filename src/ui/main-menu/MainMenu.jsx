import React, { useState } from 'react';
import {
  Play,
  RotateCcw,
  FolderOpen,
  Settings,
  Gamepad2,
  Info,
  Power,
  Award,
} from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { GameButton } from '@/ui/components/GameButton';
import { ConfirmModal } from '@/ui/components/ConfirmModal';

export function MainMenu() {
  const { gameManager, state } = useGame();
  const [confirmNew, setConfirmNew] = useState(false);

  if (state.started || state.showIntroCard || state.cinematic) return null;

  if (state.activeModal?.name === 'exitScreen') {
    return (
      <div className="btc-menu-screen btc-menu-screen--center">
        <div className="btc-exit-card">
          <div className="btc-brand-kicker">SESSION ENDED</div>
          <h1 className="btc-exit-title">See you soon, Arjun.</h1>
          <p className="btc-exit-sub">Your latest progress is safely stored. You may close this browser tab.</p>
          <GameButton variant="primary" onClick={() => gameManager.closeModal()}>
            Return to Main Menu
          </GameButton>
        </div>
      </div>
    );
  }

  const handleNewGameClick = () => {
    if (state.hasSave) {
      setConfirmNew(true);
    } else {
      gameManager.startNewGameStory();
    }
  };

  const handleExit = () => {
    try {
      window.close();
    } catch {
      // Browser tab close may be restricted
    }
    gameManager.openModal('exitScreen');
  };

  return (
    <div className="btc-menu-screen">
      <div className="btc-menu-vignette" />
      <div className="btc-menu-rail">
        <div className="btc-logo-lockup">
          <svg className="btc-logo-emblem" viewBox="0 0 48 48" aria-hidden="true">
            <rect x="2" y="2" width="44" height="44" rx="8" fill="rgba(229,169,60,0.08)" stroke="rgba(229,169,60,0.45)" strokeWidth="1.5" />
            <path d="M11 36V20l6-3v19h-6zm9 0V12l8-4v28h-8zm10 0V16l7 3v17h-7z" fill="#e5a93c" />
            <path d="M8 38h32" stroke="#f2efe8" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div>
            <div className="btc-brand-kicker">PANIPAT · OPEN WORLD</div>
            <h1 className="btc-title">
              BEYOND
              <br />
              THE CITY
            </h1>
          </div>
        </div>

        <p className="btc-tagline">YOUR WORLD. YOUR CHOICES. YOUR STORY.</p>

        <nav className="btc-menu-nav" aria-label="Main Menu">
          <GameButton
            variant="menu"
            icon={Play}
            disabled={!state.hasSave || !state.bootState?.coreReady}
            onClick={() => gameManager.continueLatestSave()}
          >
            Continue
          </GameButton>
          <GameButton
            variant="menu"
            icon={RotateCcw}
            disabled={!state.bootState?.coreReady}
            onClick={handleNewGameClick}
          >
            New Game
          </GameButton>
          <GameButton variant="menu" icon={FolderOpen} onClick={() => gameManager.openModal('loadSlots')}>
            Load Game
          </GameButton>
          <div className="btc-menu-divider" />
          <GameButton variant="menu" icon={Settings} onClick={() => gameManager.openModal('settings')}>
            Settings
          </GameButton>
          <GameButton variant="menu" icon={Gamepad2} onClick={() => gameManager.openModal('controls')}>
            Controls
          </GameButton>
          <GameButton variant="menu" icon={Info} onClick={() => gameManager.openModal('about')}>
            Story
          </GameButton>
          <GameButton variant="menu" icon={Award} onClick={() => gameManager.openModal('credits')}>
            Credits
          </GameButton>
          <div className="btc-menu-divider" />
          <GameButton variant="menu" icon={Power} onClick={handleExit}>
            Exit Game
          </GameButton>
        </nav>

        <div className="btc-menu-footer">
          <span>BUILD 2.0 · R3F ENGINE</span>
          <span>ARJUN · CHAPTER I</span>
        </div>
      </div>

      {confirmNew && (
        <ConfirmModal
          title="Start New Game?"
          message="Starting a new story will overwrite your current autosave slot. Manual save slots (1–3) are preserved."
          confirmLabel="Start New Story"
          danger
          onConfirm={() => {
            setConfirmNew(false);
            gameManager.startNewGameStory();
          }}
          onCancel={() => setConfirmNew(false)}
        />
      )}
    </div>
  );
}
