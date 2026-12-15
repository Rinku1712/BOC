import React from 'react';
import { useGame } from '@/hooks/useGame';
import { GameButton } from '@/ui/components/GameButton';

export function IntroCinematic() {
  const { gameManager, state, cinematicState } = useGame();

  if (state.showIntroCard) {
    return (
      <div className="btc-intro-overlay">
        <div className="btc-intro-card">
          <div className="btc-brand-kicker">PROLOGUE · PANIPAT BUS STAND</div>
          <p className="btc-intro-prose">
            Arjun steps off the late bus with a duffel bag, a black jacket, and ₹500 in his pocket.
          </p>
          <p className="btc-intro-prose btc-intro-prose--dim">
            The city doesn’t know his name yet.
          </p>
          <GameButton variant="primary" onClick={() => gameManager.beginIntroCinematic()}>
            Step Out
          </GameButton>
        </div>
      </div>
    );
  }

  if (cinematicState.active) {
    return (
      <div className="btc-cine-overlay">
        <div className={`btc-cine-fade ${cinematicState.fadeIn ? 'is-clear' : ''}`} />
        <div className="btc-letterbox btc-letterbox--top" />
        <div className="btc-letterbox btc-letterbox--bottom" />
        {cinematicState.caption && (
          <div className="btc-cine-caption">{cinematicState.caption}</div>
        )}
        <div className={`btc-cine-title ${cinematicState.showTitle ? 'is-visible' : ''}`}>
          BEYOND
          <br />
          THE CITY
        </div>
        <button
          type="button"
          className="btc-cine-skip"
          onClick={() => gameManager.endIntroCinematic()}
        >
          Skip Intro
        </button>
      </div>
    );
  }

  return null;
}
