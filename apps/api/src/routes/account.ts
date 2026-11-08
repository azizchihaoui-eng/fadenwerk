import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { addressSchema, orderNumberSchema, productSlugParamsSchema } from '@fadenwerk/shared';
import type { AddressRepository } from '../account/addresses';
import type { OrderRepository } from '../account/orders';
import type { WishlistRepository } from '../account/wishlist';
import { requireUser } from '../auth/context';
import { ApiError } from '../errors';

interface Options {
  orders: OrderRepository;
  addresses: AddressRepository;
  wishlist: WishlistRepository;
}

const idParams = z.object({ id: z.coerce.number().int().positive() });

export const accountRoutes: FastifyPluginAsync<Options> = async (app, { orders, addresses, wishlist }) => {
  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'private, no-store');
  });

  // ---------- Orders ----------
  app.get('/account/orders', async (request) => orders.listForUser(requireUser(request).id));

  /** Owner (signed in) or guest with the access token from the confirmation link. */
  app.get('/orders/:number', async (request) => {
    const number = orderNumberSchema.parse((request.params as { number: string }).number);
    const { token } = z.object({ token: z.string().max(100).optional() }).parse(request.query);
    const order = await orders.getForViewer(number, { userId: request.user?.id, token });
    if (!order) throw new ApiError(404, 'not_found', 'We couldn’t find this order.');
    return order;
  });

  // ---------- Addresses ----------
  app.get('/account/addresses', async (request) => addresses.list(requireUser(request).id));

  app.post('/account/addresses', async (request, reply) => {
    const user = requireUser(request);
    const body = addressSchema.extend({ isDefault: z.boolean().default(false) }).parse(request.body ?? {});
    const { isDefault, ...address } = body;
    return reply.status(201).send(await addresses.create(user.id, address, isDefault));
  });

  app.post('/account/addresses/:id/default', async (request) => {
    const user = requireUser(request);
    await addresses.setDefault(user.id, idParams.parse(request.params).id);
    return addresses.list(user.id);
  });

  app.delete('/account/addresses/:id', async (request) => {
    const user = requireUser(request);
    await addresses.remove(user.id, idParams.parse(request.params).id);
    return addresses.list(user.id);
  });

  // ---------- Wishlist ----------
  app.get('/account/wishlist', async (request) => wishlist.list(requireUser(request).id));

  app.put('/account/wishlist/:slug', async (request) => {
    const user = requireUser(request);
    return wishlist.add(user.id, productSlugParamsSchema.parse(request.params).slug);
  });

  app.delete('/account/wishlist/:slug', async (request) => {
    const user = requireUser(request);
    return wishlist.remove(user.id, productSlugParamsSchema.parse(request.params).slug);
  });

  app.post('/account/wishlist/merge', async (request) => {
    const user = requireUser(request);
    const { slugs } = z.object({ slugs: z.array(productSlugParamsSchema.shape.slug).max(200) }).parse(request.body ?? {});
    return wishlist.merge(user.id, slugs);
  });
};
