import React, { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader2, LocateFixed, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MapLocationPicker } from '@/components/map/MapLocationPicker';
import { reverseGeocode, type QuickHospitalData } from '@/features/auth/components/HospitalQuickSetup';
import { FIELD_CLASS, MAIN_ACTION_CLASS, useFieldsInView } from './mobileForm';

/** `value` is what the server stores; `key` names the label. */
const CLINIC_TYPES = [
  { value: 'Clinic', key: 'clinic' },
  { value: 'Hospital', key: 'hospital' },
  { value: 'Multispeciality Hospital', key: 'multiSpeciality' },
  { value: 'Super Speciality Hospital', key: 'superSpeciality' },
  { value: 'Dental Clinic', key: 'dental' },
  { value: 'Eye Clinic', key: 'eye' },
  { value: 'Nursing Home', key: 'nursing' },
  { value: 'Other', key: 'other' },
];

/** Hidden for now. */
const SHOW_SPECIALTY = false;

const SPECIALTIES = [
  { value: 'General Physician', key: 'general' },
  { value: 'Paediatrics', key: 'paediatrics' },
  { value: 'Gynaecology', key: 'gynaecology' },
  { value: 'Dermatology', key: 'dermatology' },
  { value: 'Other', key: 'other' },
];

export type ClinicField = 'name' | 'type' | 'location' | 'city' | 'pincode' | 'state';
type AddressField = Exclude<ClinicField, 'name' | 'type'>;
type LocationStatus = 'idle' | 'finding' | 'filling' | 'filled' | 'pinOnly' | 'failed';

/** Details still missing or invalid, in screen order. The map pin is optional: a typed address is enough. */
export const getMissingClinicDetails = (data: QuickHospitalData): ClinicField[] => {
  const checks: [ClinicField, boolean][] = [
    ['name', data.name.trim().length >= 2],
    ['type', !!data.type],
    ['location', !!data.location.trim()],
    ['city', !!data.city.trim()],
    ['pincode', /^\d{6}$/.test(data.pincode.trim())],
    ['state', !!data.state.trim()],
  ];
  return checks.filter(([, complete]) => !complete).map(([field]) => field);
};

interface ChipsProps {
  labelId: string;
  options: { value: string; label: string }[];
  selected: string;
  onSelect: (value: string) => void;
}

/** One choice at a time, shown as buttons. */
const Chips: React.FC<ChipsProps> = ({ labelId, options, selected, onSelect }) => (
  <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
    {options.map(option => (
      <button
        key={option.value}
        type="button"
        aria-pressed={selected === option.value}
        onClick={() => onSelect(option.value)}
        className={`min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:min-h-[36px] ${
          selected === option.value ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background hover:bg-muted'
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
);

interface StepClinicProps {
  data: QuickHospitalData;
  onChange: (patch: Partial<QuickHospitalData>) => void;
  /** The role switch from Step 1; specialty is asked only when it is on. */
  treatsPatients: boolean;
  onContinue: () => void;
}

/** Step 2: the clinic's name, type and location on one screen. */
export const StepClinic: React.FC<StepClinicProps> = ({ data, onChange, treatsPatients, onContinue }) => {
  const { t } = useTranslation();
  const id = useId();
  const formProps = useFieldsInView();

  const hasPin = typeof data.latitude === 'number' && typeof data.longitude === 'number';
  const [showFields, setShowFields] = useState(() => hasPin || !!(data.location || data.city || data.state || data.pincode));
  const [status, setStatus] = useState<LocationStatus>('idle');
  // A field is marked once the person has left it, or once the location lookup could not fill it.
  const [touched, setTouched] = useState<Partial<Record<ClinicField, boolean>>>({});
  const [checkAll, setCheckAll] = useState(false);
  // Raised by every new request and by Redo, so a slow answer to an older one is ignored.
  const requestRef = useRef(0);

  const missing = getMissingClinicDetails(data);
  const first = missing[0];
  const hint = !first
    ? ''
    : first !== 'name' && first !== 'type' && !showFields
      ? t('onboarding.clinic.need.useLocation')
      : t(`onboarding.clinic.need.${first}`);

  const applyPin = async (lat: number, lng: number) => {
    const request = ++requestRef.current;
    onChange({ latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) });
    setShowFields(true);
    setStatus('filling');
    const found = await reverseGeocode(lat, lng);
    if (request !== requestRef.current) return;
    // Only overwrite with something the lookup actually found. The country stays India.
    const filled = {
      location: found?.location,
      city: found?.city,
      state: found?.state,
      pincode: found?.pincode?.replace(/\D/g, '').slice(0, 6),
    };
    onChange(Object.fromEntries(Object.entries(filled).filter(([, value]) => !!value)));
    setStatus(found?.location ? 'filled' : 'pinOnly');
    setCheckAll(true);
  };

  const useCurrentLocation = () => {
    const request = ++requestRef.current;
    const fail = () => {
      setStatus('failed');
      setShowFields(true);
    };
    if (!navigator.geolocation) {
      fail();
      return;
    }
    setStatus('finding');
    navigator.geolocation.getCurrentPosition(
      position => { if (request === requestRef.current) void applyPin(position.coords.latitude, position.coords.longitude); },
      () => { if (request === requestRef.current) fail(); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const redo = () => {
    requestRef.current += 1;
    onChange({ latitude: undefined, longitude: undefined, location: '', city: '', state: '', pincode: '' });
    setShowFields(false);
    setStatus('idle');
    setTouched({});
    setCheckAll(false);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (missing.length === 0) onContinue();
  };

  const isInvalid = (field: ClinicField) => missing.includes(field) && (!!touched[field] || (checkAll && field !== 'name' && field !== 'type'));

  const fieldError = (field: ClinicField) => (isInvalid(field) ? (
    <p id={`${id}-${field}-error`} role="alert" className="flex items-center gap-1 text-xs text-red-600">
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      {t(`onboarding.clinic.errors.${field}`)}
    </p>
  ) : null);

  const fieldProps = (field: ClinicField) => ({
    id: `${id}-${field}`,
    onBlur: () => setTouched(previous => ({ ...previous, [field]: true })),
    'aria-invalid': isInvalid(field) ? true : undefined,
    'aria-describedby': isInvalid(field) ? `${id}-${field}-error` : undefined,
    className: `${FIELD_CLASS} ${isInvalid(field) ? 'border-red-500' : ''}`,
  });

  const addressField = (field: AddressField, extra: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`${id}-${field}`} className="text-sm font-medium">{t(`onboarding.clinic.labels.${field}`)}</Label>
      <Input {...fieldProps(field)} value={data[field]} onChange={e => onChange({ [field]: e.target.value })} {...extra} />
      {fieldError(field)}
    </div>
  );

  const busy = status === 'finding' || status === 'filling';
  const message = status === 'filled' || status === 'pinOnly' || status === 'failed' ? t(`onboarding.clinic.status.${status}`) : '';

  return (
    <form {...formProps} onSubmit={submit} noValidate className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight">{t('onboarding.clinic.title')}</h1>

      <div className="space-y-2">
        <Label htmlFor={`${id}-name`} className="text-sm font-medium">{t('onboarding.clinic.labels.name')}</Label>
        <Input
          {...fieldProps('name')}
          autoComplete="organization"
          maxLength={150}
          value={data.name}
          onChange={e => onChange({ name: e.target.value })}
          placeholder={t('onboarding.clinic.namePlaceholder')}
        />
        {fieldError('name')}
      </div>

      <div className="space-y-2">
        <p id={`${id}-type-label`} className="text-sm font-medium">{t('onboarding.clinic.labels.type')}</p>
        <Chips
          labelId={`${id}-type-label`}
          options={CLINIC_TYPES.map(type => ({ value: type.value, label: t(`onboarding.clinic.types.${type.key}`) }))}
          selected={data.type}
          onSelect={type => onChange({ type })}
        />
      </div>

      <div className="space-y-3">
        <div className="flex min-h-[24px] items-center justify-between gap-2">
          <p className="text-sm font-medium">{t('onboarding.clinic.labels.locationSection')}</p>
          {showFields && (
            <Button type="button" variant="link" onClick={redo} className="h-auto min-h-[44px] p-0 text-xs lg:min-h-0">
              <RotateCcw aria-hidden="true" />
              {t('onboarding.clinic.redo')}
            </Button>
          )}
        </div>

        {!hasPin && (
          <Button type="button" variant="outline" onClick={useCurrentLocation} disabled={busy} className="h-12 w-full text-base lg:text-sm">
            {status === 'finding' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <LocateFixed aria-hidden="true" />}
            {t(status === 'finding' ? 'onboarding.clinic.finding' : 'onboarding.clinic.useLocation')}
          </Button>
        )}

        {!showFields && (
          <>
            <p className="text-center text-xs text-muted-foreground">{t('onboarding.clinic.locationHelp')}</p>
            <button
              type="button"
              onClick={() => {
                requestRef.current += 1;
                setStatus('idle');
                setShowFields(true);
              }}
              className="min-h-[44px] w-full text-sm font-medium text-primary hover:underline"
            >
              {t('onboarding.clinic.manual')}
            </button>
          </>
        )}

        <p role="status" className="text-xs text-muted-foreground empty:hidden">
          {status === 'filling' ? t('onboarding.clinic.status.filling') : message}
        </p>

        {showFields && (
          <>
            {/* Enter in the map's search box must not submit the step. */}
            <div onKeyDown={e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
              <MapLocationPicker
                latitude={data.latitude}
                longitude={data.longitude}
                onLocationChange={applyPin}
                searchPlaceholder={t('onboarding.clinic.searchPlaceholder')}
                searchInputClassName={FIELD_CLASS}
                hideCoordinateInputs
                cooperativeGestures
              />
            </div>

            {addressField('location', { autoComplete: 'street-address', placeholder: t('onboarding.clinic.addressPlaceholder') })}
            <div className="grid grid-cols-2 gap-3">
              {addressField('city', { autoComplete: 'address-level2' })}
              {addressField('pincode', {
                autoComplete: 'postal-code',
                inputMode: 'numeric',
                onChange: e => onChange({ pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }),
              })}
              {addressField('state', { autoComplete: 'address-level1' })}
              <div className="space-y-2">
                <Label htmlFor={`${id}-country`} className="text-sm font-medium">{t('onboarding.clinic.labels.country')}</Label>
                <Input id={`${id}-country`} value={data.country} disabled className={FIELD_CLASS} />
              </div>
            </div>
          </>
        )}
      </div>

      {SHOW_SPECIALTY && treatsPatients && (
        <div className="space-y-2">
          <p id={`${id}-specialty-label`} className="text-sm font-medium">
            {t('onboarding.clinic.labels.specialty')}{' '}
            <span className="font-normal text-muted-foreground">{t('onboarding.clinic.optional')}</span>
          </p>
          <Chips
            labelId={`${id}-specialty-label`}
            options={SPECIALTIES.map(item => ({ value: item.value, label: t(`onboarding.clinic.specialties.${item.key}`) }))}
            selected={data.specialty ?? ''}
            // Tapping the chosen one clears it.
            onSelect={value => onChange({ specialty: data.specialty === value ? '' : value })}
          />
        </div>
      )}

      <div className={MAIN_ACTION_CLASS}>
        <Button type="submit" disabled={missing.length > 0} aria-describedby={`${id}-missing`} className="h-12 w-full text-base">
          {t('onboarding.clinic.continue')}
        </Button>
        <p id={`${id}-missing`} aria-live="polite" className="mt-1 min-h-[1rem] text-center text-xs text-muted-foreground">
          {hint}
        </p>
      </div>
    </form>
  );
};
