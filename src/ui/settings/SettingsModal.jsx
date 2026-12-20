import React, { useEffect, useState } from 'react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';
import { GRAPHICS_PRESETS } from '@/constants/gameConstants';
import { DEFAULT_KEY_BINDINGS, KEY_LABELS, formatKeyCode } from '@/constants/keyBindings';

const TABS = ['Graphics', 'Audio', 'Controls', 'Gameplay'];

export function SettingsModal() {
  const { gameManager, state } = useGame();
  const [tab, setTab] = useState('Graphics');
  const [listeningAction, setListeningAction] = useState(null);

  const isOpen = state.activeModal?.name === 'settings';

  useEffect(() => {
    if (!isOpen || !listeningAction) return;
    const handleKey = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        gameManager.updateKeyBindings({ [listeningAction]: e.code });
      }
      setListeningAction(null);
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [isOpen, listeningAction, gameManager]);

  if (!isOpen) return null;

  const S = state.settings;
  const update = (patch) => gameManager.applySettings(patch);

  return (
    <ContextModal
      title="Settings"
      subtitle="Changes apply immediately and are saved automatically"
      onClose={() => gameManager.closeModal()}
      width="md"
    >
      <div className="btc-tabs">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={`btc-tab ${tab === t ? 'is-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Graphics' && (
        <div className="btc-settings-pane">
          <div className="btc-setting-block">
            <label>
              Quality Preset{' '}
              {state.performance && (
                <span className="btc-muted">
                  · Active: {(state.effectiveProfileKey || 'medium').toUpperCase()} ({state.performance.cores} cores
                  {state.performance.mobile ? ' · Touch' : ''})
                </span>
              )}
            </label>
            <div className="btc-option-chips">
              <button
                type="button"
                className={`btc-choice-chip ${S.preset === 'auto' ? 'is-active' : ''}`}
                onClick={() =>
                  update({
                    preset: 'auto',
                    shadowQuality: undefined,
                    shadows: undefined,
                    reflectionQuality: 'auto',
                  })
                }
              >
                Auto
              </button>
              {Object.entries(GRAPHICS_PRESETS).map(([key, info]) => (
                <button
                  key={key}
                  type="button"
                  className={`btc-choice-chip ${S.preset === key ? 'is-active' : ''}`}
                  onClick={() =>
                    update({
                      preset: key,
                      shadows: info.shadows,
                      shadowQuality: info.shadows ? (key === 'low' ? 'low' : key === 'medium' ? 'medium' : 'high') : 'off',
                      antialias: info.antialias,
                      resolutionScale: key === 'low' ? 0.72 : key === 'medium' ? 0.88 : 1.0,
                      viewDistance: key === 'low' ? 0.75 : 1.0,
                      trafficDensity: info.trafficDensity ?? 1,
                      npcDensity: info.npcDensity ?? 1,
                      reflectionQuality: info.reflectionQuality || 'auto',
                    })
                  }
                >
                  {info.label}
                </button>
              ))}
            </div>
          </div>

          <div className="btc-setting-row">
            <div className="btc-setting-block">
              <label>Render Resolution · {Math.round(S.resolutionScale * 100)}%</label>
              <input
                type="range"
                min="0.5"
                max="1"
                step="0.05"
                value={S.resolutionScale}
                onChange={(e) => update({ resolutionScale: +e.target.value })}
              />
            </div>

            <div className="btc-setting-block">
              <label>View Distance · {Math.round(S.viewDistance * 100)}%</label>
              <input
                type="range"
                min="0.5"
                max="1.5"
                step="0.1"
                value={S.viewDistance}
                onChange={(e) => update({ viewDistance: +e.target.value })}
              />
            </div>
          </div>

          <div className="btc-setting-row">
            <div className="btc-setting-block">
              <label>Traffic Density · {Math.round((S.trafficDensity ?? 1) * 100)}%</label>
              <input
                type="range"
                min="0.25"
                max="1"
                step="0.05"
                value={S.trafficDensity ?? 1}
                onChange={(e) => update({ trafficDensity: +e.target.value })}
              />
            </div>

            <div className="btc-setting-block">
              <label>NPC Density · {Math.round((S.npcDensity ?? 1) * 100)}%</label>
              <input
                type="range"
                min="0.25"
                max="1"
                step="0.05"
                value={S.npcDensity ?? 1}
                onChange={(e) => update({ npcDensity: +e.target.value })}
              />
            </div>
          </div>

          <div className="btc-setting-row">
            <div className="btc-setting-block">
              <label>Shadow Quality</label>
              <div className="btc-option-chips">
                {['off', 'low', 'medium', 'high'].map((sq) => {
                  const effectiveSq =
                    S.shadows === false
                      ? 'off'
                      : S.shadowQuality || (state.effectiveProfile?.shadows ? 'medium' : 'off');
                  const active = effectiveSq === sq;
                  return (
                    <button
                      key={sq}
                      type="button"
                      className={`btc-choice-chip ${active ? 'is-active' : ''}`}
                      onClick={() => update({ shadowQuality: sq, shadows: sq !== 'off' })}
                    >
                      {sq.charAt(0).toUpperCase() + sq.slice(1)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="btc-setting-block">
              <label>Reflection Quality</label>
              <div className="btc-option-chips">
                {['auto', 'low', 'medium', 'high'].map((rq) => (
                  <button
                    key={rq}
                    type="button"
                    className={`btc-choice-chip ${(S.reflectionQuality || 'auto') === rq ? 'is-active' : ''}`}
                    onClick={() => update({ reflectionQuality: rq })}
                  >
                    {rq.charAt(0).toUpperCase() + rq.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="btc-setting-row">
            <div className="btc-setting-block">
              <label>Anti-Aliasing</label>
              <div className="btc-option-chips">
                {(() => {
                  const aaActive = S.antialias ?? state.effectiveProfile?.antialias ?? false;
                  return (
                    <>
                      <button
                        type="button"
                        className={`btc-choice-chip ${aaActive ? 'is-active' : ''}`}
                        onClick={() => update({ antialias: true })}
                      >
                        On
                      </button>
                      <button
                        type="button"
                        className={`btc-choice-chip ${!aaActive ? 'is-active' : ''}`}
                        onClick={() => update({ antialias: false })}
                      >
                        Off
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="btc-setting-block">
              <label>FPS & Memory Monitor</label>
              <div className="btc-option-chips">
                <button
                  type="button"
                  className={`btc-choice-chip ${S.showFps ? 'is-active' : ''}`}
                  onClick={() => update({ showFps: true })}
                >
                  On
                </button>
                <button
                  type="button"
                  className={`btc-choice-chip ${!S.showFps ? 'is-active' : ''}`}
                  onClick={() => update({ showFps: false })}
                >
                  Off
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'Audio' && (
        <div className="btc-settings-pane">
          <div className="btc-setting-block">
            <label>Master Volume · {Math.round(S.masterVolume * 100)}%</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={S.masterVolume}
              onChange={(e) => update({ masterVolume: +e.target.value })}
            />
          </div>
          <div className="btc-setting-block">
            <label>Music Volume (Nostalgic Score) · {Math.round(S.musicVolume * 100)}%</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={S.musicVolume}
              onChange={(e) => update({ musicVolume: +e.target.value })}
            />
          </div>
          <div className="btc-setting-block">
            <label>Vehicles & Engines Volume · {Math.round((S.vehicleVolume ?? S.sfxVolume) * 100)}%</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={S.vehicleVolume ?? S.sfxVolume}
              onChange={(e) => update({ vehicleVolume: +e.target.value })}
            />
          </div>
          <div className="btc-setting-block">
            <label>Vehicle Horns Volume · {Math.round((S.hornVolume ?? S.sfxVolume) * 100)}%</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={S.hornVolume ?? S.sfxVolume}
              onChange={(e) => update({ hornVolume: +e.target.value })}
            />
          </div>
          <div className="btc-setting-block">
            <label>Environment & Ambience Volume · {Math.round((S.environmentVolume ?? S.sfxVolume) * 100)}%</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={S.environmentVolume ?? S.sfxVolume}
              onChange={(e) => update({ environmentVolume: +e.target.value })}
            />
          </div>
          <div className="btc-setting-block">
            <label>Dialogue & Alerts Volume · {Math.round((S.dialogueVolume ?? S.sfxVolume) * 100)}%</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={S.dialogueVolume ?? S.sfxVolume}
              onChange={(e) => update({ dialogueVolume: +e.target.value, sfxVolume: +e.target.value })}
            />
          </div>
          <div className="btc-setting-block">
            <label>Audio Output</label>
            <div className="btc-option-chips">
              <button
                type="button"
                className={`btc-choice-chip ${!state.muted ? 'is-active' : ''}`}
                onClick={() => {
                  gameManager.audio.setMuted(false, state.paused);
                  gameManager.emitSnapshot(true);
                }}
              >
                Active
              </button>
              <button
                type="button"
                className={`btc-choice-chip ${state.muted ? 'is-active' : ''}`}
                onClick={() => {
                  gameManager.audio.setMuted(true, state.paused);
                  gameManager.emitSnapshot(true);
                }}
              >
                Muted
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'Controls' && (
        <div className="btc-settings-pane">
          <div className="btc-setting-block">
            <label>Mouse & Camera Sensitivity · {S.mouseSensitivity.toFixed(1)}x</label>
            <input
              type="range"
              min="0.4"
              max="2.2"
              step="0.1"
              value={S.mouseSensitivity}
              onChange={(e) => update({ mouseSensitivity: +e.target.value })}
            />
          </div>

          <div className="btc-setting-block">
            <label>Invert Camera Y-Axis</label>
            <div className="btc-option-chips">
              <button
                type="button"
                className={`btc-choice-chip ${!S.invertY ? 'is-active' : ''}`}
                onClick={() => update({ invertY: false })}
              >
                Normal
              </button>
              <button
                type="button"
                className={`btc-choice-chip ${S.invertY ? 'is-active' : ''}`}
                onClick={() => update({ invertY: true })}
              >
                Inverted
              </button>
            </div>
          </div>

          <div className="btc-section-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>KEY BINDINGS</span>
            <button
              type="button"
              className="btc-pill-btn"
              onClick={() => gameManager.updateKeyBindings(DEFAULT_KEY_BINDINGS)}
            >
              Reset Defaults
            </button>
          </div>
          <div className="btc-kv-list">
            {Object.entries(KEY_LABELS).map(([action, label]) => (
              <div key={action} className="btc-kv-row">
                <span>{label}</span>
                <button
                  type="button"
                  className={`btc-choice-chip ${listeningAction === action ? 'is-active' : ''}`}
                  onClick={() => setListeningAction(action)}
                >
                  {listeningAction === action ? 'Press a key…' : formatKeyCode(state.keyBindings[action])}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'Gameplay' && (
        <div className="btc-settings-pane">
          <div className="btc-setting-block">
            <label>HUD Visibility</label>
            <div className="btc-option-chips">
              {[
                ['full', 'Full'],
                ['minimal', 'Minimal'],
                ['hidden', 'Hidden'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`btc-choice-chip ${S.hudVisibility === val ? 'is-active' : ''}`}
                  onClick={() => update({ hudVisibility: val })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="btc-setting-block">
            <label>Minimap Mode</label>
            <div className="btc-option-chips">
              {[
                ['standard', 'Standard'],
                ['compact', 'Compact'],
                ['hidden', 'Hidden'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`btc-choice-chip ${S.minimapMode === val ? 'is-active' : ''}`}
                  onClick={() => update({ minimapMode: val })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="btc-setting-block">
            <label>In-Game Time Speed</label>
            <div className="btc-option-chips">
              {[
                [0, 'Paused'],
                [1, '1x Normal'],
                [2, '2x Fast'],
                [5, '5x Timelapse'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`btc-choice-chip ${S.timeScale === val ? 'is-active' : ''}`}
                  onClick={() => update({ timeScale: val })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="btc-setting-block">
            <label>Onboarding</label>
            <button
              type="button"
              className="btc-pill-btn"
              onClick={() => {
                gameManager.closeModal();
                if (state.started) {
                  gameManager.setPause(false);
                  gameManager.startTutorial(0);
                } else {
                  gameManager.toast('Tutorial will replay when you start a new game');
                }
              }}
            >
              Replay Tutorial
            </button>
          </div>
        </div>
      )}
    </ContextModal>
  );
}
