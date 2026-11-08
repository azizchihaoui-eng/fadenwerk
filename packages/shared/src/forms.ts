import { z } from 'zod';
import { emailSchema, nameSchema, ORDER_NUMBER } from './account';

export const CONTACT_TOPICS = [
  { value: 'order', label: 'An order or delivery' },
  { value: 'returns', label: 'A return or refund' },
  { value: 'product', label: 'A product or size' },
  { value: 'other', label: 'Something else' },
] as const;

export const contactSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  topic: z.enum(['order', 'returns', 'product', 'other'], { error: 'Please choose what your message is about.' }),
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .transform((v) => v || undefined)
    .refine((v) => v === undefined || ORDER_NUMBER.test(v), { error: 'Order numbers look like FW-10482.' }),
  message: z
    .string({ error: 'Please write a message.' })
    .trim()
    .min(10, { error: 'Please write at least 10 characters so we can help.' })
    .max(2000, { error: 'Please keep it under 2,000 characters.' }),
});
export type ContactInput = z.infer<typeof contactSchema>;

export const newsletterSchema = z.object({
  email: emailSchema,
  /** "" (everything) means no preference. */
  department: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.enum(['women', 'men']).optional()),
});
export type NewsletterInput = z.infer<typeof newsletterSchema>;
