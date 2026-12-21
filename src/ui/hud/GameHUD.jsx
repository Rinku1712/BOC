import React from 'react';
import {
  CloudRain,
  Sun,
  MapPin,
  Clock,
  Navigation,
  Phone,
  Map as MapIcon,
  ShieldAlert,
  PhoneCall,
  PhoneOff,
  TrainFront,
  AlertTriangle,
} from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { Minimap } from './Minimap';
import { VehicleDashboard } from '@/ui/vehicle-dashboard/VehicleDashboard';
import { formatKeyCode } from '@/constants/keyBindings';

export function GameHUD() {
  const { gameManager, state, toastMsg, toastVisible } = useGame();

  if (!state.started || state.cinematic) return null;

  const P = state.player;
  const hudVis = state.settings.hudVisibility || 'full';
  const minimapMode = state.settings.minimapMode || 'standard';
  const hh = String(Math.floor(P.t / 60)).padStart(2, '0');
  const mm = String(Math.floor(P.t % 60)).padStart(2, '0');
  const unreadCount = P.msgs.filter((m) => !m.read).length;

  return (
    <div className="btc-hud-layer">
      {/* Top-center Toast */}
      <div className={`btc-toast ${toastVisible ? 'is-visible' : ''}`}>{toastMsg}</div>

      {/* Incoming Call Banner */}
      {state.ringing && (
        <div className="btc-incoming-call">
          <div className="btc-call-header">
            <PhoneCall size={16} className="btc-call-pulse" />
            <strong>{state.ringing.ev.who}</strong>
          </div>
          <p className="btc-call-body">
            {state.ringing.answered ? state.ringing.ev.line : 'Incoming call…'}
          </p>
          {!state.ringing.answered ? (
            <div className="btc-call-actions">
              <button
                type="button"
                className="btc-pill-btn btc-pill-btn--ok"
                onClick={() => gameManager.answerIncomingCall()}
              >
                <PhoneCall size={14} /> Answer
              </button>
              <button
                type="button"
                className="btc-pill-btn btc-pill-btn--bad"
                onClick={() => gameManager.missIncomingCall('declined')}
              >
                <PhoneOff size={14} /> Decline
              </button>
            </div>
          ) : (
            <div className="btc-call-options">
              {state.ringing.ev.opts.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  className="btc-pill-btn"
                  onClick={() => gameManager.chooseCallOption(idx)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {hudVis !== 'hidden' && !state.paused && (
        <>
          {/* Top-Left: Player Vitals & Wanted */}
          <div className="btc-hud-tl">
            <div className="btc-hud-name-row">
              <span className="btc-hud-name">ARJUN</span>
              <span className="btc-hud-rep">REP {P.rep}</span>
              {P.wanted > 0 && (
                <span className="btc-wanted-badge">
                  <ShieldAlert size={13} />
                  {'★'.repeat(P.wanted)}
                </span>
              )}
            </div>
            <div className="btc-stat-bars">
              <div className="btc-bar-track" title={`Health ${P.hp}%`}>
                <div className="btc-bar-fill btc-bar-fill--hp" style={{ width: `${P.hp}%` }} />
              </div>
              <div className="btc-bar-track" title={`Stamina ${P.st}%`}>
                <div className="btc-bar-fill btc-bar-fill--st" style={{ width: `${P.st}%` }} />
              </div>
            </div>

            {hudVis === 'full' && (
              <div className="btc-quick-actions">
                <button
                  type="button"
                  className="btc-hud-chip"
                  onClick={() => gameManager.togglePhone()}
                >
                  <Phone size={13} />
                  <span>Phone ({formatKeyCode(state.keyBindings.phone)})</span>
                  {unreadCount > 0 && <span className="btc-chip-badge">{unreadCount}</span>}
                </button>
                <button
                  type="button"
                  className="btc-hud-chip"
                  onClick={() => gameManager.toggleMap()}
                >
                  <MapIcon size={13} />
                  <span>Map ({formatKeyCode(state.keyBindings.map)})</span>
                </button>
              </div>
            )}
          </div>

          {/* Top-Right: Money, Location, Time, Weather, Waypoint */}
          <div className="btc-hud-tr">
            <div className="btc-hud-money">₹{P.money.toLocaleString('en-IN')}</div>
            <div className="btc-hud-meta">
              <span className="btc-meta-item">
                <MapPin size={12} /> {state.locationName}
              </span>
              <span className="btc-meta-sep">·</span>
              <span className="btc-meta-item btc-mono">
                <Clock size={12} /> {hh}:{mm}
              </span>
              <span className="btc-meta-sep">·</span>
              <span className="btc-meta-item">
                {P.rain ? <CloudRain size={12} /> : <Sun size={12} />} {P.rain ? 'Rain' : 'Clear'}
              </span>
            </div>
            {state.settings.showFps && state.performance && (
              <div className="btc-fps-badge btc-mono">
                <span>{state.performance.fps} FPS</span>
                <span>{state.performance.frameMs} ms</span>
                <span>{state.performance.drawCalls} calls</span>
                <span>
                  Chunks {state.performance.activeChunks}/{state.performance.totalChunks}
                </span>
                <span>{state.performance.activeObjects} objs</span>
                <span>{(state.effectiveProfileKey || 'low').toUpperCase()}</span>
                {state.performance.memoryMB ? <span>{state.performance.memoryMB} MB</span> : null}
              </div>
            )}
            {state.waypoint && (
              <div className="btc-hud-wp">
                <Navigation size={12} />
                <span>
                  {state.waypoint.label ? `${state.waypoint.label} · ` : 'Waypoint · '}
                  {state.waypoint.distance} m
                </span>
              </div>
            )}

            {/* Railway Station & Train ETA Info (contextual near station) */}
            {state.railwayTelemetry?.stationInfo && (
              <div className="btc-rail-panel">
                <div className="btc-rail-title">
                  <TrainFront size={12} />
                  <span>{state.railwayTelemetry.stationInfo.name}</span>
                  <span className="btc-rail-code">{state.railwayTelemetry.stationInfo.code}</span>
                </div>
                <div className="btc-rail-etas">
                  <span>
                    CW PF1:{' '}
                    <strong>
                      {state.railwayTelemetry.stationInfo.inner?.atPlatform
                        ? 'AT PLATFORM'
                        : `${state.railwayTelemetry.stationInfo.inner?.etaSec ?? '--'}s`}
                    </strong>
                  </span>
                  <span>
                    CCW PF3:{' '}
                    <strong>
                      {state.railwayTelemetry.stationInfo.outer?.atPlatform
                        ? 'AT PLATFORM'
                        : `${state.railwayTelemetry.stationInfo.outer?.etaSec ?? '--'}s`}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Railway Crossing & Track Approach Warnings */}
          {(state.railwayTelemetry?.approachingTrainWarning || state.railwayTelemetry?.crossingWarning) && (
            <div className="btc-crossing-alert">
              <AlertTriangle size={15} />
              <span>
                {state.railwayTelemetry?.approachingTrainWarning
                  ? state.railwayTelemetry.approachingTrainWarning.toUpperCase()
                  : `RAILWAY CROSSING CLOSED · ${state.railwayTelemetry.crossingWarning.toUpperCase()}`}
              </span>
            </div>
          )}

          {/* Bottom-Left: Minimap + Subtle Key Hints */}
          {minimapMode !== 'hidden' && (
            <div className="btc-hud-bl">
              <Minimap state={state} mode={minimapMode} />
              {hudVis === 'full' && (
                <div className="btc-hud-loc-tag">
                  <span>{state.locationName}</span>
                </div>
              )}
            </div>
          )}

          {/* Bottom-Right: Active Bus Duty & Mission */}
          {hudVis === 'full' && (
            <div className="btc-hud-br">
              {state.busDuty?.active && (
                <div className="btc-bus-duty-box">
                  <div className="btc-bus-duty-head">
                    <span className="btc-mission-kicker" style={{ color: '#4ade80' }}>
                      HARYANA ROADWAYS DUTY
                    </span>
                    <button
                      type="button"
                      className="btc-bus-end-btn"
                      onClick={() => gameManager.cancelPaidBusDuty()}
                    >
                      End
                    </button>
                  </div>
                  <div className="btc-mission-head">
                    <span className="btc-mission-title">{state.busDuty.nextStop?.name}</span>
                    <span className="btc-mission-metric" style={{ color: '#4ade80' }}>
                      {state.busDuty.nextStop?.distance ?? 0}m
                    </span>
                  </div>
                  <div className="btc-mission-desc">
                    Boarded: <strong>{state.busDuty.passengers}/{state.busDuty.capacity}</strong> · Stop{' '}
                    {state.busDuty.currentStopIdx + 1}/{state.busDuty.totalStops} · Safe {state.busDuty.safetyScore}%
                  </div>
                  <div className="btc-bus-duty-hint">
                    {state.busDuty.phase === 'boarding'
                      ? 'Boarding waiting passengers…'
                      : state.busDuty.phase === 'dropoff'
                        ? 'Completing E-Depot drop-off…'
                        : state.busDuty.isNearStop
                          ? 'Stop bus inside green ring!'
                          : state.busDuty.abandonedSeconds
                            ? `Return to bus (${state.busDuty.abandonedSeconds}s)`
                            : 'Drive safely to next pickup stop'}
                  </div>
                </div>
              )}

              {state.contractMission?.active && (
                <div className="btc-bus-duty-box" style={{ borderColor: 'rgba(245, 158, 11, 0.35)' }}>
                  <div className="btc-bus-duty-head">
                    <span className="btc-mission-kicker" style={{ color: '#fbbf24' }}>
                      {state.contractMission.kicker}
                    </span>
                    <button
                      type="button"
                      className="btc-bus-end-btn"
                      onClick={() => gameManager.cancelContractMission()}
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="btc-mission-head">
                    <span className="btc-mission-title">{state.contractMission.targetName}</span>
                    <span className="btc-mission-metric" style={{ color: '#fbbf24' }}>
                      {state.contractMission.distance ?? 0}m
                    </span>
                  </div>
                  <div className="btc-mission-desc">{state.contractMission.objective}</div>
                  {state.contractMission.timeLeftSec != null && (
                    <div className="btc-bus-duty-hint">
                      Bonus Timer: {state.contractMission.timeLeftSec}s · Reward ₹
                      {state.contractMission.basePay + (state.contractMission.timeLeftSec > 0 ? state.contractMission.bonusPay : 0)}
                    </div>
                  )}
                </div>
              )}

              <div className="btc-mission-kicker">MISSION</div>
              {state.openMissions.length > 0 ? (
                <div className="btc-mission-list">
                  {state.openMissions.slice(0, 2).map((m, idx) => (
                    <div key={m.id} className={`btc-mission-item ${idx === 0 ? 'is-primary' : ''}`}>
                      <div className="btc-mission-head">
                        <span className="btc-mission-title">{m.title}</span>
                        <span className="btc-mission-metric">
                          {m.distance != null ? `${m.distance}m` : `${m.progress}/${m.target}`}
                        </span>
                      </div>
                      {idx === 0 && <div className="btc-mission-desc">{m.description}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="btc-mission-desc">All caught up · Free roam Panipat</div>
              )}
            </div>
          )}
        </>
      )}

      {/* Center-Bottom: Interaction Prompt & Vehicle Dashboard */}
      {!state.paused && !state.activeModal && (
        <>
          {state.interactionPrompt && (
            <div className={`btc-interaction-prompt ${state.vehicleTelemetry ? 'is-above-dash' : ''}`}>
              {state.interactionPrompt}
            </div>
          )}
          <VehicleDashboard telemetry={state.vehicleTelemetry} />
        </>
      )}
    </div>
  );
}
