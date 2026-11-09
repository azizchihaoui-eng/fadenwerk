import { z } from 'zod';
import { emailSchema } from './account';
import { ORDER_STATUSES, SALES_CHANNELS, type OrderStatus } from './orders';

// ---------- Roles & permissions ----------

/** viewer: a read-only guest account (e.g. for a reviewer): sees every page, can't change anything. */
export const STAFF_ROLES = ['admin', 'support', 'warehouse', 'viewer'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const PERMISSIONS = [
  'overview.view',
  'orders.view',
  'orders.fulfil', // packed → shipped → delivered
  'orders.cancel',
  'inventory.view',
  'inventory.restock',
  'customers.view',
  'audit.view',
  'deliveries.view',
  'deliveries.scan', // record simulated carrier scans
  'returns.view',
  'returns.handle', // parcel received, goods inspected (warehouse)
  'returns.decide', // refund or reject (support)
  'chat.view',
  'chat.reply',
  'team.view', // who is on the team, and their roles
  'team.activity', // who signed in when (admin only)
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** What each role may do. The API enforces this; the admin app only hides what you can't use. */
const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  admin: PERMISSIONS,
  support: ['overview.view', 'orders.view', 'orders.cancel', 'customers.view', 'deliveries.view', 'returns.view', 'returns.decide', 'chat.view', 'chat.reply', 'team.view'],
  warehouse: ['orders.view', 'orders.fulfil', 'inventory.view', 'inventory.restock', 'deliveries.view', 'deliveries.scan', 'returns.view', 'returns.handle', 'team.view'],
  // Every page, nothing that changes data, and not the sign-in activity
  viewer: ['overview.view', 'orders.view', 'inventory.view', 'customers.view', 'audit.view', 'deliveries.view', 'returns.view', 'chat.view', 'team.view'],
};

export function isStaffRole(role: string): role is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

export function can(role: string, permission: Permission): boolean {
  return isStaffRole(role) && ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsFor(role: StaffRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

/** The permission a status change needs. Refunds go through the returns flow, not a status button. */
export function permissionForTransition(to: OrderStatus): Permission | null {
  if (to === 'packed' || to === 'shipped' || to === 'delivered') return 'orders.fulfil';
  if (to === 'cancelled') return 'orders.cancel';
  return null;
}

/** Who may move a return to the next step: the warehouse checks parcels, support decides on money. */
export function permissionForReturnTransition(to: string): Permission | null {
  if (to === 'received' || to === 'inspected') return 'returns.handle';
  if (to === 'refunded' || to === 'rejected') return 'returns.decide';
  return null;
}

// ---------- Stock movements ----------

export interface StockEffect {
  onHand: number;
  reserved: number;
}

/**
 * How a status change moves stock, per unit ordered. Units are reserved at checkout;
 * shipping takes them out of the warehouse (on hand and reserved go down together);
 * cancelling before shipping releases the reservation.
 */
export function stockEffect(from: OrderStatus, to: OrderStatus): StockEffect {
  if (to === 'shipped') return { onHand: -1, reserved: -1 };
  if (to === 'cancelled' && (from === 'paid' || from === 'packed')) return { onHand: 0, reserved: -1 };
  return { onHand: 0, reserved: 0 };
}

// ---------- Schemas ----------

export const staffLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: 'Please enter your password.' }).max(128),
});

export const OVERVIEW_PERIODS = ['today', '7d', '30d', '90d'] as const;
export type OverviewPeriod = (typeof OVERVIEW_PERIODS)[number];
export const overviewQuerySchema = z.object({ period: z.enum(OVERVIEW_PERIODS).default('30d') });

const csv = <T extends string>(values: readonly [T, ...T[]]) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').filter(Boolean) : []))
    .pipe(z.array(z.enum(values)).max(10));

export const ADMIN_ORDER_SORTS = ['newest', 'oldest', 'total-desc', 'total-asc'] as const;

export const adminOrdersQuerySchema = z.object({
  status: csv(ORDER_STATUSES),
  channel: csv(SALES_CHANNELS),
  q: z.string().trim().max(100).optional(),
  late: z.enum(['true']).optional().transform((v) => v === 'true'),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  sort: z.enum(ADMIN_ORDER_SORTS).default('newest'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(25),
});
export type AdminOrdersQuery = z.infer<typeof adminOrdersQuerySchema>;

export const statusChangeSchema = z.object({
  to: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export const bulkStatusSchema = z.object({
  numbers: z.array(z.string().regex(/^FW-\d{5,}$/)).min(1).max(100),
  to: z.enum(['packed', 'shipped', 'delivered']),
});

export const LOW_STOCK_ALERT = 3;

export const inventoryQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().regex(/^[a-z0-9-]+$/).optional(),
  low: z.enum(['true']).optional().transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(5).max(50).default(20),
});
export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;

export const restockSchema = z.object({
  quantity: z.number().int().min(1, { error: 'Enter at least 1.' }).max(500, { error: 'At most 500 at a time.' }),
  note: z.string().trim().max(200).optional(),
});

export const customersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['recent', 'spent', 'orders', 'name']).default('recent'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(25),
});
export type CustomersQuery = z.infer<typeof customersQuerySchema>;

export const SHIPMENT_STATUSES = ['label_created', 'in_transit', 'out_for_delivery', 'delivered', 'exception'] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const deliveriesQuerySchema = z.object({
  status: z.enum(SHIPMENT_STATUSES).optional(),
  carrier: z.string().trim().max(40).optional(),
  late: z.enum(['true']).optional().transform((v) => v === 'true'),
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(25),
});
export type DeliveriesQuery = z.infer<typeof deliveriesQuerySchema>;

/** A simulated carrier scan (no real carrier integration in v1). */
export const scanSchema = z.object({
  status: z.enum(['in_transit', 'out_for_delivery', 'delivered', 'exception']),
  description: z.string().trim().max(120).optional(),
});

export const RETURN_STEP_STATUSES = ['requested', 'received', 'inspected', 'refunded', 'rejected'] as const;

export const adminReturnsQuerySchema = z.object({
  status: z.enum(RETURN_STEP_STATUSES).optional(),
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(25),
});
export type AdminReturnsQuery = z.infer<typeof adminReturnsQuerySchema>;

export const returnStatusChangeSchema = z
  .object({
    to: z.enum(['received', 'inspected', 'refunded', 'rejected']),
    note: z.string().trim().max(500).optional(),
  })
  .refine((v) => v.to !== 'rejected' || (v.note?.length ?? 0) >= 5, {
    error: 'Please say why the return is rejected (the customer is told).',
    path: ['note'],
  });

export const CHAT_FILTERS = ['open', 'mine', 'unassigned', 'closed'] as const;
export type ChatFilter = (typeof CHAT_FILTERS)[number];
export const chatListQuerySchema = z.object({ filter: z.enum(CHAT_FILTERS).default('open') });

export const auditQuerySchema = z.object({
  entity: z.enum(['order', 'variant', 'staff', 'return', 'shipment', 'chat']).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
