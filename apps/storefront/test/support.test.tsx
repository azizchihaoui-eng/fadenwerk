import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrderItem } from '@fadenwerk/shared';
import { AccountProvider } from '@/components/account/AccountProvider';
import { ReturnForm } from '@/components/account/ReturnForm';
import { ChatWidget } from '@/components/chat/ChatWidget';

let pathname = '/';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  pathname = '/';
});

const item = (over: Partial<OrderItem>): OrderItem => ({
  id: 1,
  productSlug: 'linen-shirt',
  name: 'Linen Shirt',
  category: 'shirts',
  colour: 'Sand',
  colourHex: '#d9c8a9',
  size: 'M',
  unitPrice: 5990,
  quantity: 1,
  lineTotal: 5990,
  returnable: 1,
  ...over,
});

describe('Start a return', () => {
  const items = [item({}), item({ id: 2, name: 'Canvas Sneaker', size: '42', unitPrice: 8990, quantity: 2, lineTotal: 17980, returnable: 2 })];

  it('asks for a reason for every ticked item before sending anything', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<ReturnForm orderNumber="FW-10482" items={items} />);

    await user.click(screen.getByRole('button', { name: 'Start a return' }));
    await user.click(screen.getByRole('button', { name: 'Register return' }));
    expect(screen.getByRole('alert').textContent).toContain('Choose at least one item to return.');

    await user.click(screen.getByRole('checkbox', { name: /Canvas Sneaker/ }));
    expect(screen.getByText(/Estimated refund/).textContent).toContain('€179.80');
    await user.click(screen.getByRole('button', { name: 'Register return' }));
    expect(screen.getByRole('alert').textContent).toContain('Canvas Sneaker: Please choose a reason.');
    expect(screen.getByRole('combobox', { name: 'Reason' }).getAttribute('aria-invalid')).toBe('true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the chosen units and shows the RMA number', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ rmaNumber: 'RMA-20031', refundEstimate: 8990 }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<ReturnForm orderNumber="FW-10482" items={items} token="abc" />);

    await user.click(screen.getByRole('button', { name: 'Start a return' }));
    await user.click(screen.getByRole('checkbox', { name: /Canvas Sneaker/ }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'How many' }), '1');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Reason' }), 'too_small');
    await user.click(screen.getByRole('button', { name: 'Register return' }));

    await screen.findByText('RMA-20031');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/orders/FW-10482/returns');
    expect(JSON.parse(String(init.body))).toEqual({ token: 'abc', items: [{ orderItemId: 2, quantity: 1, reason: 'too_small' }] });
    expect(screen.getByRole('status').textContent).toContain('€89.90');
  });

  it('shows nothing when no item can be returned any more', () => {
    const { container } = render(<ReturnForm orderNumber="FW-10482" items={[item({ returnable: 0 })]} />);
    expect(container.textContent).toBe('');
  });
});

describe('Live chat widget', () => {
  class FakeSocket {
    static OPEN = 1;
    readyState = 0;
    close() {}
    send() {}
  }

  const renderWidget = () =>
    render(
      <AccountProvider initialUser={{ id: 7, name: 'Lena Brandt', email: 'lena@example.com', role: 'customer' }}>
        <ChatWidget />
      </AccountProvider>,
    );

  it('stays out of the way during checkout', () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('null')));
    pathname = '/checkout';
    renderWidget();
    expect(screen.queryByRole('button', { name: /Chat with us/ })).toBeNull();
  });

  it('opens a labelled panel, prefilled for signed-in customers and with the order from the page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('null')));
    vi.stubGlobal('WebSocket', FakeSocket);
    pathname = '/account/orders/FW-10482';
    const user = userEvent.setup();
    renderWidget();

    await user.click(screen.getByRole('button', { name: /Chat with us/ }));
    const panel = await screen.findByRole('dialog', { name: 'Chat with us' });
    expect(panel).toBeTruthy();
    await waitFor(() => expect((screen.getByLabelText('Your name') as HTMLInputElement).value).toBe('Lena Brandt'));
    expect((screen.getByLabelText(/Order number/) as HTMLInputElement).value).toBe('FW-10482');

    // Escape works from anywhere inside the panel (focus it explicitly: slow machines may not have moved focus yet)
    await user.click(screen.getByLabelText('Your name'));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('shows how many staff replies are unread on the launcher', async () => {
    const conversation = {
      id: 5,
      status: 'open',
      messages: [
        { id: 1, sender: 'customer', staffName: null, body: 'Hi', createdAt: '2026-11-08T10:00:00Z', readAt: '2026-11-08T10:01:00Z' },
        { id: 2, sender: 'staff', staffName: 'Tobias Reuter', body: 'Hello!', createdAt: '2026-11-08T10:02:00Z', readAt: null },
      ],
    };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(conversation))));
    vi.stubGlobal('WebSocket', FakeSocket);
    renderWidget();
    const launcher = screen.getByRole('button', { name: /Chat with us/ });
    await waitFor(() => expect(launcher.textContent).toContain('1 new reply'));
  });
});

describe('Return confirmation', () => {
  it('stays on screen when the page refreshes with every item returned', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ rmaNumber: 'RMA-20040', refundEstimate: 5990 }), { status: 201 })));
    const user = userEvent.setup();
    const { rerender } = render(<ReturnForm orderNumber="FW-10482" items={[item({})]} />);
    await user.click(screen.getByRole('button', { name: 'Start a return' }));
    await user.click(screen.getByRole('checkbox', { name: /Linen Shirt/ }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Reason' }), 'too_big');
    await user.click(screen.getByRole('button', { name: 'Register return' }));
    await screen.findByText('RMA-20040');
    // router.refresh() brings the order back with nothing left to return
    rerender(<ReturnForm orderNumber="FW-10482" items={[item({ returnable: 0 })]} />);
    expect(screen.getByText('RMA-20040')).toBeTruthy();
  });
});
