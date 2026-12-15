import React from 'react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';

export function SaveSlotsModal() {
  const { gameManager, state } = useGame();
  const modalName = state.activeModal?.name;

  if (modalName !== 'saveSlots' && modalName !== 'loadSlots') return null;

  const isSave = modalName === 'saveSlots';
  const slots = gameManager.getSaveSlots();
  const autoSave = !isSave ? gameManager.saveSystem.loadAutosave() : null;

  return (
    <ContextModal
      title={isSave ? 'Save Game' : 'Load Game'}
      subtitle={isSave ? 'Choose a manual slot to store your progress' : 'Select a save slot to resume'}
      onClose={() => gameManager.closeModal()}
      width="md"
    >
      <div className="btc-kv-list">
        {!isSave && autoSave && (
          <div className="btc-kv-row">
            <div>
              <strong>Autosave</strong>
              <div className="btc-dim" style={{ fontSize: 12 }}>
                {autoSave.ts ? new Date(autoSave.ts).toLocaleString() : 'Latest session'} ·{' '}
                {autoSave.loc || 'Panipat'} · ₹{autoSave.P?.money ?? 0}
              </div>
            </div>
            <button
              type="button"
              className="btc-pill-btn btc-pill-btn--ok"
              onClick={() => gameManager.continueLatestSave()}
            >
              Load
            </button>
          </div>
        )}

        {slots.map(({ slot, data }) => (
          <div key={slot} className="btc-kv-row">
            <div>
              <strong>Slot {slot}</strong>
              <div className="btc-dim" style={{ fontSize: 12 }}>
                {data
                  ? `${new Date(data.ts).toLocaleString()} · ${data.loc} · ₹${data.P.money}`
                  : 'Empty Slot'}
              </div>
            </div>
            <button
              type="button"
              disabled={!isSave && !data}
              className={`btc-pill-btn ${isSave || data ? 'btc-pill-btn--ok' : ''}`}
              onClick={() => {
                if (isSave) gameManager.saveToSlot(slot);
                else gameManager.loadSaveSlot(slot);
              }}
            >
              {isSave ? 'Save' : 'Load'}
            </button>
          </div>
        ))}
      </div>
    </ContextModal>
  );
}
