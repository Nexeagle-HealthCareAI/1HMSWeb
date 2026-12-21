import { useCallback, useMemo, useState } from 'react';
import { usePrescriptionFieldLayout } from '@/features/prescription/hooks/usePrescriptionFieldLayout';
import { mergeFieldsWithDefaults, type PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import { USE_DOCBOARD_MOCK } from '@/features/doctor/config/docboardMock';
import { loadMockLayout, saveMockLayout, MOCK_PAD_LOCKS } from './padLayoutMock';
import { applyState, type PadLock, type PadRow, type PadState } from './padLayoutModel';

/**
 * Pad layout for the consult pad and Customize pad.
 * Mock on: browser-only (localStorage). Mock off: existing field-layout API (show / print flags).
 */
export function usePadLayout() {
  const real = usePrescriptionFieldLayout();
  const [mock, setMock] = useState<PrescriptionFieldConfigItem[] | undefined>(() =>
    USE_DOCBOARD_MOCK ? loadMockLayout() : undefined,
  );

  const fields = useMemo(
    () => (USE_DOCBOARD_MOCK ? mergeFieldsWithDefaults(mock) : real.fields),
    [mock, real.fields],
  );
  const hasSavedLayout = USE_DOCBOARD_MOCK ? !!mock : real.hasSavedLayout;
  const locks: Record<string, PadLock> = USE_DOCBOARD_MOCK ? MOCK_PAD_LOCKS : {};

  const setRowState = useCallback(
    (row: PadRow, state: PadState) => {
      const next = applyState(fields, row, state);
      if (next === fields) return;
      if (USE_DOCBOARD_MOCK) {
        setMock(next);
        saveMockLayout(next);
      } else {
        void real.saveLayout(next);
      }
    },
    [fields, real],
  );

  return { fields, hasSavedLayout, locks, setRowState, isSaving: USE_DOCBOARD_MOCK ? false : real.isSaving };
}
