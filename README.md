# BEYOND THE CITY

An open-world 3D browser game set in **Panipat**, built with **React**, **Vite**, **Three.js**, and **React Three Fiber**.

You play as **Arjun (22)**, arriving in Panipat with ₹500 and a story to build. Explore the city grid, civic district, Sabzi Mandi, Yamuna canal ghats, airport, and surrounding village — drive cars, buses, and auto-rickshaws, pilot aircraft, sail boats, enter buildings, customize Arjun's appearance, and complete missions.

---

## Getting Started

### Prerequisites
- **Node.js** 20+ (tested on Node v24.18.0)
- **npm** 10+

### Install Dependencies
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```
Open the URL printed by Vite (typically `http://localhost:5173`).

### Build for Production
```bash
npm run build
npm run preview
```

### Run Tests
```bash
npm test
```

---

## Project Structure

```text
BEYOND-THE-CITY/
├── index.html                    # Vite HTML entry
├── package.json                  # Scripts & dependencies
├── vite.config.js                # Vite & React configuration
├── vitest.config.js              # Unit test configuration
├── README.md                     # Developer guide
├── ARCHITECTURE.md               # System & communication architecture
├── public/
│   └── favicon.svg
├── src/
│   ├── app/
│   │   ├── App.jsx               # Root layout combining 3D Canvas + UI Overlay
│   │   ├── main.jsx              # React DOM mount
│   │   └── providers/
│   │       └── GameProvider.jsx  # Bridges GameManager events to React UI
│   ├── constants/                # World coordinates, presets, key bindings
│   ├── context/                  # React GameContext
│   ├── hooks/                    # useGame, useKeyboardControls
│   ├── services/                 # localStorage persistence wrapper
│   ├── styles/                   # AAA dark-glass design system CSS
│   ├── utils/                    # Math & procedural canvas texture generators
│   ├── game/
│   │   ├── core/                 # GameManager, GameState, GameConfig, EventSystem
│   │   ├── data/                 # NPCs, wardrobe, missions, vehicle specs, shop goods
│   │   ├── scenes/               # MainScene, CityScene, InteriorScene, LoadingScene
│   │   ├── player/               # Player rig, movement, animation, interactions
│   │   ├── vehicles/             # VehicleManager, CarFactory, Boat & Aircraft controllers
│   │   ├── world/                # WorldManager, Environment, Water/River, District, Interiors
│   │   ├── traffic/              # TrafficManager, TrafficSignals, RailwaySystem
│   │   ├── npcs/                 # NPCManager, WildlifeManager
│   │   ├── missions/             # MissionManager
│   │   └── systems/              # Audio, Camera, Collision, DayNight, Navigation, Save, Weather
│   └── ui/
│       ├── components/           # Reusable buttons, modals, confirm dialogs, keycaps
│       ├── layout/               # UIOverlay with lazy-loaded heavy modals
│       ├── main-menu/            # MainMenu, IntroCinematic, StoryAboutModal
│       ├── hud/                  # GameHUD, Minimap, TutorialOverlay
│       ├── pause-menu/           # PauseMenu (genuinely freezes simulation)
│       ├── map/                  # FullMapModal (zoom, pan, legend, waypoints)
│       ├── smartphone/           # SmartphoneUI (9 apps incl. live Camera & Gallery)
│       ├── vehicle-dashboard/    # Separate dashboards for Cars, Planes, and Boats
│       ├── inventory/            # InventoryModal (categorized items, consume/heal)
│       ├── character/            # CharacterModal (wardrobe customization + profile)
│       ├── settings/             # SettingsModal (Graphics, Audio, Controls, Gameplay)
│       └── interactions/         # Dialogue, Shops, ATM, Hospital, SaveSlots, TouchControls
└── tests/
    ├── systems/                  # Core game system unit tests
    └── ui/                       # UI component tests
```

---

## Main Game Systems

- **GameManager (`src/game/core/GameManager.js`)**: Central orchestrator running at 60fps via R3F `useFrame`, managing simulation pause/resume, input dispatch, and throttled UI snapshots (~10Hz) so React does not re-render every frame.
- **World & Interiors (`src/game/world/`)**: Expanded Greater Panipat city (`WORLD_BOUNDS = 640`) featuring the core city grid, river & bridges, lakeshore ghat, airport, civic district, **Barsat Road**, **UNITY ONE MORE Mall & PVR Cinema**, **Sewah Bus Stand**, **Tau Devi Lal Park**, **Model Town East**, **Sector 11–12**, **Industrial Area**, **CBI (City Bank of India)**, **PNB**, **PDFC Bank**, and commercial shops with automatic roof culling and proximity-based point-light budgeting.
- **Vehicles (`src/game/vehicles/`)**: Road vehicles (`sport`, `suv`, `hatch`, `auto`, `tractor`, `truck`, `bus`, `bike`, `scooter`, `van`), 2 flyable aircraft (`Light aircraft`, `Airliner`), and 8 boats across lake & river.
- **Traffic & Railways (`src/game/traffic/`)**: Complete connected dual-track perimeter railway loop around Panipat (`RailwayNetwork.js` & `RailwaySystem.js`) serving 4 distinct stations (**Panipat North**, **Panipat East**, **Panipat South**, **Panipat West**) with 4 bidirectional trains, 8 block signals per track, 6 crossing barriers, platform passengers, scheduled city buses, junction traffic lights, and police/ambulance emergency response.
- **Vehicles (`src/game/vehicles/`)**: Detailed multi-part 3D Hatchbacks, Sedans, SUVs, Executive Sedans, Sport Coupes, Auto-Rickshaws, Scooters, Commuter/Sports Bikes, Haryana Roadways/City/Tourist Buses, Cargo/Container/Delivery Trucks, Farm Tractors, 2 flyable aircraft, and 8 boats.
- **Characters (`src/game/player/`, `src/game/npcs/`)**: Articulated human rigs with knee/elbow joints, diverse Indian clothing (Salwar suits, Sarees, School uniforms, Office, Police, Railway staff, Shopkeepers, Delivery), and natural walking/talking/phone-use/waiting animations.
- **Missions & Phone (`src/game/missions/`, `src/ui/smartphone/`)**: Story missions, phone-triggered side quests, incoming call rings, SMS choices, and live WebGL screenshot capture into Arjun's Gallery.

---

## Extending the Game

### Add a New Vehicle
1. Add its physical/handling spec (`w`, `l`, `h`, `sp`, `ac`, `c`, `label`) in `src/game/data/vehicles/vehicleSpecs.js` under `CAR_TYPES`.
2. Spawn it inside `VehicleManager.spawnParkedCars()` in `src/game/vehicles/VehicleManager.js` (or add its type to `TrafficManager` traffic pools).

### Add a New Building or Interior
1. Add the building coordinates to `MAP_POIS` (and `ROOM_LOCATIONS` if enterable) in `src/constants/worldLocations.js`.
2. Build its exterior in `src/game/world/buildings/CityDistrictBuilder.js` or a hollow enterable shell via `addShell()` in `src/game/world/interiors/InteriorsBuilder.js`.
3. Register its entrance/exit door in `InteractionSystem.doors` (`src/game/systems/InteractionSystem.js`) and any interior interaction spots via `interactionSystem.addSpot()`.

### Add a New Mission
1. Add a core mission to `CORE_MISSIONS` or a side mission to `SIDE_MISSIONS` and `PHONE_STORY_EVENTS` in `src/game/data/missions/missionsData.js`.
2. `MissionManager` automatically tracks progress, renders target beams, awards cash/reputation, and displays it on the HUD & Smartphone Missions app.

### Add a New UI Component
1. Create your React component under `src/ui/<feature>/`.
2. Subscribe to game state cleanly with `useGame()` (`src/hooks/useGame.js`) and invoke `gameManager` methods for actions.
3. Mount it in `src/ui/layout/UIOverlay.jsx` (use `React.lazy` if it is a heavy modal).

### Asset Organization
- Procedural materials and canvas textures live in `src/utils/proceduralTextures.js` (with built-in caching).
- Static assets (icons, future `.glb` models, textures, or audio files) belong in `public/assets/` organized by `models/`, `textures/`, `audio/`, and `fonts/`.
