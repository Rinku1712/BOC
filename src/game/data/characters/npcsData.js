export const DIALOGUE_NPCS = {
  kabir: {
    n: 'Kabir',
    c: 0xff8a2b,
    role: 'casual',
    x: 6,
    z: 8,
    l: [
      'Arjun! Over here! You look like you slept on a bus.',
      'I did sleep on a bus. Four hours of it.',
      'Ha! Same old you. This city eats the slow, so I’ll show you the ropes. Start by finding those golden beams.',
      'And if you need wheels, there are cars and bikes parked by the plaza. Press E to hop in. I’ll pretend I didn’t see you drive.',
    ],
  },
  maya: {
    n: 'Maya',
    c: 0x2fd0c0,
    role: 'salwar',
    x: -14,
    z: -10,
    l: [
      'You’re new. Nobody stares at the skyline that long unless they are.',
      'There’s more to this city than shop signs. Follow the blue orbs. Someone hid them for a reason.',
      'Find five and come back. I’ll tell you what they are.',
    ],
  },
  rahul: {
    n: 'Rahul',
    c: 0x9aa3b2,
    role: 'office',
    x: 25,
    z: -18,
    l: [
      'Arjun, is it? Kabir talks about you constantly.',
      'I run a logistics business. Good money, no questions asked.',
      'No questions asked. That last part should worry you, but it’s your call.',
    ],
    ch: ['Take the job (₹300)', 'Ask more questions first'],
  },
  vikram: {
    n: 'Vikram',
    c: 0xd8343a,
    role: 'casual',
    x: -26,
    z: 20,
    l: [
      'So you’re the new guy. This corner belongs to me.',
      'Stay out of my way and we won’t have a problem.',
    ],
  },
  sharma: {
    n: 'Sharma Ji',
    c: 0xf2efe8,
    role: 'shopkeeper',
    x: 22,
    z: -31.5,
    l: [
      'Namaste! Taaza doodh, dahi aur paneer, sab yahin milega.',
      'Counter pe aake E dabao, jo chahiye le lo.',
    ],
  },
};

export const PHONE_CONTACTS = {
  kabir: { name: 'Kabir', role: 'Childhood Friend', status: 'Online' },
  maya: { name: 'Maya', role: 'Urban Explorer', status: 'Last seen near Plaza' },
  rahul: { name: 'Rahul', role: 'Logistics Broker', status: 'Available' },
  vikram: { name: 'Vikram', role: 'Street Racer', status: 'Busy' },
  sharma: { name: 'Sharma Ji', role: 'Dairy & Kirana', status: 'Open 24h' },
};

export const PHONE_GREETINGS = {
  kabir: ['Bol bhai, kya haal hai?', 'Abhi thoda busy hoon, baad mein baat karte hain.'],
  maya: ['Hi Arjun. Explore a bit more and call me later.'],
  rahul: ['Business ki baat meeting mein karenge.'],
  vikram: ['Why are you calling me?'],
  sharma: ['Namaste beta, dukaan khuli hai. Kuch chahiye toh aa jao.'],
};

export const PEDESTRIAN_COLORS = [0xc0392b, 0x2980b9, 0x27ae60, 0x8e44ad, 0xd9822b, 0x456990, 0xb8336a, 0x0f766e, 0xd97706, 0x1e3a8a];
export const SKIN_TONES = [0xb98462, 0x8d5a3b, 0xd4a37a, 0xa5703f];

export const NPC_ROLES = [
  'casual',
  'salwar',
  'saree',
  'office',
  'student',
  'delivery',
  'shopkeeper',
  'haryanvi',
  'kid',
];
