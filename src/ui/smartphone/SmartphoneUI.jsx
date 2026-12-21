import React, { useState } from 'react';
import {
  Users,
  Phone,
  MessageSquare,
  MapPin,
  Camera,
  Image as ImageIcon,
  Settings,
  Landmark,
  Target,
  ShieldAlert,
  ChevronLeft,
  X,
  Wifi,
  BatteryCharging,
  Trash2,
  Navigation,
} from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { PHONE_CONTACTS } from '@/game/data/characters/npcsData';
import { PHONE_STORY_EVENTS } from '@/game/data/missions/missionsData';
import { CONTRACT_MISSIONS } from '@/game/missions/ContractMissionSystem';
import { MAP_POIS } from '@/constants/worldLocations';

const APPS = [
  { id: 'contacts', label: 'Contacts', icon: Users, color: '#3b82f6' },
  { id: 'phone', label: 'Phone', icon: Phone, color: '#22c55e' },
  { id: 'messages', label: 'Messages', icon: MessageSquare, color: '#eab308' },
  { id: 'map', label: 'Map', icon: MapPin, color: '#38bdf8' },
  { id: 'camera', label: 'Camera', icon: Camera, color: '#f97316' },
  { id: 'gallery', label: 'Gallery', icon: ImageIcon, color: '#ec4899' },
  { id: 'bank', label: 'Bank', icon: Landmark, color: '#10b981' },
  { id: 'challans', label: 'Challans', icon: ShieldAlert, color: '#ef4444' },
  { id: 'missions', label: 'Missions', icon: Target, color: '#e5a93c' },
  { id: 'settings', label: 'Settings', icon: Settings, color: '#64748b' },
];

export function SmartphoneUI() {
  const { gameManager, state } = useGame();
  const [activeApp, setActiveApp] = useState(null); // null = Home grid
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  if (!state.started || state.cinematic || !state.phoneOpen) return null;

  const P = state.player;
  const hh = String(Math.floor(P.t / 60)).padStart(2, '0');
  const mm = String(Math.floor(P.t % 60)).padStart(2, '0');
  const unreadMsgs = P.msgs.filter((m) => !m.done).length;

  const renderAppBody = () => {
    if (!activeApp) {
      return (
        <div className="btc-phone-home">
          <div className="btc-phone-hero">
            <div className="btc-phone-time-lg">{hh}:{mm}</div>
            <div className="btc-phone-loc-sm">{state.locationName}</div>
          </div>
          <div className="btc-phone-grid">
            {APPS.map((app) => {
              const Icon = app.icon;
              return (
                <button
                  key={app.id}
                  type="button"
                  className="btc-phone-app-tile"
                  onClick={() => setActiveApp(app.id)}
                >
                  <span className="btc-phone-app-icon" style={{ background: app.color }}>
                    <Icon size={18} color="#fff" />
                    {app.id === 'messages' && unreadMsgs > 0 && (
                      <span className="btc-phone-badge">{unreadMsgs}</span>
                    )}
                    {app.id === 'challans' &&
                      (P.challans || []).filter((c) => c.status === 'Unpaid').length > 0 && (
                        <span className="btc-phone-badge">
                          {(P.challans || []).filter((c) => c.status === 'Unpaid').length}
                        </span>
                      )}
                  </span>
                  <span className="btc-phone-app-label">{app.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeApp === 'contacts') {
      return (
        <div className="btc-phone-list">
          {Object.entries(PHONE_CONTACTS).map(([key, c]) => (
            <div key={key} className="btc-phone-row">
              <div>
                <strong>{c.name}</strong>
                <div className="btc-phone-sub">{c.role} · {c.status}</div>
              </div>
              <button
                type="button"
                className="btc-phone-action"
                onClick={() => gameManager.callContact(key)}
              >
                <Phone size={13} /> Call
              </button>
            </div>
          ))}
        </div>
      );
    }

    if (activeApp === 'phone') {
      return (
        <div className="btc-phone-list">
          {P.calls.length === 0 ? (
            <p className="btc-phone-empty">No recent calls.</p>
          ) : (
            P.calls
              .slice()
              .reverse()
              .map((c, idx) => (
                <div key={idx} className="btc-phone-row">
                  <strong>{c.who}</strong>
                  <span className="btc-phone-sub">{c.r}</span>
                </div>
              ))
          )}
        </div>
      );
    }

    if (activeApp === 'messages') {
      return (
        <div className="btc-phone-list">
          {P.msgs.length === 0 ? (
            <p className="btc-phone-empty">No messages yet.</p>
          ) : (
            P.msgs
              .slice()
              .reverse()
              .map((m) => {
                const ev = PHONE_STORY_EVENTS.find((e) => e.id === m.id);
                return (
                  <div key={m.id} className="btc-phone-card">
                    <strong>{m.who}</strong>
                    <p>{m.txt}</p>
                    {!m.done && ev && (
                      <div className="btc-phone-choices">
                        {ev.opts.map((opt, idx) => (
                          <button
                            key={opt.label}
                            type="button"
                            className="btc-phone-action"
                            onClick={() => gameManager.respondToMessage(m.id, idx)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
          )}
        </div>
      );
    }

    if (activeApp === 'map') {
      return (
        <div className="btc-phone-list">
          <div className="btc-phone-card">
            <strong>Current Coordinates</strong>
            <p>
              X: {Math.round(P.x)} · Z: {Math.round(P.z)} ({state.locationName})
            </p>
            <button
              type="button"
              className="btc-phone-action btc-phone-action--full"
              onClick={() => {
                gameManager.togglePhone(false);
                gameManager.toggleMap(true);
              }}
            >
              Open Full Tactical Map
            </button>
          </div>
          <div className="btc-phone-section-title">QUICK GPS PINS</div>
          {MAP_POIS.slice(0, 10).map((poi) => (
            <div key={poi.id} className="btc-phone-row">
              <span>{poi.name}</span>
              <button
                type="button"
                className="btc-phone-action"
                onClick={() => gameManager.setWaypoint(poi.x, poi.z, poi.name)}
              >
                <Navigation size={12} /> Pin
              </button>
            </div>
          ))}
        </div>
      );
    }

    if (activeApp === 'camera') {
      return (
        <div className="btc-phone-camera">
          <div className="btc-camera-finder">
            <div className="btc-camera-crosshair" />
            <span>PANIPAT · {state.locationName}</span>
          </div>
          <p className="btc-phone-sub">
            Captures the current 3D viewport frame and saves it to Arjun’s Gallery.
          </p>
          <button
            type="button"
            className="btc-shutter-btn"
            onClick={() => gameManager.capturePhoto()}
            aria-label="Take Photo"
          >
            <Camera size={20} />
          </button>
          <button
            type="button"
            className="btc-phone-action"
            onClick={() => setActiveApp('gallery')}
          >
            View Gallery ({state.gallery.length})
          </button>
        </div>
      );
    }

    if (activeApp === 'gallery') {
      if (selectedPhoto) {
        return (
          <div className="btc-phone-photo-view">
            <img src={selectedPhoto.url} alt={selectedPhoto.location} />
            <div className="btc-phone-row">
              <span className="btc-phone-sub">{selectedPhoto.location}</span>
              <button
                type="button"
                className="btc-phone-action"
                onClick={() => {
                  gameManager.deletePhoto(selectedPhoto.id);
                  setSelectedPhoto(null);
                }}
              >
                <Trash2 size={12} /> Delete
              </button>
            </div>
            <button
              type="button"
              className="btc-phone-action"
              onClick={() => setSelectedPhoto(null)}
            >
              Back to Gallery
            </button>
          </div>
        );
      }
      return state.gallery.length === 0 ? (
        <p className="btc-phone-empty">No photos yet. Use Camera to snap Panipat.</p>
      ) : (
        <div className="btc-gallery-grid">
          {state.gallery.map((photo) => (
            <button
              key={photo.id}
              type="button"
              className="btc-gallery-thumb"
              onClick={() => setSelectedPhoto(photo)}
            >
              <img src={photo.url} alt={photo.location} />
            </button>
          ))}
        </div>
      );
    }

    if (activeApp === 'bank') {
      return (
        <div className="btc-phone-list">
          <div className="btc-phone-card btc-bank-card">
            <span className="btc-phone-sub">PANIPAT CITY BANK · ARJUN</span>
            <div className="btc-bank-balance">₹{(P.bank || 0).toLocaleString('en-IN')}</div>
            <div className="btc-phone-sub">Cash in wallet: ₹{P.money.toLocaleString('en-IN')}</div>
          </div>
          <div className="btc-phone-section-title">RECENT ACTIVITY</div>
          {(P.bankLog || []).slice(0, 8).map((entry) => (
            <div key={entry.id || `${entry.label}_${entry.time}`} className="btc-phone-row">
              <span>{entry.label}</span>
              <span className={entry.amount >= 0 ? 'btc-ok' : 'btc-bad'}>
                {entry.amount >= 0 ? '+' : ''}₹{entry.amount}
              </span>
            </div>
          ))}
        </div>
      );
    }

    if (activeApp === 'challans') {
      const list = P.challans || [];
      const unpaid = list.filter((c) => c.status === 'Unpaid');
      const totalDue = unpaid.reduce((sum, c) => sum + c.fine, 0);
      return (
        <div className="btc-phone-list">
          <div className="btc-phone-card">
            <div className="btc-phone-row">
              <span>Pending Fines ({unpaid.length})</span>
              <strong className={totalDue > 0 ? 'btc-bad' : 'btc-ok'}>₹{totalDue.toLocaleString('en-IN')}</strong>
            </div>
            {unpaid.length > 0 && (
              <button
                type="button"
                className="btc-phone-action"
                style={{ marginTop: 6, width: '100%' }}
                onClick={() => gameManager.payAllChallans()}
              >
                Pay All Fines (₹{totalDue.toLocaleString('en-IN')})
              </button>
            )}
          </div>
          {list.length === 0 ? (
            <div className="btc-phone-empty">Clean driving record · Zero challans</div>
          ) : (
            list.map((c) => (
              <div key={c.id} className="btc-phone-card btc-challan-card">
                <div className="btc-phone-row">
                  <strong>{c.violation}</strong>
                  <span className={c.status === 'Paid' ? 'btc-ok' : 'btc-bad'}>{c.status}</span>
                </div>
                <div className="btc-phone-sub">
                  {c.location} · {c.gameTime}
                </div>
                <div className="btc-phone-row" style={{ marginTop: 4 }}>
                  <span className="btc-mono">₹{c.fine.toLocaleString('en-IN')}</span>
                  {c.status === 'Unpaid' && (
                    <button
                      type="button"
                      className="btc-phone-action"
                      onClick={() => gameManager.payChallan(c.id)}
                    >
                      Pay
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      );
    }

    if (activeApp === 'missions') {
      const contractActive = state.contractMission?.active ? state.contractMission : null;
      return (
        <div className="btc-phone-list">
          <div className="btc-phone-section-title">OPTIONAL DISPATCHES</div>
          {Object.values(CONTRACT_MISSIONS).map((c) => {
            const isCurrent = contractActive?.id === c.id;
            return (
              <div key={c.id} className="btc-phone-card">
                <strong>{c.title}</strong>
                <p>{c.story}</p>
                <div className="btc-phone-row">
                  <span className="btc-phone-sub">
                    Pay ₹{c.basePay}{c.bonusPay ? ` (+₹${c.bonusPay} fast)` : ''}
                  </span>
                  {isCurrent ? (
                    <button
                      type="button"
                      className="btc-phone-action"
                      onClick={() => gameManager.cancelContractMission()}
                    >
                      Cancel
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btc-phone-action"
                      disabled={!!contractActive}
                      onClick={() => {
                        gameManager.startContractMission(c.id);
                        gameManager.togglePhone(false);
                      }}
                    >
                      Accept
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <div className="btc-phone-section-title">ACTIVE ({state.openMissions.length})</div>
          {state.openMissions.map((m) => (
            <div key={m.id} className="btc-phone-card">
              <strong>{m.title}</strong>
              <p>{m.description}</p>
              <div className="btc-phone-row">
                <span className="btc-phone-sub">
                  {m.progress}/{m.target} · Reward ₹{m.reward}
                </span>
                {m.tx != null && (
                  <button
                    type="button"
                    className="btc-phone-action"
                    onClick={() => gameManager.setWaypoint(m.tx, m.tz, m.title)}
                  >
                    Pin
                  </button>
                )}
              </div>
            </div>
          ))}
          {state.completedMissions.length > 0 && (
            <>
              <div className="btc-phone-section-title">COMPLETED ({state.completedMissions.length})</div>
              {state.completedMissions.map((m) => (
                <div key={m.id} className="btc-phone-row">
                  <span>{m.title}</span>
                  <span className="btc-ok">Done</span>
                </div>
              ))}
            </>
          )}
        </div>
      );
    }

    if (activeApp === 'settings') {
      return (
        <div className="btc-phone-list">
          <div className="btc-phone-row">
            <span>Audio Mute</span>
            <button
              type="button"
              className="btc-phone-action"
              onClick={() => {
                gameManager.audio.setMuted(!state.muted, state.paused);
                gameManager.emitSnapshot(true);
              }}
            >
              {state.muted ? 'Unmute' : 'Mute'}
            </button>
          </div>
          <div className="btc-phone-row">
            <span>Weather</span>
            <button
              type="button"
              className="btc-phone-action"
              onClick={() => {
                gameManager.player.rain = !gameManager.player.rain;
                gameManager.emitSnapshot(true);
              }}
            >
              {P.rain ? 'Rain' : 'Clear'}
            </button>
          </div>
          <div className="btc-phone-row">
            <span>Full Game Settings</span>
            <button
              type="button"
              className="btc-phone-action"
              onClick={() => {
                gameManager.togglePhone(false);
                gameManager.openModal('settings');
              }}
            >
              Open
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <aside className="btc-smartphone" aria-label="Arjun's Smartphone">
      <div className="btc-phone-speaker" />
      <div className="btc-phone-statusbar">
        <span className="btc-mono">{hh}:{mm}</span>
        <span className="btc-phone-status-icons">
          <Wifi size={11} /> 5G <BatteryCharging size={12} /> 88%
        </span>
      </div>

      {activeApp && (
        <div className="btc-phone-appbar">
          <button
            type="button"
            className="btc-phone-back"
            onClick={() => {
              setSelectedPhoto(null);
              setActiveApp(null);
            }}
          >
            <ChevronLeft size={16} /> Back
          </button>
          <span className="btc-phone-apptitle">
            {APPS.find((a) => a.id === activeApp)?.label}
          </span>
          <button
            type="button"
            className="btc-phone-close"
            onClick={() => gameManager.togglePhone(false)}
            aria-label="Close Phone"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="btc-phone-screen">{renderAppBody()}</div>

      <div className="btc-phone-homebar">
        <button
          type="button"
          className="btc-home-pill"
          onClick={() => {
            if (activeApp) {
              setSelectedPhoto(null);
              setActiveApp(null);
            } else {
              gameManager.togglePhone(false);
            }
          }}
          title={activeApp ? 'Home' : 'Close Phone'}
        />
      </div>
    </aside>
  );
}
