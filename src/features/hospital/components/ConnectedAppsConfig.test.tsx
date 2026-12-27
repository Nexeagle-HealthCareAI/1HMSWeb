import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Settings -> Connected apps: the admin ticks what NexMarket may do, gets the key once, and can pause or revoke it.

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ toast: (...a: unknown[]) => toast(...a), useToast: () => ({ toast }) }));
const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
vi.mock('@/services/axiosClient', () => ({
  apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), put: (...a: unknown[]) => put(...a) },
}));
vi.mock('@/store/authStore', () => ({ useAuthStore: () => ({ hospitalId: 'h-1' }) }));

import { ConnectedAppsConfig } from './ConnectedAppsConfig';
import { emptyScopes } from '../services/connectedAppsApi';

const APP = {
  id: 'k-1', appName: 'NexMarket', keyHint: 'q7Lm', status: 'active', scopes: { ...emptyScopes(), bookOpd: true, prescriptions: true },
  permissions: ['book_opd', 'prescriptions'], createdAt: '2027-01-11T05:00:00', createdBy: 'Admin', lastUsedAt: null, callsToday: 3,
};

let apps: unknown[] = [];
beforeEach(() => {
  get.mockReset(); post.mockReset(); put.mockReset(); toast.mockClear();
  apps = [];
  get.mockImplementation(async (url: string) => {
    if (url === '/connected-apps') return { data: { items: apps } };
    if (url === '/connected-apps/doctors') return { data: { items: [{ id: 'd-1', name: 'Dr Md Taquedis Noori' }] } };
    return { data: { items: [], more: false } };
  });
});

describe('Connected apps', () => {
  it('needs at least one tick before a key is made', async () => {
    render(<ConnectedAppsConfig />);
    await userEvent.click(await screen.findByRole('button', { name: 'Connect NexMarket' }));
    expect(screen.getByRole('button', { name: 'Create key' })).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/Book OPD appointments/));
    expect(screen.getByRole('button', { name: 'Create key' })).toBeEnabled();
  });

  it('sends only what was ticked and shows the key once', async () => {
    post.mockResolvedValue({ data: { id: 'k-1', key: 'hms_link_TESTVALUE', keyHint: 'ALUE', permissions: ['book_opd', 'opd_records'] } });
    render(<ConnectedAppsConfig />);
    await userEvent.click(await screen.findByRole('button', { name: 'Connect NexMarket' }));
    await userEvent.click(screen.getByLabelText(/Book OPD appointments/));
    await userEvent.click(screen.getByLabelText('OPD records'));
    await userEvent.click(screen.getAllByLabelText('Name and phone')[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Create key' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, body] = post.mock.calls[0] as [string, { hospitalId: string; scopes: ReturnType<typeof emptyScopes> }];
    expect(url).toBe('/connected-apps');
    expect(body.hospitalId).toBe('h-1');
    expect(body.scopes.bookOpd).toBe(true);
    expect(body.scopes.opd).toMatchObject({ on: true, contact: true, address: false, amount: false });
    expect(body.scopes.ipd.on).toBe(false);
    expect(body.scopes.prescriptions).toBe(false);
    expect(await screen.findByTestId('connected-app-key')).toHaveTextContent('hms_link_TESTVALUE');
    await userEvent.click(screen.getByRole('button', { name: "I've copied it" }));
    expect(screen.queryByTestId('connected-app-key')).toBeNull();
  });

  it('lists the app with what it may do and pauses it', async () => {
    apps = [APP];
    post.mockResolvedValue({ data: { ok: true, status: 'paused' } });
    render(<ConnectedAppsConfig />);
    expect(await screen.findByText('Book OPD')).toBeInTheDocument();
    expect(screen.getByText('Prescriptions')).toBeInTheDocument();
    expect(screen.getByText(/3 calls today/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Pause/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/connected-apps/k-1/pause', { hospitalId: 'h-1' }));
  });

  it('asks before revoking', async () => {
    apps = [APP];
    post.mockResolvedValue({ data: { ok: true, status: 'revoked' } });
    render(<ConnectedAppsConfig />);
    await userEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText(/can't be undone/)).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'Revoke' });
    await userEvent.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/connected-apps/k-1/revoke', { hospitalId: 'h-1' }));
  });
});
