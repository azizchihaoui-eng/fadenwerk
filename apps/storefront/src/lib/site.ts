import type { ShopDepartment } from '@fadenwerk/shared';

export const SITE_NAME = 'Fadenwerk';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const DEPARTMENTS: ReadonlyArray<{ slug: ShopDepartment; label: string; possessive: string }> = [
  { slug: 'women', label: 'Women', possessive: "Women's" },
  { slug: 'men', label: 'Men', possessive: "Men's" },
];

export const DEPARTMENT_COOKIE = 'fw_dept';

export function isDepartment(value: unknown): value is ShopDepartment {
  return value === 'women' || value === 'men';
}

export function departmentLabel(dept: ShopDepartment): string {
  return DEPARTMENTS.find((d) => d.slug === dept)!.label;
}

export const LINES = [
  { slug: 'werk', name: 'Werk', note: 'workwear' },
  { slug: 'atelier', name: 'Atelier', note: 'tailoring' },
  { slug: 'feld', name: 'Feld', note: 'outdoor' },
  { slug: 'basis', name: 'Basis', note: 'essentials' },
] as const;

/** What checkout accepts (the mock provider recognises these card brands, plus invoice). Text only, no brand logos. */
export const PAYMENT_METHODS = ['Visa', 'Mastercard', 'American Express', 'Invoice'] as const;
export const PAYMENT_METHODS_TEXT = 'Pay by Visa, Mastercard or American Express, or on invoice within 14 days.';

export const ANNOUNCEMENTS = ['Free delivery from €60', '30-day free returns', 'Spring sale: up to −30 % on selected styles'];

export const TRENDING: ReadonlyArray<{ label: string; query: string; tone: string }> = [
  { label: 'Linen', query: 'q=linen', tone: '#d9cfbe' },
  { label: 'Overshirts', query: 'q=overshirt', tone: '#6e7b5c' },
  { label: 'Sneakers', query: 'category=sneakers', tone: '#f2f0ea' },
  { label: 'Knitwear', query: 'category=knitwear', tone: '#3f4a6b' },
  { label: 'Jeans', query: 'category=jeans', tone: '#2b3350' },
  { label: 'Bags', query: 'category=bags', tone: '#8a5a3b' },
  { label: 'On sale', query: 'sale=true', tone: '#2e45c8' },
];

export interface Campaign {
  eyebrow: string;
  title: string;
  text: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  /** Background tone and the garments drawn in the campaign visual. */
  tone: string;
  looks: ReadonlyArray<{ category: string; colour: string }>;
}

export const CAMPAIGNS: Record<ShopDepartment, Campaign> = {
  women: {
    eyebrow: 'Spring–Summer 27',
    title: 'Linen, worked by hand',
    text: 'Washed linen shirts, wide trousers and canvas jackets, cut loose for warm days.',
    primary: { label: 'Shop the linen edit', href: '/women/all?q=linen' },
    secondary: { label: 'See all new in', href: '/women/all?sort=newest' },
    tone: '#8e7f66',
    looks: [
      { category: 'shirts', colour: '#e6decf' },
      { category: 'trousers', colour: '#b7a98f' },
    ],
  },
  men: {
    eyebrow: 'Spring–Summer 27',
    title: 'Canvas, built to last',
    text: 'Heavy canvas work jackets, chore shirts and relaxed chinos that soften with every wear.',
    primary: { label: 'Shop workwear', href: '/men/all?line=werk' },
    secondary: { label: 'See all new in', href: '/men/all?sort=newest' },
    tone: '#5e6b52',
    looks: [
      { category: 'jackets', colour: '#c8b99a' },
      { category: 'jeans', colour: '#2b3350' },
    ],
  },
};

/** Placeholder palette for garments when a product has no colour (should not happen). */
export const FALLBACK_TONE = '#b7a98f';
