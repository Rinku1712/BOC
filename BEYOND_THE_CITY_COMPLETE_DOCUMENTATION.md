# BEYOND THE CITY — Complete Technical Documentation & Project Analysis

> **Inspection Baseline & Repository State Notice**
> - **Repository Root:** `c:\Users\Rinku\OneDrive\Desktop\gameSs`
> - **Latest Commit (`HEAD`):** `3b032d643601a7d4155caf08d5d5de6971d8fbc9` (`"fourth commit"`, `Sun Dec 20 13:09:22 2026 +0530`)
> - **Working Tree State During Inspection:** 10 uncommitted modified files in `src/` (`git status -s` — in-progress optimization edits from prior debugging). No existing files were modified during this analysis; this document strictly reports verified source code, build configuration, profiling telemetry, and test outputs on disk.
> - **Latest Observed Test Run (`npm test`):** **33 passed, 2 failed** out of 35 tests across 2 test suites (`tests/ui/uiComponents.test.jsx` 7/7 passed; `tests/systems/gameSystems.test.js` 26/28 passed — 2 failures on lines 622 & 1176 because uncommitted `DEFAULT_SETTINGS.preset` in `src/constants/gameConstants.js` is `'auto'` while those tests still assert `'low'`).

---

## 1. Game Overview

### 1.1 Game Concept & Purpose
**BEYOND THE CITY** (`package.json` `name: "beyond-the-city"`, `version: "2.0.0"`) is a browser-based, single-player 3D open-world life, driving, and city-exploration game set in Haryana, India. The player controls **Arjun (22)**, who steps off a bus in Panipat with **₹500** (`createInitialPlayerState()` in `src/game/core/GameState.js`) and explores a continuous multi-city region spanning **Panipat**, **Karnal**, and **Sonipat**.

Gameplay combines:
- Third-person on-foot exploration (walking, sprinting, jumping, swimming, sitting, sleeping, entering buildings/shops/malls/showrooms).
- Multi-modal vehicle operation: 22 road vehicle specs (cars, EVs, SUVs, scooters, motorcycles, superbikes, auto-rickshaws, Haryana Roadways & e-Buses, cargo/container/delivery trucks, tractor), 2 aircraft (light propeller aircraft & jet airliner), and 5 boat types (8 spawned watercraft).
- Story missions, phone-triggered side quests, NPC dialogues, collectibles (10 Blue Orbs & 7 Landmarks), shopping/banking/medical economy, dealership vehicle purchasing, highway toll booths, and automated traffic police e-Challans.

### 1.2 Genre & Gameplay Style
- **Genre:** 3D Open-World Action / Life & Driving Simulation (inspired in structure by GTA-style open-world exploration adapted to a North Indian / Haryana setting).
- **Camera & Controls:** Third-person follow camera (3 zoom presets via `C` key, pointer-lock mouse look on desktop, touch drag look + virtual joystick on mobile landscape).
- **Backend / Multiplayer:** **None.** The application is a 100% client-side static React + WebGL SPA. All persistence uses browser `localStorage` (`src/services/storageService.js`).

### 1.3 Technologies, Frameworks & Libraries
Verified from `package.json`:

| Dependency | Version | Role |
|---|---|---|
| `react` / `react-dom` | `^18.3.1` | UI layer, overlays, menus, HUD, modals |
| `three` | `^0.170.0` | Procedural 3D meshes, `InstancedMesh`, PBR materials, WebGL rendering, procedural `CanvasTexture` |
| `@react-three/fiber` | `^8.17.10` | `<Canvas>` mounting and `useFrame` 60fps simulation tick (`src/game/scenes/CityScene.jsx`) |
| `@react-three/drei` | `^9.117.3` | Declared in `package.json` (core scene currently mounts native `THREE` objects imperatively rather than JSX primitives) |
| `lucide-react` | `^0.468.0` | Vector UI icons across HUD, Smartphone, Pause Menu, Settings, Dashboards |
| `vite` | `^6.0.3` | Dev server & production bundler (`vite.config.js`) |
| `@vitejs/plugin-react` | `^4.3.4` | React Fast Refresh & JSX transform |
| `vitest` | `^2.1.8` | Unit & integration test runner (`vitest.config.js`) |
| `jsdom` | `^25.0.1` | DOM test environment for Vitest |

### 1.4 Project Architecture & Folder Structure
**Architecture Pattern:** Imperative Simulation Core decoupled from React UI (`ARCHITECTURE.md`, `src/game/core/GameManager.js`, `src/app/providers/GameProvider.jsx`):
- React Three Fiber (`MainScene.jsx` -> `CityScene.jsx`) mounts `<Canvas>` once and invokes `gameManager.tick(delta)` inside `useFrame`.
- All Three.js objects, vehicle physics, AI traffic, trains, NPCs, day/night sky, and collisions mutate Three.js objects directly in memory with **zero per-frame React state updates**.
- `GameManager` communicates discrete events (`toast`, `loadingScreen`, `cinematicState`) and throttled state snapshots (`emitSnapshot`, every `160 ms` on Low or `95 ms` on Medium/High) over `EventSystem` (`src/game/core/EventSystem.js`) to `GameProvider.jsx`.

```text
c:\Users\Rinku\OneDrive\Desktop\gameSs\
├── index.html                           # Vite entry HTML (Google Fonts + /src/app/main.jsx)
├── package.json                         # Dependencies & npm scripts (dev, build, preview, test)
├── vite.config.js                       # Vite build & manualChunks (three, r3f)
├── vitest.config.js                     # Merged Vite + Vitest jsdom config
├── ARCHITECTURE.md / README.md          # Existing project docs
├── public/
│   ├── favicon.svg                      # App icon
│   └── manifest.webmanifest             # PWA manifest (landscape orientation hint)
├── src/
│   ├── app/                             # App.jsx, main.jsx, GameProvider.jsx
│   ├── constants/                       # gameConstants.js, keyBindings.js, worldLocations.js
│   ├── context/                         # GameContext.jsx
│   ├── hooks/                           # useGame.js, useKeyboardControls.js
│   ├── services/                        # storageService.js (localStorage JSON wrapper)
│   ├── styles/                          # global.css (40 KB dark-glass UI & mobile landscape CSS)
│   ├── utils/                           # math.js, mapRenderer.js, mobileOrientation.js, proceduralTextures.js
│   └── game/
│       ├── core/                        # GameManager.js, GameState.js, GameConfig.js, EventSystem.js
│       ├── data/                        # npcsData.js, wardrobeData.js, missionsData.js, showroomCatalog.js, vehicleSpecs.js, shopGoods.js
│       ├── missions/                    # MissionManager.js
│       ├── npcs/                        # NPCManager.js, WildlifeManager.js
│       ├── player/                      # Player.jsx, PlayerController.js, PlayerAnimation.js, PlayerMovement.js, PlayerInteraction.js
│       ├── scenes/                      # MainScene.jsx, CityScene.jsx, InteriorScene.jsx, LoadingScene.jsx
│       ├── systems/                     # Audio, Camera, Challan, Collision, DayNight, Interaction, Navigation, Performance, Save, Weather, WorldStreaming
│       ├── traffic/                     # RailwayNetwork.js, RailwaySystem.js, TrafficManager.js, TrafficSignals.js
│       ├── vehicles/                    # VehicleManager.js, VehicleController.js, cars/CarFactory.js, aircraft/AircraftController.js, boats/BoatController.js
│       └── world/                       # WorldManager.js + buildings/, environment/, interiors/, landmarks/, water/
├── src/ui/                              # character/, components/, hud/, interactions/, inventory/, layout/, main-menu/, map/, pause-menu/, settings/, smartphone/, vehicle-dashboard/
└── tests/
    ├── systems/gameSystems.test.js      # 28 integration/system tests
    └── ui/uiComponents.test.jsx         # 7 SSR React UI & mobile tests
```

*(Note: Root directory also contains unreferenced scratch/reference artifacts: `Beyond the City (1).html`, `images.jpeg`, `images (1)-(5).jpeg`, `Screenshot 2026-12-08 *.png`.)*

---

## 2. All Implemented Features

### 2.1 Cities & Environments
- **Panipat (Central City, `x: -460..+620, z: -460..+540`):** Flat Haryana plains (`3100×3100` ground plane in `EnvironmentBuilder.js` — zero mountains in Panipat or regional zones). Includes inner 7×7 grid (`GRID_RANGE = [-3..3]`, `GRID_STEP = 44`), Central Plaza fountain (`0, 0`), Sabzi Mandi (`60, -152`), Civic District, Panipat Airport (`0, 238` + runway `x: -108..+195, z: 290`), Yamuna Canal river & Lake (`LAKE_CENTER = { x: 170, z: 140 }`), Old Village (`-195, 172`), Babarpur Village & Johad (`-320, -225`), Barsat Road (`z = 0, x = 295..535`), Model Town East, Sector 11–12, Industrial Area, Tau Devi Lal Park (`395, -225`), Sewah Bus Stand (`120, 492`), and 3 showrooms.
- **Karnal (North City, `z: -1240..-800`, `KARNAL_CENTER = { x: 0, z: -1020 }`):** Built in `RegionalCitiesBuilder.js` (`buildRegionalCities`). Features Mall Road (`x = 0`), Sector 12 Spine (`x = 120`), Kunjpura Commercial Market (`z = -960`), Karna Lake & Green Park (`-205, -1000`), Karnal City Bus Stand (`185, -1172`), Kalpana Chawla Govt Hospital (`180, -998`), Dyal Singh School (`180, -912`), PNB/CBI Bank & ATM (`55, -1005`), IndianOil Petrol Pump (`-58, -912`), Karnal Haveli Dhaba (`-62, -832`), 18 residential houses, and Karnal Railway Station (`0, -1104`).
- **Sonipat (South City, `z: +800..+1230`, `SONIPAT_CENTER = { x: 0, z: 1020 }`):** Built in `RegionalCitiesBuilder.js`. Features West Industrial Ave (`x = -195`), Atlas Chowk & Station Link (`x = -80`), Civil Lines (`x = 100`), Sector 14 (`x = 210`), Murthal NH-44 Paratha Dhaba Hub (`56, 810`), Sonipat Bus Stand (`-118, 1176`), Sonipat Civil Hospital (`155, 988`), Hindu College (`155, 892`), PDFC Bank & ATM (`-108, 992`), Atlas Road Market (`z = 940`), Bharat Petroleum (`56, 875`), residential colonies, and Sonipat Railway Station (`0, 1104`).

### 2.2 Roads, Flyovers & Inter-City Connectivity
- **Panipat Road Network (`src/game/world/environment/EnvironmentBuilder.js`):** 49 explicit road segments in `PANIPAT_ROAD_SEGMENTS` (7×7 core grid `[-132..+132]`, Civic Spine `x = 190`, East Inner Bypass `x = 244`, West Station Spine `x = -188`, East Station Spine `x = 295`, South Ring `z = 350`, Sewah NH-44 `z = 460`, Sector 11–12 North Blvd `z = -275`, Barsat Road 16m divided boulevard `z = 0, x = 295..535`, two river bridges at `z = 44` & `z = 132`, and rural NW loop `x = -425, z = -440`).
- **Flyovers & Elevated Expressway (`PANIPAT_FLYOVERS` & `evaluateFlyoverAt` in `src/game/systems/CollisionSystem.js`, rendered in `EnvironmentBuilder.js`):**
  1. `north_rail_flyover` (`x = 132`, `z: -236..-136`, deck `y = 6.4m`) — North-East ROB crossing over North rail loop.
  2. `city_spine_flyover` (`x = 88`, `z: -38..+126`, deck `y = 6.0m`) — Sector 13–14 City Flyover.
  3. `haryana_elevated_main` (`x = 295`, `z: -854..+834`, deck `y = 6.8m`, twin curb portal piers via `InstancedMesh`, barrier openings at `z = [-26..-16]` and `[16..26]`) — NH-44 / Haryana Elevated Expressway connecting Karnal, Panipat, and Sonipat.
  4. `panipat_entry_ramp` & `panipat_exit_ramp` (`z = -21` & `z = +21`, `x: 300.2..410`, deck `y = 6.8m`, `openStartCap: true`) — Barsat Road elevated slip ramps connecting ground Barsat Road (`x = 416` feeder) onto the Elevated Expressway.
- **Regional Highways (`REGIONAL_ROAD_SEGMENTS` in `RegionalCitiesBuilder.js`):**
  - Panipat ↔ Karnal NH-44 GT Road (`x = -120, z: -1210..-440`)
  - Panipat ↔ Sonipat NH-44 GT Road (`x = 0, z: 455..1046`)
  - Haryana Eastern Expressway North (`x = 295, z: -1210..-270`) & South (`x = 295, z: 170..1190`)
  - NH-44 Karnal Interchange Link (`z = -580, x: -126..300`) & Sonipat Interchange Link (`z = 590, x: -5..300`)
- **Toll Plazas (`src/game/world/landmarks/TollPlazaBuilder.js`):** Three functional 4-lane NHAI toll plazas (`karnal_toll` at `-120, -355`, `karnal_entry_toll` at `-120, -685`, `sonipat_entry_toll` at `0, 690`) with animated red/white boom barriers, dynamic vehicle colliders (`col.h = 4` when closed, `-1` when open), fare exemption for bikes/scooters/police/ambulances, ₹40 car / ₹80 bus-truck toll collection (`[E]`), FASTag/Cash signage, and automatic AI traffic booth stops.

### 2.3 Green Buses & Intercity/City Routes
Implemented in `TrafficManager.initScheduledBuses()` (`src/game/traffic/TrafficManager.js`):
1. **Panipat e-Bus Depot (`CityDistrictBuilder.js`, `219, -22`):** Separate from Sewah Bus Stand; bronze-brown fascia, green `e` emblem, stainless digital schedule kiosk (`Depot to Gharaunda / City`), EV charger pedestals, 4 bays. Spawns 4 scheduled `ebus` / `hrgreen` buses (`अस्पताल`, `करनाल इंटरसिटी`, `घरोंडा e-BUS`, `सोनीपत एक्सप्रेस`) operating along Civic Spine `x = 190` with boarding passengers (`npcManager.spawnStationPassenger`).
2. **SEWAH BUS STAND (`ExpandedLandmarksBuilder.js`, `120, 492`):** 68m terracotta-canopy terminal with colonnade pillars, Indian flag, 6 bays (`DELHI`, `KARNAL`, `CHANDIGARH`, `ROHTAK`, `HISAR`, `PANIPAT CITY`), lazy-loaded interior (ticket counter, waiting benches, tea stall, ATM). Spawns 6 buses (`hrgreen`, `bus`, `privatebus`) serving Barsat Road (`[360,460] -> [360,0] -> [515,0]`) and Airport (`[205,460] -> [205,250] -> [0,250]`).
3. **3 Dedicated Inter-City Green Haryana Roadways Routes (`hrgreen` livery in `CarFactory.js` `buildHaryanaRoadwaysGreenBus`):**
   - `Panipat ↔ Karnal NH-44 Green Express` (Karnal Bus Stand `185, -1160` ↔ NH-44 `-116` ↔ Central Chowk ↔ Sewah Bus Stand `82, 474`).
   - `Panipat ↔ Sonipat NH-44 Green Express` (Sonipat Bus Stand `-118, 1164` ↔ NH-44 `4` ↔ Sewah Bus Stand `71, 474`).
   - `Karnal ↔ Sonipat Expressway Green Deluxe` (Karnal Bus Stand `196, -1160` ↔ Eastern Expressway `x = 292` ↔ Panipat Barsat turn `335, 6` ↔ Sonipat Bus Stand `-107, 1164`).
4. **Animated Bus Behavior (`TrafficManager.js:595-681`):** Dwell/boarding phases (`doorPivot.rotation.y` swings open while dwelling), air-brake sound (`audioSystem.playAirBrake`), arrival toast notifications within `95m`, horn honking & braking behind player car.

### 2.4 Railway Network, Stations & Train System
Implemented across `RailwayNetwork.js`, `RailwaySystem.js`, and `gameConstants.js`:
- **Connected Track Loops (4 tracks):**
  - Tracks `0` (Inner CW) & `1` (Outer CCW, `8m` offset): Panipat Perimeter Loop (`RAIL_LOOP`: `westX: -150, eastX: 256, northZ: -182, southZ: 312, innerRadius: 36`).
  - Tracks `2` (CW) & `3` (CCW): Inter-city Regional Mainline (`REGIONAL_RAIL_LOOP`: `westX: -150, eastX: 615, northZ: -1100, southZ: 1100`), sharing the Panipat West Trunk (`x = -150 / -158`) seamlessly with Tracks 0 & 1 and linking Panipat West ↔ Karnal ↔ Sonipat.
- **6 Full 3D Railway Stations:**
  1. `Panipat North Station` (`PNP-N`, `0, -186`, clock tower)
  2. `Panipat East Station` (`PNP-E`, `260, -66`, curved steel arch)
  3. `Panipat South Station` (`PNP-S`, `0, 316`, glass atrium)
  4. `Panipat West Station` (`PNP-W`, `-154, -70`, heritage sandstone dome)
  5. `Karnal Railway Station` (`KUN`, `0, -1104`, emerald dome + twin cupolas)
  6. `Sonipat Railway Station` (`SNP`, `0, 1104`, red-brick arch + sky atrium)
  - Each station has 3 platforms (`PF 1–3`), canopy roofs, benches, Foot Overbridge (FOB) with ramps/stairs (`y = 6.38m`), ticket counter & vending machines, forecourt parking lot, taxi/auto/bus shelter, `vehicleOnly` platform barriers, pedestrian doorway corridors, waiting/boarding passengers, Station Master, Security, and Vendor.
- **6 Active Trains (`TRAIN_DEFS` in `RailwaySystem.js`):** 1 locomotive + 4 coaches each (`~58m` total train length): `Panipat Shatabdi Express`, `Panipat Ring Local`, `Haryana Superfast`, `Janata Express`, `Kalka–Karnal–Sonipat Shatabdi`, `Delhi–Sonipat–Karnal Intercity`.
- **Signals, OHE & Crossings:** 8 block signals per Panipat track + 16 per regional track (red/yellow/green occupancy updates in `updateSignals()`), instanced OHE masts/arms/catenary wires, 2 turnout switch assemblies (`-154, -182` and `-154, 312`), and 16 road-rail level crossings (`ALL_RAILWAY_CROSSINGS`: 7 Panipat + 9 Regional) with animated barrier arms, blinking red warning lamps, crossing bell dings, and dynamic road colliders.
- **Train Anti-Overlap & Reservation (`RailwaySystem.js`):** `isPlatformOccupied(stationId, trackChannel, ignoreTrain)` checks `dwellStationId`, `reservedStopId`, and `<54m` coach proximity (ignoring upstream `waitingAtStop` trains to prevent departure deadlocks); arriving trains hold at `92m` upstream; anti-tunneling snap (`prevApproachDist <= moveAmt + 2.6`) prevents high-speed express trains stepping past platform stops; same-track headway (`>93m` center-to-center) and West Trunk cross-track coach separation are enforced.

### 2.5 Vehicles, Traffic & Police e-Challan System
- **Vehicles (`vehicleSpecs.js`, `CarFactory.js`, `VehicleManager.js`):**
  - 22 `CAR_TYPES` specs rendered via procedural multi-part 3D assemblies (`buildPassengerCar`, `buildTwoWheeler`, `buildAutoRickshaw`, `buildHaryanaRoadwaysGreenBus`, `buildEBus`, `buildBus`, `buildTruckOrTractor`).
  - Parked vehicles at Central Plaza, Sabzi Mandi, Airport, Hospital, all 4 Panipat stations, Sewah Bus Stand, UNITY ONE MORE Mall, and Tau Devi Lal Park.
  - Ownership & Showroom Delivery (`VehicleManager.spawnOwnedVehicle`, `restoreOwnedVehicles`): Vehicles purchased at showrooms persist in `player.ownedVehicles` across saves and reloads.
  - **Vehicle Controllers (`VehicleController.js`, `AircraftController.js`, `BoatController.js`):** Sub-stepped car collision resolution, flyover ramp slope pitching (`evaluateFlyoverAt`), spring-damper pitch/roll suspension, fuel consumption & refuel at Petrol Pump (`₹50`), repaint (`X`), headlights (`H`: Auto / Low / High / Off), horn (`B`), brake/reverse/turn indicators, aircraft throttle/pitch/roll/landing gear (`G`) & stall advisories, and boat buoyancy/waves/wake particles (`BoatController.js`).
- **Ambient & Highway Traffic (`TrafficManager.js`):**
  - East-west city traffic (`ai` on `z = 44`, `ai2` on `z = -88, 88, 132`, Barsat Rd `z = 0`, Sewah `z = 460`, Karnal `z = -960, -1040`, Sonipat `z = 940, 1040`), `flyoverCars`, Barsat `interchangeCars`, and NH-44 `tollCars`.
  - Oriented segment-capsule car-vs-car collision physics (`bumpCar`) with tangential slide, suspension impulse, and AI `impactPause`.
  - Emergency dispatch (`triggerIncident`): Ambulance (`hospital`) & Police (`-44, 44`) drive to incident scenes when pedestrians are hit (`Space`/wanted star system).
- **Police Traffic e-Challan System (`src/game/systems/ChallanSystem.js`):**
  - Patrol police cruiser along `z = -41.5/-46.5`, 7 static traffic police posts, 14 monitored `SIGNAL_JUNCTIONS`, 5 `NO_PARKING_ZONES`.
  - Detects and fines 5 violations (exempting police, ambulances, boats, planes, and elevated flyovers `vy >= 1.5`):
    1. **Red Light Jump:** `₹1,000` (`45s` cooldown)
    2. **Closed Railway Crossing Violation:** `₹1,500` (`35s` cooldown)
    3. **Overspeeding** (`> 55 km/h` for `>= 1.4s` in Panipat Grid or Barsat Rd): `₹1,000`
    4. **Wrong-Side Driving** (against India LHT on NH-44/Barsat Rd/Sewah): `₹1,000`
    5. **No-Parking Zone Stop** (`>= 4.5s` inside intersection box): `₹500`
  - Notifications appear in `GameHUD.jsx`, and challans can be viewed and paid individually or in bulk (`payChallan`, `payAllChallans`) via the Smartphone **Challans** app (`SmartphoneUI.jsx`).

### 2.6 Pedestrians, NPCs & Wildlife
- **Articulated Human Rigs (`NPCManager.js` `createPersonRig`):** Shared geometries (`cranium`, `eye`, `brow`, `nose`, `ear`, `stache`, `pagriBase`, `pagriCrown`, `cap`, `cane`, upper/lower arm & leg segments with elbow/knee joints) and 11 clothing role presets (`casual`, `salwar`, `saree`, `office`, `student`, `police`, `railway`, `shopkeeper`, `delivery`, `haryanvi`, `kid`).
- **Populations & AI:**
  - 5 Story Dialogue NPCs (`Kabir`, `Maya`, `Rahul`, `Vikram`, `Sharma Ji`) around Central Plaza (`npcsData.js`).
  - `16` core grid sidewalk walkers (`people`), `12` Sabzi Mandi shoppers/crate carriers (`mandiWalkers`), `39` district & regional street walkers (`districtWalkers` across Civic District, Mall, Barsat Rd, Karnal & Sonipat), `staticPeople` (airport travelers, bank/shop staff, security guards, traffic police, station masters), and `stationPassengers` (wait/board/alight state machine for both trains & buses).
  - Vehicle & static obstacle avoidance (`avoidVehiclesAndWalls`) and local peer personal-space separation (`0.85m` radius) on `districtWalkers`.
- **Wildlife (`WildlifeManager.js`):** 14 circling birds (`birds`), 1 high-altitude ambient airplane (`ambientPlane`), 9 rural cows (`cows` at Panipat Old Village, Karnal & Sonipat outskirts), and street dogs (`dogs` fleeing when player approaches `<5m`).

### 2.7 Houses, Markets, Landmarks, Showrooms & Enterable Interiors
- **Residential Houses (`EnvironmentBuilder.js` `buildIndianBuilding` & `RegionalCitiesBuilder.js` `buildCityHouse`):**
  - 4 architectural tiers: Small Indian Houses (brick plinth, iron gates, window grilles, courtyard), Middle-Class 2–3 floor homes (balconies, split AC condensers, mumty staircase room, rooftop water tanks), Modern Independent Kothis (portico columns, front lawn, illuminated gate pillars, boundary walls), and Haryana Rural Village Houses (`chabutra` veranda, terracotta awning, `charpai`, water `matka`).
  - Located across Panipat inner blocks, Model Town East, Sector 11–12, SW Civil Colony, Southwest Village, Babarpur NW Village, plus Karnal & Sonipat colonies.
- **Commercial Markets & Shops (`ExpandedLandmarksBuilder.js`, `InteriorsBuilder.js`, `RegionalCitiesBuilder.js`):**
  - Panipat: **Sabzi Mandi** (`60, -152`, instanced crates/produce/vendors), **Sharma Dairy & Kirana** (`22, -28`), **Barsat Road Market** (8 lazy-loaded shops: Panipat SuperMart, Haryana Vastra Emporium, Arora Mobiles & Electronics, Bikaner Sweets & Cafe, Jeevan Pharmacy, Royal Cuts Salon, Vidya Pustak Kendra, Panipat Home & Footwear), **Petrol Pump** (`172, 38`).
  - Karnal: **Kunjpura Commercial Market** (7 shops incl. Basmati Mart, sweets, electronics, mobile repair) + **Karnal Haveli Dhaba** + Petrol Pump.
  - Sonipat: **Atlas Road Market** (7 shops incl. Atlas Cycle & Sports, Gupta Textiles, Murthal Chai & Paratha) + **Murthal Paratha Dhaba Hub** + Petrol Pump.
- **Major Landmarks & Showrooms:**
  - **UNITY ONE MORE Mall + Integrated PVR Cinema (`562, 0`):** Reference-inspired facade with charcoal towers, curved pergola arch, centered PVR Cinemas lightbox, Food Plaza & Fashion banners, lazy-loaded 2-screen/lobby/food-court interior, dynamic 2D canvas short film on `pvrScrCanvas` (`Arjun, Pehla Kadam`), interactive ticket (`₹150` / `openCinemaTicket`) & popcorn counters.
  - **Tau Devi Lal Park (`395, -225`):** Archway entrance, 24–28m jogging ring + cross tracks, 4 animated joggers, central musical fountain, benches, children's play area, Open Gym (stamina/HP workout spot), washrooms, drinking water & chaat kiosk.
  - **3 Lazy-Loaded Vehicle Dealerships (`DealershipBuilder.js`, `showroomCatalog.js`):**
    1. **BYE MOTORS** (`562, -78`, Silver/Cyan glass canopy, delivery bay — Bye Swift Pulse, Bye Aero Sedan, Bye Volt EV Fastback, Bye Horizon AWD).
    2. **ANDHIERA MOTORS** (`-24, 418`, NH-44 — Andhiera Royale 7 MPV, Andhiera Sovereign, Andhiera Apex GT Sport).
    3. **SUPER BIKE** (`562, 78`, Panipat — Apex 200N Naked, Terra 450 ADV, Blaze 600RR Sportbike, Urban Glide 125 Scooter).
  - **Banks & Working ATMs:** CBI (Civic District & Sewah Branch), PNB (`495, -35`), PDFC (`495, 35`), Karnal PNB/CBI (`55, -1005`), Sonipat PDFC (`-108, 992`), plus standalone ATMs with Cash Deposit/Withdraw (`₹100 / ₹500 / ₹1,000`).
  - **Government Hospital (`172, -127` in Panipat + Karnal & Sonipat hospitals):** Interior ward, beds, doctor NPC, free/paid healing (`HospitalModal.jsx`) and first-aid kits.
  - **Religious Places:** Spine Road Mandir (`219, 40`) and Yamuna Ghat Temple (`90, 145`) with `vehicleOnly: true` sandstone bollards blocking vehicles while allowing pedestrians inside.

### 2.8 Player Controls, Audio & UI Systems
- **Player Rig & Physics (`PlayerController.js`, `PlayerMovement.js`, `PlayerAnimation.js`):** Walk (`5 m/s`), Sprint (`9 m/s`, consumes stamina `st`), Swim (`0.5x`), Jump (`vy = 7.5`), sub-stepped 3D collision (`resolveEntity`), sitting/sleeping (`sitDown`/`standUp`), and authentic bike-riding attachment (`animatePlayerRig` poses Arjun on the saddle with hands on handlebars and body leaning with bike turns/pitch/roll).
- **Keyboard Bindings (`keyBindings.js`, `GameManager.js`):** `WASD`/Arrows move/drive, `Shift` sprint, `Space` jump/handbrake/plane engine start, `E` interact/enter vehicle/pay toll, `F` doors/boats/aircraft, `B` horn, `H` headlights, `X` repaint, `C` camera zoom, `V` plane camera, `G` landing gear, `M` full map, `P` smartphone, `Tab` inventory/character, `Y` toggle rain, `T` cycle time speed (`1x`/`5x`/`0x`), `Esc` pause/close modal. Rebindable in Settings.
- **Multi-Bus Web Audio Engine (`src/game/systems/AudioSystem.js`):**
  - Pure Web Audio API procedural synthesis (zero external `.mp3`/`.wav` downloads): Master limiter compressor -> 6 independent mixer buses (`musicGain`, `vehicleGain`, `hornGain`, `envGain`, `dialogueGain`, `sfxGain`).
  - **Nostalgic Music Score:** 8-bar progression (`NOSTALGIA_BARS`) synthesizing acoustic guitar arpeggio, felt piano motif, bansuri flute phrases with vibrato, and tanpura pad across `exploration`, `driving`, and `emotional` moods, with automatic dialogue ducking.
  - **Spatial Vehicle Horns & Ambience:** Distance-attenuated stereo-panned horns for 5 classes (`car`, `auto`, `bike`, `bus`, `truck`), train horns, bus air brakes, station chimes, wind filter scaled to speed, daytime bird chirps, market hum, rain & thunder.
- **UI Suite (`src/ui/`):**
  - **Main Menu (`MainMenu.jsx`, `IntroCinematic.jsx`, `StoryAboutModal.jsx`):** Prologue cinematic with skippable captions, Continue, New Game (with overwrite confirm), Load Game, Settings, Controls, Story, Credits, Exit Screen.
  - **Game HUD (`GameHUD.jsx`, `Minimap.jsx`, `TutorialOverlay.jsx`):** Top-left HP/Stamina/REP/Wanted; top-right Cash/Location/Time/Weather + optional FPS/Memory telemetry badge + Waypoint + contextual Railway Station ETA panel + Closed Crossing warning + e-Challan toast; bottom-left circular radar Minimap; bottom-right active Mission tracker.
  - **Full-Screen Map (`FullMapModal.jsx`, `mapRenderer.js`):** Pan/zoom canvas map covering all 3 cities (`±1520`), real-time player arrow, 6 live trains, 40+ POIs, waypoint pin placement, and filter legend.
  - **Pause Menu (`PauseMenu.jsx`):** Genuine simulation freeze (`stepSimulation` bypassed, audio ducked/paused), Resume, Restart Current Mission, Restart Game, 3 Save/Load Slots, Map, Character, Inventory, Settings, Main Menu.
  - **Smartphone UI (`SmartphoneUI.jsx`):** 10 apps: Contacts, Phone (calls trigger story missions/greetings), Messages, Map shortcut, live **Camera** (captures `<canvas>` dataURL screenshot into `localStorage` Gallery up to 12 photos), Gallery, Bank (transaction log), **Challans** (pay single/all fines), Missions, Settings shortcut.
  - **Dashboards (`VehicleDashboard.jsx`):** Strict modal separation — Cars show Speed/Gear/Fuel/Engine/Lights/Cond; Planes show Speed/Altitude/Throttle/Fuel/Gear/Cond/Advisories; Boats show Speed/Engine/Manual or Motor Fuel.
  - **Modals:** `CharacterModal.jsx` (wardrobe purchase & live equip), `InventoryModal.jsx` (consumables + key items), `SettingsModal.jsx` (Graphics, Audio 6-channel sliders, Controls + key rebinding, Gameplay), `ShopModal.jsx`, `AtmModal.jsx`, `HospitalModal.jsx`, `DealershipModal.jsx`, `SaveSlotsModal.jsx`.
  - **Mobile Landscape Mode (`OrientationLockOverlay.jsx`, `TouchControls.jsx`, `mobileOrientation.js`):** Locks/prompts Landscape on touch devices, pauses simulation if rotated portrait, renders virtual left thumbstick + right action/drive/flight buttons.

---

## 3. Game World Details

### 3.1 Cities & Geographic Layout (`WORLD_BOUNDS = ±1520`, i.e., `3040m × 3040m`)
1. **Karnal** (North, centered at `(0, -1020)`): Rice-bowl commercial & civic hub with Karna Lake (`-205, -1000`), Kalpana Chawla Hospital, Kunjpura Market, Karnal Bus Stand (`185, -1172`), Karnal Railway Station (`0, -1104`), and NH-44 Entrance Toll (`-120, -685`).
2. **Panipat** (Center, centered at `(0, 0)`): Core city grid (`±132`), Yamuna Canal (`riverCenterX(z) = -240 + 10*sin(0.02z)`), Lakeshore (`170, 140`), Airport (`0, 238`), Sabzi Mandi (`60, -152`), 4 perimeter railway stations (`PNP-N/E/S/W`), Barsat Road (`z = 0, x = 295..535`), UNITY ONE MORE Mall & PVR (`562, 0`), Tau Devi Lal Park (`395, -225`), Panipat e-Bus Depot (`219, -22`), SEWAH BUS STAND (`120, 492`), 3 showrooms, and Karnal Road Toll Plaza (`-120, -355`).
3. **Sonipat** (South, centered at `(0, +1020)`): Highway & educational hub featuring Sonipat Entrance Toll (`0, 690`), Murthal Paratha Dhaba Hub (`56, 810`), Atlas Market (`z = 940`), Hindu College, Sonipat Civil Hospital (`155, 988`), Sonipat Bus Stand (`-118, 1176`), and Sonipat Railway Station (`0, 1104`).

### 3.2 World Generation & Rendering Pipeline
- **Procedural Construction (`WorldManager.js`):** All 3D geometry is generated procedurally in JavaScript using Three.js primitives (`BoxGeometry`, `CylinderGeometry`, `PlaneGeometry`, `SphereGeometry`, `ConeGeometry`, `DodecahedronGeometry`) and 2D HTML `<canvas>` textures (`createCanvasTexture`, `createSignTexture`, `createPBRTextures` in `src/utils/proceduralTextures.js`). **Zero external `.glb`/`.gltf`/`.png` 3D assets are loaded over the network.**
- **Instanced Meshes:** Used for Panipat trees (`480` trunks, `240` cone canopies, `240` neem canopies, `180` shrubs), regional park trees, streetlights (`poleInst`, `bulbInst`), residential electric poles/wires, Sabzi Mandi crates, railway sleepers & OHE masts/wires, expressway portal piers, airport runway lights, and Civic Spine lamps.
- **Lazy Interior Hydration (`InteriorsBuilder.js`, `ExpandedLandmarksBuilder.js`, `DealershipBuilder.js`):** Interior furniture/props/NPCs inside Arjun's House, Sharma Dairy, Hospital, City Mall, Cinema, Sewah Bus Stand, UNITY ONE MORE Mall, banks, Barsat shops, and 3 dealerships hydrate only when Arjun enters `~95–105m` proximity and toggle `visible = false` beyond `120–130m`.
- **Chunk Streaming (`WorldStreamingSystem.js`):** Divides static meshes into `80m × 80m` spatial chunks (`CHUNK_SIZE = 80`) with 2 LOD tiers (`detail`: `maxSpan <= 7.5` or `lodTier === 'detail'`; `mid`: `< 42m`), dynamically toggling `obj.visible` based on camera XZ distance (`detailCullDist` / `midCullDist`) and freezing static transform matrices (`matrixAutoUpdate = false`).

---

## 4. Technical Details

### 4.1 Key Files Reference
| File | Responsibility |
|---|---|
| `src/game/core/GameManager.js` | Central singleton-like coordinator (1,780 lines): 5-stage async boot, input handling, `tick()`, `stepSimulation()`, pause/save/load, snapshot emitter |
| `src/game/systems/WorldStreamingSystem.js` | `80m` spatial grid chunking, matrix freezing, distance visibility culling, `disposeSceneObject()` |
| `src/game/systems/PerformanceSystem.js` | Hardware detection (`cores`, `memoryGB`, `mobile`, `WEBGL_debug_renderer_info`), FPS/drawCall/triangle/JS-heap tracking, Auto adaptive pixel ratio |
| `src/game/systems/CollisionSystem.js` | Spatial hash (`GRID_CELL = 24`) static AABBs (`resolveEntity`, `resolveVehicle`), `vehicleOnly` blockers, sloped `PANIPAT_FLYOVERS` surface height evaluation |
| `src/game/systems/DayNightSystem.js` | 10 real-minute day/night cycle (7 min day: `720/420`, 3 min night: `720/180`), sky fog/sun/moon/stars, window & streetlamp emissive modulation, optional PMREM env map |
| `src/game/traffic/RailwayNetwork.js` | Track splines (`sampleClockwise`), 6 station facilities & colliders, 16 level crossings, 48 block signals, OHE & turnouts |
| `src/game/traffic/RailwaySystem.js` | 6 active trains, platform reservation/holding, headway separation, crossing gate animation, station ETA telemetry |
| `src/game/traffic/TrafficManager.js` | City & highway AI cars, 13 scheduled buses, flyover/interchange cars, toll cars, capsule-vs-capsule collisions, emergency police/ambulance dispatch |
| `src/game/vehicles/cars/CarFactory.js` | Multi-part procedural 3D builder for all 22 `CAR_TYPES` |
| `src/game/npcs/NPCManager.js` | Articulated human rig builder, walkers across 3 cities, vehicle/wall avoidance, station/bus passenger state machine |
| `src/game/systems/ChallanSystem.js` | Real-time rule monitoring (red lights, closed fataks, overspeeding, wrong side, no parking) & fine ledger |
| `src/game/systems/AudioSystem.js` | Multi-bus Web Audio synthesizer (nostalgic Indian score, vehicle/horn/env/dialogue buses) |
| `src/game/world/WorldManager.js` | Coordinates environment, water, districts, interiors, landmarks, toll plazas, regional cities, dealerships, cinema screen canvas, 2 pooled interior `PointLight`s |

### 4.2 Game Loop (`GameManager.tick(rawDt)`)
1. Guards `!this.initialized`, `tabHidden`, `document.hidden`; clamps `dt = Math.min(rawDt, 0.05)`.
2. Calls `performanceSystem.recordFrame(rawDt, isSimRunning, isAuto, onAdaptiveDrop)` once per second (reads `gl.info.render.calls`, `gl.info.render.triangles`, `performance.memory.usedJSHeapSize`).
3. If `isSimRunning && bootState.coreReady`: runs `stepSimulation(dt)` (advances time, player movement, driving/flying/sailing physics, vehicle/water colliders, NPCs, wildlife, traffic signals, railways, traffic AI, challans, missions, interactions, headlights, contextual audio mood & environment, tutorial).
4. Updates player mesh visual (`playerController.updateVisuals`, keeping Arjun visible on bikes), camera (`cameraSystem.update`), world chunk culling (`worldStreaming.update`), `vehicleManager.updateVisibility`, `dayNightSystem.update`, `weatherSystem.update`, and `worldManager.update` (lazy interiors, toll booms, regional visibility, pooled lights, cinema screen).
5. Throttles UI snapshots (`160 ms` on Low / `95 ms` otherwise) and autosaves every `10,000 ms`.

### 4.3 Physics & Collision Detection
- **Static World Colliders (`CollisionSystem.js`):** Registered into a `24m × 24m` spatial hash grid (`#cells` `Map`). Differentiates `vehicleOnly` colliders (railway tracks, station aprons, temple bollards — block vehicles while allowing Arjun on foot) vs full colliders (`isBlocked`, `resolveEntity` push-out for player/NPCs, `resolveVehicle` oriented 2-point circle/OBB push-out along vehicle heading for cars/bikes/buses/trucks).
- **Elevation & Flyovers:** `getGroundY(x, z, curY)` resolves river bridge curbs, station platform slabs (`+1.0m`), station stair slopes, FOB bridge (`+6.38m`), and `PANIPAT_FLYOVERS` ramps/decks (`+6.0m..6.8m`) without tunneling.
- **Dynamic Vehicle-vs-Vehicle (`TrafficManager.js:834-935`):** Oriented 3-sample segment-capsule test along both vehicles' length/width axes, applying smooth depenetration, directional velocity damping/rebound, and spring-damper pitch/roll impulses (`suspPitchV`, `suspRollV`).

### 4.4 Data Storage & State Management
- All saved data resides in `localStorage`:
  - `beyondthecity.v1` (Autosave) and `beyondthecity.v1.slot1..slot3` (Manual save slots via `SaveSystem.js`).
  - `btc.set` (Settings), `btc.keys` (Custom key bindings), `btc.tut` / `btc.fly` (Onboarding flags), `btc.gallery` (Up to 12 JPEG/PNG camera snapshots).

---

## 5. Current Bugs and Problems

Verified directly from source inspection, Vitest execution, and headless Chrome profiling:

1. **2 Failing Automated Tests on Current Working Tree (`tests/systems/gameSystems.test.js`):**
   - Running `npm test` right now produces **33 passed, 2 failed** (`task-2380`): lines 622 and 1176 assert `loadSettings().preset === 'low'`, whereas uncommitted edits in `src/constants/gameConstants.js` switched `DEFAULT_SETTINGS.preset` to `'auto'` (and `shadows`, `shadowQuality`, `antialias` to `undefined`).
2. **Un-culled Dynamic Systems Behind Main Menu & Unthrottled Boot Rendering (`GameManager.js`, `TrafficManager.js`, `NPCManager.js`, `VehicleManager.js`):**
   - During `_runStagedBoot()`, `TrafficManager`, `NPCManager`, `WildlifeManager`, `VehicleManager`, and `RailwaySystem` spawn all entities across all 3 cities with `visible = true` and do not run initial `updateVisibility(...)` until `stepSimulation()` starts (which only runs *after* clicking New Game/Continue -> Step Out). Consequently, all 106 AI vehicles, parked cars, trains, and ~2,100 NPC meshes remain visible and render behind the Main Menu.
   - `GameManager._indexWorldChunks()` runs **twice** during `_runStagedBoot()` (once at Stage 3 and again at Stage 5).
3. **Tree `InstancedMesh` Mismatch Bug (`EnvironmentBuilder.js` vs `WorldStreamingSystem.js`):**
   - In committed `HEAD` (`3b032d6`), `EnvironmentBuilder.js` split foliage into `leaves` (`CONE_TREES = 240`), `neemLeaves` (`240`), and `shrubs` (`180`), while returning only `{ trunks, leaves, totalTrees: 480 }`. In `HEAD`, `WorldStreamingSystem.applyProfileToWorld()` set `leaves.count = activeTrees` (up to 480 on a 240-capacity `InstancedMesh`!). *(Note: Uncommitted edits on disk in `EnvironmentBuilder.js` and `WorldStreamingSystem.js` have patched this mismatch, though `WorldStreamingSystem` & `EnvironmentBuilder` remain uncommitted.)*
4. **Vehicle Traffic Routing & Stopping Limitations (`TrafficManager.js`):**
   - Ambient `ai` and `ai2` traffic only drives straight along X-axis roads and wraps around (`if (a.x > mxx) a.x = minX`), ignoring N–S roads, intersections turns, and multi-road pathfinding; `ai` and `ai2` check `ewLight` even on N–S or regional Chowks without per-intersection traffic signal coordination.
   - `interchangeCars` and `flyoverCars` yield only to `drivingCar`, not to each other; `tollCars` wrap seamlessly at `minZ`/`maxZ` and pause `0.7s` at toll coordinates without checking actual physical boom barrier openness (`tollPlaza.lanes[].openProgress`).
5. **NPC & Pedestrian Gaps (`NPCManager.js`):**
   - `NPCManager.update()` runs a linear `staticPeople` visibility loop every frame, and `avoidVehiclesAndWalls` pushes walkers sideways `1.9m` around cars/walls without full sidewalk A* pathfinding, so dense intersections or fast-moving trains/bicycles rely on simple proximity checks.
   - In `NPCManager.js`, `districtWalkers` peer spacing checks only `j = i + 1 .. i + 5` (adjacent array indices), so walkers spawned in different city groups never avoid each other.
6. **Rendering & GPU Shader Bottlenecks (`DayNightSystem.js`, Builders, `GameManager.js`):**
   - In `HEAD`, `EnvironmentBuilder` (`box`), `ExpandedLandmarksBuilder` (`addBox`), `TollPlazaBuilder`, and `CarFactory` bypassed material caches (`bumpMap` / per-car `makeMat`), creating **2,283+ unique Materials** and **7,423+ unique Geometries**, triggering massive WebGL GLSL shader compilation stalls.
   - `GameManager.tick()` runs `this.vehicleManager.carController.updateHeadlights(...)` over an array of all cars and calls `worldManager.update(...)` and `dayNightSystem.update(...)` every frame even on the Main Menu.
   - `AudioSystem.updateEnvironment` creates short-lived `OscillatorNode` / `BufferSource` nodes for bird chirps/thunder/horns; `GameManager.dispose()` did not close `AudioContext` in `HEAD` (only stopped interval & zeroed gains).
7. **Mobile & Cross-Browser Issues (`OrientationLockOverlay.jsx`, `TouchControls.jsx`, `MainScene.jsx`):**
   - **iOS Safari:** `screen.orientation.lock('landscape')` is unsupported on iOS Safari (`mobileOrientation.js` catches and falls back to displaying `OrientationLockOverlay`, meaning iOS users must manually rotate their phone and unlock device orientation lock). Fullscreen API (`requestFullscreen`) also fails on iPhone Safari.
   - **Touch vs Pointer Lock (`MainScene.jsx`):** `handleCanvasClick` checks `!window.matchMedia('(pointer:coarse)').matches`; hybrid Windows 2-in-1 touch laptops can fail pointer-lock or misclassify touch/mouse look.
   - **Missing `vercel.json`:** Root has no `vercel.json` SPA fallback rule (`rewrites`) or caching headers for static assets.

---

## 6. Performance Analysis

### 6.1 Root Cause of Severe Hanging & Lag (Measured Telemetry)
During live headless Chrome (SwiftShader software WebGL) profiling of `http://127.0.0.1:5173/` (`task-2197`, `task-2208`) and per-builder Node/Vite SSR scene profiling (`task-2220`) prior to the uncommitted caching edits:

- **Live Dev Server Startup (`task-2197`):**
  - `0 -> 21,048 ms`: Pure JS/ES-module loading & React mount before Stage 1 even started (`ScriptDuration: 15.68 s`, `TaskDuration: 19.44 s`).
  - `21,048 -> 39,544 ms`: Staged world construction (`Stage 1/5` through `Stage 5/5`) took **~18.5 seconds** extra. Total ready time: **39.5 seconds**.
  - **Live Runtime Telemetry (`task-2208` in Low-End Laptop Mode):**
    - `totalNodes`: **24,365** (`topChildren: 4,932`, `topGroups: 527`)
    - `visibleMeshes`: **10,968** (out of 20,593 total scene meshes; `9,625` hidden)
    - `uniqueGeosInScene`: **7,685** (`gl.info.memory.geometries: 2,753`)
    - `uniqueMatsInScene`: **2,481** (forcing thousands of WebGL uniform/program binds & compiles)
    - `glRenderCalls`: **2,969 draw calls per frame** (`236,070` triangles) -> **`1,668.7 ms` frame time (`~1 FPS` on CPU software WebGL / severe GPU stall on integrated laptop GPUs)**!
    - `JSHeapUsedSize`: **74–87 MB** (rising to 122+ MB allocated heap).

### 6.2 Per-Subsystem Allocation Breakdown (`task-2220`, Before Geometry/Group Fixes)
| Subsystem | Build Time (ms) | Meshes Added | Groups Added | Unique Geos | Unique Mats | Primary Bottleneck |
|---|---:|---:|---:|---:|---:|---|
| `TrafficManager` | `1036.2` | `5,480` | `789` | `3,463` | `687` | Spawned ~106 cars via `CarFactory` without geometry/paint/light caching; all `visible=true` at boot |
| `RailwaySystem` | `997.6` | `3,545` | `828` | `1,061` | `359` | 6 stations + 48 signals + 16 crossings rebuilt unshared `Box`/`Cylinder`/`Sphere` geometries inside `Group`s skipped by `WorldStreamingSystem` |
| `EnvironmentBuilder` | `777.3` | `2,934` | `0` | `481` | `240` | `makeMat` bypassed `MAT_CACHE` because `box()` always passed `bumpMap: pbr.facadeBump`; per-house cylinder water tanks & pillars |
| `VehicleManager` | `585.4` | `1,825` | `211` | `1,362` | `355` | ~30 parked vehicles via unshared `CarFactory` meshes |
| `NPCManager` | `275.1` | `2,106` | `880` | `25` | `68` | ~120+ multi-limb rigs (`head, eyes, brows, nose, ears, joints`); all `staticPeople` & walkers stay visible at boot |
| `RegionalCities` | `198.0` | `1,355` | `289` | `132` | `118` | Karnal + Sonipat inside `Group`s not chunk-indexed internally |
| `ExpandedLandmarks` | `185.7` | `808` | `220` | `220` | `162` | `EL_MAT_CACHE` bypassed by `bumpMap: pbr.facadeBump` on every `addBox()` |
| `InteriorsBuilder` | `146.4` | `644` | `136` | `232` | `100` | Uncached room shell geometries |
| `TollPlazas` | `62.8` | `675` | `147` | `33` | `60` | 3 plazas created duplicate non-cached materials and un-indexed `Group`s |

**Why `WorldStreamingSystem` Missed 80%+ of Meshes:**
In `HEAD`, `WorldStreamingSystem.indexScene()` checked `scene.children.forEach(obj => { if (!obj.isMesh ...) return; })`. Because **527 top-level `THREE.Group`s** (stations, toll plazas, regional cities, vehicles, NPCs, railway crossings) were not `isMesh`, `WorldStreamingSystem` indexed only **3,872** out of **20,129** meshes (`AFTER LOW-END CULLING AT (0,0): 16,769 meshes still visible`!).

**Also Found:** In earlier commits before `HEAD`, `createSignTexture()` invoked `document.fonts.load('700 ... Mukta', text)` independently on 100+ signs; on disk (`src/utils/proceduralTextures.js`), `getMuktaFontReady()` now shares a single font load promise gated strictly to non-ASCII / Devanagari text (`/[^\x00-\x7F]/.test(text)`).

### 6.3 Why Performance Differs Between Localhost (`vite`) and Vercel Production
1. **Unbundled ESM Waterfall (`vite` dev vs Vercel):** Local `vite` dev serves ~1,688 unbundled ESM modules individually over HTTP (responsible for the `21s` pre-Stage-1 mount wait in headless Chrome), whereas Vercel serves pre-minified Rollup bundles (`three`, `r3f`, `index` + lazy modal chunks).
2. **External Font Network Latency on Vercel:** `index.html` loads 4 Google Fonts (`Inter`, `Mukta`, `Oswald`, `JetBrains Mono`) from `fonts.googleapis.com`. Over real mobile/remote networks on Vercel, async font resolution triggers `Mukta` font-load callbacks later than localhost.
3. **WebGL Hardware vs Software Fallback & Thermal Throttling:** Low-end laptops running Intel HD/UHD/SwiftShader hit the `2,969` draw call & `2,481` shader-program ceiling immediately during Main Menu boot, causing browser tab "Page Unresponsive" hangs regardless of localhost vs Vercel.
4. **Vite Chunking (`vite.config.js`):** Currently configured cleanly with `three` and `r3f` `manualChunks`. (An earlier build configuration that also declared a standalone `react` manual chunk emitted an empty `0.00 kB` chunk warning, which is no longer present in `vite.config.js`.)

### 6.4 Practical Optimization Solutions (Without Removing Any Gameplay Features)
1. **Complete the In-Progress Instancing/Caching & Culling Pass:**
   - Keep `WorldStreamingSystem.indexScene` recursive traversal (already edited in working tree) and tag dynamic systems cleanly (`isVehicle`, `isTrain`, `isNpc`, `isWildlife`, `dynamic`).
   - Run initial `updateVisibility(px, pz)` on `TrafficManager`, `VehicleManager`, `NPCManager`, `WildlifeManager`, and `RailwaySystem` right at the end of Stage 5 so off-screen vehicles/NPCs start `visible = false` behind the Main Menu.
   - Pass `{ sharedLights: true }` from `TrafficManager` to `CarFactory.createCarMesh` for AI traffic cars so 106 AI vehicles share 4 emissive light materials and skip redundant per-frame `updateHeadlights` loops.
2. **Batch Static City/House Sub-Meshes & Billboard Signs:**
   - Merge or instance repeated Indian house details (parapets, grilles, AC units, balconies, shutters, plinths) or place house `addDetailBox` meshes strictly inside `detail` tier (`detailCullDist = 38m` on Low), keeping draw calls `< 300` in view.
   - Convert `TrafficSignals`, `CityDistrictBuilder` pillars/columns, and `RegionalCitiesBuilder` windows to shared geometries / `InstancedMesh`.
3. **Defer Non-Menu World Construction or Throttle Menu Background:**
   - While `!started && !cinematic`, throttle `<Canvas>` background updates or build Regional Cities (`Karnal`, `Sonipat`) + intercity traffic lazily in the background / after `Play` click, dropping initial Main Menu load from ~20–39s down to ~2–4s.
4. **Fix the 2 Failing Tests & Restore Coherent Auto-Detection:**
   - Either align `tests/systems/gameSystems.test.js` with `'auto'` device-profile detection (resolving `'low'` on 4-core/mobile/integrated-GPU devices and `'medium'`/`'high'` on capable PCs) or revert `DEFAULT_SETTINGS.preset` back to `'low'` depending on desired default policy.

---

## 7. Deployment Details

### 7.1 Vercel Configuration & Build Pipeline
- **Vercel Config File:** **None present** (`vercel.json` does not exist in repo root). Vercel relies on zero-config Vite framework preset auto-detection (`package.json`).
- **Build & Preview Commands (`package.json`):**
  - Install: `npm install`
  - Dev Server: `npm run dev` (`vite`)
  - Production Build: `npm run build` (`vite build` -> outputs static bundle to `dist/`)
  - Preview: `npm run preview` (`vite preview`)
  - Tests: `npm test` (`vitest run`)
- **Vite Bundler Output (`vite.config.js`):**
  - `outDir: 'dist'`, `sourcemap: false`, `chunkSizeWarningLimit: 1200`.
  - Code-splits `three` (`~688 kB` raw / `~177 kB` gzip observed in earlier build), `r3f` (`~277 kB` raw / `~89 kB` gzip), `index` (`~429 kB`), and 4 lazy React modal chunks (`FullMapModal`, `InventoryModal`, `CharacterModal`, `SettingsModal`).
- **Environment Variables:** **None used** anywhere in `src/`, `vite.config.js`, or `index.html`.
- **Verification Scope Note:** Localhost `vite` dev (`5173`) and `vite preview` (`4173`) were directly started and tested in this workspace. **Live Vercel cloud deployment URL was not reachable/inspectable from this offline workspace** (`git remote -v` points to `origin https://github.com/Rinku1712/BOC.git`, and no `.vercel/` directory or Vercel CLI deployment link exists locally).

### 7.2 Mobile Browser & Android APK Readiness
- **Mobile Browser Compatibility:**
  - Responsive viewport & landscape layout implemented in `index.html` (`viewport-fit=cover`, `mobile-web-app-capable`), `public/manifest.webmanifest` (`display: "standalone"`, `orientation: "landscape"`), `src/styles/global.css`, `OrientationLockOverlay.jsx`, and `TouchControls.jsx`.
  - Android Chrome supports `screen.orientation.lock('landscape')` after user gesture / fullscreen; iOS Safari falls back to the blocking `"Please rotate your phone to Landscape Mode."` overlay.
- **Limitations for Converting into an Android APK (Capacitor / Cordova / TWA):**
  1. **No Capacitor/Cordova wrapper configured yet** (pure Vite web app).
  2. **External Google Fonts (`index.html`):** Offline APK launches will fall back to system fonts (`Inter`/`Mukta` won't render Hindi Devanagari signs identically unless bundled locally into `public/fonts/`).
  3. **Memory & Draw-Call Ceiling on Android WebView:** At `~2,969` draw calls (`HEAD`), mid/low Android GPUs (`Mali-G5x`, `Adreno 5xx`) experience severe WebGL frame drops or WebView context loss (`webglcontextlost` is not currently handled with recovery UI).
  4. **`localStorage` Quota & Photo Gallery (`SaveSystem.js`):** Storing up to 12 full canvas screenshots (`toDataURL()`) in `localStorage` risks hitting the ~5 MB WebView storage limit alongside 4 save slots (`beyondthecity.v1` + `slot1..3`).
  5. **Hardware Back Button & Audio Focus:** Android hardware Back button handling (`popstate` / Capacitor `backButton` listener) is not implemented to open/close `PauseMenu` or modals cleanly.

---

## 8. Development Progress Summary

| Category | Features |
|---|---|
| **Fully Completed** | • Core React + R3F + imperative `GameManager` architecture (`ARCHITECTURE.md`)<br>• Panipat 7×7 grid, Yamuna Canal + Lake + Bridges, Airport + 2 Flyable Aircraft, 8 Boats<br>• 4 Panipat Railway Stations + Karnal & Sonipat Stations + Connected Regional Loops + 16 Level Crossings + Train Platform Reservation/Anti-Overlap System (`RailwaySystem.js`)<br>• Flat Haryana terrain across Panipat, Karnal & Sonipat (zero unrealistic mountains)<br>• Haryana Roadways Green Buses + e-Bus Depot + Sewah Bus Stand + 3 Intercity Routes<br>• 3 Functional 4-Lane Toll Plazas (`TollPlazaBuilder.js`) + Barsat Slip Ramp Flyover Interchange<br>• 3 Dealerships (`BYE MOTORS`, `ANDHIERA MOTORS`, `SUPER BIKE`) with purchase persistence<br>• Police Traffic e-Challan System (`ChallanSystem.js`) + Smartphone Challan payment<br>• Multi-Bus Nostalgic Web Audio Synthesizer & Vehicle Horns (`AudioSystem.js`)<br>• AAA Main Menu, Prologue Cinematic, Pause Menu (true sim freeze), Full Map (`M`), HUD, Smartphone (10 apps + Camera/Gallery), Vehicle-specific Dashboards, Settings, Save Slots, Mobile Landscape Touch Controls & Rotate Lock |
| **Partially Completed** | • **Cross-Device Graphics Auto-Detection & Optimization:** In progress on working tree (`WorldStreamingSystem.js` recursive group indexing, `CarFactory.js` geometry caching, `PerformanceSystem.js` GPU classification), but `TrafficManager` / `NPCManager` / `GameManager` startup visibility culling and `DEFAULT_SETTINGS` test alignment are incomplete.<br>• **AI Traffic System:** Multiple city & highway lanes exist, but ambient `ai`/`ai2` only run linear X-axis loops without turning across N–S streets or obeying per-junction phase logic; `tollCars` don't sync strictly to physical boom state.<br>• **Interior Gameplay:** Interiors are lazy-loaded with spots/NPCs, but shop/bank/showroom counters open React modals rather than walkable 3D clerk animations.<br>• **Vercel Readiness:** Vite production build succeeds cleanly (`vite.config.js`), but no `vercel.json` SPA/header config or offline font fallback exists yet. |
| **Not Implemented** | • Backend / Cloud Saves / Accounts / Leaderboards (pure `localStorage`)<br>• Full A* / NavMesh pedestrian & AI car multi-road pathfinding with turning at intersections<br>• Rideable passenger mode inside scheduled trains & buses (player drives vehicles directly via `E`, cannot ride as a passenger inside scheduled AI trains/buses)<br>• Audio assets / recorded voiceovers (100% Web Audio procedural synthesis)<br>• WebGL `webglcontextlost` recovery handler & Android Capacitor APK project / offline bundled fonts |
| **Buggy / Requiring Improvement** | • **2 Failing Tests in `tests/systems/gameSystems.test.js`** on current uncommitted working tree (`preset === 'auto'` vs expected `'low'`)<br>• **Boot & Runtime Hang on Low-End Hardware (`HEAD`):** `2,969` draw calls, `7,423` geometries, `2,481` materials, un-culled entities behind Main Menu, and `100+` sign `document.fonts.load` re-uploads<br>• **Gallery `localStorage` Risk:** Storing 12 screenshot data URLs in `localStorage` can exhaust the 5 MB quota<br>• **Tree Instancing Bug in `HEAD`** (partially patched in uncommitted working tree) |

---

## 9. Future Development Recommendations

1. **Stabilize & Commit the Performance Recovery Pass First:**
   - Resolve the `DEFAULT_SETTINGS.preset` (`'auto'` vs `'low'`) test mismatch in `tests/systems/gameSystems.test.js` (`npm test` -> 35/35 green).
   - Finish wiring `{ sharedLights: true }` in `TrafficManager.js` and initial `updateVisibility(px, pz)` across `TrafficManager`, `NPCManager`, `WildlifeManager`, `VehicleManager`, and `RailwaySystem` at the end of `GameManager._runStagedBoot()`, plus `GameManager.tick()` throttling on the Main Menu.
   - Measure live WebGL draw calls again to verify `< 300` draw calls on Low mode and `< 5s` boot time.
2. **True Distance-Based World Chunk Streaming (Not Just `.visible` Toggling):**
   - Defer building Karnal (`z < -400`) and Sonipat (`z > +400`) geometry until the player moves within `600m` of either city, disposing offloaded city chunks cleanly if RAM exceeds threshold.
3. **Batch Indian Building Geometry via `InstancedMesh` or Merged BufferGeometry:**
   - Panipat houses alone generate ~2,200 static sub-meshes (grilles, chajjas, tanks, AC boxes, gates). Merging per-chunk static boxes or using `InstancedMesh` per material will reduce draw calls even further on Medium/High presets.
4. **Upgrade AI Traffic & Pedestrian Navigation:**
   - Replace X-axis-only ambient car wrapping (`ai` / `ai2`) with a lightweight road-graph waypoint network across Panipat, Karnal, and Sonipat intersections, obeying per-junction `TrafficSignals` phases and real Toll Plaza boom states.
5. **Harden Mobile & Android APK Support:**
   - Bundle `Inter` and `Mukta` `.woff2` fonts locally in `public/fonts/` for offline APK launches.
   - Move Camera Gallery photos from `localStorage` to `IndexedDB` (or compress JPEG quality to `0.5` at max 640px width) to prevent `QuotaExceededError` crashes.
   - Add a `webglcontextlost` / `webglcontextrestored` listener on the WebGL canvas and a `vercel.json` with SPA rewrites and immutable asset caching.
6. **Deepen Gameplay Loops:**
   - Allow Arjun to board scheduled Haryana Roadways buses and Indian Railways trains as a passenger for fast inter-city travel between Panipat, Karnal, and Sonipat, plus add delivery/taxi/bus-driver jobs using the existing vehicles and waypoint system.

---

## 10. Verified Working-Tree Audit (Uncommitted Files on Disk)
For full transparency for the next developer resuming work on this repository:

| File | Current Uncommitted State vs `HEAD` (`3b032d6`) |
|---|---|
| `src/constants/gameConstants.js` | Changed `DEFAULT_SETTINGS.preset` from `'low'` to `'auto'`, `resolutionScale: 1.0`, `viewDistance: 1.0`, `trafficDensity: 1.0`, `npcDensity: 1.0`, `shadows/shadowQuality/antialias: undefined`, `reflectionQuality: 'auto'`; tuned `low` & `medium` preset labels/culling numbers |
| `src/game/systems/PerformanceSystem.js` | Added `isIntegratedGPU` detection (`Iris`, `Radeon(TM) Graphics`, `Mesa`, `Apple GPU`) and raised non-dedicated `'high'` threshold to `cores >= 12 && memoryGB >= 16` |
| `src/game/systems/WorldStreamingSystem.js` | Rewrote `indexScene` to recurse into static `THREE.Group`s while skipping `dynamic`/`isVehicle`/`isTrain`/`isNpc`/`isWildlife`/`isPlayer` subtrees; fixed `applyProfileToWorld` for `coneCount`/`neemLeaves`/`shrubs` |
| `src/game/vehicles/cars/CarFactory.js` | Added `CAR_MAT_CACHE`, `CAR_GEO_CACHE` (`boxG`, `cylG`, `sphG`, `coneG`, `planeG`), `SHARED_AI_LIGHTS`, `sharedLights` option, static child matrix freezing, `isVehicle: true` |
| `src/game/traffic/RailwayNetwork.js` | Added `RN_GEO_CACHE` (`getRnGeo`), `bumpMap` material cache key, and `userData.dynamic = true` on crossing gates & signal light bulbs |
| `src/game/world/environment/EnvironmentBuilder.js` | Fixed `MAT_CACHE` `bumpMap` key, cached tank/pillar/post geometries, exported full `treeMeshes` (`coneCount`, `neemLeaves`, `neemCount`, `shrubs`, `shrubCount`) |
| `src/game/world/landmarks/ExpandedLandmarksBuilder.js` | Fixed `EL_MAT_CACHE` `bumpMap` key, marked `lazyInteriors` groups `dynamic = true` |
| `src/game/world/landmarks/TollPlazaBuilder.js` | Added shared `TOLL_MAT_CACHE` & `TOLL_UNIT_BOX`, marked boom pivots `dynamic = true` |
| `src/game/world/buildings/CityDistrictBuilder.js` | Replaced per-call `BoxGeometry` in `addBox` with `CD_UNIT_BOX` scaling |
| `src/ui/settings/SettingsModal.jsx` | Updated Shadow Quality & Anti-Aliasing active chip state fallback to read `state.effectiveProfile` in `auto` mode |
