import { useQuery } from '@tanstack/react-query';
import { Card, cx, ErrorState, PageHeader, SkeletonRows } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { ROLE_LABEL } from '@/lib/staff';
import type { StaffUser } from '@fadenwerk/shared';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';

interface TeamResponse {
  /** Only admins get sign-in activity; for everyone else the API leaves those fields out. */
  showsActivity: boolean;
  members: Array<{ id: number; name: string; email: string; role: StaffUser['role']; isYou: boolean; lastLoginAt?: string | null; signedIn?: boolean }>;
}

const ROLE_NOTE: Record<StaffUser['role'], string> = {
  admin: 'Everything, incl. sign-in activity',
  support: 'Orders, customers, refunds, chat',
  warehouse: 'Fulfilment, stock, parcels, returns',
  viewer: 'Sees every page, changes nothing',
};

/** Who works in the back office. Everyone sees the team and roles; only admins see who signed in when. */
export function TeamPage() {
  const query = useQuery({ queryKey: ['team'], queryFn: () => api<TeamResponse>('/admin/team') });
  const data = query.data;
  const counts = data ? data.members.reduce<Record<string, number>>((acc, m) => ({ ...acc, [m.role]: (acc[m.role] ?? 0) + 1 }), {}) : {};

  return (
    <>
      <PageHeader
        title="Team"
        description={
          data?.showsActivity
            ? 'Everyone with a back-office account. Sign-in activity is visible to admins only.'
            : 'Everyone with a back-office account and what their role allows.'
        }
      />
      {query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : null}
      {!data && query.isPending ? <SkeletonRows rows={6} /> : null}
      {data ? (
        <>
          <div className={styles.teamCounts}>
            <p>
              <b className="tabular">{data.members.length}</b> members
            </p>
            {(Object.keys(ROLE_LABEL) as Array<StaffUser['role']>).map((r) =>
              counts[r] ? (
                <p key={r}>
                  <b className="tabular">{counts[r]}</b> {ROLE_LABEL[r].toLowerCase()}
                </p>
              ) : null,
            )}
          </div>
          <Card>
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <caption className="visually-hidden">Team members</caption>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">E-mail</th>
                    <th scope="col">Role</th>
                    <th scope="col">Can</th>
                    {data.showsActivity ? (
                      <>
                        <th scope="col">Last sign-in</th>
                        <th scope="col">Session</th>
                      </>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {data.members.map((m) => (
                    <tr key={m.id}>
                      <td>
                        {m.name} {m.isYou ? <span className={ui.muted}>(you)</span> : null}
                      </td>
                      <td>{m.email}</td>
                      <td>
                        <span className={cx(ui.pill, styles[`role_${m.role}`])}>{ROLE_LABEL[m.role]}</span>
                      </td>
                      <td className={ui.muted}>{ROLE_NOTE[m.role]}</td>
                      {data.showsActivity ? (
                        <>
                          <td className="tabular">{m.lastLoginAt ? dateTime(m.lastLoginAt) : <span className={ui.muted}>Never</span>}</td>
                          <td>{m.signedIn ? <span className={cx(ui.pill, styles.role_support)}>Signed in</span> : <span className={ui.muted}>—</span>}</td>
                        </>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : null}
    </>
  );
}
