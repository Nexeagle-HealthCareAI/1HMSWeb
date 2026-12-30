import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { prescriptionFieldConfigApi } from '@/features/doctor/services/prescriptionFieldConfigApi';
import { hospitalApi } from '@/features/hospital/services/hospitalApi';
import { doctorApi } from '@/features/doctor/services/doctorApi';
import { rasterizePdfFirstPage } from '../DrawingBoard/rasterizePdfFirstPage';
import { letterheadMode } from './rxSheet';

interface PaperLetterheadProps {
  hospitalId: string;
  doctorId: string;
  /** Logged-in doctor's display name, used in the text header. */
  doctorName?: string;
}

const A4_WIDTH_MM = 210;
const DEFAULT_HEADER_MM = 40;

/**
 * Top of the prescription page (consult pad redesign, step 2). Same choice as the print
 * (prescriptionPreviewService): the uploaded letterhead's top band, or a header built from the
 * hospital details and the doctor profile, the same data as the print's default letterhead.
 */
export const PaperLetterhead: React.FC<PaperLetterheadProps> = ({ hospitalId, doctorId, doctorName }) => {
  const { t } = useTranslation();
  const enabled = Boolean(hospitalId && doctorId);

  const settingsQ = useQuery({
    queryKey: ['consult-paper', 'rx-settings', doctorId, hospitalId],
    queryFn: async () => (await prescriptionFieldConfigApi.getPrescriptionSettings(doctorId, hospitalId)).data,
    enabled,
    staleTime: 5 * 60_000,
  });
  // If the settings call fails, fall back to the text header rather than waiting forever.
  const mode = settingsQ.isSuccess ? letterheadMode(settingsQ.data) : settingsQ.isError ? 'text' : null;
  const uri = settingsQ.data?.uri ?? '';
  const headerMm = settingsQ.data?.headerHeight && settingsQ.data.headerHeight > 0 ? settingsQ.data.headerHeight : DEFAULT_HEADER_MM;

  const imageQ = useQuery({
    queryKey: ['consult-paper', 'letterhead-image', uri],
    queryFn: () => rasterizePdfFirstPage(uri, 1240),
    enabled: mode === 'image' && Boolean(uri),
    staleTime: 30 * 60_000,
    retry: false,
  });

  const needText = mode === 'text' || mode === 'plain' || imageQ.isError;
  const hospitalQ = useQuery({
    queryKey: ['consult-paper', 'hospital', hospitalId],
    queryFn: () => hospitalApi.getHospitalById(hospitalId),
    enabled: enabled && needText,
    staleTime: 30 * 60_000,
  });
  const doctorQ = useQuery({
    queryKey: ['consult-paper', 'doctor', doctorId],
    queryFn: () => doctorApi.getDoctorProfile(doctorId),
    enabled: enabled && needText,
    staleTime: 30 * 60_000,
  });

  if (mode === 'image' && imageQ.data) {
    return (
      <div className="border-b-2 border-[#4F46E5] pb-2" data-testid="paper-letterhead-image">
        <div className="w-full overflow-hidden rounded-sm" style={{ aspectRatio: `${A4_WIDTH_MM} / ${headerMm}` }}>
          <img
            src={imageQ.data.dataUrl}
            alt={t('consultPad.letterheadAlt', 'Letterhead')}
            className="h-auto w-full"
            draggable={false}
          />
        </div>
      </div>
    );
  }

  if (!mode || (mode === 'image' && imageQ.isLoading)) {
    return <div className="h-16 animate-pulse rounded-md bg-muted/60" aria-hidden="true" data-testid="paper-letterhead-loading" />;
  }

  const h = hospitalQ.data;
  const d = doctorQ.data;
  const hospitalLine = [
    [h?.location, h?.city, h?.state, h?.pincode].filter(Boolean).join(', '),
    h?.contact,
    h?.email,
  ].filter(Boolean).join(' · ');
  const doctorLine = [d?.qualifications?.length ? d.qualifications.join(', ') : '', d?.licenseNumber ? t('consultPad.regNo', 'Reg. no. {{no}}', { no: d.licenseNumber }) : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <div data-testid="paper-letterhead-text">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#4F46E5] pb-3">
        <div className="min-w-0">
          <div className="text-xl font-bold text-[#3730A3] dark:text-indigo-300">{h?.name || '\u00a0'}</div>
          {hospitalLine && <div className="text-xs text-[#475569] dark:text-gray-400">{hospitalLine}</div>}
        </div>
        <div className="text-right">
          {doctorName && <div className="text-[15px] font-bold text-[#0F172A] dark:text-gray-100">{doctorName}</div>}
          {doctorLine && <div className="text-xs text-[#475569] dark:text-gray-400">{doctorLine}</div>}
        </div>
      </header>
      {mode === 'plain' && (
        <p className="mt-1 text-xs text-[#92400E] dark:text-amber-300" data-testid="paper-letterhead-plain">
          {t('consultPad.letterheadPlain', 'No letterhead uploaded, so the printed prescription has no header. Choose the system default in Prescription settings to print this header.')}
        </p>
      )}
    </div>
  );
};

export default PaperLetterhead;
