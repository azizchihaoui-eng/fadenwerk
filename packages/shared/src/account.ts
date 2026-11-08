import { z } from 'zod';

/** Lower-cased, trimmed e-mail. The same value is used for login, orders and the newsletter. */
export const emailSchema = z
  .string({ error: 'Please enter your e-mail address.' })
  .trim()
  .toLowerCase()
  .min(1, { error: 'Please enter your e-mail address.' })
  .max(254, { error: 'This e-mail address is too long.' })
  .pipe(z.email({ error: 'Please enter a valid e-mail address, like name@example.com.' }));

export const PASSWORD_MIN = 10;

/** Length over complexity rules (NIST SP 800-63B): at least 10 characters, nothing else forced. */
export const passwordSchema = z
  .string({ error: 'Please choose a password.' })
  .min(PASSWORD_MIN, { error: `Use at least ${PASSWORD_MIN} characters.` })
  .max(128, { error: 'Use at most 128 characters.' });

export const nameSchema = z
  .string({ error: 'Please enter your name.' })
  .trim()
  .min(1, { error: 'Please enter your name.' })
  .max(80, { error: 'Please use at most 80 characters.' });

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: 'Please enter your password.' }).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

/** v1 ships to Germany only. */
export const SHIPPING_COUNTRIES = [{ code: 'DE', name: 'Germany' }] as const;

export const addressSchema = z.object({
  name: nameSchema,
  line1: z
    .string({ error: 'Please enter street and house number.' })
    .trim()
    .min(3, { error: 'Please enter street and house number.' })
    .max(120, { error: 'Please use at most 120 characters.' }),
  line2: z.string().trim().max(120, { error: 'Please use at most 120 characters.' }).optional().transform((v) => v || undefined),
  postalCode: z
    .string({ error: 'Please enter a postcode.' })
    .trim()
    .regex(/^\d{5}$/, { error: 'German postcodes have 5 digits, like 20457.' }),
  city: z
    .string({ error: 'Please enter a town or city.' })
    .trim()
    .min(2, { error: 'Please enter a town or city.' })
    .max(80, { error: 'Please use at most 80 characters.' }),
  country: z.enum(['DE'], { error: 'We currently deliver to Germany only.' }).default('DE'),
});
export type AddressInput = z.infer<typeof addressSchema>;

export const ORDER_NUMBER = /^FW-\d{5,}$/;
export const orderNumberSchema = z.string().trim().toUpperCase().regex(ORDER_NUMBER, { error: 'Order numbers look like FW-10482.' });
