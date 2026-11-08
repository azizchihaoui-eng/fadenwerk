import { z } from 'zod';

export const DEPARTMENTS = ['women', 'men', 'unisex'] as const;
export type Department = (typeof DEPARTMENTS)[number];

/** Departments a shopper can browse; unisex products appear in both. */
export const SHOP_DEPARTMENTS = ['women', 'men'] as const;
export type ShopDepartment = (typeof SHOP_DEPARTMENTS)[number];

export const PRODUCT_SORTS = ['bestsellers', 'newest', 'price-asc', 'price-desc'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 60;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be a lowercase slug');

/** "38,39, 40" → ["38", "39", "40"]. Filters arrive as comma-separated URL values. */
const csvList = (item: z.ZodString) =>
  z
    .string()
    .optional()
    .transform((value) =>
      value
        ? value
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)
        : [],
    )
    .pipe(z.array(item).max(20));

const booleanFlag = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === 'true' || value === '1'));

const euros = z.coerce.number().int().min(0).max(100_000).optional();

/**
 * Query string for the product list. The storefront keeps exactly these keys in the URL,
 * so a filtered category page can be shared and the back button works.
 */
export const productListQuerySchema = z
  .object({
    department: z.enum(SHOP_DEPARTMENTS).optional(),
    category: slug.optional(),
    size: csvList(z.string().regex(/^[a-z0-9-]{1,10}$/i)),
    colour: csvList(slug),
    line: csvList(slug),
    minPrice: euros,
    maxPrice: euros,
    sale: booleanFlag,
    q: z.string().trim().min(1).max(100).optional(),
    sort: z.enum(PRODUCT_SORTS).default('bestsellers'),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice must not be greater than maxPrice',
    path: ['minPrice'],
  });

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const suggestQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
  department: z.enum(SHOP_DEPARTMENTS).optional(),
});
export type SuggestQuery = z.infer<typeof suggestQuerySchema>;

export const categoriesQuerySchema = z.object({
  department: z.enum(SHOP_DEPARTMENTS).optional(),
});

export const productSlugParamsSchema = z.object({ slug });
