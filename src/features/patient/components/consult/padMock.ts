import type { VoiceRxFields } from '../../services/voiceRxApi';

// Browser-only mock for the pad tools row (Doc Board S4, D14, D35, D47).
// Real data does not exist yet: see docs/docboard/backend-needs.md section 3.
// Used only when USE_DOCBOARD_MOCK is on. Nothing is sent to the server.

export type PadTemplateGroup = 'mine' | 'hospital' | 'starter';

export interface PadTemplate {
  id: string;
  group: PadTemplateGroup;
  name: string;
  fields: VoiceRxFields;
}

export const MOCK_LAST_RX: VoiceRxFields = {
  chiefComplaint: 'Fever and sore throat for 3 days',
  diagnosis: 'Viral fever',
  investigations: ['CBC'],
  medications: [
    { name: 'Paracetamol 500 mg', dose: '500 mg', frequency: '1-1-1', duration: '3 days' },
    { name: 'Cetirizine 10 mg', dose: '10 mg', frequency: '0-0-1', duration: '3 days' },
  ],
  advice: [{ advice: 'Plenty of fluids and rest' }],
  followUp: { reason: 'Review after 1 week' },
};

export const MOCK_TEMPLATES: PadTemplate[] = [
  {
    id: 'mine-viral',
    group: 'mine',
    name: 'Viral fever',
    fields: {
      chiefComplaint: 'Fever',
      diagnosis: 'Viral fever',
      medications: [{ name: 'Paracetamol 500 mg', dose: '500 mg', frequency: '1-1-1', duration: '3 days' }],
      advice: [{ advice: 'Plenty of fluids and rest' }],
    },
  },
  {
    id: 'hospital-htn',
    group: 'hospital',
    name: 'Hypertension follow-up',
    fields: {
      chiefComplaint: 'Routine BP check',
      diagnosis: 'Hypertension',
      investigations: ['Serum creatinine'],
      advice: [{ advice: 'Low salt diet' }],
      followUp: { reason: 'Review after 1 month' },
    },
  },
  {
    id: 'starter-uri',
    group: 'starter',
    name: 'Upper respiratory infection',
    fields: {
      chiefComplaint: 'Cough and cold',
      diagnosis: 'Upper respiratory tract infection',
      medications: [{ name: 'Cetirizine 10 mg', dose: '10 mg', frequency: '0-0-1', duration: '5 days' }],
      advice: [{ advice: 'Steam inhalation' }],
    },
  },
];

export const TEMPLATE_GROUP_ORDER: PadTemplateGroup[] = ['mine', 'hospital', 'starter'];
