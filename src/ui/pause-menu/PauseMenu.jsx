import React, { useState } from 'react';
import {
  Play,
  RotateCcw,
  Save,
  FolderOpen,
  Map as MapIcon,
  User,
  Briefcase,
  Settings,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { GameButton } from '@/ui/components/GameButton';
import { ConfirmModal } from '@/ui/components/ConfirmModal';

export function PauseMenu() {
  const { gameManager, state } = useGame();
  const [confirmAction, setConfirmAction] = useState(null); // null | 'restartGame' | 'mainMenu'

  if (!state.started || !state.paused || state.activeModal) return null;

  return (
    <div className="btc-pause-screen">
      <div className="btc-pause-rail">
        <div className="btc-brand-kicker">SIMULATION PAUSED · {state.locationName.toUpperCase()}</div>
        <h2 className="btc-pause-title">PAUSED</h2>

        <nav className="btc-menu-nav" aria-label="Pause Menu">
          <GameButton variant="menu" icon={Play} onClick={() => gameManager.setPause(false)}>
            Resume
          </GameButton>
          <GameButton variant="menu" icon={RefreshCw} onClick={() => gameManager.restartCurrentMission()}>
            Restart Current Mission
          </GameButton>
          <GameButton variant="menu" icon={RotateCcw} onClick={() => setConfirmAction('restartGame')}>
            Restart Game
          </GameButton>

          <div className="btc-menu-divider" />

          <GameButton variant="menu" icon={Save} onClick={() => gameManager.openModal('saveSlots')}>
            Save Game
          </GameButton>
          <GameButton variant="menu" icon={FolderOpen} onClick={() => gameManager.openModal('loadSlots')}>
            Load Game
          </GameButton>

          <div className="btc-menu-divider" />

          <GameButton
            variant="menu"
            icon={MapIcon}
            onClick={() => {
              gameManager.setPause(false);
              gameManager.toggleMap(true);
            }}
          >
            Map
          </GameButton>
          <GameButton variant="menu" icon={User} onClick={() => gameManager.openModal('character')}>
            Character
          </GameButton>
          <GameButton variant="menu" icon={Briefcase} onClick={() => gameManager.openModal('inventory')}>
            Inventory
          </GameButton>
          <GameButton variant="menu" icon={Settings} onClick={() => gameManager.openModal('settings')}>
            Settings
          </GameButton>

          <div className="btc-menu-divider" />

          <GameButton variant="menu" icon={LogOut} onClick={() => setConfirmAction('mainMenu')}>
            Main Menu
          </GameButton>
        </nav>
      </div>

      {confirmAction === 'restartGame' && (
        <ConfirmModal
          title="Restart Game?"
          message="Unsaved progress in the current session will be lost and Arjun will start over from the beginning."
          confirmLabel="Restart Story"
          danger
          onConfirm={() => {
            setConfirmAction(null);
            gameManager.restartGame();
          }}
          onCancel={() => setConfirmAction(null)}
        />
      )}

      {confirmAction === 'mainMenu' && (
        <ConfirmModal
          title="Return to Main Menu?"
          message="Your latest autosave will be updated before exiting to the main menu."
          confirmLabel="Main Menu"
          onConfirm={() => {
            setConfirmAction(null);
            gameManager.returnToMainMenu();
          }}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}
