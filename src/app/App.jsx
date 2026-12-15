import React from 'react';
import { GameProvider } from './providers/GameProvider';
import { MainScene } from '@/game/scenes/MainScene';
import { UIOverlay } from '@/ui/layout/UIOverlay';

export function App() {
  return (
    <GameProvider>
      <main className="btc-app">
        <MainScene />
        <UIOverlay />
      </main>
    </GameProvider>
  );
}

export default App;
