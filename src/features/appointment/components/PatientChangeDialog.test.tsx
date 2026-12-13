import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PatientChangeDialog, patientChangeFromError, type PatientChangeConflict } from './PatientChangeDialog';

const base: PatientChangeConflict = {
  code: 'REASON_REQUIRED', message: 'You are changing the patient\'s gender. Give a reason for the change.',
  patientId: 'PTID1', visitCount: 3, majorFields: ['gender'],
  oldName: 'Aarav', newName: 'Aarav', oldAge: '8 Y', newAge: '8 Y', oldSex: 'Male', newSex: 'Female',
};

describe('PatientChangeDialog', () => {
  it('shows the patient id, the visit count and old and new values', () => {
    render(<PatientChangeDialog conflict={base} onCancel={() => {}} onConfirm={() => {}} />);
    expect(screen.getByText('PTID1')).toBeInTheDocument();
    expect(screen.getByText('Male')).toBeInTheDocument();
    expect(screen.getByText('Female')).toBeInTheDocument();
  });

  it('keeps Save disabled until a reason of 5 letters is typed, then sends it', () => {
    const onConfirm = vi.fn();
    render(<PatientChangeDialog conflict={base} onCancel={() => {}} onConfirm={onConfirm} />);
    const save = screen.getByRole('button', { name: /save with this reason/i });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'wrong gender typed' } });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(onConfirm).toHaveBeenCalledWith('wrong gender typed', false);
  });

  it('asks the staff member for the reason AND the identity document', () => {
    const onConfirm = vi.fn();
    render(<PatientChangeDialog conflict={{ ...base, code: 'APPROVAL_DETAILS_REQUIRED', majorFields: ['name', 'age', 'gender'] }} onCancel={() => {}} onConfirm={onConfirm} />);
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'wrong patient booked' } });
    const approve = screen.getByRole('button', { name: /confirm and save/i });
    expect(approve).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(approve).toBeEnabled();
    fireEvent.click(approve);
    expect(onConfirm).toHaveBeenCalledWith('wrong patient booked', true);
  });

  it('offers no save when the person is not staff, or the ABHA holds the details', () => {
    const { rerender } = render(<PatientChangeDialog conflict={{ ...base, code: 'APPROVAL_REQUIRED' }} onCancel={() => {}} onConfirm={() => {}} />);
    expect(screen.queryByRole('button', { name: /save|confirm/i })).toBeNull();
    rerender(<PatientChangeDialog conflict={{ ...base, code: 'ABHA_LOCKED' }} onCancel={() => {}} onConfirm={() => {}} />);
    expect(screen.queryByRole('button', { name: /save|confirm/i })).toBeNull();
    expect(screen.getAllByRole('button', { name: /close/i }).length).toBeGreaterThan(0);
  });
});

describe('patientChangeFromError', () => {
  it('reads a 409 with a known code', () => {
    expect(patientChangeFromError({ response: { status: 409, data: { code: 'REASON_REQUIRED', message: 'x' } } })?.code).toBe('REASON_REQUIRED');
  });
  it('ignores other errors', () => {
    expect(patientChangeFromError({ response: { status: 409, data: { message: 'swap refused' } } })).toBeNull();
    expect(patientChangeFromError({ response: { status: 500, data: { code: 'REASON_REQUIRED' } } })).toBeNull();
    expect(patientChangeFromError(new Error('boom'))).toBeNull();
  });
});
