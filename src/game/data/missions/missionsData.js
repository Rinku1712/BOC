export const CORE_MISSIONS = [
  {
    id: 'core_kabir',
    t: 'A New Beginning',
    d: 'Find Kabir near the Central Fountain and talk to him',
    r: 150,
    tx: 6,
    tz: 8,
    pr: (P) => [P.flags.kabir ? 1 : 0, 1],
  },
  {
    id: 'core_locals',
    t: 'Meet the Locals',
    d: 'Talk to Maya, Rahul and Vikram around the plaza',
    r: 250,
    pr: (P) => [['maya', 'rahul', 'vikram'].filter((k) => P.flags[k]).length, 3],
  },
  {
    id: 'core_welcome',
    t: 'Welcome to the City',
    d: 'Visit 3 landmarks (golden beams of light)',
    r: 200,
    pr: (P) => [Math.min(P.marks.length, 3), 3],
  },
  {
    id: 'core_orbs_5',
    t: 'Hidden Things',
    d: 'Collect 5 hidden blue orbs scattered across Panipat',
    r: 300,
    pr: (P) => [Math.min(P.orbs.length, 5), 5],
  },
  {
    id: 'core_explorer',
    t: 'City Explorer',
    d: 'Discover all 5 city landmarks',
    r: 500,
    pr: (P) => [P.marks.length, 5],
  },
  {
    id: 'core_mystery',
    t: 'The Mystery',
    d: 'Find every hidden blue orb (10 total)',
    r: 1000,
    pr: (P, totalOrbs) => [P.orbs.length, totalOrbs],
  },
];

export const SIDE_MISSIONS = {
  chai: { t: 'Chai with Kabir', d: 'Meet Kabir at Lakeshore', tx: 140, tz: 110, r: 100 },
  old: { t: 'Hidden Story', d: 'Investigate the Old Village', tx: -195, tz: 172, r: 250 },
  parcel: { t: 'Parcel to Sonipat', d: 'Deliver Rahul’s parcel to the Mandi', tx: -100, tz: -130, r: 400 },
  race: { t: 'Race Vikram', d: 'Reach Skyline Tower before dark', tx: 66, tz: 66, r: 300 },
};

export const PHONE_STORY_EVENTS = [
  {
    id: 'kabirChai',
    who: 'Kabir',
    type: 'call',
    when: (P) => P.flags.kabir && P.marks.length >= 1,
    line: 'Oye Arjun! Chai peene chalega? Lakeshore pe milte hain, bahut sukoon hai wahan.',
    opts: [
      { label: 'Haan bhai, aa raha hoon', sideId: 'chai', repDelta: 1 },
      { label: 'Aaj nahi yaar', sideId: null, repDelta: 0 },
    ],
  },
  {
    id: 'mayaMsg',
    who: 'Maya',
    type: 'msg',
    when: (P) => P.orbs.length >= 2,
    line: 'Those blue lights are not random. Something is hidden near the Old Village. Want to look?',
    opts: [
      { label: 'I’ll go now', sideId: 'old', repDelta: 1 },
      { label: 'Later', sideId: null, repDelta: 0 },
    ],
  },
  {
    id: 'rahulCall',
    who: 'Rahul',
    type: 'call',
    when: (P) => P.flags.rahul && P.money >= 600,
    line: 'Arjun, ek parcel Sonipat pahunchana hai. ₹400, bina sawaal.',
    opts: [
      { label: 'Ok, deal', sideId: 'parcel', repDelta: 0 },
      { label: 'Mujhe sochne do', sideId: null, repDelta: 0 },
    ],
  },
  {
    id: 'vikramMsg',
    who: 'Vikram',
    type: 'msg',
    when: (P) => P.flags.vikram && P.flags.s_chai,
    line: 'Race you to Skyline Tower. Loser pays. Don’t be late.',
    opts: [
      { label: 'Bring it on', sideId: 'race', repDelta: 0 },
      { label: 'Not interested', sideId: null, repDelta: -1 },
    ],
  },
];
