import React from 'react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';
import { ConfirmModal } from '@/ui/components/ConfirmModal';

export function HospitalModal() {
  const { gameManager, state } = useGame();
  const modalName = state.activeModal?.name;

  if (modalName === 'hospital') {
    const P = state.player;
    return (
      <ContextModal
        title="Government Hospital"
        subtitle={`Cash ₹${P.money.toLocaleString('en-IN')} · Health ${P.hp}%`}
        onClose={() => gameManager.closeModal()}
        width="sm"
      >
        <p className="btc-dim" style={{ marginTop: 0 }}>
          Receptionist: “Namaste, how can we help?”
        </p>
        <div className="btc-kv-list">
          <div className="btc-kv-row">
            <div>
              <strong>Full Check-up & Treatment</strong>
              <div className="btc-dim" style={{ fontSize: 12 }}>Restores 100% Health & Stamina · ₹150</div>
            </div>
            <button
              type="button"
              className="btc-pill-btn btc-pill-btn--ok"
              onClick={() => gameManager.hospitalTreat()}
            >
              Treat
            </button>
          </div>
          <div className="btc-kv-row">
            <div>
              <strong>First-Aid Kit</strong>
              <div className="btc-dim" style={{ fontSize: 12 }}>
                Portable heal item · ₹80 (Owned: {P.inv.firstaid || 0})
              </div>
            </div>
            <button
              type="button"
              className="btc-pill-btn"
              onClick={() => gameManager.buyShopItem('firstaid')}
            >
              Buy
            </button>
          </div>
        </div>
      </ContextModal>
    );
  }

  if (modalName === 'cinema') {
    const P = state.player;
    return (
      <ContextModal
        title="City Cinema Box Office"
        subtitle={`Now Playing: Arjun, Pehla Kadam`}
        onClose={() => gameManager.closeModal()}
        width="sm"
      >
        <div className="btc-kv-list">
          <div className="btc-kv-row">
            <div>
              <strong>Movie Ticket</strong>
              <div className="btc-dim" style={{ fontSize: 12 }}>
                ₹150 {P.flags.ticket ? '· Ticket in pocket' : ''}
              </div>
            </div>
            <button
              type="button"
              className="btc-pill-btn btc-pill-btn--ok"
              onClick={() => gameManager.buyCinemaTicket()}
            >
              Buy Ticket
            </button>
          </div>
        </div>
      </ContextModal>
    );
  }

  if (modalName === 'confirmSleep') {
    return (
      <ConfirmModal
        title="Sleep & Save"
        message="Rest until 07:00, restore Health & Stamina, and save your progress?"
        confirmLabel="Sleep until 07:00"
        onConfirm={() => {
          gameManager.closeModal();
          gameManager.sleepAndSave();
        }}
        onCancel={() => gameManager.closeModal()}
      />
    );
  }

  return null;
}
