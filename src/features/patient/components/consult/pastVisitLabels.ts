import type { TFunction } from 'i18next';

/** Section names used by the past visit card and the read-only past prescription. */
export const pastVisitLabels = (t: TFunction): Record<string, string> => ({
  chiefComplaint: t('consultPad.pvComplaint', 'Complaint'),
  history: t('consultPad.pvHistory', 'History'),
  comorbidity: t('consultPad.pvComorbidity', 'Comorbidity'),
  examination: t('consultPad.pvExamination', 'Examination'),
  systemicExamination: t('consultPad.pvSystemic', 'Systemic exam'),
  diagnosis: t('consultPad.pvDiagnosis', 'Diagnosis'),
  investigations: t('consultPad.pvInvestigations', 'Investigations'),
  procedures: t('consultPad.pvProcedures', 'Procedures'),
  medications: t('consultPad.pvMedicines', 'Medicines'),
  nonPharmacologicalAdvice: t('consultPad.pvAdvice', 'Advice'),
  followUp: t('consultPad.pvFollowUp', 'Follow-up'),
  immunizations: t('consultPad.pvImmunization', 'Immunization'),
  privateNotes: t('consultPad.pvPrivateNote', 'Your private note'),
});
