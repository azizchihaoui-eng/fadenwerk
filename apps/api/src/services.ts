import type pg from 'pg';
import { createAddressRepository } from './account/addresses';
import { createOrderRepository } from './account/orders';
import { createWishlistRepository } from './account/wishlist';
import { createSessionStore } from './auth/sessions';
import { createUserRepository } from './auth/users';
import { createCartRepository } from './cart/repository';
import { createCatalogueRepository } from './catalogue/repository';
import { createCheckoutService } from './checkout/service';
import { createFormsRepository } from './forms/repository';
import { createHealthCheck } from './health';

/** All Postgres-backed services, wired once. Used by server.ts and the integration tests. */
export function createServices(pool: pg.Pool) {
  const catalogue = createCatalogueRepository(pool);
  return {
    catalogue,
    carts: createCartRepository(pool),
    health: createHealthCheck(pool),
    users: createUserRepository(pool),
    sessions: createSessionStore(pool),
    orders: createOrderRepository(pool),
    addresses: createAddressRepository(pool),
    wishlist: createWishlistRepository(pool, catalogue),
    checkout: createCheckoutService(pool),
    forms: createFormsRepository(pool),
  };
}
