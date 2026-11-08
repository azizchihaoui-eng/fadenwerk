import type { FastifyReply, FastifyRequest } from 'fastify';
import { can, isStaffRole, permissionsFor, type Permission, type SessionUser, type StaffUser } from '@fadenwerk/shared';
import { ApiError } from '../errors';

/** Separate from the shop's session cookie, so signing in to the back office never signs you in to the shop. */
export const STAFF_COOKIE = 'fw_staff';
export const STAFF_SESSION_HOURS = 12; // a working day

declare module 'fastify' {
  interface FastifyRequest {
    staff: SessionUser | null;
  }
}

export function toStaffUser(user: SessionUser): StaffUser {
  if (!isStaffRole(user.role)) throw new Error('not staff');
  return { id: user.id, name: user.name, email: user.email, role: user.role, permissions: [...permissionsFor(user.role)] };
}

/** The signed-in staff member, optionally checking a permission. 401 when signed out, 403 when not allowed. */
export function requireStaff(request: FastifyRequest, permission?: Permission): SessionUser {
  const staff = request.staff;
  if (!staff || !isStaffRole(staff.role)) throw new ApiError(401, 'not_signed_in', 'Please sign in to the back office.');
  if (permission && !can(staff.role, permission)) {
    throw new ApiError(403, 'forbidden', 'Your role doesn’t allow this. Ask an admin if you need access.');
  }
  return staff;
}

export function setStaffCookie(reply: FastifyReply, token: string, secure: boolean) {
  reply.setCookie(STAFF_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure,
    maxAge: STAFF_SESSION_HOURS * 60 * 60,
  });
}
