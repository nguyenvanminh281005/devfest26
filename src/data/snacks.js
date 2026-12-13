function deepFreeze(value) {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  Object.freeze(value);
  for (const key of Object.keys(value)) {
    deepFreeze(value[key]);
  }
  return value;
}

export const CATEGORIES = Object.freeze(['All', 'Savory', 'Sweet', 'Drinks']);

export const SNACKS = deepFreeze([
  // Savory (3)
  {
    id: 'banh-trang-tron',
    name: 'Bánh Tráng Trộn',
    englishName: 'Saigon Mixed Rice Paper',
    category: 'Savory',
    tag: 'Tangy & Spicy',
    description:
      'Chewy rice paper strips tossed with green mango, quail eggs, beef jerky, roasted peanuts, and fragrant chili satay.',
    image: '/images/banh-trang-tron.jpg',
  },
  {
    id: 'banh-mi-que',
    name: 'Bánh Mì Que',
    englishName: 'Crispy Pâté Baguette Stick',
    category: 'Savory',
    tag: 'Crunchy Classic',
    description:
      'Slender, ultra-crisp toasted baguette filled with rich savory pork pâté and a punchy streak of chili sauce.',
    image: '/images/banh-mi-que.jpg',
  },
  {
    id: 'goi-cuon',
    name: 'Gỏi Cuốn',
    englishName: 'Fresh Shrimp Spring Rolls',
    category: 'Savory',
    tag: 'Light & Fresh',
    description:
      'Translucent rice paper wrapped around sweet poached shrimp, herbs, and vermicelli with creamy peanut-hoisin dip.',
    image: '/images/goi-cuon.jpg',
  },

  // Sweet (3)
  {
    id: 'che-thai',
    name: 'Chè Thái',
    englishName: 'Tropical Fruit & Jelly Dessert',
    category: 'Sweet',
    tag: 'Chilled & Creamy',
    description:
      'Silky coconut milk loaded with golden jackfruit, pandan jelly, ruby water chestnuts, longan, and crushed ice.',
    image: '/images/che-thai.jpg',
  },
  {
    id: 'banh-flan',
    name: 'Bánh Flan',
    englishName: 'Caramel Custard Pudding',
    category: 'Sweet',
    tag: 'Silky Smooth',
    description:
      'Velvety Vietnamese egg custard glazed with bittersweet amber caramel — rich, cool, and melts on the tongue.',
    image: '/images/banh-flan.jpg',
  },
  {
    id: 'banh-tieu',
    name: 'Bánh Tiêu',
    englishName: 'Hollow Sesame Fried Dough',
    category: 'Sweet',
    tag: 'Warm & Airy',
    description:
      'Golden puffed dough coated in toasted white sesame seeds — crisp on the outside, lightly chewy and fragrant inside.',
    image: '/images/banh-tieu.jpg',
  },

  // Drinks (3)
  {
    id: 'ca-phe-sua-da',
    name: 'Cà Phê Sữa Đá',
    englishName: 'Vietnamese Iced Milk Coffee',
    category: 'Drinks',
    tag: 'Bold & Smooth',
    description:
      'Dark-roasted Robusta phin coffee poured over sweetened condensed milk and crackling ice for an instant Saigon boost.',
    image: '/images/ca-phe-sua-da.jpg',
  },
  {
    id: 'tra-dao-cam-sa',
    name: 'Trà Đào Cam Sả',
    englishName: 'Peach Orange Lemongrass Tea',
    category: 'Drinks',
    tag: 'Bright & Fragrant',
    description:
      'Iced black tea infused with zesty orange slices, juicy golden peach wedges, and aromatic bruised lemongrass.',
    image: '/images/tra-dao-cam-sa.jpg',
  },
  {
    id: 'nuoc-mia',
    name: 'Nước Mía',
    englishName: 'Fresh Sugarcane & Kumquat Juice',
    category: 'Drinks',
    tag: 'Naturally Refreshing',
    description:
      'Freshly pressed chilled sugarcane juice brightened with a squeeze of tangy kumquat to beat the afternoon heat.',
    image: '/images/nuoc-mia.jpg',
  },
]);

export function isValidCategory(category) {
  return CATEGORIES.includes(category);
}

export function getCounts() {
  const counts = { All: SNACKS.length, Savory: 0, Sweet: 0, Drinks: 0 };
  for (const item of SNACKS) {
    if (Object.prototype.hasOwnProperty.call(counts, item.category)) {
      counts[item.category] += 1;
    }
  }
  return counts;
}

export function getSnacks(category = 'All') {
  if (!isValidCategory(category)) {
    const err = new Error(
      `Invalid category "${category}". Expected one of: ${CATEGORIES.join(', ')}`
    );
    err.statusCode = 400;
    throw err;
  }

  const filtered =
    category === 'All'
      ? SNACKS
      : SNACKS.filter((item) => item.category === category);

  // Return defensive copies so callers can never mutate backing data
  return filtered.map((item) => ({ ...item }));
}
