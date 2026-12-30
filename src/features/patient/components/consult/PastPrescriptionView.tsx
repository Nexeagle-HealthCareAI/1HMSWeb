import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TimelineEventData } from '../../services/timelineApi';
import { PaperLetterhead } from './PaperLetterhead';
import { visitRows } from './pastVisits';
import { pastVisitLabels } from './pastVisitLabels';
import { formatVisitDate } from './PastVisitsPanel';
import { normalizeVitals, sexLabel, vitalCells } from './consultCard';

interface PastPrescriptionViewProps {
  visit: TimelineEventData;
  hospitalId: string;
  doctorId: string;
  doctorName?: string;
  patient: { id: string; name: string; age?: number; gender?: string };
  onRepeat: () => void;
  onBack: () => void;
}

/** A past visit on the same prescription page, read only (consult pad redesign, step 4). */
export const PastPrescriptionView: React.FC<PastPrescriptionViewProps> = ({ visit, hospitalId, doctorId, doctorName, patient, onRepeat, onBack }) => {
  const { t } = useTranslation();
  const labels = useMemo(() => pastVisitLabels(t), [t]);
  const own = Boolean(visit.doctorId && visit.doctorId === doctorId);
  const rows = visitRows(visit, doctorId, labels);
  const vit = vitalCells(normalizeVitals(visit.vitalsJson));
  const ageSex = [patient.age !== undefined && patient.age !== null ? `${patient.age} y` : '', sexLabel(patient.gender)].filter(Boolean).join(' · ');
  const date = formatVisitDate(visit.appDate);

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pb-4 pt-4 sm:px-6" data-testid="past-rx-view">
      <div className="mb-2.5 flex flex-wrap items-center gap-2.5 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-3 py-2 text-sm text-[#0F172A] dark:border-orange-800 dark:bg-orange-950/40 dark:text-gray-100">
        <span className="flex-[1_1_260px]">
          <b>{t('consultPad.pastBanner', 'Past prescription · {{date}}', { date })}</b>
          {' · '}{own ? t('consultPad.pastYourVisit', 'your visit') : visit.doctorName || t('consultPad.pastOtherDoctor', 'Another doctor')}
          {' · '}{t('consultPad.pastViewOnly', 'view only')}
        </span>
        <button type="button" onClick={onRepeat} disabled={!(visit.medications || []).length} className="h-10 rounded-[10px] border border-[#C7D2FE] bg-white px-3.5 font-semibold text-[#3730A3] hover:bg-[#EEF2FF] disabled:opacity-50 dark:bg-gray-900">
          {t('consultPad.pastRepeatMeds', 'Repeat medicines')}
        </button>
        <button type="button" onClick={onBack} className="h-10 rounded-[10px] bg-[#4F46E5] px-3.5 font-semibold text-white hover:bg-[#4338CA]" data-testid="past-back-today">
          {t('consultPad.pastBack', 'Back to today')}
        </button>
      </div>
      <article className="rounded-md border border-[#E2E8F0] bg-white px-4 pb-6 pt-5 sm:px-7 dark:border-gray-800 dark:bg-gray-900" aria-label={t('consultPad.pastBanner', 'Past prescription · {{date}}', { date })}>
        {/* Another doctor's visit: their own letterhead is not loaded here, so show this hospital's header without a doctor name. */}
        <PaperLetterhead hospitalId={hospitalId} doctorId={own ? doctorId : (visit.doctorId || doctorId)} doctorName={own ? doctorName : visit.doctorName} />
        <section className="flex flex-wrap items-start gap-x-7 gap-y-3 border-b border-[#E2E8F0] py-2.5 text-[13px] leading-[1.45] dark:border-gray-800">
          <div className="flex min-w-[200px] flex-[1_1_220px] flex-col gap-0.5 text-[#475569] dark:text-gray-400">
            <div className="text-base font-bold text-[#0F172A] dark:text-gray-100">{patient.name}</div>
            {ageSex && <div>{ageSex}</div>}
            <div>{patient.id}</div>
            <div>{t('consultPad.dateLabel', 'Date')}: <b className="font-semibold text-[#0F172A] dark:text-gray-100">{date}</b></div>
          </div>
          {vit.length > 0 && (
            <div className="flex min-w-0 max-w-[420px] flex-[1_1_320px] flex-col gap-0.5">
              <div className="h-[23px] text-xs font-bold uppercase leading-[23px] tracking-[0.04em] text-[#475569] dark:text-gray-400">{t('consultCard.vitalsLabel')}</div>
              <div className="grid grid-flow-col grid-cols-2 grid-rows-3 gap-x-7 gap-y-0.5">
                {vit.map(c => (
                  <div key={c.key} className="flex h-[19px] items-center gap-2.5">
                    <span className="w-[58px] shrink-0 text-[#475569] dark:text-gray-400">{t(`consultCard.${c.key}`)}</span>
                    <span className="font-bold text-[#0F172A] dark:text-gray-100">{c.value}{c.unit && <span className="ml-1 text-xs font-medium text-[#64748B]">{c.unit}</span>}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
        <div className="flex flex-col gap-2.5 pt-3 text-sm leading-[1.5]">
          {rows.map(r => (
            <div key={r.key} className="grid gap-1 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-2.5">
              <div className="text-xs font-bold uppercase tracking-[0.04em] text-[#475569] dark:text-gray-400">{r.label}</div>
              <div className="whitespace-pre-line text-[#0F172A] dark:text-gray-100">{r.value}</div>
            </div>
          ))}
        </div>
      </article>
    </div>
  );
};

export default PastPrescriptionView;
