export const KEY_BINDINGS_KEY = 'btc.keys';

export const DEFAULT_KEY_BINDINGS = {
  interact: 'KeyE',
  enterExitSpecial: 'KeyF',
  map: 'KeyM',
  phone: 'KeyP',
  inventory: 'Tab',
  sprint: 'ShiftLeft',
  jump: 'Space',
  paint: 'KeyX',
  headlights: 'KeyH',
  horn: 'KeyB',
  camera: 'KeyC',
  rain: 'KeyY',
  timeScale: 'KeyT',
  gear: 'KeyG',
  planeCamera: 'KeyV',
};

export const KEY_LABELS = {
  interact: 'Interact / Talk / Drive',
  enterExitSpecial: 'Enter Door / Boat / Plane / Car',
  map: 'Toggle Full Map',
  phone: 'Toggle Smartphone',
  inventory: 'Character & Inventory',
  sprint: 'Sprint',
  jump: 'Jump / Handbrake',
  paint: 'Repaint Vehicle',
  headlights: 'Cycle Headlights',
  horn: 'Vehicle Horn',
  camera: 'Cycle Camera View',
  rain: 'Toggle Rain Weather',
  timeScale: 'Cycle Time Speed',
  gear: 'Aircraft Landing Gear',
  planeCamera: 'Aircraft Camera View',
};

export function formatKeyCode(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'Space') return 'Space';
  if (code === 'Tab') return 'Tab';
  if (code === 'Escape') return 'Esc';
  return code;
}
