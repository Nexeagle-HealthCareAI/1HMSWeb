import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { mergeFieldsWithDefaults, type PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';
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

describe('PadCustomizeDialog S5b', () => {
  const custom = (fields: PrescriptionFieldConfigItem[]): PrescriptionFieldConfigItem[] => [...fields, { key: 'cf_1', label: 'Diet', type: 'paragraph', builtIn: false, showInPad: true, showInPrint: true, order: 99 }];

  it('preview lists On print rows and drops a row that goes to Pad only', () => {
    const base = mergeFieldsWithDefaults([]);
    const { rerender } = render(<PadCustomizeDialog open onOpenChange={vi.fn()} fields={base} locks={{}} onChange={vi.fn()} />);
    expect(screen.getByTestId('preview-immunizations')).toBeInTheDocument();
    const next = base.map(f => (f.key === 'immunizations' ? { ...f, showInPrint: false } : f));
    rerender(<PadCustomizeDialog open onOpenChange={vi.fn()} fields={next} locks={{}} onChange={vi.fn()} />);
    expect(screen.queryByTestId('preview-immunizations')).toBeNull();
  });

  it('a hidden row with content shows the note and prints in the preview', () => {
    const fields = mergeFieldsWithDefaults([]).map(f => (f.key === 'investigations' ? { ...f, showInPad: false, showInPrint: false } : f));
    render(<PadCustomizeDialog open onOpenChange={vi.fn()} fields={fields} locks={{}} onChange={vi.fn()} contentKeys={new Set(['investigations'])} />);
    expect(screen.getByTestId('pad-kept-investigations')).toHaveTextContent('stays for this patient');
    expect(screen.getByTestId('preview-investigations')).toBeInTheDocument();
  });

  it('rename on Enter/blur, refused duplicate name is reverted with an error', () => {
    const onRename = vi.fn().mockReturnValueOnce(null).mockReturnValueOnce('used');
    render(<PadCustomizeDialog open onOpenChange={vi.fn()} fields={custom(mergeFieldsWithDefaults([]))} locks={{}} onChange={vi.fn()} onRenameCustom={onRename} />);
    const input = within(screen.getByTestId('pad-row-cf_1')).getByLabelText('Field name') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Dietary' } });
    fireEvent.blur(input);
    expect(onRename).toHaveBeenCalledWith('cf_1', 'Dietary');
    fireEvent.change(input, { target: { value: 'Diagnosis' } });
    fireEvent.blur(input);
    expect(screen.getByTestId('pad-name-error')).toBeInTheDocument();
    expect(input.value).toBe('Diet');
  });

  it('delete and Reset call back; the undo bar shows and Undo calls back', () => {
    const onDelete = vi.fn(); const onReset = vi.fn(); const onUndo = vi.fn();
    const f = custom(mergeFieldsWithDefaults([]));
    const { rerender } = render(<PadCustomizeDialog open onOpenChange={vi.fn()} fields={f} locks={{}} onChange={vi.fn()} onDeleteCustom={onDelete} onReset={onReset} onUndo={onUndo} />);
    fireEvent.click(screen.getByTestId('pad-delete-cf_1'));
    expect(onDelete).toHaveBeenCalledWith('cf_1');
    fireEvent.click(screen.getByTestId('pad-reset'));
    expect(onReset).toHaveBeenCalled();
    rerender(<PadCustomizeDialog open onOpenChange={vi.fn()} fields={f} locks={{}} onChange={vi.fn()} onUndo={onUndo} undo={{ kind: 'delete', name: 'Diet', fields: f }} />);
    expect(screen.getByTestId('pad-undo-bar')).toHaveTextContent('Diet');
    fireEvent.click(screen.getByTestId('pad-undo'));
    expect(onUndo).toHaveBeenCalled();
  });

  it('add custom field: empty name shows an error, valid name is added', () => {
    const onAdd = vi.fn().mockReturnValueOnce('empty').mockReturnValueOnce(null);
    render(<PadCustomizeDialog open onOpenChange={vi.fn()} fields={mergeFieldsWithDefaults([])} locks={{}} onChange={vi.fn()} onAddCustom={onAdd} />);
    fireEvent.click(screen.getByTestId('pad-add-custom'));
    expect(screen.getByTestId('pad-name-error')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('New custom field name'), { target: { value: 'Dietary advice' } });
    fireEvent.click(screen.getByTestId('pad-add-custom'));
    expect(onAdd).toHaveBeenLastCalledWith('Dietary advice');
    expect(screen.queryByTestId('pad-name-error')).toBeNull();
  });
});

