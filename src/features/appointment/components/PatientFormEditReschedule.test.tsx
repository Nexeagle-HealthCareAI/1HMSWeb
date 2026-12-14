import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { addDays, format } from 'date-fns';

const bookAppointment = vi.fn();

vi.mock('@/features/abdm/services/abdmApi', () => ({ abdmApi: { getProfileShares: vi.fn().mockResolvedValue({ items: [] }) } }));
vi.mock('@/features/abdm/components/LinkExistingAbhaWizard', () => ({ LinkExistingAbhaWizard: () => null }));
vi.mock('@/features/abdm/components/CreateAbhaWizard', () => ({ CreateAbhaWizard: () => null }));
vi.mock('@/offline', () => ({ isReachable: () => true }));
vi.mock('../hooks/useAppointmentBooking', () => ({ useAppointmentBooking: () => ({ bookAppointment, isLoading: false, error: null, clearError: vi.fn() }) }));
vi.mock('@/features/patient/services/patientProfileApi', () => ({ patientProfileApi: { getPatientProfile: vi.fn().mockResolvedValue({}) } }));

import { PatientForm } from './PatientForm';

const editAppointment = {
  appointmentId: 'a1', patientId: 'PTID00001111', patientFullName: 'Mira Sharma', patientMobile: '9000000001',
  startAt: '2099-01-01T10:30:00', finalStatusCode: 'FUTURE', doctorName: 'Dr Mehta',
  patientAge: 5, patientAgeUnit: 'Y', patientSex: 'Female', reason: 'Follow up', paymentMode: '',
  consultPaid: true, consultAmount: 800,
};

const renderEdit = (props: Record<string, unknown> = {}) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <PatientForm
        selectedSlot={{ date: '2099-01-01', time: '10:30', slotDurationInMinutes: 10 } as any}
        doctor={{ id: 'd1', name: 'Dr Mehta' } as any}
        hospitalId="h1"
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        editAppointment={editAppointment as any}
        {...props}
      />
    </MemoryRouter>
  </QueryClientProvider>,
);

const submit = () => fireEvent.submit(document.getElementById('name')!.closest('form')!);
const saveButton = () => screen.getByRole('button', { name: /save changes/i });
const openReschedule = () => fireEvent.click(screen.getByRole('button', { name: 'Reschedule' }));

describe('Edit window with the Doctor and date tile', () => {
  beforeEach(() => { bookAppointment.mockReset(); bookAppointment.mockResolvedValue({ patientId: 'PTID00001111', appointmentId: 'a1', tokenNumber: '2' }); });

  it('has the new subtitle and the Doctor and date tile, and no Current selection strip', async () => {
    renderEdit();
    expect(screen.getByText('Update patient details or reschedule the date and time.')).toBeInTheDocument();
    expect(screen.getByTestId('edit-doctor-date-tile')).toBeInTheDocument();
    expect(screen.queryByText('Current selection')).not.toBeInTheDocument();
  });

  it('keeps Save off with "No changes yet." until something changes', async () => {
    renderEdit();
    await waitFor(() => expect(screen.getByText('No changes yet.')).toBeInTheDocument());
    expect(saveButton()).toBeDisabled();
    fireEvent.change(document.getElementById('name')!, { target: { value: 'Meera Sharma' } });
    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect(screen.queryByText('No changes yet.')).not.toBeInTheDocument();
  });

  it('turns Save on when a new date is picked', async () => {
    renderEdit();
    await waitFor(() => expect(saveButton()).toBeDisabled());
    openReschedule();
    fireEvent.click(screen.getByText(format(addDays(new Date(), 1), 'd MMM')).closest('button')!);
    await waitFor(() => expect(saveButton()).toBeEnabled());
  });

  it('sends only the new date (no start time, no refund) so the server gives the first free time', async () => {
    renderEdit();
    openReschedule();
    const tomorrow = addDays(new Date(), 1);
    fireEvent.click(screen.getByText(format(tomorrow, 'd MMM')).closest('button')!);
    submit();

    await waitFor(() => expect(bookAppointment).toHaveBeenCalledTimes(1));
    const request = bookAppointment.mock.calls[0][0];
    expect(request.appointmentId).toBe('a1');
    expect(request.apptDate).toBe(format(tomorrow, 'yyyy-MM-dd'));
    expect(request.startAt).toBeUndefined();
    expect(request.voidExistingChargesAndRefund).toBeUndefined();
  });

  it('shows no refund option, even for a paid visit', () => {
    renderEdit();
    openReschedule();
    fireEvent.click(screen.getByText(format(addDays(new Date(), 1), 'd MMM')).closest('button')!);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/refund/i)).not.toBeInTheDocument();
  });

  it('saves a patient detail and the new date in one Save', async () => {
    renderEdit();
    openReschedule();
    const tomorrow = addDays(new Date(), 1);
    fireEvent.change(document.getElementById('name')!, { target: { value: 'Meera Sharma' } });
    fireEvent.click(screen.getByText(format(tomorrow, 'd MMM')).closest('button')!);
    submit();

    await waitFor(() => expect(bookAppointment).toHaveBeenCalledTimes(1));
    const request = bookAppointment.mock.calls[0][0];
    expect(request.patient.fullName).toBe('Meera Sharma');
    expect(request.patient.patientId).toBe('PTID00001111');
    expect(request.apptDate).toBe(format(tomorrow, 'yyyy-MM-dd'));
  });

  it('without a new date, an Edit keeps the visit time as before', async () => {
    renderEdit();
    fireEvent.change(document.getElementById('name')!, { target: { value: 'Meera Sharma' } });
    submit();
    await waitFor(() => expect(bookAppointment).toHaveBeenCalledTimes(1));
    const request = bookAppointment.mock.calls[0][0];
    expect(request.startAt).toBe('2099-01-01T10:30:00');
  });
});
