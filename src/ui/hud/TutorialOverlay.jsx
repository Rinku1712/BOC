import React from 'react';
import { useGame } from '@/hooks/useGame';
import { KeyCap } from '@/ui/components/KeyCap';

const TUTORIAL_STEPS = [
  { h: 'Movement', k: ['W', 'A', 'S', 'D'], t: 'Walk around Panipat with W A S D.', btn: false },
  { h: 'Camera', k: ['Mouse'], t: 'Click the game viewport, then move the mouse to look around.', btn: false },
  { h: 'Sprint & Jump', k: ['Shift', 'Space'], t: 'Hold Shift while moving, then tap Space.', btn: false },
  { h: 'Interact', k: ['E'], t: 'Walk up to Kabir (orange jacket near the fountain) and press E.', btn: false },
  { h: 'Vehicles', k: ['E'], t: 'Stand by a car and press E. W/S drive, A/D steer, Space brakes, X repaints, E exits.', btn: false },
  { h: 'Missions', k: ['Beam'], t: 'Golden beams mark landmarks across the city. Walk into any beam.', btn: false },
  { h: 'Minimap & Navigation', k: ['M'], t: 'The minimap (bottom left) shows landmarks in gold and orbs in blue. Press M for Full Map.', btn: true },
];

export function TutorialOverlay() {
  const { gameManager, state } = useGame();
  if (!state.started || state.cinematic || state.tutorialStep < 0) return null;

  const step = TUTORIAL_STEPS[state.tutorialStep];
  if (!step) return null;

  return (
    <div className="btc-tutorial-box">
      <div className="btc-tutorial-step">
        TUTORIAL {state.tutorialStep + 1} / {TUTORIAL_STEPS.length}
      </div>
      <h3 className="btc-tutorial-title">{step.h}</h3>
      <div className="btc-tutorial-keys">
        {step.k.map((k) => (
          <KeyCap key={k} label={k} />
        ))}
      </div>
      <p className="btc-tutorial-desc">{step.t}</p>
      <div className="btc-tutorial-actions">
        {step.btn && (
          <button type="button" className="btc-pill-btn btc-pill-btn--ok" onClick={() => gameManager.endTutorial()}>
            Finish
          </button>
        )}
        <button type="button" className="btc-pill-btn" onClick={() => gameManager.endTutorial()}>
          Skip Tutorial
        </button>
      </div>
    </div>
  );
}
