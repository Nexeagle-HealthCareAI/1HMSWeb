import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const bookAppointment = vi.fn().mockResolvedValue({ patientId: 'PTID00001111', appointmentId: 'a1' });

vi.mock('@/features/abdm/services/abdmApi', () => ({ abdmApi: { getProfileShares: vi.fn().mockResolvedValue({ items: [] }) } }));
vi.mock('@/features/abdm/components/LinkExistingAbhaWizard', () => ({ LinkExistingAbhaWizard: () => null }));
vi.mock('@/features/abdm/components/CreateAbhaWizard', () => ({ CreateAbhaWizard: () => null }));
vi.mock('@/offline', () => ({ isReachable: () => true }));
vi.mock('../hooks/useAppointmentBooking', () => ({ useAppointmentBooking: () => ({ bookAppointment, isLoading: false, error: null, clearError: vi.fn() }) }));
vi.mock('@/features/patient/services/patientProfileApi', () => ({ patientProfileApi: { getPatientProfile: vi.fn().mockResolvedValue({}) } }));

import { PatientForm } from './PatientForm';

const editAppointment = {
  appointmentId: 'a1', patientId: 'PTID00001111', patientFullName: 'Mira Sharma', patientMobile: '9000000001', startAt: '2099-01-01T10:30:00', finalStatusCode: 'FUTURE', doctorName: 'Dr Mehta',
  patientAge: 5, patientAgeUnit: 'Y', patientSex: 'Female', reason: 'Follow up', paymentMode: '',
};

const renderEdit = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <PatientForm
        selectedSlot={{ date: '2099-01-01', time: '10:30', slotDurationInMinutes: 10 } as any}
        doctor={{ id: 'd1', name: 'Dr Mehta' } as any}
        hospitalId="h1"
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        editAppointment={editAppointment as any}
      />
    </MemoryRouter>
  </QueryClientProvider>,
);

describe('Edit appointment keeps the patient', () => {
  it('shows the patient as fixed, with no Change or discard button', () => {
    renderEdit();
    expect(screen.getByText('PTID00001111')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
    expect(screen.queryByTitle('Discard selected patient')).not.toBeInTheDocument();
  });

  it('keeps the patient ID when the name is corrected and saved', async () => {
    renderEdit();
    fireEvent.change(document.getElementById('name')!, { target: { value: 'Meera Sharma' } });
    fireEvent.submit(document.getElementById('name')!.closest('form')!);

    await waitFor(() => expect(bookAppointment).toHaveBeenCalled());
    const request = bookAppointment.mock.calls[0][0];
    expect(request.appointmentId).toBe('a1');
    expect(request.patient.patientId).toBe('PTID00001111');
    expect(request.patient.fullName).toBe('Meera Sharma');
  });
});
