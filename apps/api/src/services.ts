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
import { createAuditRepository } from './admin/audit';
import { createCustomerRepository } from './admin/customers';
import { createInventoryRepository } from './admin/inventory';
import { createAdminOrderRepository } from './admin/orders';
import { createOverviewRepository } from './admin/overview';

/** All Postgres-backed services, wired once. Used by server.ts and the integration tests. */
export function createServices(pool: pg.Pool) {
  const catalogue = createCatalogueRepository(pool);
  const orders = createOrderRepository(pool);
  const addresses = createAddressRepository(pool);
  const audit = createAuditRepository(pool);
  return {
    catalogue,
    carts: createCartRepository(pool),
    health: createHealthCheck(pool),
    users: createUserRepository(pool),
    sessions: createSessionStore(pool),
    orders,
    addresses,
    wishlist: createWishlistRepository(pool, catalogue),
    checkout: createCheckoutService(pool),
    forms: createFormsRepository(pool),
    admin: {
      db: pool,
      overview: createOverviewRepository(pool),
      adminOrders: createAdminOrderRepository(pool, orders, audit),
      inventory: createInventoryRepository(pool),
      customers: createCustomerRepository(pool, orders, addresses),
      audit,
    },
  };
}
