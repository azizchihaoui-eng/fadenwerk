import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { can, type Permission, type StaffUser } from '@fadenwerk/shared';
import { api, ApiError, post } from './api';

/** The signed-in staff member: undefined while loading, null when signed out. */
export function useStaff() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api<StaffUser>('/admin/auth/me');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 5 * 60_000,
  });
}

export function useCan() {
  const { data } = useStaff();
  return (permission: Permission) => !!data && can(data.role, permission);
}

export function useSignIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) => post<StaffUser>('/admin/auth/login', input),
    onSuccess: (user) => {
      client.clear();
      client.setQueryData(['me'], user);
    },
  });
}

export function useSignOut() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => post('/admin/auth/logout'),
    onSettled: () => {
      client.clear();
      client.setQueryData(['me'], null);
    },
  });
}

export const ROLE_LABEL: Record<StaffUser['role'], string> = { admin: 'Admin', support: 'Support', warehouse: 'Warehouse', viewer: 'Read only' };
