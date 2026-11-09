// Static input for the demo catalogue. Everything here is invented for Fadenwerk:
// product names, lines, copy and people are original and not taken from any real shop.

export type LineSlug = 'werk' | 'atelier' | 'feld' | 'basis';
export type Dept = 'women' | 'men' | 'unisex';

export const LINES: ReadonlyArray<{ slug: LineSlug; name: string; description: string }> = [
  { slug: 'werk', name: 'Werk', description: 'Workwear: heavy canvas, denim and twill, built to be used every day.' },
  { slug: 'atelier', name: 'Atelier', description: 'Tailoring: clean cuts in linen, wool and poplin.' },
  { slug: 'feld', name: 'Feld', description: 'Outdoor: wool, waxed cotton and technical fabrics for weather and weekends.' },
  { slug: 'basis', name: 'Basis', description: 'Essentials: everyday pieces in organic cotton and soft knits.' },
];

export type GroupSlug = 'clothing' | 'shoes' | 'accessories';

export const CATEGORY_TREE: ReadonlyArray<{
  slug: GroupSlug;
  name: string;
  children: ReadonlyArray<{ slug: string; name: string; blurb: string }>;
}> = [
  {
    slug: 'clothing',
    name: 'Clothing',
    children: [
      { slug: 't-shirts', name: 'T-shirts & tops', blurb: 'A piece you will reach for every week, cut to sit right on its own or under a layer.' },
      { slug: 'shirts', name: 'Shirts & blouses', blurb: 'Wear it buttoned up or open over a tee.' },
      { slug: 'knitwear', name: 'Knitwear', blurb: 'Knitted to keep its shape wash after wash.' },
      { slug: 'jackets', name: 'Jackets & coats', blurb: 'An outer layer with deep pockets and room for a knit underneath.' },
      { slug: 'trousers', name: 'Trousers & shorts', blurb: 'A comfortable waist and a leg that falls cleanly.' },
      { slug: 'jeans', name: 'Jeans', blurb: 'Denim that softens and fades with you.' },
      { slug: 'dresses', name: 'Dresses & skirts', blurb: 'Easy to wear from morning to evening.' },
    ],
  },
  {
    slug: 'shoes',
    name: 'Shoes',
    children: [
      { slug: 'sneakers', name: 'Sneakers', blurb: 'Cushioned for long days on your feet.' },
      { slug: 'boots', name: 'Boots', blurb: 'Built for rain, cobblestones and years of wear.' },
      { slug: 'loafers', name: 'Loafers & flats', blurb: 'Slip on, walk out, look put together.' },
      { slug: 'sandals', name: 'Sandals', blurb: 'For warm days, with a footbed that moulds to you.' },
    ],
  },
  {
    slug: 'accessories',
    name: 'Accessories',
    children: [
      { slug: 'bags', name: 'Bags', blurb: 'Made to carry a laptop, a lunch and a spare layer.' },
      { slug: 'belts', name: 'Belts', blurb: 'A simple buckle and a strap that lasts.' },
      { slug: 'hats', name: 'Hats & caps', blurb: 'The finishing piece for any outfit.' },
      { slug: 'scarves', name: 'Scarves & gloves', blurb: 'Warmth you can layer and remove as the day changes.' },
      { slug: 'socks', name: 'Socks', blurb: 'Reinforced heel and toe, soft on the skin.' },
    ],
  },
];

export const COLOURS = [
  { slug: 'chalk', name: 'Chalk', hex: '#f2f0ea', code: 'CHK' },
  { slug: 'white', name: 'White', hex: '#fafaf7', code: 'WHT' },
  { slug: 'ecru', name: 'Ecru', hex: '#e6decf', code: 'ECR' },
  { slug: 'oat', name: 'Oat', hex: '#d9cfbe', code: 'OAT' },
  { slug: 'sand', name: 'Sand', hex: '#c8b99a', code: 'SND' },
  { slug: 'stone', name: 'Stone', hex: '#b7a98f', code: 'STN' },
  { slug: 'cognac', name: 'Cognac', hex: '#8a5a3b', code: 'COG' },
  { slug: 'rust', name: 'Rust', hex: '#b65f3c', code: 'RST' },
  { slug: 'burgundy', name: 'Burgundy', hex: '#6b2e3a', code: 'BUR' },
  { slug: 'moss', name: 'Moss', hex: '#6e7b5c', code: 'MOS' },
  { slug: 'olive', name: 'Olive', hex: '#77744a', code: 'OLV' },
  { slug: 'sky', name: 'Sky', hex: '#8fa3b8', code: 'SKY' },
  { slug: 'ink-blue', name: 'Ink blue', hex: '#3f4a6b', code: 'INK' },
  { slug: 'navy', name: 'Navy', hex: '#2b3350', code: 'NAV' },
  { slug: 'grey-melange', name: 'Grey melange', hex: '#a7a9ac', code: 'GRY' },
  { slug: 'charcoal', name: 'Charcoal', hex: '#4a4c52', code: 'CHA' },
  { slug: 'black', name: 'Black', hex: '#1e1f24', code: 'BLK' },
  // Added last so earlier colour ids stay the same; no random palette uses it
  { slug: 'ochre', name: 'Ochre', hex: '#d39a2c', code: 'OCH' },
] as const;
export type ColourSlug = (typeof COLOURS)[number]['slug'];

export const PALETTES: Record<string, readonly ColourSlug[]> = {
  werk: ['moss', 'sand', 'black', 'navy', 'rust', 'ecru', 'charcoal'],
  atelier: ['black', 'navy', 'oat', 'stone', 'chalk', 'burgundy', 'sky', 'ecru'],
  feld: ['moss', 'olive', 'navy', 'rust', 'grey-melange', 'black', 'stone'],
  basis: ['white', 'black', 'grey-melange', 'navy', 'oat', 'sky', 'ecru', 'ink-blue'],
  shoes: ['black', 'cognac', 'chalk', 'sand', 'stone', 'navy'],
  leather: ['black', 'cognac', 'sand'],
  denim: ['ink-blue', 'navy', 'black', 'sky'],
};

export const SIZES = {
  clothing: [
    { code: 'XS', label: 'XS' },
    { code: 'S', label: 'S' },
    { code: 'M', label: 'M' },
    { code: 'L', label: 'L' },
    { code: 'XL', label: 'XL' },
    { code: 'XXL', label: 'XXL' },
  ],
  shoes: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'].map((s) => ({ code: s, label: `EU ${s}` })),
  one_size: [{ code: 'OS', label: 'One size' }],
} as const;

/** Which sizes a product is made in, by size system and department. */
export const SIZE_RUNS: Record<'clothing' | 'shoes', Record<Exclude<Dept, 'unisex'>, readonly string[]>> = {
  clothing: { women: ['XS', 'S', 'M', 'L', 'XL'], men: ['S', 'M', 'L', 'XL', 'XXL'] },
  shoes: { women: ['36', '37', '38', '39', '40', '41'], men: ['40', '41', '42', '43', '44', '45', '46'] },
};

export interface ProductTemplate {
  name: string;
  depts: readonly Dept[];
  category: string;
  line: LineSlug;
  /** Regular price in euros. */
  price: number;
  material: string;
  origin: string;
  palette?: keyof typeof PALETTES;
}

const W = ['women'] as const;
const M = ['men'] as const;
const WM = ['women', 'men'] as const;
const U = ['unisex'] as const;

export const PRODUCT_TEMPLATES: readonly ProductTemplate[] = [
  // T-shirts & tops
  { name: 'Heavyweight pocket tee', depts: WM, category: 't-shirts', line: 'basis', price: 32, material: '100 % organic cotton jersey, 240 g/m²', origin: 'Portugal' },
  { name: 'Fine rib long-sleeve', depts: W, category: 't-shirts', line: 'basis', price: 35, material: '95 % organic cotton, 5 % elastane', origin: 'Portugal' },
  { name: 'Boxy linen tee', depts: WM, category: 't-shirts', line: 'atelier', price: 45, material: '100 % linen jersey', origin: 'Lithuania' },
  { name: 'Merino crew tee', depts: M, category: 't-shirts', line: 'feld', price: 59, material: '100 % merino wool, 160 g/m²', origin: 'Portugal' },
  { name: 'Striped boat-neck top', depts: W, category: 't-shirts', line: 'basis', price: 39, material: '100 % organic cotton', origin: 'Portugal' },
  { name: 'Garment-dyed tee', depts: WM, category: 't-shirts', line: 'basis', price: 32, material: '100 % organic cotton jersey', origin: 'Portugal' },
  { name: 'Henley top', depts: M, category: 't-shirts', line: 'feld', price: 45, material: '100 % organic cotton slub jersey', origin: 'Turkey' },
  { name: 'Cropped cotton tank', depts: W, category: 't-shirts', line: 'basis', price: 25, material: '100 % organic cotton rib', origin: 'Portugal' },
  { name: 'Loopback sweatshirt', depts: WM, category: 't-shirts', line: 'basis', price: 69, material: '100 % organic cotton loopback, 400 g/m²', origin: 'Portugal' },
  { name: 'Zip hoodie', depts: WM, category: 't-shirts', line: 'basis', price: 89, material: '100 % organic cotton fleece', origin: 'Portugal' },
  // Shirts & blouses
  { name: 'Washed linen shirt', depts: WM, category: 'shirts', line: 'atelier', price: 79, material: '100 % European linen', origin: 'Lithuania' },
  { name: 'Oxford button-down', depts: M, category: 'shirts', line: 'atelier', price: 69, material: '100 % cotton Oxford', origin: 'Portugal' },
  { name: 'Poplin wrap blouse', depts: W, category: 'shirts', line: 'atelier', price: 69, material: '100 % organic cotton poplin', origin: 'Portugal' },
  { name: 'Canvas overshirt', depts: WM, category: 'shirts', line: 'werk', price: 99, material: '100 % cotton canvas, 10 oz', origin: 'Portugal' },
  { name: 'Flannel check shirt', depts: M, category: 'shirts', line: 'feld', price: 65, material: '100 % brushed cotton flannel', origin: 'Portugal' },
  { name: 'Chore shirt', depts: WM, category: 'shirts', line: 'werk', price: 85, material: '100 % cotton twill', origin: 'Portugal' },
  { name: 'Camp-collar shirt', depts: M, category: 'shirts', line: 'atelier', price: 69, material: '55 % linen, 45 % cotton', origin: 'Portugal' },
  { name: 'Soft-drape blouse', depts: W, category: 'shirts', line: 'atelier', price: 79, material: '100 % lyocell', origin: 'Portugal' },
  { name: 'Denim western shirt', depts: WM, category: 'shirts', line: 'werk', price: 89, material: '100 % cotton denim, 8 oz', origin: 'Turkey', palette: 'denim' },
  // Knitwear
  { name: 'Rib-knit cardigan', depts: WM, category: 'knitwear', line: 'basis', price: 89, material: '100 % organic cotton', origin: 'Portugal' },
  { name: 'Merino crewneck', depts: WM, category: 'knitwear', line: 'basis', price: 79, material: '100 % extra-fine merino wool', origin: 'Italy' },
  { name: 'Fisherman jumper', depts: WM, category: 'knitwear', line: 'feld', price: 119, material: '100 % British wool', origin: 'Scotland' },
  { name: 'Cotton knit polo', depts: M, category: 'knitwear', line: 'atelier', price: 75, material: '100 % organic cotton', origin: 'Portugal' },
  { name: 'Mohair-blend vest', depts: W, category: 'knitwear', line: 'atelier', price: 89, material: '40 % mohair, 35 % wool, 25 % polyamide', origin: 'Italy' },
  { name: 'Cable-knit cardigan', depts: W, category: 'knitwear', line: 'basis', price: 95, material: '100 % organic cotton', origin: 'Portugal' },
  { name: 'Half-zip knit', depts: M, category: 'knitwear', line: 'feld', price: 99, material: '100 % lambswool', origin: 'Scotland' },
  { name: 'Cashmere-blend turtleneck', depts: WM, category: 'knitwear', line: 'atelier', price: 149, material: '70 % wool, 30 % cashmere', origin: 'Italy' },
  // Jackets & coats
  { name: 'Canvas work jacket', depts: WM, category: 'jackets', line: 'werk', price: 129, material: '100 % cotton canvas, 12 oz', origin: 'Portugal' },
  { name: 'Waxed field jacket', depts: WM, category: 'jackets', line: 'feld', price: 189, material: '100 % waxed cotton, cotton lining', origin: 'Portugal' },
  { name: 'Quilted liner jacket', depts: WM, category: 'jackets', line: 'feld', price: 139, material: '100 % recycled nylon, recycled polyester filling', origin: 'Portugal' },
  { name: 'Wool-blend overcoat', depts: WM, category: 'jackets', line: 'atelier', price: 249, material: '80 % wool, 20 % polyamide', origin: 'Portugal' },
  { name: 'Unstructured linen blazer', depts: WM, category: 'jackets', line: 'atelier', price: 169, material: '100 % European linen', origin: 'Portugal' },
  { name: 'Packable rain shell', depts: WM, category: 'jackets', line: 'feld', price: 119, material: '100 % recycled polyester, PFC-free coating', origin: 'Portugal' },
  { name: 'Denim trucker jacket', depts: WM, category: 'jackets', line: 'werk', price: 119, material: '100 % cotton denim, 13 oz', origin: 'Turkey', palette: 'denim' },
  { name: 'Fleece zip jacket', depts: WM, category: 'jackets', line: 'feld', price: 99, material: '100 % recycled polyester fleece', origin: 'Portugal' },
  // Trousers & shorts
  { name: 'Wide-leg linen trousers', depts: W, category: 'trousers', line: 'atelier', price: 79, material: '100 % European linen', origin: 'Lithuania' },
  { name: 'Carpenter trousers', depts: WM, category: 'trousers', line: 'werk', price: 89, material: '100 % cotton canvas, 11 oz', origin: 'Portugal' },
  { name: 'Pleated wool trousers', depts: WM, category: 'trousers', line: 'atelier', price: 129, material: '100 % wool flannel', origin: 'Italy' },
  { name: 'Relaxed chinos', depts: M, category: 'trousers', line: 'basis', price: 69, material: '98 % organic cotton, 2 % elastane', origin: 'Portugal' },
  { name: 'Drawstring cotton trousers', depts: W, category: 'trousers', line: 'basis', price: 59, material: '100 % organic cotton twill', origin: 'Portugal' },
  { name: 'Utility cargo trousers', depts: WM, category: 'trousers', line: 'werk', price: 95, material: '100 % cotton ripstop', origin: 'Portugal' },
  { name: 'Linen drawstring shorts', depts: WM, category: 'trousers', line: 'basis', price: 49, material: '100 % European linen', origin: 'Lithuania' },
  { name: 'Tailored shorts', depts: M, category: 'trousers', line: 'atelier', price: 69, material: '98 % cotton, 2 % elastane', origin: 'Portugal' },
  // Jeans
  { name: 'Straight selvedge jeans', depts: WM, category: 'jeans', line: 'werk', price: 119, material: '100 % cotton selvedge denim, 14 oz', origin: 'Italy', palette: 'denim' },
  { name: 'Barrel-leg jeans', depts: W, category: 'jeans', line: 'basis', price: 99, material: '100 % organic cotton denim', origin: 'Turkey', palette: 'denim' },
  { name: 'Tapered rigid jeans', depts: M, category: 'jeans', line: 'werk', price: 109, material: '100 % cotton rigid denim, 13 oz', origin: 'Italy', palette: 'denim' },
  { name: 'High-rise straight jeans', depts: W, category: 'jeans', line: 'basis', price: 99, material: '99 % organic cotton, 1 % elastane', origin: 'Turkey', palette: 'denim' },
  { name: 'Loose carpenter jeans', depts: M, category: 'jeans', line: 'werk', price: 109, material: '100 % cotton denim, 12 oz', origin: 'Turkey', palette: 'denim' },
  // Dresses & skirts
  { name: 'Linen midi dress', depts: W, category: 'dresses', line: 'atelier', price: 119, material: '100 % European linen', origin: 'Lithuania' },
  { name: 'Jersey t-shirt dress', depts: W, category: 'dresses', line: 'basis', price: 59, material: '100 % organic cotton jersey', origin: 'Portugal' },
  { name: 'Poplin shirt dress', depts: W, category: 'dresses', line: 'atelier', price: 109, material: '100 % organic cotton poplin', origin: 'Portugal' },
  { name: 'Pleated midi skirt', depts: W, category: 'dresses', line: 'atelier', price: 89, material: '100 % recycled polyester', origin: 'Portugal' },
  { name: 'Denim work skirt', depts: W, category: 'dresses', line: 'werk', price: 79, material: '100 % cotton denim', origin: 'Turkey', palette: 'denim' },
  { name: 'Knit midi dress', depts: W, category: 'dresses', line: 'atelier', price: 129, material: '100 % merino wool', origin: 'Italy' },
  { name: 'Utility boiler suit', depts: W, category: 'dresses', line: 'werk', price: 139, material: '100 % cotton twill', origin: 'Portugal' },
  { name: 'Tiered cotton skirt', depts: W, category: 'dresses', line: 'basis', price: 69, material: '100 % organic cotton voile', origin: 'Portugal' },
  // Shoes
  { name: 'Leather low-top', depts: WM, category: 'sneakers', line: 'basis', price: 145, material: 'Full-grain leather upper, rubber cupsole', origin: 'Portugal', palette: 'shoes' },
  { name: 'Canvas court sneaker', depts: WM, category: 'sneakers', line: 'basis', price: 79, material: 'Organic cotton canvas upper, natural rubber sole', origin: 'Portugal', palette: 'shoes' },
  { name: 'Suede runner', depts: WM, category: 'sneakers', line: 'feld', price: 129, material: 'Suede and recycled mesh upper, EVA midsole', origin: 'Portugal', palette: 'shoes' },
  { name: 'Mesh trail sneaker', depts: WM, category: 'sneakers', line: 'feld', price: 139, material: 'Recycled mesh upper, lugged rubber outsole', origin: 'Portugal', palette: 'shoes' },
  { name: 'Lace-up work boot', depts: WM, category: 'boots', line: 'werk', price: 189, material: 'Oiled leather upper, Goodyear-welted sole', origin: 'Portugal', palette: 'shoes' },
  { name: 'Chelsea boot', depts: WM, category: 'boots', line: 'atelier', price: 179, material: 'Suede leather upper, rubber sole', origin: 'Portugal', palette: 'shoes' },
  { name: 'Hiking-sole boot', depts: W, category: 'boots', line: 'feld', price: 199, material: 'Waxed leather upper, lugged rubber sole', origin: 'Portugal', palette: 'shoes' },
  { name: 'Penny loafer', depts: WM, category: 'loafers', line: 'atelier', price: 159, material: 'Calf leather upper, leather sole', origin: 'Spain', palette: 'shoes' },
  { name: 'Ballet flat', depts: W, category: 'loafers', line: 'atelier', price: 119, material: 'Nappa leather upper, leather lining', origin: 'Spain', palette: 'shoes' },
  { name: 'Leather derby', depts: M, category: 'loafers', line: 'atelier', price: 169, material: 'Polished calf leather, rubber sole', origin: 'Spain', palette: 'shoes' },
  { name: 'Leather slide sandal', depts: WM, category: 'sandals', line: 'basis', price: 89, material: 'Vegetable-tanned leather, cork footbed', origin: 'Portugal', palette: 'shoes' },
  { name: 'Platform sandal', depts: W, category: 'sandals', line: 'basis', price: 99, material: 'Leather straps, EVA platform', origin: 'Portugal', palette: 'shoes' },
  // Accessories
  { name: 'Canvas tote', depts: U, category: 'bags', line: 'werk', price: 39, material: '100 % cotton canvas, 16 oz', origin: 'Portugal' },
  { name: 'Leather weekender', depts: U, category: 'bags', line: 'atelier', price: 229, material: 'Full-grain leather, cotton lining', origin: 'Spain', palette: 'leather' },
  { name: 'Roll-top backpack', depts: U, category: 'bags', line: 'feld', price: 119, material: 'Recycled nylon, water-repellent', origin: 'Portugal' },
  { name: 'Crossbody pouch', depts: U, category: 'bags', line: 'basis', price: 49, material: 'Recycled nylon', origin: 'Portugal' },
  { name: 'Leather bucket bag', depts: U, category: 'bags', line: 'atelier', price: 169, material: 'Full-grain leather', origin: 'Spain', palette: 'leather' },
  { name: 'Nylon belt bag', depts: U, category: 'bags', line: 'feld', price: 45, material: 'Recycled nylon', origin: 'Portugal' },
  { name: 'Leather belt', depts: U, category: 'belts', line: 'atelier', price: 59, material: 'Vegetable-tanned leather, brass buckle', origin: 'Spain', palette: 'leather' },
  { name: 'Webbing belt', depts: U, category: 'belts', line: 'werk', price: 35, material: 'Cotton webbing, steel buckle', origin: 'Portugal' },
  { name: 'Wool beanie', depts: U, category: 'hats', line: 'feld', price: 29, material: '100 % merino wool', origin: 'Scotland' },
  { name: 'Six-panel cap', depts: U, category: 'hats', line: 'basis', price: 32, material: '100 % organic cotton twill', origin: 'Portugal' },
  { name: 'Bucket hat', depts: U, category: 'hats', line: 'werk', price: 35, material: '100 % cotton canvas', origin: 'Portugal' },
  { name: 'Lambswool scarf', depts: U, category: 'scarves', line: 'feld', price: 59, material: '100 % lambswool', origin: 'Scotland' },
  { name: 'Linen scarf', depts: U, category: 'scarves', line: 'atelier', price: 45, material: '100 % European linen', origin: 'Lithuania' },
  { name: 'Silk-blend bandana', depts: U, category: 'scarves', line: 'atelier', price: 29, material: '70 % silk, 30 % cotton', origin: 'Italy' },
  { name: 'Wool-blend gloves', depts: U, category: 'scarves', line: 'feld', price: 39, material: '80 % wool, 20 % polyamide', origin: 'Portugal' },
  { name: 'Ribbed socks, 3-pack', depts: U, category: 'socks', line: 'basis', price: 19, material: '80 % organic cotton, 18 % polyamide, 2 % elastane', origin: 'Portugal' },
  { name: 'Hiking socks', depts: U, category: 'socks', line: 'feld', price: 22, material: '70 % merino wool, 30 % polyamide', origin: 'Portugal' },
  { name: 'Organic cotton socks, 5-pack', depts: U, category: 'socks', line: 'basis', price: 29, material: '80 % organic cotton, 18 % polyamide, 2 % elastane', origin: 'Portugal' },
  { name: 'Leather card holder', depts: U, category: 'bags', line: 'atelier', price: 39, material: 'Vegetable-tanned leather', origin: 'Spain', palette: 'leather' },
];

/** Care instructions by the main fibre in the material text. */
export function careFor(material: string): string[] {
  const m = material.toLowerCase();
  if (/leather|suede|nappa/.test(m)) return ['Wipe clean with a damp cloth', 'Treat with leather balm', 'Keep away from direct heat'];
  if (/cashmere|merino|wool|mohair/.test(m)) return ['Hand wash cold or wool cycle', 'Dry flat', 'Do not tumble dry', 'Store folded'];
  if (/linen/.test(m)) return ['Machine wash 40 °C', 'Line dry', 'Iron while slightly damp'];
  if (/waxed/.test(m)) return ['Do not wash', 'Sponge clean with cold water', 'Re-wax once a year'];
  if (/nylon|polyester|lyocell/.test(m)) return ['Machine wash 30 °C', 'Do not tumble dry', 'Do not iron'];
  if (/silk/.test(m)) return ['Hand wash cold', 'Dry flat in the shade', 'Iron on low'];
  return ['Machine wash 30 °C, inside out', 'Do not tumble dry', 'Iron on medium'];
}

// ---------- People (invented) ----------

export const FIRST_NAMES = [
  'Lena', 'Jonas', 'Mira', 'Can', 'Sofia', 'Felix', 'Emma', 'Noah', 'Hannah', 'Elias', 'Lea', 'Paul', 'Amira', 'Luca',
  'Clara', 'Ben', 'Ida', 'Finn', 'Nora', 'Leon', 'Zoe', 'Malik', 'Greta', 'Theo', 'Yara', 'Anton', 'Lina', 'David',
  'Marie', 'Emil', 'Selin', 'Jakob', 'Frieda', 'Oskar', 'Aylin', 'Moritz', 'Johanna', 'Samuel', 'Leni', 'Mats',
  'Aziz', 'Fatma', 'Kofi', 'Ines', 'Tariq', 'Mila', 'Ole', 'Rosa', 'Arda', 'Pia',
] as const;

export const LAST_NAMES = [
  'Brandt', 'Weber', 'Hoffmann', 'Yilmaz', 'Klein', 'Schulz', 'Becker', 'Wagner', 'Richter', 'Wolf', 'Neumann',
  'Schwarz', 'Krüger', 'Hartmann', 'Lange', 'Werner', 'Krause', 'Meier', 'Lehmann', 'Kaya', 'Huber', 'Fuchs',
  'Vogel', 'Keller', 'Günther', 'Frank', 'Berger', 'Winkler', 'Roth', 'Beck', 'Lorenz', 'Baumann', 'Albrecht',
  'Simon', 'Böhm', 'Demir', 'Schuster', 'Jung', 'Hahn', 'Kraus', 'Mensah', 'Nowak', 'Haddad', 'Petersen',
] as const;

export const CITIES = [
  { city: 'Hamburg', postal: '20' },
  { city: 'Berlin', postal: '10' },
  { city: 'München', postal: '80' },
  { city: 'Köln', postal: '50' },
  { city: 'Frankfurt am Main', postal: '60' },
  { city: 'Leipzig', postal: '04' },
  { city: 'Kiel', postal: '24' },
  { city: 'Bremen', postal: '28' },
  { city: 'Hannover', postal: '30' },
  { city: 'Dresden', postal: '01' },
  { city: 'Stuttgart', postal: '70' },
  { city: 'Lübeck', postal: '23' },
  { city: 'Münster', postal: '48' },
  { city: 'Freiburg', postal: '79' },
  { city: 'Nürnberg', postal: '90' },
] as const;

export const STREETS = [
  'Lindenstraße', 'Hafenweg', 'Am Markt', 'Gartenstraße', 'Schulstraße', 'Mühlenweg', 'Bahnhofstraße', 'Kirchplatz',
  'Rosenweg', 'Bergstraße', 'Uferstraße', 'Ahornallee', 'Webergasse', 'Spinnereiweg', 'Färberstraße',
] as const;

export const STAFF = [
  { name: 'Mara Lind', email: 'mara@fadenwerk.example', role: 'admin' },
  { name: 'Tobias Reuter', email: 'tobias@fadenwerk.example', role: 'support' },
  { name: 'Ayla Demir', email: 'ayla@fadenwerk.example', role: 'support' },
  { name: 'Jan Kowalski', email: 'jan@fadenwerk.example', role: 'warehouse' },
  // The shop owner, and a read-only account to hand to reviewers
  { name: 'Aziz Chihaoui', email: 'aziz@fadenwerk.example', role: 'admin' },
  { name: 'Guest reviewer', email: 'reviewer@fadenwerk.example', role: 'viewer' },
] as const;

/** Invented carriers; tracking is simulated (no real carrier integration in v1). */
export const CARRIERS = [
  { name: 'Postline', prefix: 'PL', weight: 50 },
  { name: 'Velo Express', prefix: 'VE', weight: 30 },
  { name: 'Parcelia', prefix: 'PA', weight: 20 },
] as const;

export const HUBS = ['Hamburg hub', 'Kassel sorting centre', 'Leipzig hub', 'Köln sorting centre', 'Nürnberg hub'] as const;

// ---------- Reviews ----------

export const REVIEW_TEXT: Record<'high' | 'mid' | 'low', ReadonlyArray<readonly [string, string]>> = {
  high: [
    ['Exactly what I hoped for', 'The fabric feels great and the fit is spot on. Already ordered a second colour.'],
    ['Lovely quality', 'Well made, nice weight, and it still looks new after several washes.'],
    ['My new favourite', 'I wear it almost every week. True to size for me.'],
    ['Worth the price', 'You can tell it is made to last. The colour is just like the photos.'],
    ['Great fit', 'Fits perfectly at the shoulders and the length is right. Very happy.'],
  ],
  mid: [
    ['Nice, but runs a bit large', 'Good quality, but I would size down. Otherwise happy with it.'],
    ['Good basic', 'Does the job. The colour is slightly darker than on screen.'],
    ['Solid, not perfect', 'Well made, though the sleeves are a little long for me.'],
  ],
  low: [
    ['Not for me', 'The cut did not suit me. Returning was easy though.'],
    ['Smaller than expected', 'Had to send it back for a bigger size. Check the size guide.'],
  ],
};

// ---------- Chat scripts ----------

export type ChatTopic =
  | 'where_is_order'
  | 'size_advice'
  | 'return_question'
  | 'change_address'
  | 'stock_question'
  | 'payment'
  | 'refund_status';

/** c = customer, s = staff. Placeholders: {name} {order} {product} {size} {amount}. */
export const CHAT_SCRIPTS: Record<ChatTopic, { needsOrder: boolean; weight: number; lines: ReadonlyArray<readonly ['c' | 's', string]> }> = {
  where_is_order: {
    needsOrder: true,
    weight: 30,
    lines: [
      ['c', "Hi, my order {order} hasn't arrived yet. Can you check where it is?"],
      ['s', "Hi {name}, thanks for waiting. I've checked {order}: it's with the carrier and should arrive within the next two working days."],
      ['c', 'Great, thank you!'],
      ['s', "You're welcome. Have a lovely day!"],
    ],
  },
  size_advice: {
    needsOrder: false,
    weight: 22,
    lines: [
      ['c', "Hello! I'm usually between M and L. Which size should I take in the {product}?"],
      ['s', 'Hi! The {product} has a relaxed fit, so most people between two sizes take the smaller one. The size guide on the product page has the exact measurements.'],
      ['c', "Perfect, I'll take the M then."],
      ['s', 'Sounds good. And if it doesn’t fit, returns are free for 30 days.'],
    ],
  },
  return_question: {
    needsOrder: true,
    weight: 16,
    lines: [
      ['c', 'How do I return part of my order {order}?'],
      ['s', "Hi {name}, you can start a return in your account under Orders → Start a return. Pick the items and a reason, and you'll get a free return label. You have 30 days from delivery."],
      ['c', 'Found it, thanks!'],
    ],
  },
  change_address: {
    needsOrder: true,
    weight: 8,
    lines: [
      ['c', 'I just placed order {order} and noticed a typo in my address. Can you still change it?'],
      ['s', "Hi {name}, your order hasn't been packed yet, so I've updated the address for you. You'll get a confirmation email shortly."],
      ['c', 'Thank you so much!'],
    ],
  },
  stock_question: {
    needsOrder: false,
    weight: 12,
    lines: [
      ['c', 'Will the {product} come back in size {size}?'],
      ['s', "Good question! We're expecting a restock in about two weeks. Use “Notify me” on the product page and we'll email you as soon as it's back."],
      ['c', 'Will do, thanks.'],
    ],
  },
  payment: {
    needsOrder: false,
    weight: 6,
    lines: [
      ['c', 'My payment failed twice at checkout. Is something wrong?'],
      ['s', "Sorry about that. Please try again or choose another payment method. If it still doesn't work, send me a screenshot of the message and I'll look into it."],
      ['c', 'It worked with the second card. Thanks!'],
    ],
  },
  refund_status: {
    needsOrder: true,
    weight: 10,
    lines: [
      ['c', 'I sent back part of order {order} last week. When will I get my refund?'],
      ['s', 'Hi {name}, your return has arrived and been checked. The refund of {amount} is on its way and usually shows up within 3–5 working days.'],
      ['c', 'Perfect, thanks for checking.'],
    ],
  },
};
