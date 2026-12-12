import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SignupDepartment } from '@/features/auth/services/authApi';
import { FIELD_CLASS } from './mobileForm';
import { Typeahead } from './Typeahead';
import {
  cleanName, MAX_NAME_LENGTH, MAX_SPECIALITIES, MIN_NAME_LENGTH, matchDepartment, matchSpeciality, suggestName, toFeeDigits, type PracticeDetails,
} from './practice';

interface PracticeFieldsProps {
  value: PracticeDetails;
  onChange: (patch: Partial<PracticeDetails>) => void;
  /** Undefined while the lists load. */
  departments?: SignupDepartment[];
  failed: boolean;
  onReload: () => void;
}

/**
 * "Your practice": one department and any number of specialities (up to ten), each a single box that suggests names from our list as you
 * type. A name that is not in the list is kept as typed: it becomes the clinic's own department or the doctor's own speciality, and never
 * joins the shared list.
 */
export const PracticeFields: React.FC<PracticeFieldsProps> = ({ value, onChange, departments, failed, onReload }) => {
  const { t } = useTranslation();
  const id = useId();
  const [specialityText, setSpecialityText] = useState('');
  // The typed department the person has accepted, by pressing Enter or leaving the box (lower case).
  const [acceptedDepartment, setAcceptedDepartment] = useState('');
  const standard = departments?.find(d => d.id === value.departmentId);
  const typedDepartment = cleanName(value.departmentName);
  const customDepartment = !value.departmentId && typedDepartment.length >= MIN_NAME_LENGTH;
  const hasDepartment = !!standard || customDepartment;
  // The box shows the chosen name, or whatever is being typed.
  const departmentText = standard ? standard.name : value.departmentName;

  // Changing which department is chosen clears the specialities picked under the old one. Typing on within a typed name keeps them.
  const setDepartment = (departmentId: string, departmentName: string) =>
    onChange(departmentId !== value.departmentId
      ? { departmentId, departmentName, specialities: [] }
      : { departmentId, departmentName });
  const typeDepartment = (text: string) => {
    const same = matchDepartment(text, departments);
    if (same) setDepartment(same.id, '');
    else if (!cleanName(text)) onChange({ departmentId: '', departmentName: '', specialities: [] });
    else setDepartment('', text);
  };

  const chosenNames = new Set(value.specialities.map(s => s.name.toLowerCase()));
  const full = value.specialities.length >= MAX_SPECIALITIES;
  const specialityOptions = (standard?.specialities ?? [])
    .filter(s => !chosenNames.has(s.name.toLowerCase()))
    .map(s => ({ value: s.id, label: s.name }));
  const typedSpeciality = cleanName(specialityText);
  const exactStandard = matchSpeciality(typedSpeciality, standard);
  const addable = typedSpeciality.length >= MIN_NAME_LENGTH && !chosenNames.has((exactStandard?.name ?? typedSpeciality).toLowerCase());
  // A typed name that is close to a listed one is offered as "Did you mean ...?"; a name that is not close stays the person's own.
  const departmentClose = customDepartment ? suggestName(typedDepartment, (departments ?? []).map(d => d.name)) : null;
  // After "No, keep mine" the question is not asked again for that text.
  const departmentGuess = departmentClose && typedDepartment.toLowerCase() !== value.departmentKept ? departmentClose : null;
  const departmentAdded = customDepartment && !departmentGuess
    && (acceptedDepartment === typedDepartment.toLowerCase() || value.departmentKept === typedDepartment.toLowerCase());
  // Accepting a typed department takes the person on to its specialities.
  const acceptDepartment = (text: string) => {
    if (departmentGuess) return;
    setAcceptedDepartment(cleanName(text).toLowerCase());
    window.setTimeout(() => document.getElementById(`${id}-speciality`)?.focus(), 0);
  };
  const specialityGuess = addable && !exactStandard ? suggestName(typedSpeciality, specialityOptions.map(o => o.label)) : null;

  const addSpeciality = (choice: { id: string | null; name: string }) => {
    if (full || chosenNames.has(choice.name.toLowerCase())) return;
    onChange({ specialities: [...value.specialities, choice] });
    setSpecialityText('');
  };
  const addTypedSpeciality = (text: string) => {
    // A name close to a listed one is not added: the "Did you mean" link under the box asks first.
    if (suggestName(text, specialityOptions.map(o => o.label))) return;
    const same = matchSpeciality(text, standard);
    addSpeciality(same ? { id: same.id, name: same.name } : { id: null, name: cleanName(text) });
  };
  const remove = (name: string) => onChange({ specialities: value.specialities.filter(s => s.name !== name) });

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
          <Typeahead
            id={`${id}-department`}
            value={departmentText}
            onChange={typeDepartment}
            options={(departments ?? []).map(d => ({ value: d.id, label: d.name }))}
            onPick={option => setDepartment(option.value, '')}
            onEnterText={customDepartment ? acceptDepartment : undefined}
            onLeave={() => { if (customDepartment && !departmentGuess) setAcceptedDepartment(typedDepartment.toLowerCase()); }}
            placeholder={t(departments || failed ? 'onboarding.you.practice.typeOrPickDepartment' : 'onboarding.you.practice.loading')}
            disabled={!departments}
            maxLength={MAX_NAME_LENGTH}
            clearLabel={t('onboarding.you.practice.clear')}
            aria-describedby={customDepartment ? `${id}-department-note` : undefined}
          />
          {customDepartment && (
            <p id={`${id}-department-note`} className="text-xs text-muted-foreground">
              {departmentGuess ? (
                <span className="block space-y-2">
                  <span className="block text-sm font-medium text-foreground">{t('onboarding.you.practice.didYouMean', { name: departmentGuess })}</span>
                  <span className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setDepartment(departments?.find(d => d.name === departmentGuess)?.id ?? '', '')}
                    >
                      {t('onboarding.you.practice.yesUseIt')}
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => onChange({ departmentKept: typedDepartment.toLowerCase() })}>
                      {t('onboarding.you.practice.noKeepMine', { typed: typedDepartment })}
                    </Button>
                  </span>
                </span>
              ) : departmentAdded ? (
                <span className="flex items-start gap-1 font-medium text-green-700 dark:text-green-400">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t('onboarding.you.practice.departmentAdded', { name: typedDepartment })}
                </span>
              ) : (
                <strong className="font-semibold text-primary">{t('onboarding.you.practice.pressEnterDepartment', { name: typedDepartment })}</strong>
              )}
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-2 sm:col-span-2">
          <Label htmlFor={`${id}-speciality`} className="text-sm font-medium">{t('onboarding.you.practice.speciality')}</Label>
          {value.specialities.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={t('onboarding.you.practice.chosenSpecialities')}>
              {value.specialities.map(speciality => (
                <li key={speciality.name} className="flex items-center gap-1 rounded-full border border-input bg-muted py-1 pl-3 pr-1 text-sm">
                  <span>{speciality.name}</span>
                  {!speciality.id && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">{t('onboarding.you.practice.ownTag')}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(speciality.name)}
                    aria-label={t('onboarding.you.practice.removeSpeciality', { name: speciality.name })}
                    className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Typeahead
            id={`${id}-speciality`}
            value={specialityText}
            onChange={setSpecialityText}
            options={specialityOptions}
            onPick={option => addSpeciality({ id: option.value, name: option.label })}
            onEnterText={addTypedSpeciality}
            placeholder={!hasDepartment
              ? t('onboarding.you.practice.pickDepartmentFirst')
              : full ? t('onboarding.you.practice.maxSpecialities', { count: MAX_SPECIALITIES }) : t('onboarding.you.practice.typeOrPickSpeciality')}
            disabled={!hasDepartment || full}
            maxLength={MAX_NAME_LENGTH}
            clearLabel={t('onboarding.you.practice.clear')}
            aria-describedby={`${id}-speciality-hint`}
          />
          <p id={`${id}-speciality-hint`} className="text-xs text-muted-foreground">
            {specialityGuess ? (
              <span className="block space-y-2">
                <span className="block text-sm font-medium text-foreground">{t('onboarding.you.practice.didYouMean', { name: specialityGuess })}</span>
                <span className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const same = specialityOptions.find(o => o.label === specialityGuess);
                      if (same) addSpeciality({ id: same.value, name: same.label });
                    }}
                  >
                    {t('onboarding.you.practice.yesUseIt')}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => addSpeciality({ id: null, name: typedSpeciality })}>
                    {t('onboarding.you.practice.noKeepMine', { typed: typedSpeciality })}
                  </Button>
                </span>
              </span>
            ) : addable && !exactStandard
              ? <strong className="font-semibold text-primary">{t('onboarding.you.practice.pressEnter', { name: typedSpeciality })}</strong>
              : t('onboarding.you.practice.specialityHint')}
          </p>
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
