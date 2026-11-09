import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { permissionsFor, type StaffRole, type StaffUser } from '@fadenwerk/shared';
import { BarList, niceMax } from '@/components/charts';
import { Shell } from '@/components/Shell';
import { StatusPill } from '@/components/ui';
import { change } from '@/lib/format';

// The shell opens the live-chat socket; tests don't need a real one
class FakeSocket {
  static OPEN = 1;
  readyState = 0;
  close() {}
  send() {}
}
beforeAll(() => vi.stubGlobal('WebSocket', FakeSocket));

function withStaff(role: StaffRole, ui: ReactNode, unreadChats = 0) {
  const client = new QueryClient();
  client.setQueryData(['chats-unread'], { count: unreadChats });
  const user: StaffUser = { id: 1, name: 'Test Person', email: 't@fadenwerk.example', role, permissions: [...permissionsFor(role)] };
  client.setQueryData(['me'], user);
  const router = createMemoryRouter([{ path: '/', element: ui, children: [{ index: true, element: <p>Content</p> }] }]);
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const navLabels = () => {
  const nav = screen.getAllByRole('navigation', { name: 'Back office' })[0]!;
  return within(nav).getAllByRole('link').map((a) => a.textContent);
};

describe('Shell navigation by role', () => {
  it('shows admins every section', () => {
    withStaff('admin', <Shell />);
    expect(navLabels()).toEqual(['Overview', 'Orders', 'Deliveries', 'Returns', 'Chat', 'Inventory', 'Customers', 'Team', 'Audit log']);
    expect(screen.getByText('Admin')).toBeInTheDocument();
  });

  it('shows the warehouse fulfilment: orders, deliveries, returns, inventory, but no chat', () => {
    withStaff('warehouse', <Shell />);
    expect(navLabels()).toEqual(['Orders', 'Deliveries', 'Returns', 'Inventory', 'Team']);
  });

  it('shows support the customer-facing sections, including chat', () => {
    withStaff('support', <Shell />);
    expect(navLabels()).toEqual(['Overview', 'Orders', 'Deliveries', 'Returns', 'Chat', 'Customers', 'Team']);
  });

  it('shows a read-only reviewer every section, with a read-only badge', () => {
    withStaff('viewer', <Shell />);
    expect(navLabels()).toEqual(['Overview', 'Orders', 'Deliveries', 'Returns', 'Chat', 'Inventory', 'Customers', 'Team', 'Audit log']);
    expect(screen.getByTitle(/changes are switched off/).textContent).toBe('Read only');
  });

  it('counts unread chats in the nav, with a text label for screen readers', () => {
    withStaff('support', <Shell />, 3);
    const nav = screen.getAllByRole('navigation', { name: 'Back office' })[0]!;
    expect(within(nav).getByRole('link', { name: 'Chat, 3 unread' })).toBeTruthy();
  });

  it('labels the demo data and offers sign-out', () => {
    withStaff('admin', <Shell />);
    expect(screen.getByText('Demo data')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});

describe('StatusPill', () => {
  it('shows status as text with an icon, never colour alone', () => {
    const { container } = render(<StatusPill status="shipped" />);
    expect(screen.getByText('Shipped')).toBeInTheDocument();
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });
});

describe('charts', () => {
  it('writes the value and share next to every bar', () => {
    render(
      <BarList
        format={(v) => `€${v}`}
        rows={[
          { key: 'web', label: 'Web', value: 300, share: 0.75 },
          { key: 'social', label: 'Social', value: 100, share: 0.25 },
        ]}
      />,
    );
    expect(screen.getByText('€300')).toBeInTheDocument();
    expect(screen.getByText('75.0%')).toBeInTheDocument();
    expect(screen.getByText('25.0%')).toBeInTheDocument();
  });

  it('rounds axis maxima to readable steps', () => {
    expect(niceMax(17_300)).toBe(20_000);
    expect(niceMax(2_100)).toBe(2_500);
    expect(niceMax(0)).toBe(1);
  });
});

describe('change', () => {
  it('computes relative change and refuses to divide by zero', () => {
    expect(change(110, 100)).toBeCloseTo(0.1);
    expect(change(50, 100)).toBeCloseTo(-0.5);
    expect(change(10, 0)).toBeNull();
  });
});
