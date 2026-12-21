import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import {
  buildRows, optionsFor, rowState,
  type PadLock, type PadRow, type PadState,
} from './padLayoutModel';

interface PadCustomizeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fields: PrescriptionFieldConfigItem[];
  locks: Record<string, PadLock>;
  onChange: (row: PadRow, state: PadState) => void;
}

const LABEL_KEY: Record<PadState, [string, string]> = {
  print: ['consultPad.customizeOnPrint', 'On print'],
  pad: ['consultPad.customizePadOnly', 'Pad only'],
  hidden: ['consultPad.customizeHidden', 'Hidden'],
};

// Customize pad pop-up (D74, D75). Field list with one three-way control per row.
// Live preview, "content wins", custom rename/delete and undo come in S5b.
export const PadCustomizeDialog: React.FC<PadCustomizeDialogProps> = ({ open, onOpenChange, fields, locks, onChange }) => {
  const { t } = useTranslation();
  const rows = buildRows(fields);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" data-testid="pad-customize-dialog">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-6">
            <DialogTitle>{t('consultPad.customizeTitle', 'Customize pad')}</DialogTitle>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              <Check className="h-3 w-3" />
              {t('consultPad.customizeSaved', 'Saved automatically')}
            </span>
          </div>
          <DialogDescription>
            {t('consultPad.customizeIntro', 'Choose what each section does. Your choice applies to future prescriptions. Prescriptions already completed print as they were written.')}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[42vh] overflow-y-auto divide-y">
          {rows.map(row => {
            const lock = locks[row.rowKey];
            const state = lock ? lock.state : rowState(row, fields);
            return (
              <div key={row.rowKey} className="flex items-center gap-3 py-2.5" data-testid={`pad-row-${row.rowKey}`}>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{row.name}</div>
                  {lock && <div className="text-xs text-muted-foreground">{lock.reason}</div>}
                  {row.custom && <div className="text-[10px] font-semibold uppercase tracking-wide text-primary">{t('consultPad.customizeCustom', 'Custom')}</div>}
                </div>
                {lock ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs" title={lock.reason} data-testid={`pad-lock-${row.rowKey}`}>
                    <Lock className="h-3 w-3" />
                    {lock.state === 'print'
                      ? t('consultPad.customizeLockedPrint', 'In pad and on print')
                      : t('consultPad.customizeLockedPad', 'In pad only')}
                  </span>
                ) : (
                  <div role="group" aria-label={row.name} className="inline-flex rounded-md border p-0.5">
                    {(row.custom ? (['print', 'pad', 'hidden'] as PadState[]) : optionsFor(row)).map(opt => (
                      <Button
                        key={opt}
                        type="button"
                        size="sm"
                        variant={state === opt ? 'default' : 'ghost'}
                        className="h-7 px-2.5 text-xs"
                        aria-pressed={state === opt}
                        onClick={() => onChange(row, opt)}
                      >
                        {opt === 'pad' && row.noPrint
                          ? t('consultPad.customizePadNever', 'In pad (never printed)')
                          : t(LABEL_KEY[opt][0], LABEL_KEY[opt][1])}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          {t('consultPad.customizeFooter', 'Standard names stay fixed so every doctor and every printout means the same thing. Letterhead, margins and fonts are set by your admin.')}
        </p>
        <div className="flex justify-end">
          <Button onClick={() => onOpenChange(false)}>{t('consultPad.customizeDone', 'Done')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
