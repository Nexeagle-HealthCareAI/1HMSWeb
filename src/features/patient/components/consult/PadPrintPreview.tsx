import React from 'react';
import { useTranslation } from 'react-i18next';
import type { PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import { buildRows, rowPrints, type PadLock, type PadRow } from './padLayoutModel';

interface PadPrintPreviewProps {
  fields: PrescriptionFieldConfigItem[];
  locks: Record<string, PadLock>;
  /** Stored keys with content in this consult (content wins). */
  content: Set<string>;
}

/** Sample text per row. Wording is fixed sample data, never a patient's. */
const SAMPLE: Record<string, string[]> = {
  chiefComplaint: ['Fever with body ache for 2 days'],
  comorbidityHistory: ['Hypertension. No known drug allergy.'],
  diagnosis: ['Viral fever'],
  medications: ['Paracetamol 500 mg, 1-1-1, 3 days', 'Cetirizine 10 mg, 0-0-1, 3 days'],
  nonPharmacologicalAdvice: ['Plenty of fluids', 'Rest'],
  followUp: ['Review in 1 week'],
  examination: ['Throat congested. Chest clear.'],
  investigations: ['CBC', 'Blood sugar (F/PP)'],
  certificates: ['Rest advised for 2 days.'],
  immunizations: ['Influenza, dose 1'],
};

// Rows in the layout's own order (the first stored key of each row decides its place).
function orderedRows(fields: PrescriptionFieldConfigItem[]): PadRow[] {
  const order = (r: PadRow) => fields.find(f => f.key === r.keys[0])?.order ?? 999;
  return buildRows(fields).sort((a, b) => order(a) - order(b));
}

export const PadPrintPreview: React.FC<PadPrintPreviewProps> = ({ fields, locks, content }) => {
  const { t } = useTranslation();
  const rows = orderedRows(fields).filter(r => rowPrints(r, fields, locks, content));
  return (
    <div>
      <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        {t('consultPad.previewTitle', 'Print preview (sample data)')}
      </div>
      <div className="rounded-md border bg-white p-4 text-black" data-testid="pad-print-preview">
        <div className="border-b pb-2 text-xs">
          <span className="font-semibold">{t('consultPad.previewPatient', 'Sample patient')}</span>
          <span className="text-muted-foreground">{' · 34 F'}</span>
        </div>
        {rows.map(r => {
          const sample = r.custom ? [t('consultPad.previewSampleText', 'Sample text')] : (SAMPLE[r.rowKey] ?? []);
          return (
            <div key={r.rowKey} className="py-1.5" data-testid={`preview-${r.rowKey}`}>
              <div className="text-[11px] font-bold uppercase tracking-wide">{r.name}</div>
              {sample.map(line => <div key={line} className="text-xs">{line}</div>)}
            </div>
          );
        })}
      </div>
    </div>
  );
};
