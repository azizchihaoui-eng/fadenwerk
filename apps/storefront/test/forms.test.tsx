import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccountProvider } from '@/components/account/AccountProvider';
import { safeNext } from '@/lib/redirect';
import { ContactForm } from '@/components/forms/ContactForm';
import { issuesToErrors, unflatten } from '@/components/forms/useForm';
import { AnnouncerProvider } from '@/components/ui/Announcer';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/help',
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.unstubAllGlobals());

describe('form helpers', () => {
  it('turns dot paths into nested objects for validation', () => {
    expect(unflatten({ email: 'a@b.de', 'shippingAddress.city': 'Kiel', 'payment.card.cvc': '123' })).toEqual({
      email: 'a@b.de',
      shippingAddress: { city: 'Kiel' },
      payment: { card: { cvc: '123' } },
    });
  });

  it('keeps the first message per field from Zod or API issues', () => {
    expect(
      issuesToErrors([
        { path: ['shippingAddress', 'postalCode'], message: 'five digits' },
        { path: ['shippingAddress', 'postalCode'], message: 'second' },
        { path: 'email', message: 'invalid' },
      ]),
    ).toEqual({ 'shippingAddress.postalCode': 'five digits', email: 'invalid' });
  });

  it('only follows same-site ?next= links', () => {
    expect(safeNext('/account/orders/FW-10001')).toBe('/account/orders/FW-10001');
    expect(safeNext('https://evil.example')).toBe('/account');
    expect(safeNext('//evil.example')).toBe('/account');
    expect(safeNext('/\\evil.example')).toBe('/account');
    expect(safeNext(undefined, '/checkout')).toBe('/checkout');
  });
});

describe('ContactForm', () => {
  const renderForm = () =>
    render(
      <AnnouncerProvider>
        <AccountProvider initialUser={null}>
          <ContactForm />
        </AccountProvider>
      </AnnouncerProvider>,
    );

  it('shows a focused error summary and inline errors when sent empty', async () => {
    renderForm();
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));
    const summary = await screen.findByRole('alert');
    expect(summary).toHaveTextContent('Please check 4 fields');
    await waitFor(() => expect(summary).toHaveFocus());
    const email = screen.getByLabelText('E-mail');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription(/e-mail address/i);
  });

  it('asks for the order number only for order questions, and sends a valid message', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ reference: 'MSG-00042' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    renderForm();
    expect(screen.queryByLabelText(/Order number/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Name'), 'Mira Hoffmann');
    await userEvent.type(screen.getByLabelText('E-mail'), 'mira@example.com');
    await userEvent.selectOptions(screen.getByLabelText('Topic'), 'order');
    await userEvent.type(screen.getByLabelText(/Order number/), 'fw-10482');
    await userEvent.type(screen.getByLabelText('Your message'), 'My parcel has not arrived yet.');
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));

    expect(await screen.findByText('MSG-00042')).toBeInTheDocument();
    expect(screen.getByText('Message received')).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/forms/contact');
    expect(JSON.parse(String(init.body))).toMatchObject({ topic: 'order', orderNumber: 'FW-10482', email: 'mira@example.com' });
  });

  it('puts a server-side problem on the right field', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'invalid_request', message: 'x', issues: [{ path: 'message', message: 'Too spammy.' }] }), { status: 400 })));
    renderForm();
    await userEvent.type(screen.getByLabelText('Name'), 'Mira');
    await userEvent.type(screen.getByLabelText('E-mail'), 'mira@example.com');
    await userEvent.selectOptions(screen.getByLabelText('Topic'), 'other');
    await userEvent.type(screen.getByLabelText('Your message'), 'Buy cheap watches now!!!');
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByText('Too spammy.')).toBeInTheDocument();
    expect(screen.getByLabelText('Your message')).toHaveAttribute('aria-invalid', 'true');
  });
});
