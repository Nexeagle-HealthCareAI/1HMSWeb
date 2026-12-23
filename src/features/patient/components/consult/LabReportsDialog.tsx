import React from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useSubscriptionReadOnly } from '@/features/subscription/hooks/useSubscriptionReadOnly';
import { USE_DOCBOARD_MOCK } from '@/features/doctor/config/docboardMock';
import { labApi } from '../../services/labApi';
import { useLabReports, type LabReportsContext } from './useLabReports';

type Reports = ReturnType<typeof useLabReports>;

const REPORT_TYPES = ['X-ray report', 'Lab test report', 'ECG report', 'Ultrasound report', 'MRI / CT report', 'Other'];
const MAX_MB = 10;


interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ctx: LabReportsContext;
  reports: Reports;
  /** Writes one line under Investigations on this prescription. */
  onAddInvestigation: (name: string) => void;
  selectedInvestigations: string[];
}

// One centered window: list left, inline preview right, upload inline (D90, D91).
export const LabReportsDialog: React.FC<Props> = ({ open, onOpenChange, ctx, reports, onAddInvestigation, selectedInvestigations }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { isReadOnly, blockAction } = useSubscriptionReadOnly();
  const { docs, reviewed, review } = reports;

  const [sel, setSel] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [upType, setUpType] = React.useState(REPORT_TYPES[0]);
  const [upFile, setUpFile] = React.useState<File | null>(null);
  const [upErr, setUpErr] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [view, setView] = React.useState<{ url: string; image: boolean } | null>(null);
  const [viewErr, setViewErr] = React.useState('');
  const [viewLoading, setViewLoading] = React.useState(false);

  // Default selection: the lab's ready report, else the newest file.
  const current = docs.find(d => d.key === sel) ?? docs[0];
  React.useEffect(() => { if (open) setSel(null); }, [open]);

  React.useEffect(() => {
    let alive = true;
    setView(null); setViewErr('');
    if (!open || !current?.url) return;
    setViewLoading(true);
    labApi.viewAttachment(current.url)
      .then(url => { if (alive) setView({ url, image: /\.(png|jpe?g|gif|webp)(\?|$)/i.test(current.name) || /\.(png|jpe?g|gif|webp)(\?|$)/i.test(current.url) }); })
      .catch(() => { if (alive) setViewErr('fail'); })
      .finally(() => { if (alive) setViewLoading(false); });
    return () => { alive = false; };
  }, [open, current?.key, current?.url, current?.name]);

  const save = async () => {
    if (!upFile) { setUpErr(t('consultPad.labPickFile', 'Choose a PDF, JPG or PNG file.')); return; }
    if (!/\.(pdf|jpe?g|png)$/i.test(upFile.name)) { setUpErr(t('consultPad.labBadType', 'Only PDF, JPG or PNG files can be uploaded.')); return; }
    if (upFile.size > MAX_MB * 1024 * 1024) { setUpErr(t('consultPad.labTooBig', 'File is larger than {{mb}} MB.', { mb: MAX_MB })); return; }
    if (!ctx.appointmentId || !ctx.patientId) { setUpErr(t('consultPad.labNoVisit', 'Open this from a visit to upload.')); return; }
    if (isReadOnly) { blockAction('Uploading documents'); return; }
    setBusy(true);
    try {
      const res = await labApi.uploadAttachment({
        fileName: upFile.name, reportType: upType, hospitalId: ctx.hospitalId, doctorId: ctx.doctorId,
        patientId: ctx.patientId, appointmentId: ctx.appointmentId, notes: 'NA',
      }, upFile);
      if (res && (res.success || res.message === 'Success')) {
        toast({ title: t('consultPad.labSaved', 'Document saved'), description: t('consultPad.labSavedDesc', 'The file is in the list.') });
        await qc.invalidateQueries({ queryKey: ['docboard', 'labFiles', ctx.appointmentId, ctx.patientId] });
        setUploading(false); setUpFile(null); setUpErr(''); setUpType(REPORT_TYPES[0]);
        setSel(null);
      } else {
        setUpErr(t('consultPad.labUploadFail', 'Upload failed. Please try again.'));
      }
    } catch {
      setUpErr(t('consultPad.labUploadError', 'An error occurred while uploading.'));
    } finally {
      setBusy(false);
    }
  };

  const invLine = current ? `Report reviewed: ${current.name}` : '';
  const added = !!current && selectedInvestigations.includes(invLine);
  const isReviewed = !!current && reviewed.includes(current.key);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[80vh] flex flex-col gap-3" data-testid="lab-reports-dialog">
        <DialogHeader>
          <DialogTitle>{t('consultPad.labReports', 'Lab reports')}</DialogTitle>
          <DialogDescription>{[ctx.patientName, ctx.patientId].filter(Boolean).join(' · ')}</DialogDescription>
        </DialogHeader>
        <div className="grid flex-1 min-h-0 gap-3 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div className="flex flex-col gap-2 min-h-0 overflow-y-auto">
            <Button variant="outline" size="sm" className="self-start gap-1" onClick={() => setUploading(u => !u)} data-testid="lab-upload-toggle">
              <Plus className="w-4 h-4" />{t('consultPad.labUpload', 'Upload report')}
            </Button>
            {uploading && (
              <div className="rounded-md border p-3 space-y-2" data-testid="lab-upload-form">
                <label className="block text-sm font-medium">{t('consultPad.labDocType', 'Document type')}
                  <select className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm" value={upType} onChange={e => setUpType(e.target.value)}>
                    {REPORT_TYPES.map(r => <option key={r}>{r}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">{t('consultPad.labFile', 'File')}
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png" data-testid="lab-file-input" className="mt-1 block w-full text-sm"
                    onChange={e => { setUpFile(e.target.files?.[0] ?? null); setUpErr(''); }} />
                </label>
                <p className="text-xs text-muted-foreground">{t('consultPad.labFileHint', 'PDF, JPG or PNG, up to {{mb}} MB.', { mb: MAX_MB })}</p>
                <p className="text-xs text-destructive" aria-live="polite" data-testid="lab-upload-error">{upErr}</p>
                <div className="flex gap-2 justify-end">
                  <Button size="sm" variant="outline" onClick={() => { setUploading(false); setUpErr(''); setUpFile(null); }}>{t('consultPad.cancel', 'Cancel')}</Button>
                  <Button size="sm" disabled={busy} onClick={save} data-testid="lab-upload-save">{t('consultPad.labSave', 'Save document')}</Button>
                </div>
              </div>
            )}
            {docs.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="lab-empty">{t('consultPad.labEmpty', 'No reports yet.')}</p>
            ) : docs.map(d => {
              const on = !uploading && current?.key === d.key;
              return (
                <button key={d.key} type="button" aria-pressed={on} data-testid="lab-row"
                  onClick={() => { setSel(d.key); setUploading(false); }}
                  className={`rounded-md border px-3 py-2 text-left text-sm hover:bg-accent ${on ? 'border-primary border-2' : ''}`}>
                  <div className="font-medium break-words">{d.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {[d.type, d.when, d.lab ? (isReviewedKey(reviewed, d.key) ? t('consultPad.labReviewed', 'Reviewed') : t('consultPad.labReady', 'Ready')) : ''].filter(Boolean).join(' · ')}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 min-h-0">
            {!current || uploading ? (
              <div className="flex-1 flex items-center justify-center rounded-md border text-sm text-muted-foreground p-4 text-center">
                {uploading ? t('consultPad.labChoose', 'Choose a file and press Save document. It then appears in the list.') : t('consultPad.labPick', 'Pick a report on the left to preview it.')}
              </div>
            ) : (
              <>
                <div>
                  <div className="font-semibold break-words">{current.name}</div>
                  <div className="text-xs text-muted-foreground">{[current.type, current.when, current.by].filter(Boolean).join(' · ')}</div>
                </div>
                <div className="flex-1 min-h-0 rounded-md border overflow-hidden bg-white flex items-center justify-center" data-testid="lab-preview">
                  {viewLoading ? <span className="text-sm text-muted-foreground">{t('consultPad.labLoading', 'Loading preview…')}</span>
                    : view ? (view.image
                      ? <img src={view.url} alt={current.name} className="max-w-full max-h-full object-contain" />
                      : <iframe title={current.name} src={view.url} className="w-full h-full" />)
                    : (
                      <div className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
                        <FileText className="h-6 w-6 opacity-50" />
                        <span>{viewErr ? t('consultPad.labPreviewFail', 'Could not load this file.') : t('consultPad.labNoPreview', 'Preview not available')}</span>
                      </div>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" className="gap-1" disabled={!view} onClick={() => view && window.open(view.url, '_blank', 'noopener')} data-testid="lab-open-full">
                    <ExternalLink className="w-4 h-4" />{t('consultPad.labOpenFull', 'Open full size')}
                  </Button>
                  <span className="flex-1" />
                  <Button variant="outline" size="sm" disabled={added} onClick={() => { onAddInvestigation(invLine); toast({ title: t('consultPad.labAdded', 'Added to Investigations on this Rx') }); }} data-testid="lab-add-inv">
                    {added ? t('consultPad.labAddedBtn', 'Added to Investigations') : t('consultPad.labAddInv', 'Add to Investigations on this Rx')}
                  </Button>
                  {current.lab && USE_DOCBOARD_MOCK && (isReviewed
                    ? <span className="text-xs text-muted-foreground">{t('consultPad.labReviewed', 'Reviewed')}</span>
                    : <Button size="sm" onClick={() => review(current.key)} data-testid="lab-mark-reviewed">{t('consultPad.labMark', 'Mark as reviewed')}</Button>)}
                </div>
                <p className="text-xs text-muted-foreground">{t('consultPad.labAddHint', 'Add to Investigations writes "Report reviewed: {{name}}" under Investigations on this prescription, and it prints there.', { name: current.name })}</p>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const isReviewedKey = (reviewed: string[], key: string) => reviewed.includes(key);

export default LabReportsDialog;
