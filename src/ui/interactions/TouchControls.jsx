import React, { useRef, useState } from 'react';
import { useGame } from '@/hooks/useGame';

export function TouchControls() {
  const { gameManager, state } = useGame();
  const knobRef = useRef(null);
  const joyRef = useRef(null);
  const joyTouchIdRef = useRef(null);
  const [sprintToggle, setSprintToggle] = useState(false);

  if (!state.started || state.paused || state.orientationLocked || state.cinematic || state.activeModal) return null;

  const kind = state.vehicleTelemetry?.kind || null; // 'car' | 'boat' | 'plane' | null
  const isDriving = kind === 'car' || kind === 'boat';
  const isFlying = kind === 'plane';
  const hasTollPrompt = !!state.interactionPrompt?.includes('Pay ');

  const setKey = (code, down) => {
    gameManager.keys[code] = down ? 1 : 0;
  };

  const holdBtn = (code) => ({
    onTouchStart: (e) => {
      e.preventDefault();
      e.stopPropagation();
      setKey(code, true);
    },
    onTouchEnd: (e) => {
      e.stopPropagation();
      setKey(code, false);
    },
    onTouchCancel: (e) => {
      e.stopPropagation();
      setKey(code, false);
    },
  });

  const updateJoystick = (touch) => {
    const el = joyRef.current;
    if (!el || !touch) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = Math.max(36, r.width * 0.42);
    let dx = (touch.clientX - cx) / maxR;
    let dy = (touch.clientY - cy) / maxR;
    const l = Math.hypot(dx, dy);
    if (l > 1) {
      dx /= l;
      dy /= l;
    }
    gameManager.joy.x = dx;
    gameManager.joy.y = isDriving ? 0 : dy;
    if (isFlying) {
      gameManager.keys.KeyA = dx < -0.25 ? 1 : 0;
      gameManager.keys.KeyD = dx > 0.25 ? 1 : 0;
      gameManager.keys.ArrowUp = dy < -0.35 ? 1 : 0;
      gameManager.keys.ArrowDown = dy > 0.35 ? 1 : 0;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${dx * 36}px, ${dy * 36}px)`;
    }
  };

  const handleJoyStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const t = e.changedTouches?.[0];
    if (!t) return;
    joyTouchIdRef.current = t.identifier;
    updateJoystick(t);
  };

  const handleJoyMove = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const touches = Array.from(e.touches || []);
    const t =
      touches.find((item) => item.identifier === joyTouchIdRef.current) ||
      e.targetTouches?.[0];
    if (t) updateJoystick(t);
  };

  const handleJoyEnd = (e) => {
    e.stopPropagation();
    const ended = Array.from(e.changedTouches || []).some(
      (item) => item.identifier === joyTouchIdRef.current
    );
    if (ended || (e.targetTouches && e.targetTouches.length === 0)) {
      joyTouchIdRef.current = null;
      gameManager.joy.x = 0;
      gameManager.joy.y = 0;
      if (isFlying) {
        gameManager.keys.KeyA = 0;
        gameManager.keys.KeyD = 0;
        gameManager.keys.ArrowUp = 0;
        gameManager.keys.ArrowDown = 0;
      }
      if (knobRef.current) {
        knobRef.current.style.transform = '';
      }
    }
  };

  return (
    <div className="btc-touch-layer">
      {/* Quick Mobile Utility Bar (Pause / Camera / Map / Phone) */}
      <div
        className="btc-touch-top-bar"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={() => gameManager.setPause(true)}>
          Pause
        </button>
        <button type="button" onClick={() => gameManager.cameraSystem.cycleDistance()}>
          Cam
        </button>
        <button type="button" onClick={() => gameManager.toggleMap()}>
          Map
        </button>
        <button type="button" onClick={() => gameManager.togglePhone()}>
          Phone
        </button>
      </div>

      {/* Left Virtual Analog Joystick (On-Foot Walk / Vehicle Steer / Aircraft Control) */}
      <div
        ref={joyRef}
        className="btc-touch-joy"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div ref={knobRef} className="btc-touch-knob" />
        <span className="btc-touch-joy-hint">
          {isFlying ? 'STEER / PITCH' : isDriving ? 'STEER' : 'MOVE'}
        </span>
      </div>

      {/* Context-Aware Right Touch Pad */}
      <div
        className="btc-touch-btns"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
      >
        {isFlying ? (
          <>
            <button type="button" className="is-primary" {...holdBtn('KeyW')}>
              Throttle+
            </button>
            <button type="button" {...holdBtn('KeyS')}>
              Slow
            </button>
            <button type="button" {...holdBtn('Space')}>
              Airbrake
            </button>
            <button
              type="button"
              className="is-warn"
              onTouchStart={(e) => {
                e.preventDefault();
                e.stopPropagation();
                gameManager.interact();
              }}
            >
              Exit
            </button>
          </>
        ) : isDriving ? (
          <>
            {hasTollPrompt && (
              <button
                type="button"
                className="is-primary"
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  gameManager.interact();
                }}
              >
                Toll
              </button>
            )}
            <button type="button" className="is-primary" {...holdBtn('KeyW')}>
              Gas
            </button>
            <button type="button" className="is-warn" {...holdBtn('KeyS')}>
              Brake
            </button>
            <button type="button" {...holdBtn('Space')}>
              H-Brake
            </button>
            {kind === 'car' && (
              <>
                <button
                  type="button"
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const vType = gameManager.vehicleManager?.drivingCar?.userData?.type || 'car';
                    gameManager.audio?.playHorn?.(vType, 0, 0, true);
                  }}
                >
                  Horn
                </button>
                <button
                  type="button"
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const mode = gameManager.vehicleManager?.carController?.cycleHeadlights?.();
                    if (mode) gameManager.toast(`Headlights: ${mode}`);
                  }}
                >
                  Lights
                </button>
              </>
            )}
            <button
              type="button"
              onTouchStart={(e) => {
                e.preventDefault();
                e.stopPropagation();
                gameManager.specialActionF();
              }}
            >
              Exit
            </button>
          </>
        ) : (
          <>
            {state.interactionPrompt && (
              <button
                type="button"
                className="is-primary"
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  gameManager.interact();
                }}
              >
                Action
              </button>
            )}
            <button type="button" {...holdBtn('Space')}>
              Jump
            </button>
            <button
              type="button"
              className={sprintToggle ? 'is-primary' : ''}
              onTouchStart={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const next = !sprintToggle;
                setSprintToggle(next);
                setKey('ShiftLeft', next);
              }}
            >
              {sprintToggle ? 'Run ON' : 'Sprint'}
            </button>
            {!state.interactionPrompt && (
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  gameManager.interact();
                }}
              >
                Interact
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
