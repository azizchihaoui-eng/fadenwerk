import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { addToCartSchema, skuParamsSchema, updateCartItemSchema } from '@fadenwerk/shared';
import type { CartRepository } from '../cart/repository';

export const CART_COOKIE = 'fw_cart';
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export function setCartCookie(reply: FastifyReply, id: string, secure: boolean) {
  reply.setCookie(CART_COOKIE, id, { path: '/', httpOnly: true, sameSite: 'lax', secure, maxAge: THIRTY_DAYS });
}

export const cartRoutes: FastifyPluginAsync<{ carts: CartRepository; secureCookies: boolean }> = async (
  app,
  { carts, secureCookies },
) => {
  const cartId = (request: FastifyRequest) => request.cookies[CART_COOKIE];
  const remember = (reply: FastifyReply, id: string) => setCartCookie(reply, id, secureCookies);

  // The bag is personal: never cache it.
  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'no-store');
  });

  app.get('/cart', async (request) => carts.getCart(cartId(request)));

  app.post('/cart/items', async (request, reply) => {
    const { sku, quantity } = addToCartSchema.parse(request.body ?? {});
    const result = await carts.addItem(cartId(request), sku, quantity);
    remember(reply, result.cartId);
    return result.cart;
  });

  app.patch('/cart/items/:sku', async (request) => {
    const { sku } = skuParamsSchema.parse(request.params);
    const { quantity } = updateCartItemSchema.parse(request.body ?? {});
    return carts.setQuantity(cartId(request), sku, quantity);
  });

  app.delete('/cart/items/:sku', async (request) => {
    const { sku } = skuParamsSchema.parse(request.params);
    return carts.setQuantity(cartId(request), sku, 0);
  });
};
