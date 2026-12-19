import React, { useRef, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { CityScene } from './CityScene';
import { InteriorScene } from './InteriorScene';
import { Player } from '@/game/player/Player';
import { useGame } from '@/hooks/useGame';

const MemoizedCanvas = React.memo(function MemoizedCanvas({ gameManager, initialAntialias, initialShadows, initialFar, maxDpr }) {
  const glConfig = useMemo(
    () => ({
      antialias: initialAntialias,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.05,
    }),
    [initialAntialias]
  );

  return (
    <Canvas
      shadows={initialShadows}
      dpr={[0.65, maxDpr]}
      camera={{ fov: 60, near: 0.25, far: initialFar, position: [95, 40, 95] }}
      gl={glConfig}
    >
      <CityScene gameManager={gameManager} />
      <Player gameManager={gameManager} />
      <InteriorScene gameManager={gameManager} />
    </Canvas>
  );
});

export function MainScene() {
  const { gameManager } = useGame();
  const lastTouchRef = useRef(null);
  const cameraTouchIdRef = useRef(null);

  const handleCanvasClick = (e) => {
    if (
      gameManager.started &&
      !gameManager.paused &&
      !gameManager.cinematic &&
      !gameManager.activeModal &&
      !gameManager.dialogue &&
      !gameManager.phoneOpen &&
      !window.matchMedia('(pointer:coarse)').matches
    ) {
      e.currentTarget.requestPointerLock?.();
    }
  };

  const handleTouchStart = (e) => {
    if (e.target !== e.currentTarget && e.target?.tagName !== 'CANVAS') return;
    const t = e.changedTouches?.[0];
    if (!t) return;
    cameraTouchIdRef.current = t.identifier;
    lastTouchRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchMove = (e) => {
    if (cameraTouchIdRef.current === null || !lastTouchRef.current) return;
    const touches = Array.from(e.touches || []);
    const t = touches.find((item) => item.identifier === cameraTouchIdRef.current);
    if (t) {
      gameManager.cameraSystem.rotateFromTouch(
        t.clientX - lastTouchRef.current.x,
        t.clientY - lastTouchRef.current.y
      );
      lastTouchRef.current = { x: t.clientX, y: t.clientY };
    }
  };

  const handleTouchEnd = (e) => {
    const ended = Array.from(e.changedTouches || []).some(
      (item) => item.identifier === cameraTouchIdRef.current
    );
    if (ended) {
      cameraTouchIdRef.current = null;
      lastTouchRef.current = null;
    }
  };

  const prof = gameManager.effectiveProfile;

  return (
    <div
      className="canvas-shell"
      onClick={handleCanvasClick}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <MemoizedCanvas
        gameManager={gameManager}
        initialAntialias={!!prof.antialias}
        initialShadows={!!prof.shadows}
        initialFar={prof.cameraFar || 360}
        maxDpr={prof.pr || 1.25}
      />
    </div>
  );
}
