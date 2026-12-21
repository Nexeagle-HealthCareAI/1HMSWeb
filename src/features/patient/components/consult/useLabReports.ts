import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { pathologyService } from '@/features/pathology/services/pathologyService';
import { USE_DOCBOARD_MOCK } from '@/features/doctor/config/docboardMock';
import { labApi, type AttachmentItem } from '../../services/labApi';
import { markReviewed, readReviewed } from './labReportsMock';

export interface LabReportsContext {
  hospitalId: string;
  doctorId: string;
  patientId: string;
  patientName?: string;
  appointmentId: string;
}

// One row of the list: the lab's ready report (pathology pipeline) or a file someone uploaded (API #14).
export interface LabDoc {
  key: string;
  name: string;
  type: string;
  when: string;
  by: string;
  url: string;
  /** True for the lab's own ready report: it can be reviewed. */
  lab: boolean;
}

const fmtWhen = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

// Data for the window and for the "1 new" badge on the tools row. Same query keys, so both share one fetch.
export const useLabReports = (ctx: LabReportsContext, enabled = true) => {
  const { hospitalId, doctorId, patientId, appointmentId } = ctx;
  const ready = useQuery({
    queryKey: ['docboard', 'labReady', hospitalId, patientId],
    enabled: enabled && !!hospitalId && !!patientId,
    staleTime: 60_000,
    queryFn: async () => (await pathologyService.getRecentlyApprovedReports(hospitalId)).filter(r => r.patientId === patientId),
  });
  const files = useQuery({
    queryKey: ['docboard', 'labFiles', appointmentId, patientId],
    enabled: enabled && !!appointmentId && !!patientId,
    queryFn: async () => (await labApi.getAttachments({ appointmentId, hospitalId, doctorId, patientId })).attachments ?? [],
  });
  const [reviewed, setReviewed] = React.useState<string[]>(() => (USE_DOCBOARD_MOCK ? readReviewed() : []));

  const docs = React.useMemo<LabDoc[]>(() => {
    const lab: LabDoc[] = (ready.data ?? []).map(r => ({
      key: `lab:${r.reportId}`,
      name: r.testName ? `${r.testName} (${r.reportNo})` : r.reportNo,
      type: 'Lab report',
      when: fmtWhen(r.generatedAt),
      by: 'Pathology lab',
      url: r.pdfBlobPath ?? '',
      lab: true,
    }));
    const up: LabDoc[] = [...(files.data ?? [])]
      .sort((a: AttachmentItem, b: AttachmentItem) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
      .map(a => ({ key: `file:${a.attachmentId}`, name: a.fileName, type: a.reportType, when: fmtWhen(a.uploadedAt), by: a.uploadedBy, url: a.storageUrl, lab: false }));
    return [...lab, ...up];
  }, [ready.data, files.data]);

  // "1 new" needs the reviewed flag. Mock only until the server has it (backend-needs.md section 5).
  const newCount = USE_DOCBOARD_MOCK ? docs.filter(d => d.lab && !reviewed.includes(d.key)).length : 0;
  const review = (key: string) => setReviewed(markReviewed(key));
  return { docs, reviewed, newCount, review, loading: ready.isLoading || files.isLoading };
};

