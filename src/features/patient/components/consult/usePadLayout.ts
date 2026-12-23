import { useCallback, useMemo, useState } from 'react';
import { usePrescriptionFieldLayout } from '@/features/prescription/hooks/usePrescriptionFieldLayout';
import { mergeFieldsWithDefaults, type PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import { USE_DOCBOARD_MOCK } from '@/features/doctor/config/docboardMock';
import { loadMockLayout, saveMockLayout, MOCK_PAD_LOCKS } from './padLayoutMock';
import {
  addCustomField, applyState, checkName, deleteCustomField, renameCustomField, resetLayout,
  type NameError, type PadLock, type PadRow, type PadState,
} from './padLayoutModel';

export interface PadUndo {
  /** Which action can be undone. The dialog turns it into a message. */
  kind: 'reset' | 'delete';
  /** Name of the deleted field (delete only). */
  name?: string;
  fields: PrescriptionFieldConfigItem[];
}

/**
 * Pad layout for the consult pad and Customize pad.
 * Mock on: browser-only (localStorage). Mock off: existing field-layout API (label, order, show / print flags).
 * One undo slot (Reset or delete); any other change clears it.
 */
export function usePadLayout() {
  const real = usePrescriptionFieldLayout();
  const [mock, setMock] = useState<PrescriptionFieldConfigItem[] | undefined>(() =>
    USE_DOCBOARD_MOCK ? loadMockLayout() : undefined,
  );
  const [undoSlot, setUndoSlot] = useState<PadUndo | null>(null);

  const fields = useMemo(
    () => (USE_DOCBOARD_MOCK ? mergeFieldsWithDefaults(mock) : real.fields),
    [mock, real.fields],
  );
  const hasSavedLayout = USE_DOCBOARD_MOCK ? !!mock : real.hasSavedLayout;
  const locks: Record<string, PadLock> = USE_DOCBOARD_MOCK ? MOCK_PAD_LOCKS : {};

  const persist = useCallback(
    (next: PrescriptionFieldConfigItem[]) => {
      if (USE_DOCBOARD_MOCK) {
        setMock(next);
        saveMockLayout(next);
      } else {
        void real.saveLayout(next);
      }
    },
    [real],
  );

  const setRowState = useCallback(
    (row: PadRow, state: PadState) => {
      const next = applyState(fields, row, state);
      if (next === fields) return;
      setUndoSlot(null);
      persist(next);
    },
    [fields, persist],
  );

  const reset = useCallback(() => {
    setUndoSlot({ kind: 'reset', fields });
    persist(resetLayout(fields));
  }, [fields, persist]);

  const addCustom = useCallback(
    (name: string): NameError | null => {
      const err = checkName(fields, name);
      if (err) return err;
      setUndoSlot(null);
      persist(addCustomField(fields, name));
      return null;
    },
    [fields, persist],
  );

  const renameCustom = useCallback(
    (key: string, name: string): NameError | null => {
      const err = checkName(fields, name, key);
      if (err) return err;
      setUndoSlot(null);
      persist(renameCustomField(fields, key, name));
      return null;
    },
    [fields, persist],
  );

  const deleteCustom = useCallback(
    (key: string) => {
      const target = fields.find(f => f.key === key);
      if (!target) return;
      setUndoSlot({ kind: 'delete', name: target.label, fields });
      persist(deleteCustomField(fields, key));
    },
    [fields, persist],
  );

  const undo = useCallback(() => {
    if (!undoSlot) return;
    persist(undoSlot.fields);
    setUndoSlot(null);
  }, [undoSlot, persist]);

  return {
    fields, hasSavedLayout, locks, setRowState,
    reset, addCustom, renameCustom, deleteCustom, undo, undoSlot,
    isSaving: USE_DOCBOARD_MOCK ? false : real.isSaving,
  };
}
