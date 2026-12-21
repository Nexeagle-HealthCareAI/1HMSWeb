import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { mergeFieldsWithDefaults } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import { PadCustomizeDialog } from './PadCustomizeDialog';
import { MOCK_PAD_LOCKS } from './padLayoutMock';

const setup = (locks = MOCK_PAD_LOCKS) => {
  const onChange = vi.fn();
  render(<PadCustomizeDialog open onOpenChange={vi.fn()} fields={mergeFieldsWithDefaults([])} locks={locks} onChange={onChange} />);
  return onChange;
};

describe('PadCustomizeDialog', () => {
  it('core rows have no Hidden button', () => {
    setup();
    const r = within(screen.getByTestId('pad-row-chiefComplaint'));
    expect(r.queryByText('Hidden')).toBeNull();
    expect(r.getByText('Pad only')).toBeInTheDocument();
  });
  it('locked rows show a lock and reason, no control', () => {
    setup();
    const r = within(screen.getByTestId('pad-row-medications'));
    expect(r.getByTestId('pad-lock-medications')).toBeInTheDocument();
    expect(r.getByText('Always on every prescription')).toBeInTheDocument();
    expect(r.queryByRole('button')).toBeNull();
  });
  it('changing an optional row calls onChange', () => {
    const onChange = setup();
    fireEvent.click(within(screen.getByTestId('pad-row-immunizations')).getByText('Hidden'));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ rowKey: 'immunizations' }), 'hidden');
  });
  it('shows no locks when none are given (real API today)', () => {
    setup({});
    expect(screen.queryByTestId('pad-lock-medications')).toBeNull();
  });
});
