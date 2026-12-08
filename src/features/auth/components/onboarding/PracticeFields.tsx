import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { SignupDepartment } from '@/features/auth/services/authApi';
import { toFeeDigits, type PracticeDetails } from './practice';
import { FIELD_CLASS } from './mobileForm';

interface PracticeFieldsProps {
  value: PracticeDetails;
  onChange: (patch: Partial<PracticeDetails>) => void;
  /** Undefined while the lists load. */
  departments?: SignupDepartment[];
  failed: boolean;
  onReload: () => void;
}

const SELECT_CLASS = 'h-12 md:text-base lg:text-sm max-md:scroll-mb-28';

/** "Your practice": department, speciality (depends on the department), degree and consultation fee. */
export const PracticeFields: React.FC<PracticeFieldsProps> = ({ value, onChange, departments, failed, onReload }) => {
  const { t } = useTranslation();
  const id = useId();
  const department = departments?.find(d => d.id === value.departmentId);
  const specialities = department?.specialities ?? [];

  const specialityPlaceholder = !department
    ? t('onboarding.you.practice.pickDepartmentFirst')
    : specialities.length === 0 ? t('onboarding.you.practice.noSpeciality') : t('onboarding.you.practice.selectSpeciality');

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3 border-t border-border pt-4">
      <div>
        <h2 id={`${id}-title`} className="text-base font-semibold">{t('onboarding.you.practice.title')}</h2>
        <p className="text-xs text-muted-foreground">{t('onboarding.you.practice.subtitle')}</p>
      </div>

      {failed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('onboarding.you.practice.loadFailed')}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onReload}>{t('onboarding.you.practice.retry')}</Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* The two lists take a full row each: long names are cut off in half a row. */}
        <div className="min-w-0 space-y-2 sm:col-span-2">
          <Label htmlFor={`${id}-department`} className="text-sm font-medium">{t('onboarding.you.practice.department')}</Label>
          <Select
            value={department ? value.departmentId : ''}
            // Changing the department clears the speciality, which belongs to it.
            onValueChange={departmentId => { if (departmentId) onChange({ departmentId, specialityId: '' }); }}
            disabled={!departments}
          >
            <SelectTrigger id={`${id}-department`} className={SELECT_CLASS}>
              <SelectValue placeholder={t(departments || failed ? 'onboarding.you.practice.selectDepartment' : 'onboarding.you.practice.loading')} />
            </SelectTrigger>
            <SelectContent>
              {departments?.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-2 sm:col-span-2">
          <Label htmlFor={`${id}-speciality`} className="text-sm font-medium">{t('onboarding.you.practice.speciality')}</Label>
          <Select
            value={specialities.some(s => s.id === value.specialityId) ? value.specialityId : ''}
            onValueChange={specialityId => { if (specialityId) onChange({ specialityId }); }}
            disabled={specialities.length === 0}
          >
            <SelectTrigger id={`${id}-speciality`} className={SELECT_CLASS}>
              <SelectValue placeholder={specialityPlaceholder} />
            </SelectTrigger>
            <SelectContent>
              {specialities.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${id}-degree`} className="text-sm font-medium">{t('onboarding.you.practice.degree')}</Label>
          <Input
            id={`${id}-degree`}
            maxLength={150}
            value={value.degree}
            onChange={e => onChange({ degree: e.target.value })}
            placeholder={t('onboarding.you.practice.degreePlaceholder')}
            aria-describedby={`${id}-degree-hint`}
            className={FIELD_CLASS}
          />
          <p id={`${id}-degree-hint`} className="text-xs text-muted-foreground">{t('onboarding.you.practice.degreeHint')}</p>
        </div>

        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${id}-fee`} className="text-sm font-medium">{t('onboarding.you.practice.fee')}</Label>
          <div className="flex gap-2">
            <span aria-hidden="true" className="flex h-12 items-center rounded-md border border-input bg-muted px-3 text-sm font-semibold text-muted-foreground">
              ₹
            </span>
            <Input
              id={`${id}-fee`}
              inputMode="numeric"
              value={value.fee}
              onChange={e => onChange({ fee: toFeeDigits(e.target.value) })}
              placeholder="500"
              aria-describedby={`${id}-fee-hint`}
              className={`${FIELD_CLASS} min-w-0 flex-1`}
            />
          </div>
          <p id={`${id}-fee-hint`} className="text-xs text-muted-foreground">{t('onboarding.you.practice.feeHint')}</p>
        </div>
      </div>
    </section>
  );
};
