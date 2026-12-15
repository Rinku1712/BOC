export class InteractionSystem {
  constructor() {
    this.spots = [];
    this.doors = [
      { n: 'Arjun’s House', o: [-22, -20.6], i: [-22, -25.5], fe: Math.PI, fx: 0 },
      { n: 'Sharma Dairy', o: [22, -20.6], i: [22, -25.5], fe: Math.PI, fx: 0 },
      { n: 'Government Hospital', o: [183, -127], i: [177, -127], fe: -Math.PI / 2, fx: Math.PI / 2 },
      { n: 'Government School', o: [183, -66], i: [177, -66], fe: -Math.PI / 2, fx: Math.PI / 2 },
      { n: 'City Bank', o: [183, 18], i: [177.5, 18], fe: -Math.PI / 2, fx: Math.PI / 2 },
      { n: 'City Mall', o: [198.5, -125], i: [205.5, -125], fe: Math.PI / 2, fx: -Math.PI / 2 },
      { n: 'City Cinema', o: [201.5, -66], i: [207, -66], fe: Math.PI / 2, fx: -Math.PI / 2 },
      { n: 'Airport Terminal', o: [0, 227.5], i: [0, 232.5], fe: 0, fx: Math.PI },
    ];
  }

  addSpot(spot) {
    this.spots.push(spot);
  }

  prependSpot(spot) {
    this.spots.unshift(spot);
  }

  findNearSpot(x, z) {
    return this.spots.find((s) => Math.hypot(x - s.x, z - s.z) < s.r) || null;
  }

  findNearDoor(x, z) {
    return (
      this.doors
        .map((d) => ({
          d,
          out: Math.hypot(x - d.o[0], z - d.o[1]) < 2.4,
          inn: Math.hypot(x - d.i[0], z - d.i[1]) < 2.4,
        }))
        .find((o) => o.out || o.inn) || null
    );
  }
}
