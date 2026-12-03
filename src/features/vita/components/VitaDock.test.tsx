import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../config', () => ({ VITA_API_URL: 'https://vita.test' }));

import VitaDock from './VitaDock';
import { useVitaUi } from '../store';
import { useAuthStore } from '@/store/authStore';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const sse = (done: Record<string, unknown>) =>
  new Response(`id: 1-0\nevent: done\ndata: ${JSON.stringify({ messageId: 'm1', ...done })}\n\n`, {
    headers: { 'Content-Type': 'text/event-stream' },
  });

/** A Vita server that records what the window sends and answers each turn with `reply`. */
type Sent = { message: string; mode?: string; conversationId?: string };

function fakeVita(features: Record<string, boolean>, reply: (body: Sent) => Record<string, unknown>) {
  const sent: Sent[] = [];
  const replies = new Map<string, Record<string, unknown>>();
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const path = String(input).replace('https://vita.test', '').split('?')[0];
    if (path === '/v1/sessions') {
      return json(
        {
          sessionId: 's1',
          accessToken: 'tok',
          expiresIn: 900,
          user: { userId: 'u', hospitalId: 'h', permissions: [] },
          mode: 'ask',
          doModeOn: false,
          locale: 'en',
          features,
        },
        201,
      );
    }
    if (path === '/v1/chat') {
      const body = JSON.parse(String(init.body)) as Sent;
      sent.push(body);
      const turnId = `t${sent.length}`;
      replies.set(turnId, reply(body));
      return json({ turnId, conversationId: `c-${body.mode ?? 'ask'}`, streamUrl: `/v1/turns/${turnId}/events` }, 202);
    }
    const turn = /^\/v1\/turns\/(t\d+)\/events$/.exec(path);
    if (turn) return sse(replies.get(turn[1]) ?? {});
    if (path === '/v1/conversations') {
      return json([
        { id: 'c1', title: 'Book Asha', agent: 'work', createdAt: '2026-11-28T10:00:00Z', lastTurnAt: '2026-11-28T10:00:00Z' },
        { id: 'c2', title: 'How to print a bill', agent: 'train', createdAt: '2026-11-28T09:00:00Z', lastTurnAt: '2026-11-28T09:00:00Z' },
      ]);
    }
    return json({ detail: 'not_found' }, 404);
  });
  vi.stubGlobal('fetch', fetchImpl);
  return sent;
}

const open = () =>
  render(
    <MemoryRouter initialEntries={['/appointment-dashboard']}>
      <VitaDock />
    </MemoryRouter>,
  );

const type = (text: string) => {
  const box = screen.getByRole('textbox');
  fireEvent.change(box, { target: { value: text } });
  fireEvent.keyDown(box, { key: 'Enter' });
};

describe('VitaDock: the Work and Learn tabs', () => {
  beforeEach(() => {
    localStorage.clear();
    useVitaUi.setState({ open: true });
    useAuthStore.setState({ token: 'jwt', hospitalId: 'h', permissions: [] } as never);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends what is typed on Work as an order and what is typed on Learn as a question', async () => {
    const sent = fakeVita({ guide: true, do: false, work: true }, (b) => ({ text: `${b.mode}: ${b.message}` }));
    open();
    const work = await screen.findByTestId('vita-tab-work');
    expect(work).toHaveAttribute('aria-selected', 'true'); // Work is where a new user starts
    expect(screen.getByText('Book an appointment')).toBeInTheDocument();

    type('alisha ke liye book kare');
    await screen.findByText('work: alisha ke liye book kare');

    fireEvent.click(screen.getByTestId('vita-tab-learn'));
    expect(screen.queryByText('work: alisha ke liye book kare')).toBeNull(); // each tab has its own chat
    expect(localStorage.getItem('vita.tab')).toBe('learn');
    type('How do I book an appointment?');
    await screen.findByText('learn: How do I book an appointment?');

    fireEvent.click(screen.getByTestId('vita-tab-work'));
    expect(screen.getByText('work: alisha ke liye book kare')).toBeInTheDocument(); // still there
    expect(sent.map((b) => [b.mode, b.conversationId])).toEqual([
      ['work', undefined],
      ['learn', undefined],
    ]);
  });

  it('carries an order typed on Learn over to Work with one button', async () => {
    const sent = fakeVita({ guide: true, do: false, work: true }, (b) =>
      b.mode === 'learn' ? { text: 'Here are the steps.', suggest: { tab: 'work' } } : { text: 'Which patient?' },
    );
    localStorage.setItem('vita.tab', 'learn');
    open();
    await screen.findByTestId('vita-tab-learn');
    type('Book Asha tomorrow at 10');
    fireEvent.click(await screen.findByTestId('vita-carry-over'));

    await screen.findByText('Which patient?');
    expect(screen.getByTestId('vita-tab-work')).toHaveAttribute('aria-selected', 'true');
    expect(sent.map((b) => [b.mode, b.message])).toEqual([
      ['learn', 'Book Asha tomorrow at 10'],
      ['work', 'Book Asha tomorrow at 10'],
    ]);
  });

  it('lists earlier chats under the tab they were started on', async () => {
    fakeVita({ guide: true, do: false, work: true }, () => ({ text: 'ok' }));
    open();
    await screen.findByTestId('vita-tab-work');
    fireEvent.click(screen.getByRole('button', { name: 'Your chats' }));
    await screen.findByText('Book Asha');
    expect(screen.queryByText('How to print a bill')).toBeNull();
  });

  it('has no tabs for a login with no work Vita can do, and asks in Learn mode', async () => {
    const sent = fakeVita({ guide: true, do: false, work: false }, () => ({ text: 'Steps.' }));
    open();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    type('How do I book an appointment?');
    await screen.findByText('Steps.');
    expect(screen.queryByTestId('vita-tab-work')).toBeNull();
    expect(sent[0].mode).toBe('learn');
  });

  it('stays one box with an older Vita server that knows no tabs', async () => {
    const sent = fakeVita({ guide: true, do: false }, () => ({ text: 'Steps.' }));
    open();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    type('Book Asha tomorrow at 10');
    await screen.findByText('Steps.');
    expect(screen.queryByTestId('vita-tab-work')).toBeNull();
    expect(sent[0].mode).toBeUndefined();
  });
});
