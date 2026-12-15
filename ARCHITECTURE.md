# Architecture Overview — BEYOND THE CITY

## 1. Separation of Simulation & UI

`BEYOND THE CITY` separates high-frequency 3D simulation from React UI state to maintain smooth browser frame rates:

```text
  R3F <Canvas> (useFrame @ 60fps)
         │
         ▼
  GameManager.tick(dt)
    ├── PlayerMovement / PlayerController
    ├── VehicleManager (Car / Boat / Aircraft)
    ├── TrafficManager & RailwaySystem
    ├── NPCManager & WildlifeManager
    ├── WorldManager (roof culling + light budget)
    └── DayNightSystem & WeatherSystem
         │
         │ (Throttled snapshots ~10Hz + immediate events)
         ▼
  EventSystem (src/game/core/EventSystem.js)
         │
         ▼
  GameProvider (src/app/providers/GameProvider.jsx)
         │
         ▼
  React UI Overlay (HUD, Minimap, Map, Phone, Menus)
```

- **Zero per-frame React re-renders**: Three.js meshes, instanced trees, vehicles, and cameras mutate directly inside `GameManager` during `useFrame`.
- **Event-driven React updates**: `EventSystem` emits `'stateUpdate'` every ~90ms during active gameplay (and immediately on discrete actions like pause, modal open/close, mission completion, or purchases).

## 2. Pause & Modal Integrity

When `paused`, `activeModal`, `dialogue`, or `cinematic` is active:
- `GameManager.stepSimulation(dt)` is bypassed completely.
- Player movement, vehicle physics, traffic, trains, day/night clock, and story event timers freeze in place.
- Vehicle audio gain drops cleanly when paused and resumes when unpaused.

## 3. Performance Optimizations

- **Instanced Rendering**: 420 trees, 800 railway sleepers, airport runway lights, streetlamp pools, and Sabzi Mandi vegetables/crates use `THREE.InstancedMesh`.
- **Interior Light Budget**: Interior `PointLight` instances remain at `intensity = 0` until Arjun enters proximity (`distance + 25` units).
- **Dynamic Roof Culling**: Building roofs hide automatically only when Arjun stands inside the building bounds.
- **Lazy-Loaded UI Screens**: `FullMapModal`, `InventoryModal`, `CharacterModal`, and `SettingsModal` are code-split via `React.lazy` in `UIOverlay.jsx`.
- **Shared Texture Cache**: `createCanvasTexture()` caches procedural textures by key to avoid duplicate GPU uploads.
