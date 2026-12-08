import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';

interface RoleCardsProps {
  treatsPatients: boolean;
  onChange: (treatsPatients: boolean) => void;
  disabled?: boolean;
}

/** "Admin + Doctor" or "Admin": two side-by-side buttons, one chosen at a time (the pattern of the Step 2 type buttons). */
export const RoleCards: React.FC<RoleCardsProps> = ({ treatsPatients, onChange, disabled }) => {
  const { t } = useTranslation();
  const id = useId();
  const options = [
    { doctor: true, title: t('onboarding.you.roleDoctor'), hint: t('onboarding.you.roleDoctorHint') },
    { doctor: false, title: t('onboarding.you.roleAdmin'), hint: t('onboarding.you.roleAdminHint') },
  ];

  return (
    <div className="space-y-2">
      <span id={id} className="block text-sm font-medium">{t('onboarding.you.roleLabel')}</span>
      <div role="group" aria-labelledby={id} className="grid grid-cols-2 gap-2">
        {options.map(option => {
          const selected = treatsPatients === option.doctor;
          return (
            <button
              key={String(option.doctor)}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onChange(option.doctor)}
              className={`min-h-[56px] rounded-lg border-2 px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                selected ? 'border-primary bg-primary/10' : 'border-input bg-background hover:bg-muted'
              }`}
            >
              <span className={`block text-sm font-semibold ${selected ? 'text-primary' : ''}`}>{option.title}</span>
              <span className="block text-xs text-muted-foreground">{option.hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
