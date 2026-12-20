import React from 'react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';
import { KEY_LABELS, formatKeyCode } from '@/constants/keyBindings';

export function StoryAboutModal() {
  const { gameManager, state } = useGame();
  const modalName = state.activeModal?.name;

  if (modalName === 'about') {
    return (
      <ContextModal title="Story · Arjun" subtitle="Panipat, Haryana" onClose={() => gameManager.closeModal()} width="md">
        <div className="btc-prose-block">
          <p>
            <strong>Arjun, 22</strong>, arrives in a growing Indian city with ₹500 and a determination to build something
            of his own. Explore the bustling streets of Panipat, visit civic landmarks, collect mysterious blue orbs,
            drive local vehicles, sail boats, pilot aircraft, and carve out your reputation.
          </p>
          <div className="btc-info-grid">
            <div className="btc-info-pill">
              <span>Starting Cash</span>
              <strong>₹500</strong>
            </div>
            <div className="btc-info-pill">
              <span>Districts</span>
              <strong>City · Civic · Canal · Airport</strong>
            </div>
            <div className="btc-info-pill">
              <span>Transport</span>
              <strong>Cars · Buses · Trains · Boats · Planes</strong>
            </div>
          </div>
        </div>
      </ContextModal>
    );
  }

  if (modalName === 'controls') {
    const kb = state.keyBindings;
    const rows = [
      ['Move', 'W A S D / Arrows'],
      ['Camera Look', 'Click Viewport + Mouse'],
      ['Sprint / Jump', `${formatKeyCode(kb.sprint)} / ${formatKeyCode(kb.jump)}`],
      ['Interact / Talk / Drive', formatKeyCode(kb.interact)],
      ['Enter Building / Boat / Plane', formatKeyCode(kb.enterExitSpecial)],
      ['Full Map', formatKeyCode(kb.map)],
      ['Smartphone', formatKeyCode(kb.phone)],
      ['Character & Inventory', formatKeyCode(kb.inventory)],
      ['Vehicle Paint / Lights / Horn', `${formatKeyCode(kb.paint)} / ${formatKeyCode(kb.headlights)} / ${formatKeyCode(kb.horn || 'KeyB')}`],
      ['Camera Distance', formatKeyCode(kb.camera)],
      ['Aircraft Flight', 'W/S Throttle · A/D Turn · Arrows Pitch · Q/E Roll · G Gear · V Cam'],
      ['Pause Menu', 'Esc'],
    ];

    return (
      <ContextModal title="Controls" subtitle="Keyboard & Flight Reference" onClose={() => gameManager.closeModal()} width="md">
        <div className="btc-kv-list">
          {rows.map(([label, keys]) => (
            <div key={label} className="btc-kv-row">
              <span>{label}</span>
              <kbd className="btc-keycap">{keys}</kbd>
            </div>
          ))}
        </div>
        <p className="btc-hint-note">
          Customize individual key bindings in <strong>Settings → Controls</strong>.
        </p>
      </ContextModal>
    );
  }

  if (modalName === 'credits') {
    return (
      <ContextModal title="Credits" subtitle="BEYOND THE CITY" onClose={() => gameManager.closeModal()} width="sm">
        <div className="btc-prose-block">
          <p>
            <strong>BEYOND THE CITY</strong> is an original open-world browser experience set in Panipat.
          </p>
          <p className="btc-dim">
            Built with React, Vite, Three.js, and React Three Fiber. All procedural 3D architecture, vehicles,
            textures, NPCs, traffic simulation, and ambient synthesis are generated in real time.
          </p>
          <div className="btc-kv-list" style={{ marginTop: 12 }}>
            <div className="btc-kv-row"><span>Engine</span><span className="btc-dim">Three.js + R3F</span></div>
            <div className="btc-kv-row"><span>Protagonist</span><span className="btc-dim">Arjun (Age 22)</span></div>
            <div className="btc-kv-row"><span>Setting</span><span className="btc-dim">Panipat City & Outskirts</span></div>
          </div>
        </div>
      </ContextModal>
    );
  }

  if (modalName === 'flightHelp') {
    return (
      <ContextModal title="Flight Controls" subtitle="Panipat Airport" onClose={() => gameManager.closeModal()} width="md">
        <div className="btc-kv-list">
          <div className="btc-kv-row"><span>Start Engine / Brake</span><kbd className="btc-keycap">Space</kbd></div>
          <div className="btc-kv-row"><span>Throttle Up / Down</span><kbd className="btc-keycap">W / S</kbd></div>
          <div className="btc-kv-row"><span>Turn / Rudder</span><kbd className="btc-keycap">A / D</kbd></div>
          <div className="btc-kv-row"><span>Climb / Descend (Pitch)</span><kbd className="btc-keycap">Arrow Up / Down</kbd></div>
          <div className="btc-kv-row"><span>Roll Left / Right</span><kbd className="btc-keycap">Q / E</kbd></div>
          <div className="btc-kv-row"><span>Landing Gear (In Air)</span><kbd className="btc-keycap">G</kbd></div>
          <div className="btc-kv-row"><span>Camera View</span><kbd className="btc-keycap">V</kbd></div>
          <div className="btc-kv-row"><span>Exit (Parked & Slow)</span><kbd className="btc-keycap">F</kbd></div>
        </div>
        <p className="btc-hint-note">
          Taxi onto the runway, align straight, throttle up to takeoff speed, and pull back gently. Keep gear down for landing.
        </p>
      </ContextModal>
    );
  }

  return null;
}
