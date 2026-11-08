import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  adminReturnsQuerySchema,
  deliveriesQuerySchema,
  orderNumberSchema,
  returnRequestSchema,
  returnStatusChangeSchema,
  scanSchema,
} from '@fadenwerk/shared';
import type { DeliveryRepository } from '../admin/deliveries';
import { requireStaff } from '../admin/staff';
import { ApiError } from '../errors';
import type { ReturnService } from '../returns/service';

const rmaParams = z.object({ rma: z.string().regex(/^RMA-\d+$/) });

export const returnRoutes: FastifyPluginAsync<{ returns: ReturnService; deliveries: DeliveryRepository }> = async (app, { returns, deliveries }) => {
  // ---------- Customer: start a return ----------
  app.post('/orders/:number/returns', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request, reply) => {
    const number = orderNumberSchema.parse((request.params as { number: string }).number);
    const input = returnRequestSchema.parse(request.body ?? {});
    const result = await returns.create(number, { userId: request.user?.id, token: input.token }, input);
    reply.header('cache-control', 'no-store');
    return reply.status(201).send(result);
  });

  // ---------- Staff: returns queue ----------
  app.get('/admin/returns', async (request) => {
    requireStaff(request, 'returns.view');
    return returns.list(adminReturnsQuerySchema.parse(request.query));
  });

  app.get('/admin/returns/:rma', async (request) => {
    const staff = requireStaff(request, 'returns.view');
    const { rma } = rmaParams.parse(request.params);
    const detail = await returns.get(rma, staff);
    if (!detail) throw new ApiError(404, 'not_found', 'This return doesn’t exist.');
    return detail;
  });

  app.post('/admin/returns/:rma/status', async (request) => {
    const staff = requireStaff(request, 'returns.view');
    const { rma } = rmaParams.parse(request.params);
    const { to, note } = returnStatusChangeSchema.parse(request.body ?? {});
    await returns.changeStatus(rma, to, staff, note);
    return returns.get(rma, staff);
  });

  // ---------- Staff: deliveries ----------
  app.get('/admin/deliveries', async (request) => {
    requireStaff(request, 'deliveries.view');
    return deliveries.list(deliveriesQuerySchema.parse(request.query));
  });

  app.post('/admin/deliveries/:tracking/scan', async (request, reply) => {
    const staff = requireStaff(request, 'deliveries.scan');
    const { tracking } = z.object({ tracking: z.string().regex(/^[A-Z]{2}\d{6,12}DE$/) }).parse(request.params);
    const { status, description } = scanSchema.parse(request.body ?? {});
    await deliveries.scan(tracking, status, staff, description);
    return reply.status(204).send();
  });
};
