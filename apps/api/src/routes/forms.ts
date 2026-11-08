import type { FastifyPluginAsync } from 'fastify';
import { contactSchema, newsletterSchema } from '@fadenwerk/shared';
import type { FormsRepository } from '../forms/repository';

/** Spam protection: a few submissions per minute per IP is plenty for a person. */
const LIMIT = { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } };

export const formRoutes: FastifyPluginAsync<{ forms: FormsRepository }> = async (app, { forms }) => {
  app.post('/forms/contact', LIMIT, async (request, reply) => {
    const input = contactSchema.parse(request.body ?? {});
    const result = await forms.saveContact(input, request.user?.id ?? null);
    return reply.status(201).send(result);
  });

  app.post('/forms/newsletter', LIMIT, async (request, reply) => {
    const input = newsletterSchema.parse(request.body ?? {});
    const result = await forms.subscribe(input, 'footer');
    return reply.status(201).send(result);
  });
};
