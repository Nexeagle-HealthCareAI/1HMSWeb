import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { addDays, format } from 'date-fns';
import { EditDoctorDateTile } from './EditDoctorDateTile';

const start = new Date('2099-01-01T09:00:00');

const setup = (over: Partial<React.ComponentProps<typeof EditDoctorDateTile>> = {}) => {
  const onNewDate = vi.fn();
  const utils = render(
    <EditDoctorDateTile doctorName="Dr Mehta" currentStart={start} statusCode="FUTURE" newDate={null} onNewDate={onNewDate} {...over} />,
  );
  return { onNewDate, ...utils };
};

describe('Doctor and date tile of the Edit window', () => {
  it('shows the doctor (fixed), the date and time, and the hint to cancel and rebook', () => {
    setup();
    expect(screen.getByText('Dr Mehta')).toBeInTheDocument();
    expect(screen.getByText(/Thu 1 Jan · 9:00 AM/)).toBeInTheDocument();
    expect(screen.getByText('Different doctor? Cancel and rebook.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument(); // no doctor list
  });

  it('opens the date choice from the Reschedule button: Today and the next two days, and a calendar button', () => {
    setup();
    expect(screen.queryByTestId('edit-reschedule-picker')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reschedule' }));
    expect(screen.getByTestId('edit-reschedule-picker')).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pick another date from the calendar/i })).toBeInTheDocument();
  });

  it('opens already showing the date choice when it is started that way (from the menu item)', () => {
    setup({ startOpen: true });
    expect(screen.getByTestId('edit-reschedule-picker')).toBeInTheDocument();
  });

  it('reports the date that is picked, and keeps the current date on request', () => {
    const { onNewDate } = setup({ startOpen: true });
    const tomorrow = addDays(new Date(), 1);
    fireEvent.click(screen.getByText(format(tomorrow, 'd MMM')).closest('button')!);
    expect(onNewDate).toHaveBeenCalledTimes(1);
    expect(format(onNewDate.mock.calls[0][0], 'yyyy-MM-dd')).toBe(format(tomorrow, 'yyyy-MM-dd'));
    fireEvent.click(screen.getByRole('button', { name: /keep the current date/i }));
    expect(onNewDate).toHaveBeenLastCalledWith(null);
  });

  it('says what will happen once a different date is picked, and has no refund option', () => {
    setup({ startOpen: true, newDate: new Date('2099-01-03T00:00:00') });
    expect(screen.getByTestId('edit-reschedule-summary').textContent).toMatch(/The visit moves to/);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it.each(['UNDER_CONSULT', 'LAB_REQUIRED', 'AWAITING_RECONSULT', 'COMPLETED', 'CANCELLED'])('is off with a sentence when the visit is %s', (status) => {
    setup({ statusCode: status });
    expect(screen.getByRole('button', { name: 'Reschedule' })).toBeDisabled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it.each(['FUTURE', 'VITALS_REQUIRED', 'READY'])('allows Reschedule when the visit is %s', (status) => {
    setup({ statusCode: status });
    expect(screen.getByRole('button', { name: 'Reschedule' })).toBeEnabled();
  });
});
