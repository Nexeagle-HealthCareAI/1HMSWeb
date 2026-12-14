import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { addDays, format } from 'date-fns';

// The consult block of the form uses a Radix control that needs this in jsdom.
(globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

const bookAppointment = vi.fn();
const getConsultTimeline = vi.fn();

vi.mock('@/features/abdm/services/abdmApi', () => ({ abdmApi: { getProfileShares: vi.fn().mockResolvedValue({ items: [] }) } }));
vi.mock('@/features/abdm/components/LinkExistingAbhaWizard', () => ({ LinkExistingAbhaWizard: () => null }));
vi.mock('@/features/abdm/components/CreateAbhaWizard', () => ({ CreateAbhaWizard: () => null }));
vi.mock('@/offline', () => ({ isReachable: () => true }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn(), toasts: [], dismiss: vi.fn() }) }));
vi.mock('@/features/billing/services/consultCharge', () => ({
  getOpdConsultContext: vi.fn().mockResolvedValue({ autoConsult: true, fee: 600 }),
  postOpdConsult: vi.fn().mockResolvedValue({ posted: false, alreadyCharged: true, alreadyPaid: true, consultFee: 600, paymentRecorded: false, encounterId: 'e1' }),
}));
vi.mock('../hooks/useAppointmentBooking', () => ({ useAppointmentBooking: () => ({ bookAppointment, isLoading: false, error: null, clearError: vi.fn() }) }));
vi.mock('@/features/patient/services/patientProfileApi', () => ({ patientProfileApi: { getPatientProfile: vi.fn().mockResolvedValue({}) } }));
vi.mock('../services/appointmentApi', async () => {
  const actual = await vi.importActual<any>('../services/appointmentApi');
  return { ...actual, appointmentApi: { ...actual.appointmentApi, getConsultTimeline: (...a: unknown[]) => getConsultTimeline(...a) } };
});

import { PatientForm } from './PatientForm';

const CURRENT_DAY = '2099-01-01';
const editAppointment = {
  appointmentId: 'a1', patientId: 'PTID00001111', patientFullName: 'Mira Sharma', patientMobile: '9000000001',
  startAt: `${CURRENT_DAY}T10:30:00`, finalStatusCode: 'FUTURE', doctorName: 'Dr Mehta',
  patientAge: 5, patientAgeUnit: 'Y', patientSex: 'Female', reason: 'Follow up', paymentMode: '',
  consultPaid: true, consultAmount: 600,
};

const visit = (id: string, isoDay: string) => ({
  appointmentId: id, apptDate: `${isoDay}T10:00:00`, appointmentType: 'Old/Fee', statusCode: 'FUTURE',
  consultCharged: true, consultPaid: true, amount: 600, receiptNo: null,
});
const timelineWith = (history: ReturnType<typeof visit>[]) => ({
  success: true, prescriptionValidDays: 7, neverExpires: false, lastFeeVisit: null, lastPaidDate: null, validUptoDate: null,
  freeFollowUpCount: 0, nextVisit: { appointmentType: 'Old/Fee', feeApplies: true, fee: 600 }, history,
});

const tomorrow = () => addDays(new Date(), 1);
const tomorrowIso = () => format(tomorrow(), 'yyyy-MM-dd');

const renderEdit = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <PatientForm
        selectedSlot={{ date: CURRENT_DAY, time: '10:30', slotDurationInMinutes: 10 } as any}
        doctor={{ id: 'd1', name: 'Dr Mehta' } as any}
        hospitalId="h1"
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        editAppointment={editAppointment as any}
      />
    </MemoryRouter>
  </QueryClientProvider>,
);

const submit = () => fireEvent.submit(document.getElementById('name')!.closest('form')!);
const moveToTomorrow = async () => {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Reschedule' })).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Reschedule' }));
  fireEvent.click(screen.getByText(format(tomorrow(), 'd MMM')).closest('button')!);
};

describe('Edit: the same-day duplicate warning looks at the day the visit moves to (L03)', () => {
  beforeEach(() => {
    bookAppointment.mockReset(); getConsultTimeline.mockReset();
    bookAppointment.mockResolvedValue({ patientId: 'PTID00001111', appointmentId: 'a1', tokenNumber: '2' });
  });

  it('warns when the visit is moved onto a day where the patient already has another visit with this doctor', async () => {
    getConsultTimeline.mockResolvedValue(timelineWith([visit('a1', CURRENT_DAY), visit('a2', tomorrowIso())]));
    renderEdit();
    await moveToTomorrow();
    await waitFor(() => expect(getConsultTimeline).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    submit();

    expect(await screen.findByText('Duplicate appointment?')).toBeInTheDocument();
    expect(bookAppointment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Book anyway' }));
    await waitFor(() => expect(bookAppointment).toHaveBeenCalledTimes(1));
  });

  it('does not warn about the day the visit is leaving', async () => {
    // The patient has another visit on the day this one is on now, none on the day it moves to.
    getConsultTimeline.mockResolvedValue(timelineWith([visit('a1', CURRENT_DAY), visit('a2', CURRENT_DAY)]));
    renderEdit();
    await moveToTomorrow();
    await waitFor(() => expect(getConsultTimeline).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    submit();

    await waitFor(() => expect(bookAppointment).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Duplicate appointment?')).not.toBeInTheDocument();
  });

  it('does not warn when only a patient detail is edited and the visit stays where it is', async () => {
    getConsultTimeline.mockResolvedValue(timelineWith([visit('a1', CURRENT_DAY), visit('a2', CURRENT_DAY)]));
    renderEdit();
    await waitFor(() => expect(document.getElementById('name')).toBeTruthy());
    await waitFor(() => expect(getConsultTimeline).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    fireEvent.change(document.getElementById('name')!, { target: { value: 'Meera Sharma' } });
    submit();

    await waitFor(() => expect(bookAppointment).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Duplicate appointment?')).not.toBeInTheDocument();
  });
});
