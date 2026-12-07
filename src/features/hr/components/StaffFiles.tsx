// Staff photo (in the drawer header) and the Documents tab of the staff drawer.
import React, { useState } from 'react';
import { Camera, Download, FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAddEmployeeDocument, useRemoveEmployeeDocument, useRemoveEmployeePhoto, useUploadEmployeePhoto } from '../hrApi';
import type { HrDocumentType, HrEmployee } from '../types';

export const DOCUMENT_TYPE_LABELS: Record<HrDocumentType, string> = {
  AADHAAR: 'Aadhaar card',
  PAN_CARD: 'PAN card',
  APPOINTMENT_LETTER: 'Appointment letter',
  DEGREE: 'Degree / certificate',
  REGISTRATION: 'Council registration',
  EXPERIENCE: 'Experience letter',
  ID_PROOF: 'Other ID proof',
  OTHER: 'Other',
};

const PHOTO_TYPES = /^image\/(jpeg|png|webp)$/;
const DOCUMENT_TYPES = /^(application\/pdf|image\/(jpeg|png|webp))$/;

const sizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const failure = (e: unknown) => toast.error(e instanceof Error ? e.message : 'Could not save');

/** The square photo in the drawer header, with change and remove for people who manage staff records. */
export const StaffPhoto: React.FC<{ employee: HrEmployee; hospitalId: string; initials: string; canManage: boolean }> = ({
  employee, hospitalId, initials, canManage,
}) => {
  const upload = useUploadEmployeePhoto(employee.id, hospitalId);
  const remove = useRemoveEmployeePhoto(employee.id, hospitalId);
  const busy = upload.isPending || remove.isPending;

  const pick = async (file?: File) => {
    if (!file) return;
    if (!PHOTO_TYPES.test(file.type)) { toast.error('Choose a JPEG, PNG or WebP picture.'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('The photo is larger than 5 MB.'); return; }
    try { await upload.mutateAsync(file); toast.success('Photo saved'); } catch (e) { failure(e); }
  };

  return (
    <div className="relative shrink-0">
      <div className="w-16 h-16 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300 font-semibold text-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {employee.photoUrl
          ? <img src={employee.photoUrl} alt={`${employee.firstName} ${employee.lastName}`} className="h-full w-full object-cover" />
          : initials}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-xl">
            <Loader2 className="h-5 w-5 animate-spin text-white" aria-label="Saving photo" />
          </div>
        )}
      </div>
      {canManage && (
        <div className="mt-1.5 flex items-center gap-1">
          <label className="inline-flex h-8 items-center gap-1 rounded-md border border-gray-300 dark:border-gray-700 px-2 text-xs font-medium text-gray-700 dark:text-gray-300 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800">
            <Camera className="h-3 w-3" aria-hidden="true" />
            {employee.photoUrl ? 'Change' : 'Photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy}
              onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {employee.photoUrl && (
            <button type="button" aria-label="Remove photo" disabled={busy}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
              onClick={async () => { try { await remove.mutateAsync(); toast.success('Photo removed'); } catch (e) { failure(e); } }}>
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/** List of documents on the staff record, with upload and remove. */
export const StaffDocuments: React.FC<{ employee: HrEmployee; hospitalId: string }> = ({ employee, hospitalId }) => {
  const add = useAddEmployeeDocument(employee.id, hospitalId);
  const remove = useRemoveEmployeeDocument(employee.id, hospitalId);
  const [type, setType] = useState<HrDocumentType>('AADHAAR');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const documents = employee.documents ?? [];

  const choose = (f?: File) => {
    if (!f) return;
    if (!DOCUMENT_TYPES.test(f.type)) { toast.error('Upload a PDF, JPEG, PNG or WebP file.'); return; }
    if (f.size > 10 * 1024 * 1024) { toast.error('The file is larger than 10 MB.'); return; }
    setFile(f);
  };

  const save = async () => {
    if (!file) { toast.error('Choose a file first.'); return; }
    try {
      await add.mutateAsync({ file, documentType: type, title: title.trim() || undefined });
      toast.success('Document saved');
      setFile(null);
      setTitle('');
    } catch (e) { failure(e); }
  };

  const drop = async (id: string) => {
    setRemoving(id);
    try { await remove.mutateAsync(id); toast.success('Document removed'); } catch (e) { failure(e); }
    setRemoving(null);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-3 space-y-3">
        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">Add a document</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Kind</Label>
            <Select value={type} onValueChange={v => setType(v as HrDocumentType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(DOCUMENT_TYPE_LABELS) as HrDocumentType[]).map(t => (
                  <SelectItem key={t} value={t}>{DOCUMENT_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs" htmlFor="doc-title">Note (optional)</Label>
            <Input id="doc-title" value={title} maxLength={200} placeholder="e.g. B.Sc Nursing 2015" onChange={e => setTitle(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-700 px-3 text-sm font-medium cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800">
            <Upload className="h-4 w-4" aria-hidden="true" />
            {file ? 'Choose another' : 'Choose file'}
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only"
              onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <span className="text-xs text-gray-500 truncate max-w-[180px]">{file ? `${file.name} · ${sizeLabel(file.size)}` : 'PDF or picture, up to 10 MB'}</span>
          <Button size="sm" className="ml-auto h-10" disabled={!file || add.isPending} onClick={save}>
            {add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
          </Button>
        </div>
      </div>

      {documents.length === 0 ? (
        <div className="text-center py-8 text-gray-400">
          <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" aria-hidden="true" />
          <p className="text-sm">No documents yet</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {documents.map(d => (
            <li key={d.id} className="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-700 p-3">
              <FileText className="h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{DOCUMENT_TYPE_LABELS[d.documentType] ?? d.documentType}</p>
                <p className="text-xs text-gray-500 truncate">
                  {d.title ? `${d.title} · ` : ''}{d.fileName} · {sizeLabel(d.sizeBytes)}
                </p>
              </div>
              {d.url && (
                <a href={d.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${d.fileName}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                  <Download className="h-4 w-4" />
                </a>
              )}
              <button type="button" aria-label={`Remove ${d.fileName}`} disabled={removing === d.id}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                onClick={() => drop(d.id)}>
                {removing === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
