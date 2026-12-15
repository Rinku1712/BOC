import React, { useEffect, useState } from 'react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';
import { SHOWROOM_CATALOG } from '@/game/data/vehicles/showroomCatalog';

export function DealershipModal() {
  const { gameManager, state } = useGame();
  const payload = state.activeModal?.name === 'showroom' ? state.activeModal.payload : null;
  const showroom = payload ? SHOWROOM_CATALOG[payload.showroomId] : null;

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  useEffect(() => {
    if (payload) {
      setSelectedIdx(payload.vehicleIdx || 0);
      setSelectedColorIdx(0);
    }
  }, [payload?.showroomId, payload?.vehicleIdx]);

  if (!showroom) return null;

  const spec = showroom.vehicles[selectedIdx] || showroom.vehicles[0];
  const colorOpt = spec.colors[selectedColorIdx] || spec.colors[0];
  const ownedKey = `${showroom.id}:${spec.type}`;
  const P = state.player;
  const isOwned = (P.ownedVehicles || []).some((v) => v.key === ownedKey);
  const totalFunds = (P.money || 0) + (P.bank || 0);
  const canAfford = totalFunds >= spec.price;

  return (
    <ContextModal
      title={showroom.name}
      subtitle={`${showroom.tagline} · Funds ₹${totalFunds.toLocaleString('en-IN')} (Cash ₹${P.money.toLocaleString('en-IN')})`}
      onClose={() => gameManager.closeModal()}
      width="md"
    >
      <div className="btc-tabs" style={{ flexWrap: 'wrap' }}>
        {showroom.vehicles.map((v, idx) => {
          const own = (P.ownedVehicles || []).some((ov) => ov.key === `${showroom.id}:${v.type}`);
          return (
            <button
              key={v.type}
              type="button"
              className={`btc-tab ${selectedIdx === idx ? 'is-active' : ''}`}
              onClick={() => {
                setSelectedIdx(idx);
                setSelectedColorIdx(0);
              }}
            >
              {v.modelName} {own ? '✓' : ''}
            </button>
          );
        })}
      </div>

      <div className="btc-settings-pane" style={{ marginTop: 12 }}>
        <div className="btc-kv-row" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 10 }}>
          <div>
            <strong style={{ fontSize: 18, color: showroom.accent }}>{spec.modelName}</strong>
            <div className="btc-dim" style={{ fontSize: 12 }}>{spec.segment}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <strong style={{ fontSize: 18 }}>
              {isOwned ? 'OWNED' : `₹${spec.price.toLocaleString('en-IN')}`}
            </strong>
          </div>
        </div>

        <div className="btc-setting-row" style={{ gap: 10, marginTop: 10 }}>
          <div className="btc-kv-row" style={{ flex: 1 }}>
            <span className="btc-dim">Top Speed</span>
            <strong>{spec.topSpeedKmh} km/h</strong>
          </div>
          <div className="btc-kv-row" style={{ flex: 1 }}>
            <span className="btc-dim">0–100 km/h</span>
            <strong>{spec.accel}</strong>
          </div>
        </div>

        <div className="btc-setting-row" style={{ gap: 10 }}>
          <div className="btc-kv-row" style={{ flex: 1 }}>
            <span className="btc-dim">Fuel / Energy</span>
            <strong>{spec.fuelCap}</strong>
          </div>
          <div className="btc-kv-row" style={{ flex: 1 }}>
            <span className="btc-dim">Seating</span>
            <strong>{spec.seats} Seater</strong>
          </div>
        </div>

        <div className="btc-setting-block" style={{ marginTop: 10 }}>
          <label>Exterior Finish · {colorOpt.name}</label>
          <div className="btc-option-chips">
            {spec.colors.map((c, ci) => (
              <button
                key={c.name}
                type="button"
                className={`btc-choice-chip ${selectedColorIdx === ci ? 'is-active' : ''}`}
                onClick={() => setSelectedColorIdx(ci)}
              >
                <span
                  style={{
                    display: 'inline-block',
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    marginRight: 6,
                    background: `#${c.hex.toString(16).padStart(6, '0')}`,
                    border: '1px solid rgba(255,255,255,0.4)',
                  }}
                />
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
          <button
            type="button"
            className="btc-pill-btn"
            onClick={() => gameManager.closeModal()}
          >
            Continue Browsing
          </button>
          {isOwned ? (
            <button
              type="button"
              className="btc-pill-btn btc-pill-btn--ok"
              onClick={() => {
                gameManager.deliverOwnedVehicle(showroom.id, selectedIdx, colorOpt.hex);
                gameManager.closeModal();
              }}
            >
              Deliver Outside Now
            </button>
          ) : (
            <button
              type="button"
              className={`btc-pill-btn ${canAfford ? 'btc-pill-btn--ok' : ''}`}
              disabled={!canAfford}
              onClick={() => {
                if (gameManager.purchaseShowroomVehicle(showroom.id, selectedIdx, colorOpt.hex)) {
                  gameManager.closeModal();
                }
              }}
            >
              {canAfford ? `Buy & Deliver · ₹${spec.price.toLocaleString('en-IN')}` : `Need ₹${spec.price.toLocaleString('en-IN')}`}
            </button>
          )}
        </div>
      </div>
    </ContextModal>
  );
}
