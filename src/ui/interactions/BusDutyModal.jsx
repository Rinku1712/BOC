import React, { useEffect, useState } from 'react';
import { Bus, Users, MapPin, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';
import { BUS_DUTY_CAPACITY, BUS_DUTY_ROUTES } from '@/game/missions/BusDutySystem';

export function BusDutyModal() {
  const { gameManager, state } = useGame();
  const modal = state.activeModal;
  const recommendedId = modal?.payload?.route?.id || BUS_DUTY_ROUTES[0].id;
  const [selectedRouteId, setSelectedRouteId] = useState(recommendedId);

  useEffect(() => {
    if (modal?.name === 'busDutyOffer') {
      setSelectedRouteId(modal.payload?.route?.id || BUS_DUTY_ROUTES[0].id);
    }
  }, [modal]);

  if (modal?.name === 'busDutyOffer') {
    const route = BUS_DUTY_ROUTES.find((r) => r.id === selectedRouteId) || modal.payload?.route || BUS_DUTY_ROUTES[0];
    return (
      <ContextModal
        title="Haryana Roadways · Bus Duty"
        subtitle="Optional Passenger Transport Shift"
        onClose={() => gameManager.declinePaidBusDuty()}
        width="sm"
      >
        <div className="btc-duty-modal">
          <div className="btc-duty-hero">
            <Bus size={24} className="btc-duty-hero-icon" />
            <div>
              <div className="btc-duty-q">Would you like to start a Paid Bus Duty?</div>
              {route && <div className="btc-duty-sub">{route.name}</div>}
            </div>
          </div>

          <div className="btc-option-chips">
            {BUS_DUTY_ROUTES.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`btc-choice-chip ${route.id === r.id ? 'is-active' : ''}`}
                onClick={() => setSelectedRouteId(r.id)}
              >
                {r.name.replace(' → E-Depot', '')}
              </button>
            ))}
          </div>

          {route && (
            <div className="btc-duty-meta">
              <div className="btc-duty-stat">
                <span>Stops</span>
                <strong>{route.stops.length} stops</strong>
              </div>
              <div className="btc-duty-stat">
                <span>Capacity</span>
                <strong>{BUS_DUTY_CAPACITY} seats</strong>
              </div>
              <div className="btc-duty-stat">
                <span>Drop-off</span>
                <strong>Panipat e-Bus Depot</strong>
              </div>
            </div>
          )}

          <div className="btc-duty-actions">
            <button
              type="button"
              className="btc-pill-btn btc-pill-btn--ok"
              onClick={() => gameManager.startPaidBusDuty(route)}
            >
              <Bus size={15} /> Start Paid Bus Duty
            </button>
            <button
              type="button"
              className="btc-pill-btn"
              onClick={() => gameManager.declinePaidBusDuty()}
            >
              Free Drive
            </button>
          </div>
        </div>
      </ContextModal>
    );
  }

  if (modal?.name === 'busDutySummary') {
    const s = modal.payload || {};
    return (
      <ContextModal
        title="Bus Duty Completed"
        subtitle={s.routeName || 'Haryana Roadways Service'}
        onClose={() => gameManager.closeModal()}
        width="sm"
      >
        <div className="btc-duty-modal">
          <div className="btc-duty-receipt">
            <div className="btc-duty-row">
              <span><Users size={14} /> Passengers Transported</span>
              <strong>{s.passengersTransported ?? 0}</strong>
            </div>
            <div className="btc-duty-row">
              <span><MapPin size={14} /> Stops Completed</span>
              <strong>{s.stopsCompleted ?? 0}</strong>
            </div>
            <div className="btc-duty-row">
              <span><Bus size={14} /> Distance Travelled</span>
              <strong>{s.distanceKm ?? 0} km</strong>
            </div>
            <div className="btc-duty-row">
              <span><ShieldCheck size={14} /> Safe Driving Score ({s.safetyScore ?? 100}%)</span>
              <strong>+₹{s.safetyBonus ?? 0}</strong>
            </div>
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
