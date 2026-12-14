import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

// The consult block of the form uses a Radix control that needs this in jsdom.
(globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

const bookAppointment = vi.fn();
const toast = vi.fn();
const postOpdConsult = vi.fn();

vi.mock('@/features/abdm/services/abdmApi', () => ({ abdmApi: { getProfileShares: vi.fn().mockResolvedValue({ items: [] }) } }));
vi.mock('@/features/abdm/components/LinkExistingAbhaWizard', () => ({ LinkExistingAbhaWizard: () => null }));
vi.mock('@/features/abdm/components/CreateAbhaWizard', () => ({ CreateAbhaWizard: () => null }));
vi.mock('@/offline', () => ({ isReachable: () => true }));
vi.mock('@/hooks/use-toast', () => ({ toast: (...a: unknown[]) => toast(...a), useToast: () => ({ toast: (...a: unknown[]) => toast(...a), toasts: [], dismiss: vi.fn() }) }));
vi.mock('@/features/billing/services/consultCharge', () => ({
  getOpdConsultContext: vi.fn().mockResolvedValue({ autoConsult: true, fee: 600 }),
  postOpdConsult: (...a: unknown[]) => postOpdConsult(...a),
}));
vi.mock('../hooks/useAppointmentBooking', () => ({ useAppointmentBooking: () => ({ bookAppointment, isLoading: false, error: null, clearError: vi.fn() }) }));
vi.mock('@/features/patient/services/patientProfileApi', () => ({ patientProfileApi: { getPatientProfile: vi.fn().mockResolvedValue({}) } }));

import { PatientForm } from './PatientForm';

const editAppointment = {
  appointmentId: 'a1', patientId: 'PTID00001111', patientFullName: 'Mira Sharma', patientMobile: '9000000001',
  startAt: '2099-01-01T10:30:00', finalStatusCode: 'FUTURE', doctorName: 'Dr Mehta',
  patientAge: 5, patientAgeUnit: 'Y', patientSex: 'Female', reason: 'Follow up', paymentMode: '',
  consultPaid: true, consultAmount: 600,
};

const renderIt = (props: Record<string, unknown> = {}) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <PatientForm
        selectedSlot={{ date: '2099-01-01', time: '10:30', slotDurationInMinutes: 10 } as any}
        doctor={{ id: 'd1', name: 'Dr Mehta' } as any}
        hospitalId="h1"
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        {...props}
      />
    </MemoryRouter>
  </QueryClientProvider>,
);

const submit = () => fireEvent.submit(document.getElementById('name')!.closest('form')!);
const consultToasts = () => toast.mock.calls.map((c) => c[0]).filter((c: any) => String(c?.title ?? '').includes('consultToast'));

describe('Consult toast after saving', () => {
  beforeEach(() => {
    bookAppointment.mockReset(); toast.mockReset(); postOpdConsult.mockReset();
    bookAppointment.mockResolvedValue({ patientId: 'PTID00001111', appointmentId: 'a1', tokenNumber: '2' });
  });

  it('Edit of an already billed and paid visit does not say "charge added (unpaid)"', async () => {
    postOpdConsult.mockResolvedValue({ posted: false, alreadyCharged: true, alreadyPaid: true, consultFee: 600, paymentRecorded: false, encounterId: 'e1' });
    renderIt({ editAppointment: editAppointment as any });
    await waitFor(() => expect(document.getElementById('name')).toBeTruthy());
    fireEvent.change(document.getElementById('name')!, { target: { value: 'Meera Sharma' } });
    submit();
    await waitFor(() => expect(bookAppointment).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(postOpdConsult).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 50));
    expect(consultToasts()).toHaveLength(0);
  });

  it('a new booking that posts a charge still tells the user', async () => {
    postOpdConsult.mockResolvedValue({ posted: true, alreadyCharged: false, alreadyPaid: false, consultFee: 600, paymentRecorded: false, encounterId: 'e2' });
    renderIt();
    await waitFor(() => expect(document.getElementById('name')).toBeTruthy());
    fireEvent.change(document.getElementById('name')!, { target: { value: 'New Patient' } });
    fireEvent.change(document.getElementById('phone')!, { target: { value: '9000000099' } });
    fireEvent.change(document.getElementById('age')!, { target: { value: '30' } });
    submit();
    await waitFor(() => expect(postOpdConsult).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(consultToasts().length).toBeGreaterThan(0));
  });
});
