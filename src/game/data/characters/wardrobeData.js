export const WARDROBE_CATALOG = {
  Jacket: {
    key: 'j',
    category: 'Clothes',
    options: [
      { label: 'Black Jacket', color: 0x15161a, hex: '#15161a', price: 0 },
      { label: 'Olive Field', color: 0x4a5a2a, hex: '#4a5a2a', price: 0 },
      { label: 'Maroon Bomber', color: 0x6a1f2b, hex: '#6a1f2b', price: 200 },
      { label: 'Denim Blue', color: 0x2f4f7a, hex: '#2f4f7a', price: 200 },
      { label: 'Tan Leather', color: 0x8a5a2b, hex: '#8a5a2b', price: 500 },
    ],
  },
  Jeans: {
    key: 'p',
    category: 'Clothes',
    options: [
      { label: 'Dark Blue', color: 0x1f2f4f, hex: '#1f2f4f', price: 0 },
      { label: 'Charcoal Black', color: 0x15151a, hex: '#15151a', price: 0 },
      { label: 'Khaki Chino', color: 0x9a8a5a, hex: '#9a8a5a', price: 150 },
    ],
  },
  Shoes: {
    key: 's',
    category: 'Shoes',
    options: [
      { label: 'White Sneakers', color: 0xeeeeee, hex: '#eeeeee', price: 0 },
      { label: 'Black Boots', color: 0x1a1a1a, hex: '#1a1a1a', price: 0 },
      { label: 'Crimson Runners', color: 0xc0392b, hex: '#c0392b', price: 150 },
    ],
  },
  Hair: {
    key: 'h',
    category: 'Hairstyle',
    options: [
      { label: 'Short Crop', scale: [1, 1, 1], price: 0 },
      { label: 'Swept Back', scale: [1, 1.1, 1.15], price: 0 },
      { label: 'Long Flow', scale: [1.05, 1.45, 1.2], price: 100 },
      { label: 'Buzz Cut', scale: [0.9, 0.8, 0.9], price: 0 },
    ],
  },
  Beard: {
    key: 'b',
    category: 'Appearance',
    options: [
      { label: 'Clean Shaven', scale: 0, price: 0 },
      { label: 'Light Stubble', scale: 1, price: 0 },
      { label: 'Full Beard', scale: 1.15, price: 100 },
    ],
  },
  Accessory: {
    key: 'a',
    category: 'Accessories',
    options: [
      { label: 'None', price: 0 },
      { label: 'Aviator Shades', price: 120 },
      { label: 'Silver Watch', price: 180 },
    ],
  },
};
