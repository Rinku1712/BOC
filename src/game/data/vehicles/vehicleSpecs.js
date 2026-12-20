export const CAR_TYPES = {
  hatch: { label: 'Hatchback', category: 'car', w: 1.8, l: 3.7, h: 0.9, sp: 25, ac: 14, c: 0xe8d36a },
  sedan: { label: 'City Sedan', category: 'car', w: 1.85, l: 4.4, h: 0.85, sp: 30, ac: 16, c: 0xd8dce4 },
  suv: { label: 'City SUV', category: 'car', w: 2.1, l: 4.8, h: 1.15, sp: 27, ac: 13, c: 0x2f4f7a },
  mpv: { label: 'Family MPV', category: 'car', w: 2.05, l: 4.9, h: 1.18, sp: 26, ac: 12, c: 0xa15c38 },
  ev_sedan: { label: 'Volt EV Fastback', category: 'car', w: 1.96, l: 4.65, h: 0.82, sp: 38, ac: 21, c: 0x38bdf8 },
  premium: { label: 'Executive Sedan', category: 'car', w: 1.95, l: 4.7, h: 0.85, sp: 36, ac: 19, c: 0x1e2430 },
  sport: { label: 'Sport Coupe', category: 'car', w: 1.95, l: 4.3, h: 0.72, sp: 42, ac: 22, c: 0xd8343a },
  auto: { label: 'Auto Rickshaw', category: 'auto', w: 1.4, l: 2.65, h: 0.95, sp: 16, ac: 9, c: 0xe8c32a },
  scooter: { label: 'City Scooter', category: 'bike', w: 0.72, l: 1.85, h: 0.82, sp: 19, ac: 13, c: 0x3b82f6 },
  bike: { label: 'Commuter Bike', category: 'bike', w: 0.78, l: 2.1, h: 0.88, sp: 28, ac: 19, c: 0x1c1e24 },
  nakedbike: { label: 'Naked Streetfighter', category: 'bike', w: 0.84, l: 2.12, h: 0.86, sp: 35, ac: 23, c: 0x374151 },
  advbike: { label: 'Adventure Tourer', category: 'bike', w: 0.88, l: 2.24, h: 0.96, sp: 32, ac: 20, c: 0xc29b61 },
  sportbike: { label: 'Sports Bike', category: 'bike', w: 0.82, l: 2.15, h: 0.85, sp: 38, ac: 24, c: 0xd8343a },
  bus: { label: 'Haryana Roadways Bus', category: 'bus', w: 2.55, l: 9.8, h: 2.55, sp: 20, ac: 7, c: 0xc0392b, livery: 'roadways' },
  hrgreen: { label: 'Haryana Roadways (Green)', category: 'bus', w: 2.54, l: 10.2, h: 2.6, sp: 24, ac: 10, c: 0x15803d, livery: 'hrgreen' },
  ebus: { label: 'Panipat e-Bus', category: 'bus', w: 2.52, l: 9.6, h: 2.55, sp: 22, ac: 10, c: 0x2ea043, livery: 'ebus' },
  citybus: { label: 'Panipat City Bus', category: 'bus', w: 2.5, l: 9.2, h: 2.45, sp: 21, ac: 8, c: 0x1f6b7a, livery: 'city' },
  privatebus: { label: 'Tourist Coach', category: 'bus', w: 2.55, l: 10.2, h: 2.65, sp: 22, ac: 8, c: 0xeae6dc, livery: 'private' },
  truck: { label: 'Indian Cargo Truck', category: 'truck', w: 2.4, l: 7.1, h: 2.25, sp: 22, ac: 8, c: 0xd97a26, truckStyle: 'cargo' },
  container: { label: 'Container Truck', category: 'truck', w: 2.45, l: 8.4, h: 2.55, sp: 20, ac: 7, c: 0x264b82, truckStyle: 'container' },
  van: { label: 'Delivery Truck', category: 'truck', w: 2.05, l: 5.2, h: 2.0, sp: 24, ac: 12, c: 0xf2f2ee, truckStyle: 'delivery' },
  tractor: { label: 'Farm Tractor', category: 'tractor', w: 1.85, l: 3.1, h: 1.35, sp: 14, ac: 7, c: 0x2a6b3a },
};

export const CAR_PAINTS = [0xd8343a, 0x2f4f7a, 0xe8d36a, 0x1c1c1f, 0xf2efe8, 0x2fa05a, 0xc86428];

export const BOAT_TYPES = {
  motor: { L: 5.5, W: 1.9, c: 0xf2f2ee, s: 0x1f4e8c, v: 14, n: 'Motorboat', hasFuel: true },
  wood: { L: 6, W: 1.7, c: 0x7a4f2a, s: 0x5a3a1c, v: 5, n: 'Wooden boat', hasFuel: false },
  pass: { L: 10, W: 3, c: 0xf4f4f4, s: 0xc0392b, v: 7, n: 'Passenger boat', hasFuel: true },
  fish: { L: 6.5, W: 2, c: 0x2a7a7a, s: 0xe8e2d0, v: 6, n: 'Fishing boat', hasFuel: true },
  speed: { L: 6, W: 1.9, c: 0xc0392b, s: 0xffffff, v: 22, n: 'Speedboat', hasFuel: true },
};

export const PLANE_SPECS = [
  { x: -30, z: 262, scale: 1, jet: false, body: 0xf2f2ee, accent: 0xc0392b, vmax: 60, vs: 25, cd: 22, name: 'Light aircraft' },
  { x: 34, z: 260, scale: 2.3, jet: true, body: 0xf4f4f4, accent: 0x1f4e8c, vmax: 95, vs: 38, cd: 50, name: 'Airliner' },
];
