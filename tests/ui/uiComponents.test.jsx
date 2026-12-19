import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { VehicleDashboard } from '@/ui/vehicle-dashboard/VehicleDashboard';
import { GameButton } from '@/ui/components/GameButton';
import { GameContext } from '@/context/GameContext';
import { OrientationLockOverlay } from '@/ui/components/OrientationLockOverlay';
import { TouchControls } from '@/ui/interactions/TouchControls';
import { detectMobileOrientationState } from '@/utils/mobileOrientation';
import { GameManager } from '@/game/core/GameManager';

describe('UI Components', () => {
  it('renders car dashboard without aircraft telemetry', () => {
    const html = renderToString(
      <VehicleDashboard
        telemetry={{
          kind: 'car',
          name: 'Sport Coupe',
          speedKmh: 72,
          fuel: 84,
          engineOn: true,
          gear: '3',
          condition: 96,
          headlights: 'AUTO',
        }}
      />
    );
    expect(html).toContain('SPORT COUPE');
    expect(html).toContain('72');
    expect(html).toContain('FUEL');
    expect(html).toContain('LIGHTS');
    expect(html).not.toContain('ALT M');
  });

  it('renders aircraft dashboard without car headlights', () => {
    const html = renderToString(
      <VehicleDashboard
        telemetry={{
          kind: 'plane',
          name: 'Light aircraft',
          speedKmh: 165,
          altitude: 120,
          throttle: 80,
          fuel: 90,
          gearDown: false,
          condition: 100,
          engineOn: true,
          advisory: '',
        }}
      />
    );
    expect(html).toContain('LIGHT AIRCRAFT');
    expect(html).toContain('ALT M');
    expect(html).toContain('GEAR');
    expect(html).not.toContain('LIGHTS');
  });

  it('renders boat dashboard cleanly', () => {
    const html = renderToString(
      <VehicleDashboard
        telemetry={{
          kind: 'boat',
          name: 'Speedboat',
          speedKmh: 45,
          engineOn: true,
          fuel: 77,
        }}
      />
    ).replace(/<!-- -->/g, '');
    expect(html).toContain('SPEEDBOAT');
    expect(html).toContain('45');
    expect(html).toContain('77%');
    expect(html).not.toContain('ALT M');
  });

  it('renders GameButton with disabled attribute when disabled', () => {
    const html = renderToString(<GameButton disabled>Continue</GameButton>);
    expect(html).toContain('disabled');
    expect(html).toContain('Continue');
  });

  it('detects mobile portrait vs landscape while leaving desktop windows unlocked', () => {
    const mobilePortrait = detectMobileOrientationState({
      innerWidth: 390,
      innerHeight: 844,
      navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', maxTouchPoints: 5 },
      matchMedia: (q) => ({ matches: q === '(pointer: coarse)' }),
    });
    expect(mobilePortrait).toEqual({ isMobile: true, isPortrait: true, shouldBlockPortrait: true });

    const mobileLandscape = detectMobileOrientationState({
      innerWidth: 844,
      innerHeight: 390,
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; Mobile)', maxTouchPoints: 5 },
      matchMedia: (q) => ({ matches: q === '(pointer: coarse)' }),
    });
    expect(mobileLandscape).toEqual({ isMobile: true, isPortrait: false, shouldBlockPortrait: false });

    const desktopNarrow = detectMobileOrientationState({
      innerWidth: 500,
      innerHeight: 800,
      navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 },
      matchMedia: () => ({ matches: false }),
    });
    expect(desktopNarrow).toEqual({ isMobile: false, isPortrait: true, shouldBlockPortrait: false });
  });

  it('renders portrait rotate warning overlay on vertical mobile screens and supports GameManager orientation lock', () => {
    const gm = new GameManager();
    gm.keys.KeyW = 1;
    gm.joy.x = 0.8;
    gm.setOrientationLocked(true);
    expect(gm.orientationLocked).toBe(true);
    expect(gm.keys.KeyW).toBeUndefined();
    expect(gm.joy.x).toBe(0);

    const origInnerW = window.innerWidth;
    const origInnerH = window.innerHeight;
    const origMatch = window.matchMedia;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
    window.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });

    const portraitHtml = renderToString(
      <GameContext.Provider value={{ gameManager: gm, state: gm.getSnapshot() }}>
        <OrientationLockOverlay />
      </GameContext.Provider>
    );
    expect(portraitHtml).toContain('Please rotate your phone to Landscape Mode.');

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 844 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 390 });
    const landscapeHtml = renderToString(
      <GameContext.Provider value={{ gameManager: gm, state: gm.getSnapshot() }}>
        <OrientationLockOverlay />
      </GameContext.Provider>
    );
    expect(landscapeHtml).toBe('');

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: origInnerW });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: origInnerH });
    window.matchMedia = origMatch;
  });

  it('renders mobile landscape driving & walking touch controls and hides them during orientation lock', () => {
    const gm = new GameManager();
    const baseState = {
      ...gm.getSnapshot(),
      started: true,
      paused: false,
      orientationLocked: false,
      cinematic: false,
      activeModal: null,
    };

    const carHtml = renderToString(
      <GameContext.Provider
        value={{
          gameManager: gm,
          state: { ...baseState, vehicleTelemetry: { kind: 'car' }, interactionPrompt: '[E] Pay Karnal Toll ₹40' },
        }}
      >
        <TouchControls />
      </GameContext.Provider>
    );
    expect(carHtml).toContain('STEER');
    expect(carHtml).toContain('Gas');
    expect(carHtml).toContain('Brake');
    expect(carHtml).toContain('H-Brake');
    expect(carHtml).toContain('Lights');
    expect(carHtml).toContain('Toll');
    expect(carHtml).toContain('Exit');

    const footHtml = renderToString(
      <GameContext.Provider value={{ gameManager: gm, state: { ...baseState, vehicleTelemetry: null } }}>
        <TouchControls />
      </GameContext.Provider>
    );
    expect(footHtml).toContain('MOVE');
    expect(footHtml).toContain('Jump');
    expect(footHtml).toContain('Sprint');

    const lockedHtml = renderToString(
      <GameContext.Provider value={{ gameManager: gm, state: { ...baseState, orientationLocked: true } }}>
        <TouchControls />
      </GameContext.Provider>
    );
    expect(lockedHtml).toBe('');
  });
});
