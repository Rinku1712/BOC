import React from 'react';
import { PackageCheck, Clock, MapPin, CheckCircle2, FileText, HeartPulse } from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';

export function ContractMissionModal() {
  const { gameManager, state } = useGame();
  const modal = state.activeModal;

  if (modal?.name === 'contractOffer') {
    const def = modal.payload;
    if (!def) return null;
    const isMedical = def.id === 'emergency_medical_supply';
    return (
      <ContextModal
        title={def.title}
        subtitle="Optional City Contract"
        onClose={() => gameManager.closeModal()}
        width="sm"
      >
        <div className="btc-duty-modal">
          <div className="btc-duty-hero">
            {isMedical ? (
              <HeartPulse size={24} color="#ef4444" />
            ) : (
              <FileText size={24} color="#f59e0b" />
            )}
            <div>
              <div className="btc-duty-q">{def.story}</div>
              <div className="btc-duty-sub">
                From {def.pickup.name} → {def.dropoff.name}
              </div>
            </div>
          </div>

          <div className="btc-duty-meta">
            <div className="btc-duty-stat">
              <span>Base Pay</span>
              <strong>₹{def.basePay}</strong>
            </div>
            <div className="btc-duty-stat">
              <span>Bonus</span>
              <strong>{def.bonusPay ? `+₹${def.bonusPay}` : 'Standard'}</strong>
            </div>
            <div className="btc-duty-stat">
              <span>Timer</span>
              <strong>{def.timeLimitSec ? `${def.timeLimitSec}s` : 'Untimed'}</strong>
            </div>
          </div>

          <div className="btc-duty-actions">
            <button
              type="button"
              className="btc-pill-btn btc-pill-btn--ok"
              onClick={() => gameManager.startContractMission(def.id, { fromPickupSpot: !!modal.payload?.atPickup })}
            >
              <PackageCheck size={15} /> Accept & Collect
            </button>
            <button
              type="button"
              className="btc-pill-btn"
              onClick={() => gameManager.closeModal()}
            >
              Later
            </button>
          </div>
        </div>
      </ContextModal>
    );
  }

  if (modal?.name === 'contractSummary') {
    const s = modal.payload || {};
    return (
      <ContextModal
        title="Delivery Completed"
        subtitle={s.title || 'City Contract'}
        onClose={() => gameManager.closeModal()}
        width="sm"
      >
        <div className="btc-duty-modal">
          <div className="btc-duty-receipt">
            <div className="btc-duty-row" style={{ gap: 14, alignItems: 'flex-start' }}>
              <span style={{ whiteSpace: 'nowrap' }}><MapPin size={14} /> Route</span>
              <strong style={{ textAlign: 'right' }}>{s.pickupName} → {s.dropoffName}</strong>
            </div>
            <div className="btc-duty-row">
              <span><Clock size={14} /> Time / Distance</span>
              <strong>{s.timeSec ?? 0}s · {s.distanceKm ?? 0} km</strong>
            </div>
            <div className="btc-duty-row">
              <span>Base Reward</span>
              <strong>+₹{s.basePay ?? 0}</strong>
            </div>
            {s.bonusPay > 0 && (
              <div className="btc-duty-row">
                <span>Express Time Bonus</span>
                <strong>+₹{s.bonusPay}</strong>
              </div>
            )}
            <div className="btc-duty-total">
              <span>Total Money Earned</span>
              <strong>+₹{(s.totalEarned ?? 0).toLocaleString('en-IN')}</strong>
            </div>
          </div>

          <div className="btc-duty-actions">
            <button
              type="button"
              className="btc-pill-btn btc-pill-btn--ok"
              onClick={() => gameManager.closeModal()}
            >
              <CheckCircle2 size={15} /> Collect & Continue
            </button>
          </div>
        </div>
      </ContextModal>
    );
  }

  return null;
}
