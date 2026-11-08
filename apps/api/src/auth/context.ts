import type { FastifyReply, FastifyRequest } from 'fastify';
import type { SessionUser } from '@fadenwerk/shared';
import { ApiError } from '../errors';
import { SESSION_COOKIE, SESSION_DAYS } from './sessions';

declare module 'fastify' {
  interface FastifyRequest {
    /** Signed-in user, set by the session hook in app.ts. */
    user: SessionUser | null;
  }
}

export function requireUser(request: FastifyRequest): SessionUser {
  if (!request.user) throw new ApiError(401, 'not_signed_in', 'Please sign in to continue.');
  return request.user;
}

export function setSessionCookie(reply: FastifyReply, token: string, secure: boolean) {
  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function clearSessionCookie(reply: FastifyReply, secure: boolean) {
  reply.clearCookie(SESSION_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax', secure });
}
