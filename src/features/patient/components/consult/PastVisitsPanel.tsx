import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { timelineApi, type TimelineEventData } from '../../services/timelineApi';
import { pastVisitList, visitRows } from './pastVisits';
import { pastVisitLabels } from './pastVisitLabels';
import { normalizeVitals, vitalCells } from './consultCard';

interface PastVisitsPanelProps {
  patientId: string;
  hospitalId: string;
  doctorId: string;
  currentAppointmentId?: string;
  onRepeat: (visit: TimelineEventData) => void;
  onViewFull: (visit: TimelineEventData) => void;
  className?: string;
}

export const formatVisitDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : format(d, 'd MMM yyyy');
};

/** Hook shared by the panel and the page: this patient's past visits from the timeline API. */
export function usePastVisits(patientId: string, hospitalId: string, doctorId: string, currentAppointmentId?: string) {
  const q = useQuery({
    queryKey: ['consult-past-visits', patientId, hospitalId, doctorId],
    queryFn: async () => {
      const res = await timelineApi.getEvents(patientId, doctorId, hospitalId);
      return res.success && res.data?.length ? res.data[0].timelineData || [] : [];
    },
    enabled: Boolean(patientId && hospitalId && doctorId),
    staleTime: 60_000,
  });
  const visits = useMemo(() => pastVisitList(q.data || [], currentAppointmentId), [q.data, currentAppointmentId]);
  return { ...q, visits };
}

/** Past visits beside the prescription (consult pad redesign, step 4). View only; Repeat Rx copies medicines. */
export const PastVisitsPanel: React.FC<PastVisitsPanelProps> = ({ patientId, hospitalId, doctorId, currentAppointmentId, onRepeat, onViewFull, className = '' }) => {
  const { t } = useTranslation();
  const labels = useMemo(() => pastVisitLabels(t), [t]);
  const { visits, isLoading, isError } = usePastVisits(patientId, hospitalId, doctorId, currentAppointmentId);
  const [openId, setOpenId] = useState<string | null>(null);
  const firstId = visits[0]?.apptID ?? null;
  const shownOpen = openId === null ? firstId : openId;

  return (
    <section
      aria-labelledby="past-visits-title"
      className={`rounded-[14px] border border-[#E2E8F0] bg-white p-3 dark:border-gray-800 dark:bg-gray-900 ${className}`}
      data-testid="past-visits"
    >
      <h2 id="past-visits-title" className="text-[15px] font-semibold text-[#0F172A] dark:text-gray-100">{t('consultPad.pastVisits', 'Past visits')}</h2>
      <p className="mb-2 text-xs text-[#475569] dark:text-gray-400">{t('consultPad.pastVisitsHint', 'View only. Repeat copies medicines onto today\u2019s prescription.')}</p>
      {isLoading && <div className="h-16 animate-pulse rounded-lg bg-muted/60" aria-hidden="true" />}
      {isError && <p className="text-sm text-[#92400E]">{t('consultPad.pastVisitsError', 'Could not load past visits.')}</p>}
      {!isLoading && !isError && visits.length === 0 && (
        <p className="text-sm text-[#64748B]" data-testid="past-visits-empty">{t('consultPad.pastVisitsEmpty', 'No past visits at this hospital.')}</p>
      )}
      <div className="flex flex-col gap-2">
        {visits.map(v => {
          const open = shownOpen === v.apptID;
          const own = Boolean(v.doctorId && v.doctorId === doctorId);
          const rows = open ? visitRows(v, doctorId, labels) : [];
          const vit = open ? vitalCells(normalizeVitals(v.vitalsJson)) : [];
          return (
            <div key={v.apptID} className="overflow-hidden rounded-[10px] border border-[#E2E8F0] dark:border-gray-800" data-testid={`past-visit-${v.apptID}`}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? '' : v.apptID)}
                className="w-full bg-[#F8FAFC] px-3 py-2 text-left hover:bg-[#EEF2FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-gray-800"
              >
                <div className="text-xs text-[#475569] dark:text-gray-400">
                  {formatVisitDate(v.appDate)} · {own ? t('consultPad.pastYou', 'You') : v.doctorName || t('consultPad.pastOtherDoctor', 'Another doctor')}
                </div>
                <div className="text-sm font-semibold text-[#0F172A] dark:text-gray-100">{v.diagnosis || v.chiefComplaint || '—'}</div>
              </button>
              {open && (
                <div className="flex flex-col gap-1.5 px-3 py-2 text-[13px] leading-[1.45]">
                  {rows.map(r => (
                    <div key={r.key}>
                      <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748B]">{r.label}</div>
                      <div className="whitespace-pre-line text-[#0F172A] dark:text-gray-100">{r.value}</div>
                    </div>
                  ))}
                  {vit.length > 0 && (
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748B]">{t('consultCard.vitalsLabel')}</div>
                      <div className="text-[#0F172A] dark:text-gray-100">{vit.map(c => `${t(`consultCard.${c.key}`)} ${c.value}${c.unit ? ` ${c.unit}` : ''}`).join(' · ')}</div>
                    </div>
                  )}
                  <div className="flex gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onRepeat(v)}
                      disabled={!(v.medications || []).length}
                      className="min-h-[38px] flex-1 rounded-[10px] bg-[#4F46E5] text-[13px] font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
                      data-testid={`past-repeat-${v.apptID}`}
                    >
                      {t('consultPad.pastRepeat', 'Repeat Rx')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewFull(v)}
                      className="min-h-[38px] flex-1 rounded-[10px] border border-[#C7D2FE] bg-white text-[13px] font-semibold text-[#3730A3] hover:bg-[#EEF2FF] dark:bg-gray-900"
                      data-testid={`past-view-${v.apptID}`}
                    >
                      {t('consultPad.pastViewFull', 'View full')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default PastVisitsPanel;
