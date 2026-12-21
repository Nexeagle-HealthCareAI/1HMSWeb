import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LabReportsDialog } from './LabReportsDialog';
import type { LabDoc, LabReportsContext } from './useLabReports';

const viewAttachment = vi.fn();
const uploadAttachment = vi.fn();
vi.mock('../../services/labApi', () => ({
  labApi: {
    viewAttachment: (...a: unknown[]) => viewAttachment(...a),
    uploadAttachment: (...a: unknown[]) => uploadAttachment(...a),
  },
}));
vi.mock('@/features/subscription/hooks/useSubscriptionReadOnly', () => ({
  useSubscriptionReadOnly: () => ({ isReadOnly: false, blockAction: vi.fn() }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn().mockResolvedValue(undefined) }) }));
vi.mock('@/features/doctor/config/docboardMock', () => ({ USE_DOCBOARD_MOCK: true }));

const ctx: LabReportsContext = { hospitalId: 'h1', doctorId: 'd1', patientId: 'p1', patientName: 'Asha', appointmentId: 'a1' };
const lab: LabDoc = { key: 'lab:1', name: 'CBC (R-1)', type: 'Lab report', when: 'today', by: 'Pathology lab', url: '/x.pdf', lab: true };
const xray: LabDoc = { key: 'file:2', name: 'chest.png', type: 'X-ray report', when: 'today', by: 'Front desk', url: '/y.png', lab: false };

const mount = (docs: LabDoc[], over: Partial<React.ComponentProps<typeof LabReportsDialog>> = {}, reviewed: string[] = []) => {
  const review = vi.fn();
  const onAdd = vi.fn();
  render(
    <LabReportsDialog open onOpenChange={vi.fn()} ctx={ctx}
      reports={{ docs, reviewed, newCount: 0, review, loading: false }}
      onAddInvestigation={onAdd} selectedInvestigations={[]} {...over} />,
  );
  return { review, onAdd };
};

describe('LabReportsDialog', () => {
  beforeEach(() => { viewAttachment.mockReset().mockResolvedValue('blob:preview'); uploadAttachment.mockReset(); });

  it('shows the empty state', () => {
    mount([]);
    expect(screen.getByTestId('lab-empty')).toBeInTheDocument();
  });

  it('selects the lab report by default and previews it inline', async () => {
    mount([lab, xray]);
    await waitFor(() => expect(screen.getByTitle('CBC (R-1)')).toHaveAttribute('src', 'blob:preview'));
    fireEvent.click(screen.getAllByTestId('lab-row')[1]);
    await waitFor(() => expect(screen.getByAltText('chest.png')).toBeInTheDocument());
  });

  it('adds the reviewed line to Investigations', async () => {
    const { onAdd } = mount([lab]);
    fireEvent.click(screen.getByTestId('lab-add-inv'));
    expect(onAdd).toHaveBeenCalledWith('Report reviewed: CBC (R-1)');
  });

  it('marks the lab report as reviewed (mock on) but not an uploaded file', () => {
    const { review } = mount([lab, xray]);
    fireEvent.click(screen.getByTestId('lab-mark-reviewed'));
    expect(review).toHaveBeenCalledWith('lab:1');
    fireEvent.click(screen.getAllByTestId('lab-row')[1]);
    expect(screen.queryByTestId('lab-mark-reviewed')).toBeNull();
  });

  it('asks for a file before uploading', async () => {
    mount([]);
    fireEvent.click(screen.getByTestId('lab-upload-toggle'));
    fireEvent.click(screen.getByTestId('lab-upload-save'));
    expect(screen.getByTestId('lab-upload-error')).not.toBeEmptyDOMElement();
    expect(uploadAttachment).not.toHaveBeenCalled();
  });

  it('rejects a wrong file type', () => {
    mount([]);
    fireEvent.click(screen.getByTestId('lab-upload-toggle'));
    fireEvent.change(screen.getByTestId('lab-file-input'), { target: { files: [new File(['x'], 'a.exe')] } });
    fireEvent.click(screen.getByTestId('lab-upload-save'));
    expect(uploadAttachment).not.toHaveBeenCalled();
    expect(screen.getByTestId('lab-upload-error')).not.toBeEmptyDOMElement();
  });

  it('uploads a valid file inline', async () => {
    uploadAttachment.mockResolvedValue({ success: true });
    mount([]);
    fireEvent.click(screen.getByTestId('lab-upload-toggle'));
    fireEvent.change(screen.getByTestId('lab-file-input'), { target: { files: [new File(['x'], 'scan.pdf')] } });
    fireEvent.click(screen.getByTestId('lab-upload-save'));
    await waitFor(() => expect(uploadAttachment).toHaveBeenCalledTimes(1));
    expect(uploadAttachment.mock.calls[0][0]).toMatchObject({ fileName: 'scan.pdf', patientId: 'p1', appointmentId: 'a1' });
  });
});
