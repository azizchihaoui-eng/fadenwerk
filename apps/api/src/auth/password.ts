import { hash, verify } from '@node-rs/argon2';

/** argon2id with the library defaults (OWASP-recommended: 19 MiB memory, 2 iterations). */
export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

// A real hash of a random string, verified against when the e-mail is unknown,
// so "no such user" takes as long as "wrong password" and can't be detected by timing.
const DUMMY_HASH = hash('fadenwerk-timing-equaliser-' + Math.random());

export async function verifyPassword(storedHash: string | null | undefined, password: string): Promise<boolean> {
  if (!storedHash) {
    await verify(await DUMMY_HASH, password).catch(() => false);
    return false;
  }
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}
