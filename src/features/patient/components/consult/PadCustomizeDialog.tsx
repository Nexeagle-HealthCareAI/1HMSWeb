import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Lock, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import {
  buildRows, isKept, optionsFor, rowState,
  type NameError, type PadLock, type PadRow, type PadState,
} from './padLayoutModel';
import { PadPrintPreview } from './PadPrintPreview';
import type { PadUndo } from './usePadLayout';

interface PadCustomizeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fields: PrescriptionFieldConfigItem[];
  locks: Record<string, PadLock>;
  onChange: (row: PadRow, state: PadState) => void;
  /** Stored keys with content in this consult (D75 content wins). */
  contentKeys?: Set<string>;
  undo?: PadUndo | null;
  onReset?: () => void;
  onUndo?: () => void;
  onAddCustom?: (name: string) => NameError | null;
  onRenameCustom?: (key: string, name: string) => NameError | null;
  onDeleteCustom?: (key: string) => void;
}

const EMPTY: Set<string> = new Set();

// Rename box: saved on blur or Enter; a refused name goes back to the old one.
const RenameInput: React.FC<{ row: PadRow; onRename?: (key: string, name: string) => NameError | null; onError: (e: NameError) => void }> = ({ row, onRename, onError }) => {
  const [val, setVal] = useState(row.name);
  React.useEffect(() => setVal(row.name), [row.name]);
  const commit = () => {
    if (val.trim() === row.name) return;
    const err = onRename?.(row.rowKey, val);
    if (err) { onError(err); setVal(row.name); }
  };
  return (
    <Input
      value={val}
      aria-label="Field name"
      className="h-8"
      onChange={e => setVal(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
    />
  );
};

const LABEL_KEY: Record<PadState, [string, string]> = {
  print: ['consultPad.customizeOnPrint', 'On print'],
  pad: ['consultPad.customizePadOnly', 'Pad only'],
  hidden: ['consultPad.customizeHidden', 'Hidden'],
};

// Customize pad pop-up (D74, D75). Field list with one three-way control per row.
// S5b: live print preview, content wins, custom add / rename / delete, undo after Reset or delete.
export const PadCustomizeDialog: React.FC<PadCustomizeDialogProps> = ({
  open, onOpenChange, fields, locks, onChange,
  contentKeys = EMPTY, undo, onReset, onUndo, onAddCustom, onRenameCustom, onDeleteCustom,
}) => {
  const { t } = useTranslation();
  const rows = buildRows(fields);
  const [newName, setNewName] = useState('');
  const [nameError, setNameError] = useState<NameError | null>(null);
  const showError = (e: NameError) => setNameError(e);
  const add = () => {
    const err = onAddCustom?.(newName) ?? null;
    setNameError(err);
    if (!err) setNewName('');
  };
  const undoText = undo?.kind === 'delete'
    ? `${t('consultPad.undoDeleted', 'Field deleted:')} "${undo.name}"`
    : t('consultPad.undoReset', 'Pad reset to the standard layout.');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto" data-testid="pad-customize-dialog">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-6">
            <DialogTitle>{t('consultPad.customizeTitle', 'Customize pad')}</DialogTitle>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              <Check className="h-3 w-3" />
              {t('consultPad.customizeSaved', 'Saved automatically')}
            </span>
            <span className="flex-1" />
            {onReset && (
              <Button type="button" variant="outline" size="sm" onClick={onReset} data-testid="pad-reset">
                {t('consultPad.customizeReset', 'Reset to standard')}
              </Button>
            )}
          </div>
          <DialogDescription>
            {t('consultPad.customizeIntro', 'Choose what each section does. Your choice applies to future prescriptions. Prescriptions already completed print as they were written.')}
          </DialogDescription>
        </DialogHeader>

        {undo && (
          <div className="flex items-center gap-3 rounded-md bg-muted px-3 py-2 text-sm" data-testid="pad-undo-bar">
            <span>{undoText}</span>
            <span className="flex-1" />
            <Button type="button" size="sm" variant="outline" onClick={onUndo} data-testid="pad-undo">
              {t('consultPad.customizeUndo', 'Undo')}
            </Button>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
        <div className="max-h-[40vh] overflow-y-auto divide-y">
          {rows.map(row => {
            const lock = locks[row.rowKey];
            const state = lock ? lock.state : rowState(row, fields);
            const kept = isKept(row, fields, contentKeys, locks);
            return (
              <div key={row.rowKey} className="flex items-center gap-3 py-2.5" data-testid={`pad-row-${row.rowKey}`}>
                <div className="min-w-0 flex-1">
                  {row.custom
                    ? <RenameInput row={row} onRename={onRenameCustom} onError={showError} />
                    : <div className="text-sm font-semibold">{row.name}</div>}
                  {kept && (
                    <div className="text-xs text-muted-foreground" data-testid={`pad-kept-${row.rowKey}`}>
                      {t('consultPad.keptNote', 'Has content in this consult, so it stays for this patient')}
                    </div>
                  )}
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
                {row.custom && onDeleteCustom && (
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={t('consultPad.customizeDelete', 'Delete field')} onClick={() => onDeleteCustom(row.rowKey)} data-testid={`pad-delete-${row.rowKey}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
        {onAddCustom && (
          <div className="mt-3">
            <div className="flex gap-2">
              <Input
                value={newName}
                onChange={e => { setNewName(e.target.value); setNameError(null); }}
                onKeyDown={e => { if (e.key === 'Enter') add(); }}
                placeholder={t('consultPad.customizeNewPlaceholder', 'New field name, for example Dietary advice')}
                aria-label={t('consultPad.customizeNewLabel', 'New custom field name')}
                className="h-9"
              />
              <Button type="button" variant="outline" onClick={add} data-testid="pad-add-custom">
                <Plus className="mr-1 h-4 w-4" />
                {t('consultPad.customizeAdd', 'Add custom field')}
              </Button>
            </div>
          </div>
        )}
        {nameError && (
          <p className="mt-1 text-xs text-destructive" role="alert" data-testid="pad-name-error">
            {nameError === 'empty'
              ? t('consultPad.nameEmpty', 'Type a name for the new field')
              : t('consultPad.nameUsed', 'That name is already used by a standard field')}
          </p>
        )}
        </div>
        <PadPrintPreview fields={fields} locks={locks} content={contentKeys} />
        </div>

        <p className="text-xs text-muted-foreground">
          {t('consultPad.customizeFooter', 'Standard names stay fixed so every doctor and every printout means the same thing. You can rename fields you add yourself. Letterhead, margins and fonts are set by your admin.')}
        </p>
        <div className="flex justify-end">
          <Button onClick={() => onOpenChange(false)}>{t('consultPad.customizeDone', 'Done')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
