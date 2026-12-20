import {
  ALL_RAILWAY_STATIONS,
  LAKE_CENTER,
  MANDI_CENTER,
} from './gameConstants';

export const LANDMARKS = [
  { id: 0, name: 'Central Fountain', x: 0, z: 0, category: 'landmark' },
  { id: 1, name: 'Lakeshore', x: 140, z: 110, category: 'landmark' },
  { id: 2, name: 'Old Village', x: -195, z: 172, category: 'landmark' },
  { id: 3, name: 'Skyline Tower', x: 66, z: 66, category: 'landmark' },
  { id: 4, name: 'GT Road North Gate', x: -120, z: -230, category: 'landmark' },
  { id: 5, name: 'Karna Lake Park (Karnal)', x: -205, z: -1000, category: 'landmark' },
  { id: 6, name: 'Murthal NH-44 Hub (Sonipat)', x: 56, z: 815, category: 'landmark' },
];

export const ORB_SPOTS = [
  [40, 30],
  [-60, -20],
  [100, -80],
  [-110, 90],
  [190, 150],
  [-200, 185],
  [0, -150],
  [130, 40],
  [-30, 120],
  [75, -130],
];

export const MAP_POIS = [
  { id: 'home', name: 'Arjun’s House', x: -22, z: -28, code: 'H', color: '#4ade80', category: 'home' },
  { id: 'dairy', name: 'Sharma Dairy & Kirana', x: 22, z: -28, code: 'D', color: '#38bdf8', category: 'shop' },
  { id: 'mandi', name: 'Sabzi Mandi', x: MANDI_CENTER.x, z: MANDI_CENTER.z, code: 'V', color: '#22c55e', category: 'shop' },
  { id: 'hospital', name: 'Govt Hospital', x: 172, z: -127, code: '+', color: '#ef4444', category: 'hospital' },
  { id: 'school', name: 'Govt School', x: 172, z: -66, code: 'S', color: '#eab308', category: 'building' },
  { id: 'college', name: 'Govt College', x: 172, z: -22, code: 'C', color: '#f97316', category: 'building' },
  { id: 'bank_cbi', name: 'CBI – City Bank of India', x: 172, z: 18, code: '₹', color: '#10b981', category: 'bank' },
  { id: 'bank_pnb', name: 'PNB – Panipat National Bank', x: 495, z: -28, code: '₹', color: '#10b981', category: 'bank' },
  { id: 'bank_pdfc', name: 'PDFC Bank', x: 495, z: 28, code: '₹', color: '#10b981', category: 'bank' },
  { id: 'bank_cbi_sewah', name: 'CBI – Sewah Branch', x: 60, z: 432, code: '₹', color: '#10b981', category: 'bank' },
  { id: 'petrol', name: 'Petrol Pump', x: 172, z: 38, code: 'P', color: '#fb923c', category: 'shop' },
  { id: 'mall', name: 'City Mall', x: 219, z: -125, code: 'M', color: '#a855f7', category: 'shop' },
  { id: 'cinema', name: 'City Cinema', x: 219, z: -66, code: 'F', color: '#ec4899', category: 'building' },
  { id: 'bus_stand', name: 'Panipat e-Bus Depot', x: 219, z: -22, code: 'B', color: '#2ea043', category: 'transport' },
  { id: 'sewah_bus', name: 'SEWAH BUS STAND', x: 120, z: 492, code: 'B', color: '#3b82f6', category: 'transport' },
  { id: 'karnal_toll', name: 'Karnal Road Toll Plaza', x: -120, z: -355, code: '₹', color: '#1d5fb8', category: 'transport' },
  { id: 'unity_mall', name: 'UNITY ONE MORE Mall', x: 560, z: 0, code: 'U', color: '#a855f7', category: 'mall' },
  { id: 'pvr_cinema', name: 'PVR Cinema', x: 582, z: 0, code: 'P', color: '#e5a93c', category: 'cinema' },
  { id: 'bye_motors', name: 'BYE MOTORS Showroom', x: 562, z: -78, code: '🚗', color: '#0ea5e9', category: 'shop' },
  { id: 'andhiera_motors', name: 'ANDHIERA MOTORS Showroom', x: -24, z: 418, code: '🚙', color: '#d97706', category: 'shop' },
  { id: 'super_bike', name: 'SUPER BIKE Showroom', x: 562, z: 78, code: '🏍', color: '#ef4444', category: 'shop' },
  { id: 'tdl_park', name: 'Tau Devi Lal Park', x: 395, z: -225, code: '🌳', color: '#22c55e', category: 'park' },
  { id: 'barsat_market', name: 'Barsat Road Market', x: 400, z: 0, code: 'S', color: '#38bdf8', category: 'shop' },
  { id: 'mandir', name: 'Mandir', x: 219, z: 40, code: 'ॐ', color: '#f59e0b', category: 'building' },
  { id: 'airport', name: 'Panipat Airport', x: 0, z: 238, code: '✈', color: '#38bdf8', category: 'airport' },
  ...ALL_RAILWAY_STATIONS.map((st) => ({
    id: `stn_${st.id}`,
    name: st.name,
    x: st.buildingPos.x,
    z: st.buildingPos.z,
    code: 'R',
    color: '#60a5fa',
    category: 'rail',
  })),
  // Karnal City POIs
  { id: 'karnal_entry_toll', name: 'Karnal NH-44 Entrance Toll Plaza', x: -120, z: -685, code: '₹', color: '#0f766e', category: 'transport' },
  { id: 'karnal_bus', name: 'Karnal City Bus Stand', x: 185, z: -1165, code: 'B', color: '#0d9488', category: 'transport' },
  { id: 'karnal_lake', name: 'Karna Lake & Park', x: -205, z: -1000, code: '🌳', color: '#22c55e', category: 'park' },
  { id: 'karnal_hospital', name: 'Kalpana Chawla Hospital, Karnal', x: 180, z: -990, code: '+', color: '#ef4444', category: 'hospital' },
  { id: 'karnal_bank', name: 'CBI & PNB Bank, Karnal', x: 55, z: -1005, code: '₹', color: '#10b981', category: 'bank' },
  { id: 'karnal_petrol', name: 'IndianOil Petrol Pump, Karnal', x: -58, z: -915, code: 'P', color: '#fb923c', category: 'shop' },
  { id: 'karnal_market', name: 'Kunjpura Market, Karnal', x: 15, z: -960, code: 'S', color: '#38bdf8', category: 'shop' },
  { id: 'karnal_dhaba', name: 'Karnal Haveli Dhaba', x: -62, z: -855, code: 'D', color: '#f59e0b', category: 'shop' },
  { id: 'gharaunda_flyover', name: 'Gharaunda Flyover Enclave', x: 368, z: -534, code: 'B', color: '#16a34a', category: 'transport' },
  { id: 'district_court_hub', name: 'District Court & Govt Complex', x: 233, z: -660, code: 'C', color: '#f59e0b', category: 'building' },
  { id: 'samalkha_flyover', name: 'Samalkha Flyover Enclave', x: 372, z: 490, code: 'B', color: '#16a34a', category: 'transport' },
  // Sonipat City POIs
  { id: 'sonipat_entry_toll', name: 'Sonipat NH-44 Entrance Toll Plaza', x: 0, z: 690, code: '₹', color: '#b45309', category: 'transport' },
  { id: 'murthal_dhaba', name: 'Murthal Paratha Dhaba Hub', x: 56, z: 815, code: 'D', color: '#f59e0b', category: 'shop' },
  { id: 'sonipat_bus', name: 'Sonipat City Bus Stand', x: -125, z: 1168, code: 'B', color: '#ea580c', category: 'transport' },
  { id: 'sonipat_hospital', name: 'Sonipat Civil Hospital', x: 155, z: 985, code: '+', color: '#ef4444', category: 'hospital' },
  { id: 'sonipat_bank', name: 'PDFC Bank, Sonipat', x: -105, z: 995, code: '₹', color: '#10b981', category: 'bank' },
  { id: 'sonipat_petrol', name: 'Bharat Petroleum, Sonipat', x: 56, z: 875, code: 'P', color: '#fb923c', category: 'shop' },
  { id: 'sonipat_market', name: 'Atlas Road Market, Sonipat', x: 15, z: 940, code: 'S', color: '#38bdf8', category: 'shop' },
  { id: 'ghat_lake', name: 'River Ghat Temple', x: 100, z: 140, code: 'G', color: '#fbbf24', category: 'building' },
  { id: 'boat_lake', name: 'Lakeshore Boats', x: 123, z: 142, code: '⚓', color: '#2dd4bf', category: 'boat' },
  { id: 'boat_river', name: 'River Boat Ghat', x: -232, z: 200, code: '⚓', color: '#2dd4bf', category: 'boat' },
  { id: 'nw_village', name: 'Babarpur Village & Johad', x: -320, z: -255, code: 'V', color: '#a3a3a3', category: 'building' },
  { id: 'police', name: 'City Police Post', x: -44, z: 44, code: '★', color: '#3b82f6', category: 'police' },
  { id: 'farms', name: 'Village Farms', x: -205, z: 215, code: '🌾', color: '#a3a3a3', category: 'building' },
];

export const ROOM_LOCATIONS = [
  { name: 'Arjun’s House', cx: -22, cz: -28, w: 14, d: 10 },
  { name: 'Sharma Dairy & Kirana', cx: 22, cz: -28, w: 14, d: 10 },
  { name: 'Sabzi Mandi', cx: MANDI_CENTER.x, cz: MANDI_CENTER.z, w: 44, d: 28 },
  { name: 'Government Hospital', cx: 172, cz: -127, w: 16, d: 50 },
  { name: 'Government School', cx: 172, cz: -66, w: 16, d: 30 },
  { name: 'CBI – City Bank of India', cx: 172, cz: 18, w: 16, d: 16 },
  { name: 'City Mall', cx: 219, cz: -125, w: 36, d: 50 },
  { name: 'City Cinema', cx: 219, cz: -66, w: 30, d: 28 },
  { name: 'Panipat e-Bus Depot', cx: 235.5, cz: -22, w: 8, d: 26 },
  { name: 'Airport Terminal', cx: 0, cz: 238, w: 70, d: 16 },
  { name: 'SEWAH BUS STAND', cx: 120, cz: 500, w: 68, d: 24 },
  { name: 'UNITY ONE MORE Mall', cx: 562, cz: 0, w: 56, d: 64 },
  { name: 'PNB – Panipat National Bank', cx: 495, cz: -28, w: 18, d: 16 },
  { name: 'PDFC Bank', cx: 495, cz: 28, w: 18, d: 16 },
  { name: 'CBI – Sewah Branch', cx: 60, cz: 432, w: 18, d: 16 },
  { name: 'BYE MOTORS', cx: 562, cz: -78, w: 38, d: 34 },
  { name: 'ANDHIERA MOTORS', cx: -24, cz: 418, w: 42, d: 34 },
  { name: 'SUPER BIKE', cx: 562, cz: 78, w: 34, d: 30 },
];

export function riverCenterX(z) {
  return -240 + 10 * Math.sin(z * 0.02);
}

export function riverHalfWidth(z) {
  return 13 + 5 * Math.sin(z * 0.013 + 1);
}

export function isOnBridge(z) {
  return Math.abs(z - 44) < 5.3 || Math.abs(z - 132) < 5.3;
}

export function getDistrictName(x, z, activeRoomName = null) {
  if (activeRoomName) return activeRoomName;
  // Karnal & Sonipat Toll Plazas + Stations + Districts
  if (Math.hypot(x - -120, z - -685) < 42) return 'Karnal NH-44 Entrance Toll Plaza';
  if (Math.hypot(x - 0, z - 690) < 42) return 'Sonipat NH-44 Entrance Toll Plaza';
  if (Math.hypot(x - 185, z - -1165) < 38) return 'Karnal City Bus Stand';
  if (Math.hypot(x - -205, z - -1000) < 55) return 'Karna Lake & Park, Karnal';
  if (Math.hypot(x - 180, z - -990) < 32) return 'Kalpana Chawla Hospital, Karnal';
  if (Math.hypot(x - 56, z - 815) < 38) return 'Murthal Dhaba Hub · Sonipat NH-44';
  if (Math.hypot(x - -125, z - 1168) < 38) return 'Sonipat City Bus Stand';
  if (Math.hypot(x - 155, z - 985) < 32) return 'Sonipat Civil Hospital';
  for (const st of ALL_RAILWAY_STATIONS) {
    if (Math.hypot(x - st.x, z - st.z) < 32) {
      return st.name;
    }
  }
  if (z < -760) {
    if (Math.abs(z - -960) < 32 && Math.abs(x) < 130) return 'Kunjpura Market, Karnal';
    if (z < -1075) return 'Station Colony, Karnal';
    if (x > 110) return 'Sector 12, Karnal';
    return 'Karnal City, Haryana';
  }
  if (x >= 186 && x <= 282 && z >= -734 && z <= -586) return 'District Court & Govt Complex';
  if (z < -560) return 'Panipat–Karnal Highway · NH-44';
  if (x > 200 && x < 480 && z >= -745 && z <= -285) return 'Gharaunda Flyover Enclave';
  if (x > 200 && x < 480 && z >= 230 && z <= 730) return 'Samalkha Flyover Enclave';
  if (z > 760) {
    if (Math.abs(z - 940) < 32 && Math.abs(x) < 130) return 'Atlas Market, Sonipat';
    if (z > 1075) return 'Station & Bus Enclave, Sonipat';
    if (x > 105) return 'Sector 14, Sonipat';
    return 'Sonipat City, Haryana';
  }
  if (z > 555) return 'Panipat–Sonipat Highway · NH-44';

  if (Math.hypot(x - 562, z - -78) < 32) return 'BYE MOTORS · Panipat';
  if (Math.hypot(x - -24, z - 418) < 34) return 'ANDHIERA MOTORS · NH-44';
  if (Math.hypot(x - 562, z - 78) < 30) return 'SUPER BIKE Showroom · Panipat';
  if (Math.hypot(x - 562, z - 0) < 48) return 'UNITY ONE MORE Mall & PVR';
  if (Math.hypot(x - 120, z - 490) < 52) return 'SEWAH BUS STAND';
  if (Math.hypot(x - 219, z - -22) < 26) return 'Panipat e-Bus Depot';
  if (Math.hypot(x - -120, z - -355) < 42) return 'Karnal Road Toll Plaza · NH-44';
  if (Math.abs(x - 395) < 60 && Math.abs(z - -225) < 52) return 'Tau Devi Lal Park, Panipat';
  if (x > 295 && x < 540 && Math.abs(z) < 42) return 'Barsat Road, Panipat';
  if (x > 300 && x < 500 && z < -45 && z > -170) return 'Model Town East, Panipat';
  if (x > 300 && x < 500 && z > 60 && z < 210) return 'Industrial Area, Panipat';
  if (z < -235 && x > -20 && x < 310) return 'Sector 11–12, Panipat';
  if (x < -170 && z < -170) return 'Babarpur Plains, North-West Panipat';
  if (Math.abs(x - -120) < 42 && z > -397 && z < -313) return 'Karnal Road Toll Plaza · NH-44';
  if (z > 365 && x > -150 && x < 380) return 'Sewah NH-44 Corridor, Panipat';

  if (z > 220 && z < 308 && Math.abs(x) < 198) return 'Panipat Airport';
  if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < 75) return 'Lakeshore, Panipat';
  if (Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) + 18 && z > -100 && z < 360) return 'Yamuna Canal Ghat';
  if (x > 155 && x < 245 && z > -160 && z < 60) return 'Civic District, Panipat';
  if (x < -150 && z > 140 && z < 280) return 'Old Village, Panipat';
  if (Math.hypot(x, z) < 24) return 'Central Plaza, Panipat';
  if (Math.abs(x) < 175 && Math.abs(z) < 175) return 'Panipat City';
  return 'Greater Panipat';
}
