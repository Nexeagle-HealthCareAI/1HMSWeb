import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

// What the API sends back (409) when a correction to the patient needs more than a plain save.
export interface PatientChangeConflict {
  code: 'REASON_REQUIRED' | 'APPROVAL_REQUIRED' | 'APPROVAL_DETAILS_REQUIRED' | 'ABHA_LOCKED';
  message: string;
  patientId?: string;
  visitCount?: number;
  majorFields?: string[];
  oldName?: string; newName?: string;
  oldAge?: string; newAge?: string;
  oldSex?: string; newSex?: string;
}

// Reads a 409 patient-change answer out of an API error. Returns null for anything else.
export const patientChangeFromError = (err: unknown): PatientChangeConflict | null => {
  const res = (err as { response?: { status?: number; data?: Partial<PatientChangeConflict> } })?.response;
  if (res?.status !== 409 || !res.data?.code) return null;
  const known = ['REASON_REQUIRED', 'APPROVAL_REQUIRED', 'APPROVAL_DETAILS_REQUIRED', 'ABHA_LOCKED'];
  return known.includes(res.data.code) ? (res.data as PatientChangeConflict) : null;
};

interface Props {
  conflict: PatientChangeConflict | null;
  onCancel: () => void;
  onConfirm: (reason: string, identityDocumentSeen: boolean) => void;
}

const Row: React.FC<{ label: string; from?: string; to?: string; changed: boolean }> = ({ label, from, to, changed }) => (
  <div className="grid grid-cols-[5rem_1fr_1fr] gap-2 text-sm py-1 items-center">
    <span className="text-muted-foreground">{label}</span>
    <span>{from || '—'}</span>
    <span className={changed ? 'font-semibold text-amber-700 dark:text-amber-400' : ''}>{to || '—'}</span>
  </div>
);

/** One dialog for every answer the API can give to a risky patient correction: a reason, an admin's approval, or the ABHA lock. */
export const PatientChangeDialog: React.FC<Props> = ({ conflict, onCancel, onConfirm }) => {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [idSeen, setIdSeen] = useState(false);
  if (!conflict) return null;

  const needsReason = conflict.code === 'REASON_REQUIRED' || conflict.code === 'APPROVAL_DETAILS_REQUIRED';
  const needsId = conflict.code === 'APPROVAL_DETAILS_REQUIRED';
  const blocked = conflict.code === 'APPROVAL_REQUIRED' || conflict.code === 'ABHA_LOCKED';
  const fields = conflict.majorFields ?? [];
  const title = blocked
    ? (conflict.code === 'ABHA_LOCKED'
        ? t('patientChange.abhaLockedTitle', { defaultValue: 'These details come from the ABHA' })
        : t('patientChange.needsAdminTitle', { defaultValue: "A staff member's confirmation is needed" }))
    : needsId
      ? t('patientChange.approveTitle', { defaultValue: 'Please confirm this change' })
      : t('patientChange.reasonTitle', { defaultValue: 'Please tell us why this is being changed' });
  const canSave = reason.trim().length >= 5 && (!needsId || idSeen);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{conflict.message}</DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-muted/30 p-3">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>{t('patientChange.patient', { defaultValue: 'Patient' })} <span className="font-mono">{conflict.patientId}</span></span>
            <span>{t('patientChange.visits', { defaultValue: '{{count}} visit(s) on record', count: conflict.visitCount ?? 0 })}</span>
          </div>
          <div className="grid grid-cols-[5rem_1fr_1fr] gap-2 text-xs font-semibold text-muted-foreground border-b pb-1">
            <span />
            <span>{t('patientChange.now', { defaultValue: 'Now' })}</span>
            <span>{t('patientChange.change', { defaultValue: 'Changing to' })}</span>
          </div>
          <Row label={t('patientChange.name', { defaultValue: 'Name' })} from={conflict.oldName} to={conflict.newName} changed={fields.includes('name')} />
          <Row label={t('patientChange.age', { defaultValue: 'Age' })} from={conflict.oldAge} to={conflict.newAge} changed={fields.includes('age')} />
          <Row label={t('patientChange.gender', { defaultValue: 'Gender' })} from={conflict.oldSex} to={conflict.newSex} changed={fields.includes('gender')} />
        </div>

        {needsReason && (
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="patient-change-reason">
              {t('patientChange.reasonLabel', { defaultValue: 'Please give a reason (it is kept in the change log)' })}
            </label>
            <Textarea id="patient-change-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} />
          </div>
        )}
        {needsId && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={idSeen} onChange={(e) => setIdSeen(e.target.checked)} />
            <span>{t('patientChange.idSeen', { defaultValue: 'I have seen an identity document for this patient' })}</span>
          </label>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onCancel}>
            {blocked ? t('patientChange.close', { defaultValue: 'Close' }) : t('patientChange.cancel', { defaultValue: 'Cancel' })}
          </Button>
          {!blocked && (
            <Button disabled={!canSave} onClick={() => onConfirm(reason.trim(), idSeen)}>
              {needsId ? t('patientChange.approveAndSave', { defaultValue: 'Confirm and save' }) : t('patientChange.saveWithReason', { defaultValue: 'Save with this reason' })}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
