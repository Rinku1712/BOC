import React from 'react';
import { useGame } from '@/hooks/useGame';
import { GameButton } from '@/ui/components/GameButton';

export function DialogueOverlay() {
  const { gameManager, state } = useGame();
  if (!state.dialogue) return null;

  const { npc, index } = state.dialogue;
  const line = npc.l[index];
  const isLast = index === npc.l.length - 1;

  return (
    <div className="btc-dialogue-box" onClick={() => !npc.ch && gameManager.advanceDialogue()}>
      <div className="btc-dialogue-speaker">{npc.n}</div>
      <p className="btc-dialogue-text">{line}</p>
      {isLast && npc.ch ? (
        <div className="btc-dialogue-choices" onClick={(e) => e.stopPropagation()}>
          {npc.ch.map((label, idx) => (
            <GameButton
              key={label}
              variant={idx === 0 ? 'primary' : 'ghost'}
              onClick={() => gameManager.chooseDialogueOption(idx)}
            >
              {label}
            </GameButton>
          ))}
        </div>
      ) : (
        <div className="btc-dialogue-hint">Press E or click to continue</div>
      )}
    </div>
  );
}
