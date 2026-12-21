import React, { Suspense, lazy } from 'react';
import { useGame } from '@/hooks/useGame';
import { MainMenu } from '@/ui/main-menu/MainMenu';
import { IntroCinematic } from '@/ui/main-menu/IntroCinematic';
import { StoryAboutModal } from '@/ui/main-menu/StoryAboutModal';
import { GameHUD } from '@/ui/hud/GameHUD';
import { TutorialOverlay } from '@/ui/hud/TutorialOverlay';
import { PauseMenu } from '@/ui/pause-menu/PauseMenu';
import { SmartphoneUI } from '@/ui/smartphone/SmartphoneUI';
import { DialogueOverlay } from '@/ui/interactions/DialogueOverlay';
import { ShopModal } from '@/ui/interactions/ShopModal';
import { AtmModal } from '@/ui/interactions/AtmModal';
import { HospitalModal } from '@/ui/interactions/HospitalModal';
import { SaveSlotsModal } from '@/ui/interactions/SaveSlotsModal';
import { DealershipModal } from '@/ui/interactions/DealershipModal';
import { BusDutyModal } from '@/ui/interactions/BusDutyModal';
import { ContractMissionModal } from '@/ui/interactions/ContractMissionModal';
import { TouchControls } from '@/ui/interactions/TouchControls';
import { OrientationLockOverlay } from '@/ui/components/OrientationLockOverlay';
import { LoadingScene } from '@/game/scenes/LoadingScene';

const FullMapModal = lazy(() =>
  import('@/ui/map/FullMapModal').then((m) => ({ default: m.FullMapModal }))
);
const InventoryModal = lazy(() =>
  import('@/ui/inventory/InventoryModal').then((m) => ({ default: m.InventoryModal }))
);
const CharacterModal = lazy(() =>
  import('@/ui/character/CharacterModal').then((m) => ({ default: m.CharacterModal }))
);
const SettingsModal = lazy(() =>
  import('@/ui/settings/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);

export function UIOverlay() {
  const { gameManager, loadingState } = useGame();

  return (
    <div className="btc-ui-root">
      <MainMenu />
      <IntroCinematic />
      <GameHUD />
      <TutorialOverlay />
      <PauseMenu />
      <SmartphoneUI />
      <DialogueOverlay />
      <ShopModal />
      <AtmModal />
      <HospitalModal />
      <SaveSlotsModal />
      <DealershipModal />
      <BusDutyModal />
      <ContractMissionModal />
      <StoryAboutModal />
      <TouchControls />
      <OrientationLockOverlay />
      <LoadingScene
        visible={!!loadingState?.loading}
        progress={loadingState?.progress ?? 0}
        stage={loadingState?.stage ?? 'Loading…'}
        error={loadingState?.error ?? null}
        onRetryLow={() => gameManager.retryBootInLowMode()}
      />

      <Suspense fallback={null}>
        <FullMapModal />
        <InventoryModal />
        <CharacterModal />
        <SettingsModal />
      </Suspense>
    </div>
  );
}
