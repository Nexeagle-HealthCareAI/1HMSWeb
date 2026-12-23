import type { VoiceRxFields } from '../../services/voiceRxApi';
import type { PadTemplate } from './padMock';

// "My templates" (D35, D47), browser-only until the templates API exists
// (docs/docboard/backend-needs.md 6.1). Used only when USE_DOCBOARD_MOCK is on. Nothing is sent to the server.
export const MY_TEMPLATES_KEY = 'docboard.myTemplates.v1';

export function loadMyTemplates(): PadTemplate[] {
  try {
    const raw = localStorage.getItem(MY_TEMPLATES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => x && x.id && x.name && x.fields) : [];
  } catch {
    return [];
  }
}

function persist(list: PadTemplate[]): PadTemplate[] {
  try { localStorage.setItem(MY_TEMPLATES_KEY, JSON.stringify(list)); } catch { /* storage full or blocked: keep working in memory */ }
  return list;
}

/** True when the pad has something worth saving (the five things a template keeps). */
export function hasTemplateContent(f: VoiceRxFields): boolean {
  return !!(
    (f.chiefComplaint || '').trim() ||
    (f.diagnosis || '').trim() ||
    (f.medications || []).some((m) => (m.name || '').trim()) ||
    (f.advice || []).some((a) => (a.advice || '').trim()) ||
    (f.followUp?.reason || '').trim()
  );
}

/** Keeps complaint, diagnosis, medicines, advice and follow-up only (D35). */
export function pickTemplateFields(f: VoiceRxFields): VoiceRxFields {
  const out: VoiceRxFields = {};
  if ((f.chiefComplaint || '').trim()) out.chiefComplaint = f.chiefComplaint!.trim();
  if ((f.diagnosis || '').trim()) out.diagnosis = f.diagnosis!.trim();
  const meds = (f.medications || []).filter((m) => (m.name || '').trim());
  if (meds.length) out.medications = meds.map((m) => ({ ...m }));
  const adv = (f.advice || []).filter((a) => (a.advice || '').trim());
  if (adv.length) out.advice = adv.map((a) => ({ ...a }));
  if ((f.followUp?.reason || '').trim()) out.followUp = { ...f.followUp };
  return out;
}

export function addMyTemplate(name: string, fields: VoiceRxFields): PadTemplate[] {
  const list = loadMyTemplates();
  const clean = name.trim() || 'My template';
  const t: PadTemplate = { id: `mine-${Date.now()}-${Math.floor(Math.random() * 1000)}`, group: 'mine', name: clean, fields: pickTemplateFields(fields) };
  return persist([...list, t]);
}

export function removeMyTemplate(id: string): PadTemplate[] {
  return persist(loadMyTemplates().filter((t) => t.id !== id));
}
