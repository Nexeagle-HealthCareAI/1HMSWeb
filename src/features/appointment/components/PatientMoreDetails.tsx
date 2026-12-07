import React, { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// The saved values stay these exact English words; only what the user reads is translated.
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-', 'Unknown'];
const EMERGENCY_RELATIONS = ['Spouse', 'Parent', 'Child', 'Sibling', 'Relative', 'Friend', 'Guardian', 'Other'];

export interface MoreDetailsValues {
  bloodGroup: string;
  alternateMobile: string;
  email: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
}

interface Props {
  values: MoreDetailsValues;
  onChange: (patch: Partial<MoreDetailsValues>) => void;
}

/** How many of the optional detail fields hold a value. */
const countMoreDetails = (v: MoreDetailsValues): number =>
  [v.bloodGroup, v.alternateMobile, v.email, v.emergencyContactName, v.emergencyContactRelation, v.emergencyContactPhone]
    .filter(x => (x ?? '').trim() !== '').length;

/**
 * One optional block for Blood Group, Alternate Mobile, Email and Emergency Contact.
 * It is the same block, in the same place, on the Booking pop-up, the Edit window and the
 * ABHA-initiated booking page. It starts closed, and opens by itself when a value is already
 * there (for example the saved details loaded in Edit). Once the user opens or closes it, it
 * stays as they left it.
 */
export const PatientMoreDetails: React.FC<Props> = ({ values, onChange }) => {
  const { t } = useTranslation();
  const panelId = useId();
  const filled = countMoreDetails(values);
  const [open, setOpen] = useState(filled > 0);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!touched && filled > 0) setOpen(true);
  }, [filled, touched]);

  const m = (key: string, defaultValue: string, opts: Record<string, unknown> = {}) =>
    t(`patientForm.moreDetails.${key}`, { defaultValue, ...opts });
  const optional = m('optional', 'Optional');

  return (
    <section aria-label={m('title', 'More details (optional)')} className="mt-3 border-t border-border/60 pt-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => { setTouched(true); setOpen(o => !o); }}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <span className="min-w-0">
          <span className="block text-sm md:text-base font-semibold text-foreground">
            {m('title', 'More details (optional)')}
          </span>
          <span className="block text-xs text-muted-foreground">
            {m('hint', 'Blood group, alternate mobile, email, emergency contact')}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {!open && filled > 0 && (
            <Badge variant="secondary" className="text-[11px]">
              {m('filled', '{{count}} filled', { count: filled })}
            </Badge>
          )}
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>

      {open && (
        <div id={panelId} className="mt-3 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
            <div>
              <Label className="text-sm md:text-base font-medium">{m('bloodGroup', 'Blood Group')}</Label>
              <Select value={values.bloodGroup} onValueChange={(v) => onChange({ bloodGroup: v })}>
                <SelectTrigger className="h-10 text-sm md:text-base mt-1.5"><SelectValue placeholder={m('selectBloodGroup', 'Select blood group')} /></SelectTrigger>
                <SelectContent>
                  {BLOOD_GROUPS.map(g => <SelectItem key={g} value={g}>{g === 'Unknown' ? m('unknownBloodGroup', 'Unknown') : g}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="altMobile" className="text-sm md:text-base font-medium">{m('alternateMobile', 'Alternate Mobile')}</Label>
              <Input
                id="altMobile"
                value={values.alternateMobile}
                onChange={(e) => onChange({ alternateMobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                placeholder={optional}
                className="h-10 text-sm md:text-base mt-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="email" className="text-sm md:text-base font-medium">{m('email', 'Email')}</Label>
              <Input
                id="email"
                type="email"
                value={values.email}
                onChange={(e) => onChange({ email: e.target.value })}
                placeholder={optional}
                className="h-10 text-sm md:text-base mt-1.5"
              />
            </div>
          </div>

          <div>
            <p className="text-sm md:text-base font-semibold text-foreground">{m('emergencyContact', 'Emergency Contact')}</p>
            <div className="mt-2 space-y-3 md:space-y-4">
              <div>
                <Label htmlFor="ecName" className="text-sm md:text-base font-medium">{m('contactName', 'Contact Name')}</Label>
                <Input
                  id="ecName"
                  value={values.emergencyContactName}
                  onChange={(e) => onChange({ emergencyContactName: e.target.value })}
                  placeholder={m('contactNamePlaceholder', 'e.g. spouse / parent name')}
                  className="h-10 text-sm md:text-base mt-1.5"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                <div>
                  <Label className="text-sm md:text-base font-medium">{m('relation', 'Relation')}</Label>
                  <Select value={values.emergencyContactRelation} onValueChange={(v) => onChange({ emergencyContactRelation: v })}>
                    <SelectTrigger className="h-10 text-sm md:text-base mt-1.5"><SelectValue placeholder={m('select', 'Select')} /></SelectTrigger>
                    <SelectContent>
                      {EMERGENCY_RELATIONS.map(r => <SelectItem key={r} value={r}>{m(`relations.${r}`, r)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="ecPhone" className="text-sm md:text-base font-medium">{m('phone', 'Phone')}</Label>
                  <Input
                    id="ecPhone"
                    value={values.emergencyContactPhone}
                    onChange={(e) => onChange({ emergencyContactPhone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    placeholder={optional}
                    className="h-10 text-sm md:text-base mt-1.5"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
