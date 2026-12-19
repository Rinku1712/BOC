export function createInitialPlayerState() {
  return {
    x: 0,
    y: 0,
    z: 14,
    vy: 0,
    yaw: 0,
    face: 0,
    hp: 100,
    st: 100,
    money: 500,
    bank: 0,
    bankLog: [{ id: 'init', label: 'Bus travel balance', amount: 500, ts: Date.now() }],
    orbs: [],
    marks: [],
    mission: 0,
    t: 8 * 60, // 08:00
    rain: false,
    moving: 0,
    walk: 0,
    flags: {},
    done: [],
    fired: [],
    msgs: [],
    calls: [],
    rep: 0,
    wanted: 0,
    outfit: { j: 0, p: 0, s: 0, h: 0, b: 0, a: 0 },
    owned: [],
    ownedVehicles: [],
    challans: [],
    inv: {},
  };
}

export function normalizePlayerState(raw) {
  const base = createInitialPlayerState();
  const merged = { ...base, ...(raw || {}) };
  merged.flags = { ...(raw?.flags || {}) };
  merged.inv = { ...(raw?.inv || {}) };
  merged.outfit = { ...base.outfit, ...(raw?.outfit || {}) };
  ['done', 'fired', 'msgs', 'calls', 'owned', 'ownedVehicles', 'challans', 'orbs', 'marks', 'bankLog'].forEach((k) => {
    merged[k] = Array.isArray(raw?.[k]) ? [...raw[k]] : [...base[k]];
  });
  return merged;
}
