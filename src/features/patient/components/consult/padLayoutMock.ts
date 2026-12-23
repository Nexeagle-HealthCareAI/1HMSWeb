import type { PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import type { PadLock } from './padLayoutModel';

// Browser-only mock for Customize pad (Doc Board S5a, D74).
// Real locks (admin Required / Default) and layout-per-prescription do not exist yet:
// see docs/docboard/backend-needs.md section 4. Used only when USE_DOCBOARD_MOCK is on.
// Nothing is sent to the server.

export const PAD_LAYOUT_STORAGE_KEY = 'docboard.padLayout.v1';

/** Mock locks keyed by row. The real source is the admin's Required / Default rule. */
export const MOCK_PAD_LOCKS: Record<string, PadLock> = {
  medications: { state: 'print', reason: 'Always on every prescription' },
  diagnosis: { state: 'print', reason: 'Set by your hospital for all doctors' },
  followUp: { state: 'pad', reason: 'Set by your admin for you' },
};

export function loadMockLayout(): PrescriptionFieldConfigItem[] | undefined {
  try {
    const raw = localStorage.getItem(PAD_LAYOUT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PrescriptionFieldConfigItem[]) : undefined;
  } catch {
    return undefined;
  }
}

export function saveMockLayout(fields: PrescriptionFieldConfigItem[]): void {
  try {
    localStorage.setItem(PAD_LAYOUT_STORAGE_KEY, JSON.stringify(fields));
  } catch {
    /* storage full or blocked: the choice stays for this session only */
  }
}
