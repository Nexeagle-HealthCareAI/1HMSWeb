import React from 'react';
import { useTranslation } from 'react-i18next';

/** Sections the column can open on the pad. Keys are the pad's field ids. */
export const RAIL_SECTIONS = ['procedures', 'certificates', 'immunizations'] as const;
export type RailSection = (typeof RAIL_SECTIONS)[number];

interface AddToVisitRailProps {
  onInvestigations: () => void;
  onLabReports: () => void;
  /** Unreviewed lab reports; 0 hides the badge. */
  labNewCount?: number;
  onAdmission: () => void;
  /** Opens a pad section; the page handles a section that is turned off in Customize pad. */
  onSection: (section: RailSection) => void;
  className?: string;
}

const itemClass =
  'flex min-h-10 w-full items-center justify-between gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-left text-sm font-semibold text-[#0F172A] ' +
  'hover:border-[#C7D2FE] hover:bg-[#EEF2FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ' +
  'dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700';

/** "Add to this visit": existing pad tools beside the prescription (consult pad redesign, step 1). */
export const AddToVisitRail: React.FC<AddToVisitRailProps> = ({
  onInvestigations,
  onLabReports,
  labNewCount = 0,
  onAdmission,
  onSection,
  className = '',
}) => {
  const { t } = useTranslation();
  const sectionLabel: Record<RailSection, string> = {
    procedures: t('consultPad.railProcedures', 'Procedures'),
    certificates: t('consultPad.railCertificate', 'Certificate'),
    immunizations: t('consultPad.railImmunization', 'Immunization'),
  };
  return (
    <aside
      aria-labelledby="add-to-visit-title"
      className={`rounded-[14px] border border-[#E2E8F0] bg-white p-3 dark:border-gray-800 dark:bg-gray-900 ${className}`}
      data-testid="add-to-visit"
    >
      <h2 id="add-to-visit-title" className="mb-2 text-[15px] font-semibold text-[#0F172A] dark:text-gray-100">
        {t('consultPad.addToVisit', 'Add to this visit')}
      </h2>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
        <button type="button" className={itemClass} onClick={onInvestigations} data-testid="rail-investigations">
          {t('consultPad.railInvestigations', 'Investigations list')}
        </button>
        <button type="button" className={itemClass} onClick={onLabReports} data-testid="rail-lab-reports">
          <span>{t('consultPad.labReports', 'Lab reports')}</span>
          {labNewCount > 0 && (
            <span className="rounded-full bg-[#4F46E5] px-2 py-0.5 text-[11px] font-semibold text-white" data-testid="rail-lab-new">
              {t('consultPad.labNew', '{{count}} new', { count: labNewCount })}
            </span>
          )}
        </button>
        <button type="button" className={itemClass} onClick={onAdmission} data-testid="rail-admission">
          {t('consultPad.adviseAdmission', 'Advise admission')}
        </button>
        {RAIL_SECTIONS.map(section => (
          <button key={section} type="button" className={itemClass} onClick={() => onSection(section)} data-testid={`rail-${section}`}>
            {sectionLabel[section]}
          </button>
        ))}
      </div>
    </aside>
  );
};

export default AddToVisitRail;
