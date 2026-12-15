import React from 'react';
import { ContextModal } from './ContextModal';
import { GameButton } from './GameButton';

export function ConfirmModal({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, onConfirm, onCancel }) {
  return (
    <ContextModal title={title} onClose={onCancel} width="sm">
      <p className="btc-confirm-text">{message}</p>
      <div className="btc-confirm-actions">
        <GameButton variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </GameButton>
        <GameButton variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </GameButton>
      </div>
    </ContextModal>
  );
}
