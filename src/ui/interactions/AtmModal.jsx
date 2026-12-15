import React from 'react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';

const AMOUNTS = [100, 500, 1000];

export function AtmModal() {
  const { gameManager, state } = useGame();
  if (state.activeModal?.name !== 'atm') return null;

  const P = state.player;

  return (
    <ContextModal
      title="Panipat ATM & Banking"
      subtitle="CBI (City Bank of India) · PNB · PDFC Network"
      onClose={() => gameManager.closeModal()}
      width="sm"
    >
      <div className="btc-summary-strip">
        <div className="btc-summary-card">
          <div>
            <span>Cash in Hand</span>
            <strong>₹{P.money.toLocaleString('en-IN')}</strong>
          </div>
        </div>
        <div className="btc-summary-card">
          <div>
            <span>Bank Balance</span>
            <strong>₹{(P.bank || 0).toLocaleString('en-IN')}</strong>
          </div>
        </div>
      </div>

      <div className="btc-setting-block" style={{ marginTop: 14 }}>
        <label>Withdraw Cash</label>
        <div className="btc-option-chips">
          {AMOUNTS.map((amt) => (
            <button
              key={`w-${amt}`}
              type="button"
              className="btc-choice-chip"
              onClick={() => gameManager.bankWithdraw(amt)}
            >
              Withdraw ₹{amt}
            </button>
          ))}
        </div>
      </div>

      <div className="btc-setting-block" style={{ marginTop: 12 }}>
        <label>Deposit Cash</label>
        <div className="btc-option-chips">
          {AMOUNTS.map((amt) => (
            <button
              key={`d-${amt}`}
              type="button"
              className="btc-choice-chip"
              onClick={() => gameManager.bankDeposit(amt)}
            >
              Deposit ₹{amt}
            </button>
          ))}
        </div>
      </div>
    </ContextModal>
  );
}
