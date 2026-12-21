import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SavedItemsDialog } from './SavedItemsDialog';
import { orderSaved, orderQuickPicks, topQuickPicks } from './savedItems';
import { PINS_KEY, ADVICE_KEY } from './savedItemsMock';

const api = vi.hoisted(() => ({ list: vi.fn(), upsert: vi.fn(), remove: vi.fn() }));
vi.mock('@/features/prescription/services/personalizedDataApi', () => ({ personalizedDataApi: api }));

const server = { CHIEF_COMPLAINT: [{ personalId: 'c1', name: 'Fever', usageCount: 9 }, { personalId: 'c2', name: 'Cough', usageCount: 3 }], DIAGNOSIS: [{ personalId: 'd1', name: 'Gastritis', usageCount: 2 }] } as Record<string, { personalId: string; name: string; usageCount: number }[]>;

const show = (mockOn: boolean) =>
  render(<SavedItemsDialog open onOpenChange={vi.fn()} doctorId="d" hospitalId="h" mockOn={mockOn} />);

beforeEach(() => {
  localStorage.removeItem(PINS_KEY); localStorage.removeItem(ADVICE_KEY);
  api.list.mockReset().mockImplementation(async (_d: string, _h: string, type: string) => server[type] ?? []);
  api.upsert.mockReset().mockResolvedValue({});
  api.remove.mockReset().mockResolvedValue({});
});

describe('ordering (D46)', () => {
  it('pinned first, then most used, then A to Z', () => {
    const l = [{ name: 'B', usage: 5, pin: false }, { name: 'A', usage: 5, pin: false }, { name: 'Z', usage: 0, pin: true }, { name: 'C', usage: 9, pin: false }];
    expect(orderSaved(l).map(x => x.name)).toEqual(['Z', 'C', 'A', 'B']);
  });
  it('quick picks reorder by pin, without dropping any', () => {
    const picks = [{ name: 'Fever', usageCount: 9 }, { name: 'Cough', usageCount: 3 }];
    expect(orderQuickPicks(picks, 'complaint', { 'complaint:cough': true }).map(x => x.name)).toEqual(['Cough', 'Fever']);
    expect(orderQuickPicks(picks, 'complaint', {})).toHaveLength(2);
  });
  it('top quick picks respects the count', () => {
    const items = ['a', 'b', 'c'].map((n, i) => ({ id: n, name: n, usage: i, source: 'me' as const, pin: false }));
    expect(topQuickPicks(items, 2)).toEqual(['c', 'b']);
  });
});

describe('SavedItemsDialog', () => {
  it('flag off: real list, no pin star, no Hospital filter, no Advice tab', async () => {
    show(false);
    await waitFor(() => expect(screen.getAllByTestId('saved-row')).toHaveLength(2));
    expect(screen.queryByTestId('saved-pin')).toBeNull();
    expect(screen.queryByText('Hospital')).toBeNull();
    expect(screen.queryByTestId('saved-cat-advice')).toBeNull();
    expect(screen.getByTestId('saved-quickpicks')).toHaveTextContent('Fever, Cough');
  });
  it('adds a typed item with Enter through the real upsert', async () => {
    show(false);
    await waitFor(() => expect(screen.getAllByTestId('saved-row')).toHaveLength(2));
    const box = screen.getByTestId('saved-add');
    fireEvent.change(box, { target: { value: 'Sore throat' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(api.upsert).toHaveBeenCalled());
    expect(api.upsert.mock.calls[0][2]).toBe('CHIEF_COMPLAINT');
    expect(api.upsert.mock.calls[0][3]).toMatchObject({ personalId: null, name: 'Sore throat' });
  });
  it('edits an item in place and removes one', async () => {
    show(false);
    await waitFor(() => expect(screen.getAllByTestId('saved-row')).toHaveLength(2));
    const input = screen.getAllByLabelText('Edit')[1];
    fireEvent.change(input, { target: { value: 'Dry cough' } });
    fireEvent.blur(input);
    await waitFor(() => expect(api.upsert).toHaveBeenCalled());
    expect(api.upsert.mock.calls[0][3]).toMatchObject({ personalId: 'c2', name: 'Dry cough' });
    fireEvent.click(screen.getAllByTestId('saved-remove')[0]);
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('d', 'h', 'c1'));
  });
  it('flag on: hospital rows are read-only, pin moves an item to the top', async () => {
    show(true);
    await waitFor(() => expect(screen.getAllByTestId('saved-row').length).toBeGreaterThan(2));
    expect(screen.getAllByText('Hospital').length).toBeGreaterThan(0);
    // hospital rows have no remove button: removes exist only for the 2 server rows
    expect(screen.getAllByTestId('saved-remove')).toHaveLength(2);
    expect(screen.getAllByTestId('saved-row')[0].querySelector('input')).toHaveValue('Fever'); // most used first
    const rowOf = (name: string) => screen.getAllByTestId('saved-row').find(r => (r.querySelector('input') as HTMLInputElement | null)?.value === name || r.textContent?.includes(name))!;
    fireEvent.click(rowOf('Cough').querySelector('[data-testid="saved-pin"]')!);
    await waitFor(() => expect(screen.getAllByTestId('saved-row')[0].querySelector('input')).toHaveValue('Cough'));
    expect(JSON.parse(localStorage.getItem(PINS_KEY)!)['complaint:cough']).toBe(true);
  });
  it('flag on: Advice is a browser-only list', async () => {
    show(true);
    await waitFor(() => expect(screen.getAllByTestId('saved-row').length).toBeGreaterThan(0));
    fireEvent.click(screen.getByTestId('saved-cat-advice'));
    const box = screen.getByTestId('saved-add');
    fireEvent.change(box, { target: { value: 'Avoid cold drinks' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(screen.getByDisplayValue('Avoid cold drinks')).toBeInTheDocument());
    expect(api.upsert).not.toHaveBeenCalled();
  });
});
