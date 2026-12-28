import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store/authStore';
import { vitalsApi, type PatientVitalsResponse } from '../../services/vitalsApi';
import { VitalsEditDialog } from './VitalsEditDialog';
import {
  allergyList,
  hasAnyVitals,
  initials,
  normalizeVitals,
  sexLabel,
  toForm,
  toSavePayloadVitals,
  vitalCells,
  type VitalsForm,
} from './consultCard';

interface ConsultPatientCardProps {
  patientId: string;
  appointmentId?: string;
  name: string;
  ageYears?: number;
  sex?: string;
  phone?: string;
  /** Free-text allergies from the patient profile (comma separated). */
  allergies?: string[] | string;
  /** Called when the card has vitals the pad should hold too: once after the first load, and after every save. */
  onVitalsSaved?: () => void | Promise<void>;
}

// Vitals response from the API comes in a few shapes; same unwrapping the pad uses.
const unwrapVitals = (raw: unknown): PatientVitalsResponse | null => {
  if (!raw || typeof raw !== 'object') return null;
  type Wrapper = { vitalsJson?: unknown; vitals?: unknown; Vitals?: unknown; data?: Wrapper };
  const r = raw as Wrapper;
  const base = r.vitalsJson || r.vitals || r.Vitals || r.data?.vitalsJson || r.data?.vitals || r.data?.Vitals || raw;
  if (typeof base === 'string') {
    try {
      return JSON.parse(base) as PatientVitalsResponse;
    } catch {
      return null;
    }
  }
  return base as PatientVitalsResponse;
};

export const ConsultPatientCard: React.FC<ConsultPatientCardProps> = ({
  patientId,
  appointmentId,
  name,
  ageYears,
  sex,
  phone,
  allergies,
  onVitalsSaved,
}) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { getDoctorId, getUserId } = useAuthStore();

  const [vitals, setVitals] = useState<PatientVitalsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const syncedPadRef = useRef(false);

  const loadVitals = useCallback(async () => {
    if (!patientId || !appointmentId) return;
    setLoading(true);
    try {
      const res = await vitalsApi.fetchVitals(patientId, appointmentId);
      const next = normalizeVitals(unwrapVitals(res));
      setVitals(next);
      // Reception may have recorded vitals already: hand them to the pad once, so the saved Rx matches the card.
      if (!syncedPadRef.current && hasAnyVitals(next)) {
        syncedPadRef.current = true;
        await onVitalsSaved?.();
      }
    } catch (error) {
      // Same as the pad: the doctor can still add vitals by hand.
      console.error('Error fetching vitals:', error);
      setVitals(null);
    } finally {
      setLoading(false);
    }
  }, [patientId, appointmentId, onVitalsSaved]);

  useEffect(() => {
    void loadVitals();
  }, [loadVitals]);

  const allergyItems = useMemo(() => allergyList(allergies), [allergies]);
  const cells = useMemo(() => vitalCells(vitals), [vitals]);
  const recorded = hasAnyVitals(vitals);
  const form = useMemo(() => toForm(vitals), [vitals]);

  const handleSave = async (f: VitalsForm) => {
    if (!patientId || !appointmentId) {
      toast({
        title: t('consultCard.dialog.missingTitle'),
        description: t('consultCard.dialog.missingBody'),
        variant: 'destructive',
      });
      return;
    }
    setSaving(true);
    try {
      await vitalsApi.saveVitals({
        appointmentId,
        patientId,
        vitalsJson: toSavePayloadVitals(f),
        recordedBy: getDoctorId() || getUserId?.() || '',
      });
      toast({ title: t('consultCard.dialog.savedTitle'), description: t('consultCard.dialog.savedBody') });
      setDialogOpen(false);
      await loadVitals();
      await onVitalsSaved?.();
    } catch (error) {
      console.error('Error saving vitals:', error);
      toast({
        title: t('consultCard.dialog.failedTitle'),
        description: t('consultCard.dialog.failedBody'),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const details = [
    [ageYears !== undefined && ageYears !== null ? `${ageYears} y` : '', sexLabel(sex)].filter(Boolean).join(', '),
    patientId,
    phone || '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      aria-label="Patient"
      className="mx-3 sm:mx-6 mt-3 rounded-lg border border-border bg-card text-card-foreground shadow-sm px-4 py-3 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Avatar className="h-11 w-11">
          <AvatarFallback className="bg-primary/10 text-primary font-bold">{initials(name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <div className="text-base font-bold truncate">{name}</div>
          <div className="text-sm text-muted-foreground">{details}</div>
        </div>
        <span className="flex-1" />
        {allergyItems.length > 0 ? (
          <Badge variant="destructive" className="gap-1.5 whitespace-normal">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {t('consultCard.allergy', { list: allergyItems.join(', ') })}
          </Badge>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">
            {t('consultCard.noAllergy')}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-label={t('consultCard.vitalsLabel')}>
        {recorded ? (
          cells.map((c) => (
            <span key={c.key} className="rounded-md border border-border bg-muted/40 px-2.5 py-1 text-sm">
              <small className="mr-1.5 font-semibold text-muted-foreground">{t(`consultCard.${c.key}`)}</small>
              {c.value}
              {c.unit ? (c.unit === '%' ? c.unit : ` ${c.unit}`) : ''}
            </span>
          ))
        ) : (
          <span className="rounded-md border border-border bg-muted/40 px-2.5 py-1 text-sm">
            <small className="mr-1.5 font-semibold text-muted-foreground">{t('consultCard.vitalsLabel')}</small>
            {loading ? t('consultCard.loadingVitals') : t('consultCard.notRecorded')}
          </span>
        )}
        <Button
          variant={recorded ? 'ghost' : 'outline'}
          size="sm"
          onClick={() => setDialogOpen(true)}
          disabled={loading || !appointmentId}
        >
          {recorded ? t('consultCard.editVitals') : t('consultCard.addVitals')}
        </Button>
      </div>

      <VitalsEditDialog
        open={dialogOpen}
        patientName={name}
        initial={form}
        saving={saving}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />
    </section>
  );
};

export default ConsultPatientCard;
