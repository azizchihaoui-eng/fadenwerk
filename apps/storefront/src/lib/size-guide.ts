import type { Department } from '@fadenwerk/shared';

/** Body measurements in cm. Fadenwerk's own size chart. */
export interface SizeTable {
  caption: string;
  columns: string[];
  rows: Array<[string, ...string[]]>;
}

const WOMEN: SizeTable = {
  caption: 'Women’s clothing, body measurements in cm',
  columns: ['Size', 'Chest', 'Waist', 'Hips'],
  rows: [
    ['XS', '80–84', '62–66', '88–92'],
    ['S', '84–88', '66–70', '92–96'],
    ['M', '88–92', '70–74', '96–100'],
    ['L', '92–98', '74–80', '100–106'],
    ['XL', '98–104', '80–86', '106–112'],
  ],
};

const MEN: SizeTable = {
  caption: 'Men’s clothing, body measurements in cm',
  columns: ['Size', 'Chest', 'Waist', 'Hips'],
  rows: [
    ['S', '88–94', '76–82', '92–98'],
    ['M', '94–100', '82–88', '98–104'],
    ['L', '100–106', '88–94', '104–110'],
    ['XL', '106–112', '94–100', '110–116'],
    ['XXL', '112–118', '100–106', '116–122'],
  ],
};

const SHOES: SizeTable = {
  caption: 'Shoes, foot length in cm',
  columns: ['EU size', 'Foot length'],
  rows: [
    ['36', '22.9'],
    ['37', '23.5'],
    ['38', '24.2'],
    ['39', '24.9'],
    ['40', '25.5'],
    ['41', '26.2'],
    ['42', '26.9'],
    ['43', '27.5'],
    ['44', '28.2'],
    ['45', '28.9'],
    ['46', '29.5'],
  ],
};

export function sizeTableFor(system: 'clothing' | 'shoes' | 'one_size', department: Department): SizeTable | null {
  if (system === 'shoes') return SHOES;
  if (system === 'clothing') return department === 'men' ? MEN : WOMEN;
  return null;
}

export const MEASURE_TIPS: Record<'clothing' | 'shoes', string[]> = {
  clothing: [
    'Chest: around the fullest part, under your arms.',
    'Waist: around the narrowest part of your waist.',
    'Hips: around the fullest part, feet together.',
    'Between two sizes? Our cuts are relaxed, so most people take the smaller one.',
  ],
  shoes: [
    'Stand on a sheet of paper with your heel against a wall.',
    'Mark the tip of your longest toe and measure from the wall.',
    'Measure in the evening, when feet are slightly larger.',
  ],
};
