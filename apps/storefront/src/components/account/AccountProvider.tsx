'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { LoginInput, RegisterInput, SessionUser } from '@fadenwerk/shared';
import { useAnnounce } from '@/components/ui/Announcer';
import { apiFetch, type ApiResult } from '@/lib/client-api';

interface AccountContextValue {
  user: SessionUser | null;
  login(input: LoginInput): Promise<ApiResult<SessionUser>>;
  register(input: RegisterInput): Promise<ApiResult<SessionUser>>;
  logout(): Promise<void>;
  /** Bumped on every sign-in/out, so bag and wishlist know to reload. */
  version: number;
}

const AccountContext = createContext<AccountContextValue | null>(null);

/** The signed-in customer. The first value comes from the server, so the header never flashes "Sign in". */
export function AccountProvider({ initialUser, children }: { initialUser: SessionUser | null; children: ReactNode }) {
  const [user, setUser] = useState(initialUser);
  const [version, setVersion] = useState(0);
  const router = useRouter();
  const announce = useAnnounce();

  const signedIn = useCallback(
    (result: ApiResult<SessionUser>) => {
      if (result.ok) {
        setUser(result.data);
        setVersion((v) => v + 1);
        announce(`Signed in as ${result.data.name}`);
        router.refresh(); // re-render server components with the new session
      }
      return result;
    },
    [announce, router],
  );

  const value = useMemo<AccountContextValue>(
    () => ({
      user,
      version,
      login: async (input) => signedIn(await apiFetch<SessionUser>('/auth/login', { method: 'POST', body: JSON.stringify(input) })),
      register: async (input) => signedIn(await apiFetch<SessionUser>('/auth/register', { method: 'POST', body: JSON.stringify(input) })),
      logout: async () => {
        await apiFetch('/auth/logout', { method: 'POST' });
        setUser(null);
        setVersion((v) => v + 1);
        announce('You are signed out');
        router.push('/');
        router.refresh();
      },
    }),
    [user, version, signedIn, announce, router],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount must be used inside <AccountProvider>');
  return ctx;
}
