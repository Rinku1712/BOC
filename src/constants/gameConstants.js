export const SAVE_KEY = 'beyondthecity.v1';
export const SETTINGS_KEY = 'btc.set';
export const TUTORIAL_KEY = 'btc.tut';
export const FLIGHT_HELP_KEY = 'btc.fly';
export const GALLERY_KEY = 'btc.gallery';

export const WORLD_BOUNDS = 1520;
export const GRID_STEP = 44;
export const GRID_RANGE = [-3, -2, -1, 0, 1, 2, 3];

export const LAKE_CENTER = { x: 170, z: 140, waterRadius: 55, sandRadius: 64 };
export const MANDI_CENTER = { x: 60, z: -152 };
export const KARNAL_CENTER = { x: 0, z: -1020 };
export const SONIPAT_CENTER = { x: 0, z: 1020 };

// Connected dual-track perimeter railway loop around Panipat
// Inner track runs Clockwise; Outer track runs Counter-Clockwise (8m radial offset)
export const RAIL_LOOP = {
  westX: -150,
  eastX: 256,
  northZ: -182,
  southZ: 312,
  innerRadius: 36,
  trackOffset: 8,
};

export const RAILWAY_STATIONS = [
  {
    id: 'north',
    name: 'Panipat North Station',
    hindiName: 'पानीपत उत्तर स्टेशन',
    code: 'PNP-N',
    x: 0,
    z: -186,
    orientation: 'horizontal', // platforms span x = -29..29
    buildingPos: { x: 0, z: -207 },
    roadPos: { x: 0, z: -222 },
    accentColor: '#1f4e8c',
  },
  {
    id: 'east',
    name: 'Panipat East Station',
    hindiName: 'पानीपत पूर्व स्टेशन',
    code: 'PNP-E',
    x: 260,
    z: -66,
    orientation: 'vertical', // platforms span z = -95..-37 (clear of Barsat Rd z=0)
    buildingPos: { x: 281, z: -66 },
    roadPos: { x: 295, z: -66 },
    accentColor: '#9c2f2f',
  },
  {
    id: 'south',
    name: 'Panipat South Station',
    hindiName: 'पानीपत दक्षिण स्टेशन',
    code: 'PNP-S',
    x: 0,
    z: 316,
    orientation: 'horizontal', // platforms span x = -29..29
    buildingPos: { x: 0, z: 337 },
    roadPos: { x: 0, z: 350 },
    accentColor: '#1b6b4a',
  },
  {
    id: 'west',
    name: 'Panipat West Station',
    hindiName: 'पानीपत पश्चिम स्टेशन',
    code: 'PNP-W',
    x: -154,
    z: -70,
    orientation: 'vertical', // platforms span z = -99..-41
    buildingPos: { x: -175, z: -70 },
    roadPos: { x: -188, z: -70 },
    accentColor: '#a65c1e',
  },
];

// Placed strictly at open road-track intersections (zero overlap with station platforms)
export const RAILWAY_CROSSINGS = [
  { id: 'north_e_x', x: 44, z: -186, axis: 'ew', label: 'North-East Ave Fatak' },
  { id: 'north_gt_x', x: -120, z: -186, axis: 'ew', label: 'GT Road Karnal Fatak' },
  { id: 'east_x', x: 260, z: 0, axis: 'ns', label: 'Barsat Rd East Fatak' },
  { id: 'south_x', x: 205, z: 316, axis: 'ew', label: 'South Bypass Fatak' },
  { id: 'west_c_x', x: -154, z: 0, axis: 'ns', label: 'West Station Link Fatak' },
  { id: 'west_s_x', x: -154, z: 44, axis: 'ns', label: 'Canal Rd Fatak' },
  { id: 'west_b_x', x: -154, z: 132, axis: 'ns', label: 'River Bridge Fatak' },
];

// Inter-City Regional Mainline Rail Loop connecting Panipat West Trunk to Karnal (North) & Sonipat (South)
export const REGIONAL_RAIL_LOOP = {
  westX: -150,
  eastX: 615,
  northZ: -1100,
  southZ: 1100,
  innerRadius: 24,
  trackOffset: 8,
};

export const REGIONAL_RAIL_STATIONS = [
  {
    id: 'karnal',
    name: 'Karnal Railway Station',
    hindiName: 'करनाल जंक्शन',
    code: 'KUN',
    city: 'Karnal',
    x: 0,
    z: -1104,
    orientation: 'horizontal',
    buildingPos: { x: 0, z: -1124.5 },
    roadPos: { x: 0, z: -1145 },
    accentColor: '#0f766e',
  },
  {
    id: 'sonipat',
    name: 'Sonipat Railway Station',
    hindiName: 'सोनीपत जंक्शन',
    code: 'SNP',
    city: 'Sonipat',
    x: 0,
    z: 1104,
    orientation: 'horizontal',
    buildingPos: { x: 0, z: 1124.5 },
    roadPos: { x: 0, z: 1145 },
    accentColor: '#9a3412',
  },
];

export const ALL_RAILWAY_STATIONS = [...RAILWAY_STATIONS, ...REGIONAL_RAIL_STATIONS];

export const REGIONAL_RAIL_CROSSINGS = [
  { id: 'reg_nw_275', x: -154, z: -275, axis: 'ns', label: 'Sector 12 West Fatak' },
  { id: 'reg_nw_440', x: -154, z: -440, axis: 'ns', label: 'Karnal Bypass Rail Fatak' },
  { id: 'reg_kr_lake', x: -154, z: -1000, axis: 'ns', label: 'Karna Lake Rail Fatak' },
  { id: 'reg_kr_gt', x: -120, z: -1104, axis: 'ew', label: 'Karnal GT Road Fatak' },
  { id: 'reg_kr_exp', x: 295, z: -1104, axis: 'ew', label: 'Karnal Expressway Fatak' },
  { id: 'reg_sw_350', x: -154, z: 350, axis: 'ns', label: 'Panipat South Ring Fatak' },
  { id: 'reg_sn_940', x: -154, z: 940, axis: 'ns', label: 'Sonipat Atlas Rd Fatak' },
  { id: 'reg_sn_stn', x: -80, z: 1104, axis: 'ew', label: 'Sonipat Station Link Fatak' },
  { id: 'reg_sn_exp', x: 295, z: 1104, axis: 'ew', label: 'Sonipat Expressway Fatak' },
];

export const ALL_RAILWAY_CROSSINGS = [...RAILWAY_CROSSINGS, ...REGIONAL_RAIL_CROSSINGS];

export const TRAIN_LENGTH = 56;

export const GRAPHICS_PRESETS = {
  low: {
    label: 'LITE MODE – LOW-END DEVICE OPTIMIZATION',
    pr: 0.78,
    shadows: false,
    shadowMapSize: 512,
    viewDistMultiplier: 0.45,
    cameraFar: 310,
    detailCullDist: 38,
    midCullDist: 118,
    npcCullDist: 48,
    npcDensity: 0.25,
    trafficDensity: 0.25,
    treeDensity: 0.35,
    particleDensity: 0.25,
    reflectionQuality: 'low',
    antialias: false,
  },
  medium: {
    label: 'Medium',
    pr: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    viewDistMultiplier: 0.85,
    cameraFar: 560,
    detailCullDist: 105,
    midCullDist: 245,
    npcCullDist: 115,
    npcDensity: 0.65,
    trafficDensity: 0.65,
    treeDensity: 0.72,
    particleDensity: 0.65,
    reflectionQuality: 'medium',
    antialias: true,
  },
  high: {
    label: 'High',
    pr: 1.75,
    shadows: true,
    shadowMapSize: 2048,
    viewDistMultiplier: 1.05,
    cameraFar: 820,
    detailCullDist: 170,
    midCullDist: 380,
    npcCullDist: 185,
    npcDensity: 1.0,
    trafficDensity: 1.0,
    treeDensity: 1.0,
    particleDensity: 1.0,
    reflectionQuality: 'high',
    antialias: true,
  },
  ultra: {
    label: 'Ultra',
    pr: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    viewDistMultiplier: 1.3,
    cameraFar: 900,
    detailCullDist: 230,
    midCullDist: 480,
    npcCullDist: 220,
    npcDensity: 1.0,
    trafficDensity: 1.0,
    treeDensity: 1.0,
    particleDensity: 1.0,
    reflectionQuality: 'high',
    antialias: true,
  },
};

export const DEFAULT_SETTINGS = {
  preset: 'low',
  resolutionScale: 0.72,
  shadows: false,
  shadowQuality: 'off',
  antialias: false,
  viewDistance: 0.75,
  trafficDensity: 0.3,
  npcDensity: 0.3,
  reflectionQuality: 'low',
  showFps: false,
  masterVolume: 0.85,
  musicVolume: 0.55,
  vehicleVolume: 0.75,
  hornVolume: 0.7,
  environmentVolume: 0.75,
  dialogueVolume: 0.85,
  sfxVolume: 0.8,
  mouseSensitivity: 1.0,
  invertY: false,
  hudVisibility: 'full',
  minimapMode: 'standard',
  timeScale: 1,
};

export const LOADING_TIPS = [
  'Drive east from Central Plaza along Barsat Road to reach UNITY ONE MORE Mall & PVR Cinema.',
  'Head south to Sewah Bus Stand to see Haryana Roadways buses arriving and departing.',
  'Visit Tau Devi Lal Park in North-East Panipat to jog, relax, or explore the open gym.',
  'Visit CBI (City Bank of India), PNB, or PDFC Bank branches across Panipat to manage your money.',
  'Press M to open the tactical city map showing all districts, stations, malls, and parks.',
  'Press P to open Arjun’s smartphone — check Missions, Bank, Camera, and Messages.',
  'Approach any parked or traffic vehicle (cars, bikes, buses, trucks) and press E or F to drive.',
  'Head south to Panipat Airport to pilot light aircraft and airliners.',
];
