import type { FastifyPluginAsync } from 'fastify';
import { checkoutSchema } from '@fadenwerk/shared';
import type { CheckoutService } from '../checkout/service';
import { CART_COOKIE } from './cart';

export const checkoutRoutes: FastifyPluginAsync<{ checkout: CheckoutService }> = async (app, { checkout }) => {
  app.post('/checkout/orders', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    const input = checkoutSchema.parse(request.body ?? {});
    const result = await checkout.placeOrder(input, {
      cartId: request.cookies[CART_COOKIE],
      user: request.user,
      userAgent: request.headers['user-agent'],
    });
    reply.header('cache-control', 'no-store');
    return reply.status(201).send(result);
  });
};
