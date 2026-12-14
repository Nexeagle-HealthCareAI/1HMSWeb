import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const conflict = { response: { status: 409, data: { code: 'REASON_REQUIRED', message: 'Please give a reason for changing the patient\'s age.', patientId: 'PTID00001111', visitCount: 2, majorFields: ['age'], oldAge: '5 Y', newAge: '30 Y' } } };
const bookAppointment = vi.fn()
  .mockRejectedValueOnce(conflict)
  .mockResolvedValue({ patientId: 'PTID00001111', appointmentId: 'a1' });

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

describe('A correction that needs a reason', () => {
  it('opens the reason pop-up on a 409 and saves again with the reason', async () => {
    render(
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
    fireEvent.change(document.getElementById('age')!, { target: { value: '30' } });
    fireEvent.submit(document.getElementById('age')!.closest('form')!);

    expect(await screen.findByText(/please give a reason for changing the patient's age/i)).toBeInTheDocument();
    expect(screen.getAllByText('PTID00001111').length).toBeGreaterThan(1);

    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Age was entered wrongly' } });
    fireEvent.click(screen.getByRole('button', { name: /save with this reason/i }));

    await waitFor(() => expect(bookAppointment).toHaveBeenCalledTimes(2));
    const second = bookAppointment.mock.calls[1][0];
    expect(second.patientChangeReason).toBe('Age was entered wrongly');
    expect(second.patient.patientId).toBe('PTID00001111');
  });
});
