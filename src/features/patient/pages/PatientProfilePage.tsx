import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  History,
  FileText,
  Activity,
  Settings,
  Heart,
  Mail,
  CheckCircle,
  Cloud,
  PenLine
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  PatientTimeline,
  PatientLabTests,
  PatientAnalytics
} from '../components';
import EPrescriptionPad, { EPrescriptionPadRef, type PadMissingItem } from '@/features/patient/components/EPrescriptionPad';
import PrescriptionCustomizePanel from '@/features/prescription/components/PrescriptionCustomizePanel';
import { usePatientProfile } from '../hooks/usePatientProfile';
import { appointmentApi } from '@/features/appointment/services/appointmentApi';
import { useAuthStore } from '@/store/authStore';
import { PatientProfileData } from '../services/patientProfileApi';
import { PrescriptionPreviewModal, type GeneratePrescriptionDetailsRequest } from '@/components/shared/prescription-preview';
import { timelineApi, TimelineEventData } from '../services/timelineApi';
import { ConsultPatientCard } from '../components/consult/ConsultPatientCard';
import { AddToVisitRail, type RailSection } from '../components/consult/AddToVisitRail';
import { PaperLetterhead } from '../components/consult/PaperLetterhead';
import { PastVisitsPanel, formatVisitDate, usePastVisits } from '../components/consult/PastVisitsPanel';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PastPrescriptionView } from '../components/consult/PastPrescriptionView';
import { repeatMedicines } from '../components/consult/pastVisits';
import { ToastAction } from '@/components/ui/toast';
import { VoiceControl } from '../components/consult/VoiceControl';
import { VoiceTranscriptPanel } from '../components/consult/VoiceTranscriptPanel';
import { useVoiceRecorder } from '../components/consult/useVoiceRecorder';
import { useSubscriptionReadOnly } from '@/features/subscription/hooks/useSubscriptionReadOnly';
import { InkRxPad } from '@/features/patient/components/DrawingBoard/InkRxPad';
import { prescriptionFieldConfigApi } from '@/features/doctor/services/prescriptionFieldConfigApi';
import { useDoctorAppointmentDetails } from '@/features/doctor/hooks/useDoctorAppointmentDetails';
import { queueActions } from '@/features/doctor/components/todayQueue/queueState';
import { pickNextWaiting, consultUrl } from '../components/consult/nextPatient';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';

interface PatientData {
  id: string;
  name: string;
  age: number;
  gender: string;
  phone: string;
  email: string;
  address: string;
  bloodGroup: string;
  emergencyContact: string;
  medicalHistory: string[];
  allergies: string[];
  currentMedications: string[];
}

export const PatientProfilePage: React.FC = () => {
  const { patientId: routePatientId } = useParams<{ patientId: string }>();
  const [searchParams] = useSearchParams();

  const safeDecode = (value: string | null) => {
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };

  const queryPatientId = safeDecode(searchParams.get('patientId'));
  const appointmentId = safeDecode(searchParams.get('appointmentId'));
  // Carried through from wherever this page was opened from (e.g. DocBoard's Past Visits tab) so
  // the prescription preview shows this appointment's own date instead of falling back to today.
  const appointmentDate = safeDecode(searchParams.get('appointmentDate'));
  const navigate = useNavigate();
  const {
    hospitalId: storedHospitalId,
    doctorId: storedDoctorId,
    getHospitalId,
    getDoctorId,
    user: authUser,
  } = useAuthStore();
  const { isReadOnly: isSubscriptionReadOnly, blockAction } = useSubscriptionReadOnly();

  // Use patientId from route params or query params
  const patientId = routePatientId || queryPatientId;

  const [patient, setPatient] = useState<PatientData | null>(null);
  // ?tab=inkrx deep-links straight into the handwriting pad (used by DocBoard's InkRx button).
  const initialTab = searchParams.get('tab') === 'inkrx' ? 'inkrx' : 'prescriptions';
  const [activeTab, setActiveTab] = useState(initialTab);

  // InkRx — full-screen handwritten prescription on the doctor's letterhead.
  const [inkRxOpen, setInkRxOpen] = useState(initialTab === 'inkrx');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [inkRxTemplateUrl, setInkRxTemplateUrl] = useState<string | null>(null);

  const [completing, setCompleting] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [labNewCount, setLabNewCount] = useState(0);
  // End bar status line (consult pad redesign): what is not written yet.
  const [padMissing, setPadMissing] = useState<PadMissingItem[]>([]);
  const { t } = useTranslation();
  const { toast } = useToast();
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewRequest, setPreviewRequest] = useState<GeneratePrescriptionDetailsRequest | null>(null);
  // D75 content wins: hidden sections with content that still print in this preview.
  const [previewForceKeys, setPreviewForceKeys] = useState<string[] | undefined>(undefined);
  const [previewAdmission, setPreviewAdmission] = useState<string | undefined>(undefined);
  const ePrescriptionPadRef = useRef<EPrescriptionPadRef>(null);

  // Use the patient profile hook for real data
  const hospitalId = storedHospitalId || getHospitalId();
  const doctorId = storedDoctorId || getDoctorId();

  const {
    patientProfile,
    isLoading: profileLoading,
    error: profileError,
    refetch: refetchProfile
  } = usePatientProfile(hospitalId || '', patientId || '');

  // Timeline state
  const [timelineEvents, setTimelineEvents] = useState<TimelineEventData[]>([]);
  const [isTimelineLoading, setIsTimelineLoading] = useState(false);

  useEffect(() => {
    if ((activeTab === 'timeline' || activeTab === 'overview') && patientId && hospitalId) {
      fetchTimelineEvents();
    }
  }, [activeTab, patientId, hospitalId]);

  const fetchTimelineEvents = async () => {
    if (!patientId || !hospitalId) return;

    setIsTimelineLoading(true);
    try {
      const targetDoctorId = doctorId || 'unknown';
      const response = await timelineApi.getEvents(patientId, targetDoctorId, hospitalId);
      if (response.success && response.data && response.data.length > 0) {
        setTimelineEvents(response.data[0].timelineData || []);
      }
    } catch (error) {
      console.error("Failed to fetch timeline events", error);
    } finally {
      setIsTimelineLoading(false);
    }
  };

  // Update local patient state when real profile data is loaded
  useEffect(() => {
    if (patientProfile) {
      setPatient({
        id: patientProfile.patientId,
        name: patientProfile.fullName,
        age: patientProfile.ageYears,
        gender: patientProfile.sex,
        phone: patientProfile.mobile,
        email: patientProfile.email || '',
        address: `${patientProfile.addressLine1}, ${patientProfile.city}, ${patientProfile.state || ''}, ${patientProfile.country} - ${patientProfile.pincode}`,
        bloodGroup: patientProfile.bloodGroup || '',
        emergencyContact: patientProfile.emergencyContactPhone || '',
        medicalHistory: [],
        allergies: patientProfile.allergies
          ? patientProfile.allergies.split(',').map(s => s.trim()).filter(Boolean)
          : [],
        currentMedications: []
      });
    }
  }, [patientProfile]);

  // Fetch active appointment ID for draft purposes
  const [activeAppointmentId, setActiveAppointmentId] = useState<string | null>(null);

  useEffect(() => {
    const fetchActiveAppointment = async () => {
      if (!patientId || appointmentId) return; // Skip if we already have appointmentId from URL

      try {
        // Use searchPatients to find the patient's record which includes appointmentId
        const response = await appointmentApi.searchPatients({
          q: patientId,
          scope: 'local'
        });

        if (response.items && response.items.length > 0) {
          const match = response.items.find(item => item.patientId === patientId);
          if (match && match.appointmentId) {
            console.log('Found active appointment for patient:', match.appointmentId);
            setActiveAppointmentId(match.appointmentId);
          }
        }
      } catch (err) {
        console.error('Failed to look up active appointment for patient', err);
      }
    };

    fetchActiveAppointment();
  }, [patientId, appointmentId]);

  // Report attachments from the patient's past visits (flattened from the timeline) — feeds the
  // Lab Tests tab so it shows the full report history, not just the current appointment.
  const historyAttachments = useMemo(
    () => timelineEvents.flatMap(e => (e.attachments || []).map(a => ({
      attachmentId: a.attachmentId,
      fileName: a.fileName,
      storageUrl: a.storageUrl,
      reportType: a.reportType,
      uploadedBy: a.uploadedBy,
      uploadedAt: a.uploadedAt,
      notes: a.notes,
    }))),
    [timelineEvents]
  );

  // Letterhead for InkRx — same settings call the prescription-settings page uses (requires
  // BOTH doctorId and hospitalId; see EPrescriptionPad's identical fetch).
  useEffect(() => {
    if (!doctorId || !hospitalId) return;
    prescriptionFieldConfigApi.getPrescriptionSettings(doctorId, hospitalId)
      .then((res) => {
        const uri = res?.data?.uri;
        if (uri) setInkRxTemplateUrl(uri);
      })
      .catch(() => { /* blank A4 fallback inside the pad */ });
  }, [doctorId, hospitalId]);

  // D16: Type / Voice / Handwrite is one switch. Type is the pad, Voice opens the voice sheet over
  // the pad, Handwrite opens the full-screen InkRx pad. Closing either returns to Type.
  const writeMode: 'type' | 'voice' | 'hand' = inkRxOpen ? 'hand' : voiceOpen ? 'voice' : 'type';
  const chooseMode = (m: 'type' | 'voice' | 'hand') => {
    if (m === 'hand') { setActiveTab('inkrx'); setInkRxOpen(true); return; }
    setActiveTab('prescriptions');
    setInkRxOpen(false);
    if (m === 'voice') { setVoiceOpen(true); } else { setVoiceOpen(false); }
  };
  const chooseWriteMode = (m: 'type' | 'voice') => {
    // Switching to Type while recording stops and fills, so nothing said is lost.
    if (m === 'type' && voiceLive) voice.stop();
    chooseMode(m);
  };

  const inkRxAppointmentId = appointmentId || activeAppointmentId || '';

  // Voice (consult pad redesign, step 5): control in the top bar; the whole recording is sent once
  // after Stop & fill and the page fills, with each filled item amber until checked.
  const [voicePending, setVoicePending] = useState(0);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [voiceConsented, setVoiceConsented] = useState(false);
  const voice = useVoiceRecorder({
    hospitalId: hospitalId || '',
    doctorId: doctorId || '',
    patientId: patient?.id,
    onResult: res => {
      const filled = ePrescriptionPadRef.current?.applyVoice(res.fields) ?? 0;
      if (!filled) toast({ title: t('consultPad.voiceNothing', 'Nothing to fill'), description: t('consultPad.voiceNothingHint', 'Voice did not find prescription details. See the transcript.') });
    },
  });
  const voiceLive = voice.phase === 'recording' || voice.phase === 'paused';
  const showVoiceBar = writeMode === 'voice' || voice.phase === 'processing' || voicePending > 0;

  // The card owns vitals; this keeps the pad's copy (used by draft, submit and print) in step with it.
  const syncPadVitals = useCallback(() => ePrescriptionPadRef.current?.reloadVitals(), []);

  // "Add to this visit" column: open a pad section, or say it is turned off in Customize pad.
  const openRailSection = useCallback((section: RailSection) => {
    const opened = ePrescriptionPadRef.current?.openSection(section);
    if (opened === false) {
      toast({
        title: t('consultPad.railSectionOff', 'This section is turned off'),
        description: t('consultPad.railSectionOffDesc', 'Turn it on in Customize pad to use it.'),
      });
    }
  }, [t, toast]);

  // Past visits (consult pad redesign, step 4): a visit shown read only in place of today's page.
  const [pastView, setPastView] = useState<TimelineEventData | null>(null);
  // Below laptop width (step 6) past visits open in a side panel from the top bar instead of sitting under the page.
  const [pastSheetOpen, setPastSheetOpen] = useState(false);
  const { visits: pastVisitsForCount } = usePastVisits(patient?.id || '', hospitalId || '', doctorId || '', appointmentId || activeAppointmentId || undefined);
  const repeatVisit = useCallback((visit: TimelineEventData) => {
    const date = formatVisitDate(visit.appDate);
    const res = ePrescriptionPadRef.current?.repeatPastMedicines(repeatMedicines(visit), date);
    setPastView(null);
    if (!res || (!res.added && !res.matched)) return;
    toast({
      title: t('consultPad.pastRepeated', 'Medicines copied from {{date}}', { date }),
      description: res.matched
        ? t('consultPad.repeatSummary', '{{added}} added · {{matched}} already on today\u2019s page', { added: res.added, matched: res.matched })
        : t('consultPad.repeatAdded', '{{added}} added', { added: res.added }),
      action: <ToastAction altText={t('consultPad.repeatUndo', 'Undo')} onClick={res.undo}>{t('consultPad.repeatUndo', 'Undo')}</ToastAction>,
    });
  }, [t, toast]);

  // Date printed on the prescription: this visit's date when opened from a past visit, else today.
  const paperDate = useMemo(() => {
    const d = appointmentDate ? new Date(appointmentDate) : new Date();
    return format(Number.isNaN(d.getTime()) ? new Date() : d, 'd MMM yyyy');
  }, [appointmentDate]);

  const missingLabel: Record<PadMissingItem, string> = {
    complaint: t('consultPad.missingComplaint', 'complaint'),
    diagnosis: t('consultPad.missingDiagnosis', 'diagnosis'),
    medicines: t('consultPad.missingMedicines', 'medicines'),
  };

  // Handle edit profile click


  // Today's queue, to find the next waiting patient (same call and cache key as the board).
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const { refetch: refetchToday } = useDoctorAppointmentDetails({
    status: 'ALL',
    startDate: todayStr,
    endDate: todayStr,
    hospitalId: hospitalId || '',
    doctorId: doctorId || '',
    enabled: false,
  });

  // D19: one step, no second confirm. Both buttons submit through the pad exactly as Submit did.
  const handleComplete = async (goNext: boolean) => {
    if (isSubscriptionReadOnly) { blockAction('Submitting a prescription'); return; }
    if (!ePrescriptionPadRef.current || completing) return;
    setCompleting(true);
    try {
      const success = await ePrescriptionPadRef.current.submitPrescription();
      if (!success) return;
      queueActions.setOpen(null);
      if (!goNext) { navigate(-1); return; }
      const res = await refetchToday();
      const next = pickNextWaiting(res.data?.items ?? [], appointmentId || activeAppointmentId || undefined);
      if (next) {
        queueActions.markStarted(next.appointmentId);
        queueActions.setOpen(next.appointmentId);
        navigate(consultUrl(next), { replace: true });
      } else {
        toast({ title: t('consultPad.noNext', 'No one is waiting. Back to your queue.') });
        navigate(-1);
      }
    } finally {
      setCompleting(false);
    }
  };

  const handlePreview = () => {
    if (!patientId || !appointmentId || !hospitalId || !doctorId) {
      alert('Missing details to generate preview. Please ensure patient, appointment, hospital, and doctor are set.');
      return;
    }

    setPreviewRequest({
      appointmentId,
      patientId,
      hospitalId,
      doctorId,
      appointmentDate: appointmentDate ?? undefined,
    });
    setPreviewForceKeys(ePrescriptionPadRef.current?.getKeptPrintKeys());
    setPreviewAdmission(ePrescriptionPadRef.current?.getAdmissionAdvised());
    setPreviewModalOpen(true);
  };

  const handlePreviewModalChange = (open: boolean) => {
    setPreviewModalOpen(open);
    if (!open) {
      setPreviewRequest(null);
    }
  };

  if (profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading patient profile...</p>
        </div>
      </div>
    );
  }

  if (profileError) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-xl">Error loading patient profile</div>
          <p className="text-muted-foreground">Please try again later.</p>
          <Button onClick={() => refetchProfile()} variant="outline">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // Fills the layout's <main> (cancels its p-6), so only the middle scrolls and the end bar stays in view.
  return (
    <div className="-m-6 h-[calc(100%+3rem)] bg-gray-50 dark:bg-gray-950">
      <div className="flex h-full">
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto">
            {/* From tablet width the top bar and patient row stay pinned, so the allergy is always in view. */}
            <div className="contents sm:block sm:sticky sm:top-0 sm:z-20" data-testid="consult-pinned">
            {/* Top bar (D16): Back to queue, and the Type / Voice switch beside it (no Handwrite on the consult page). */}
            {patient && (
              <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shadow-sm sticky top-0 z-20" data-testid="consult-topbar">
                <div className="px-3 sm:px-6 py-3 flex flex-wrap items-center gap-3 text-gray-900 dark:text-gray-50">
                  <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="h-10 gap-1.5 rounded-[10px] border-[#CBD5E1] dark:border-gray-700" data-testid="back-to-queue">
                    <ArrowLeft className="h-4 w-4" />
                    {t('consultPad.backToQueue', 'Back to queue')}
                  </Button>
                  <div className="inline-flex h-12 items-center gap-0.5 rounded-xl bg-[#EEF2FF] p-1 dark:bg-gray-800" role="group" aria-label={t('consultPad.howWrite', 'How do you want to write')} data-testid="mode-switch">
                    {([
                      ['type', t('consultPad.modeType', 'Type')],
                      ['voice', t('consultPad.modeVoice', 'Voice')],
                    ] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={writeMode === id}
                        data-testid={`mode-${id}`}
                        onClick={() => chooseWriteMode(id)}
                        className={`h-10 rounded-[9px] px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${writeMode === id
                          ? 'bg-[#4F46E5] text-white hover:bg-[#4338CA]'
                          : 'text-[#0F172A] dark:text-gray-300 hover:bg-accent hover:text-accent-foreground'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {showVoiceBar && (
                    <VoiceControl
                      className="order-last basis-full xl:order-none xl:basis-auto"
                      phase={voice.phase}
                      seconds={voice.seconds}
                      error={voice.error}
                      mode={voice.mode}
                      onModeChange={voice.setMode}
                      language={voice.language}
                      onLanguageChange={voice.setLanguage}
                      consented={voiceConsented}
                      onConsentedChange={setVoiceConsented}
                      online={typeof navigator === 'undefined' || navigator.onLine}
                      pendingCount={voicePending}
                      hasTranscript={Boolean(voice.transcript)}
                      transcriptOpen={transcriptOpen}
                      onStart={() => { setTranscriptOpen(false); void voice.start(); }}
                      onPause={voice.pause}
                      onResume={voice.resume}
                      onStop={voice.stop}
                      onConfirmAll={() => ePrescriptionPadRef.current?.confirmAllVoice()}
                      onToggleTranscript={() => setTranscriptOpen(o => !o)}
                    />
                  )}
                  <span
                    className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                    data-testid="save-status"
                    aria-live="polite"
                  >
                    {saveStatus === 'saving' && (<><Cloud className="h-3.5 w-3.5" />{t('consultPad.saving', 'Saving...')}</>)}
                    {saveStatus === 'error' && (<><Cloud className="h-3.5 w-3.5 text-destructive" />{t('consultPad.saveFailed', 'Save failed, will retry')}</>)}
                    {(saveStatus === 'saved' || saveStatus === 'idle') && (<><CheckCircle className="h-3.5 w-3.5" />{t('consultPad.saved', 'Saved')}</>)}
                  </span>
                  {activeTab === 'prescriptions' && (
                    <Button variant="outline" size="sm" className="ml-auto h-10 gap-2 rounded-[10px] border-[#CBD5E1] lg:hidden dark:border-gray-700" onClick={() => setPastSheetOpen(true)} data-testid="past-visits-button">
                      <History className="h-4 w-4" />
                      {t('consultPad.pastVisitsCount', 'Past visits ({{count}})', { count: pastVisitsForCount.length })}
                    </Button>
                  )}
                  {activeTab === 'prescriptions' && (
                    <Button variant="outline" size="sm" className="h-10 gap-2 lg:ml-auto rounded-[10px] border-[#CBD5E1] dark:border-gray-700" onClick={() => ePrescriptionPadRef.current?.openCustomize()} data-testid="customize-pad-button">
                      <Settings className="h-4 w-4" />
                      <span className="sr-only lg:not-sr-only">{t('consultPad.customizePad', 'Customize pad')}</span>
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Consult patient card (D55): details, allergy and vitals. History band waits for D81. */}
            {patient && (
              <ConsultPatientCard
                variant={activeTab === 'prescriptions' ? 'strip' : 'row'}
                patientId={patient.id}
                appointmentId={inkRxAppointmentId || undefined}
                name={patient.name}
                ageYears={patient.age}
                sex={patient.gender}
                phone={patient.phone}
                allergies={patient.allergies}
                onVitalsSaved={syncPadVitals}
                actions={activeTab === 'prescriptions' && (
                  <Button variant="outline" size="sm" className="h-9 gap-2 rounded-[10px]" onClick={() => ePrescriptionPadRef.current?.openCustomize()} data-testid="customize-pad-button">
                    <Settings className="h-4 w-4" />
                    {t('consultPad.customizePad', 'Customize pad')}
                  </Button>
                )}
              />
            )}

            </div>

            {/* Prescriptions Tab */}
            {activeTab === 'prescriptions' && (
              <div className="mx-auto grid w-full max-w-[1640px] grid-cols-1 items-start [grid-template-areas:'paper'_'past'_'rail'] lg:grid-cols-[minmax(0,1fr)_240px] lg:grid-rows-[auto_1fr] lg:pr-6 lg:[grid-template-areas:'paper_rail'_'paper_past'] xl:grid-cols-[260px_minmax(0,1fr)_240px] xl:grid-rows-1 xl:pl-6 xl:[grid-template-areas:'past_paper_rail']">
                {/* Past visits: left of the page on wide laptops, under the tools column below that, after the page on tablet and phone. */}
                {patient && (
                  <div className="hidden px-3 pb-4 sm:px-6 lg:block lg:px-0 lg:pt-3 xl:pt-4 [grid-area:past]">
                    <PastVisitsPanel
                      patientId={patient.id}
                      hospitalId={hospitalId || ''}
                      doctorId={doctorId || ''}
                      currentAppointmentId={appointmentId || activeAppointmentId || undefined}
                      onRepeat={repeatVisit}
                      onViewFull={setPastView}
                    />
                  </div>
                )}
                <div className="min-w-0 [grid-area:paper]">
                  {pastView && patient && (
                    <PastPrescriptionView
                      visit={pastView}
                      hospitalId={hospitalId || ''}
                      doctorId={doctorId || ''}
                      doctorName={authUser?.name}
                      patient={{ id: patient.id, name: patient.name, age: patient.age, gender: patient.gender }}
                      onRepeat={() => repeatVisit(pastView)}
                      onBack={() => setPastView(null)}
                    />
                  )}
                  {/* Today's page stays mounted (draft and autosave) while a past visit is shown. */}
                  <div hidden={Boolean(pastView)}>
                  {/* Prescription page (consult pad redesign, step 2): letterhead, patient and vitals, then the pad's sections. */}
                  <div className="mx-auto w-full max-w-5xl px-3 pt-4 sm:px-6" data-testid="rx-paper">
                    <div className="rounded-t-md border border-b-0 border-[#E2E8F0] bg-white px-4 pt-5 sm:px-7 dark:border-gray-800 dark:bg-gray-900">
                      <PaperLetterhead hospitalId={hospitalId || ''} doctorId={doctorId || ''} doctorName={authUser?.name} />
                      {patient && (
                        <ConsultPatientCard
                          variant="paper"
                          dateLabel={paperDate}
                          patientId={patient.id}
                          appointmentId={inkRxAppointmentId || undefined}
                          name={patient.name}
                          ageYears={patient.age}
                          sex={patient.gender}
                          allergies={patient.allergies}
                          onVitalsSaved={syncPadVitals}
                        />
                      )}
                    </div>
                  </div>
                  <EPrescriptionPad
                    paperMode
                    ref={ePrescriptionPadRef}
                    hideVitalsSection
                    voiceOpen={voiceOpen}
                    onVoiceOpenChange={setVoiceOpen}
                    onSaveStatusChange={setSaveStatus}
                    onLabNewCountChange={setLabNewCount}
                    onCompletenessChange={setPadMissing}
                    onVoicePendingChange={setVoicePending}
                    appointmentId={appointmentId || activeAppointmentId || undefined}
                  />
                  </div>
                </div>
                {/* "Add to this visit" (consult pad redesign): beside the pad from laptop width, below it on tablet and phone. */}
                <div className="px-3 pb-4 sm:px-6 lg:px-0 lg:pt-4 [grid-area:rail]">
                  {transcriptOpen && voice.transcript && (
                    <VoiceTranscriptPanel className="mb-3" transcript={voice.transcript} onClose={() => setTranscriptOpen(false)} />
                  )}
                  <AddToVisitRail
                    onInvestigations={() => ePrescriptionPadRef.current?.openInvestigations()}
                    onLabReports={() => ePrescriptionPadRef.current?.openLabReports()}
                    labNewCount={labNewCount}
                    onAdmission={() => ePrescriptionPadRef.current?.openAdmission()}
                    onSection={openRailSection}
                  />
                </div>
              </div>
            )}

            {/* InkRx Tab — launch panel; the pad itself is full-screen (fixed inset-0) */}
            {activeTab === 'inkrx' && (
              <div className="flex flex-col items-center justify-center text-center gap-4 py-16 px-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-500 flex items-center justify-center shadow-lg shadow-brand-500/30">
                  <PenLine className="h-7 w-7 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">InkRx — Handwritten Prescription</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-md">
                    Write directly on your letterhead with Apple Pencil or any stylus, full screen —
                    saved as a PDF in the appointment&apos;s documents.
                  </p>
                </div>
                <Button
                  size="lg"
                  className="gap-2 shadow-md"
                  disabled={!inkRxAppointmentId}
                  onClick={() => setInkRxOpen(true)}
                >
                  <PenLine className="h-4 w-4" /> Start Writing
                </Button>
                {!inkRxAppointmentId && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 max-w-sm">
                    No active appointment found for this patient — open InkRx from the Doctor Board
                    appointment row so the prescription is filed against the right visit.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* End-of-visit bar (D19): Preview, Complete back to queue, Complete and next patient */}
          {activeTab === 'prescriptions' && patient && (
            <div className="flex-none border-t border-border bg-background px-3 sm:px-6 py-2 sm:py-3 flex flex-wrap items-center justify-end gap-x-2 gap-y-1.5" data-testid="end-bar">
              <p
                className={`mr-auto min-w-0 basis-full text-[13px] font-semibold sm:basis-auto ${padMissing.length || voicePending ? 'text-[#92400E] dark:text-amber-300' : 'text-[#047857] dark:text-emerald-400'}`}
                role="status"
                data-testid="end-bar-status"
              >
                {voicePending > 0 && t('consultPad.voiceToCheck', '{{count}} item(s) from voice to check', { count: voicePending })}
                {voicePending > 0 && padMissing.length > 0 && ' · '}
                {voicePending > 0 && !padMissing.length ? null : padMissing.length
                  ? t('consultPad.notWrittenYet', 'Not written yet: {{items}}', { items: padMissing.map(m => missingLabel[m]).join(', ') })
                  : t('consultPad.readyToComplete', 'Ready to complete')}
              </p>
              {/* Phone (step 6): the three buttons share one row with short labels. */}
              <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
              <Button variant="outline" className="h-10 rounded-[10px] border-[#CBD5E1] px-2 text-[13px] sm:h-11 sm:px-4 sm:text-sm dark:border-gray-700" onClick={handlePreview}>
                {t('consultPad.preview', 'Preview')}
              </Button>
              <Button variant="outline" className="h-10 rounded-[10px] border-[#CBD5E1] px-2 text-[13px] sm:h-11 sm:px-4 sm:text-sm dark:border-gray-700" onClick={() => handleComplete(false)} disabled={isSubscriptionReadOnly || completing}>
                <span className="sm:hidden">{t('consultPad.completeShort', 'Complete')}</span>
                <span className="hidden sm:inline">{t('consultPad.completeBack', 'Complete, back to queue')}</span>
              </Button>
              <Button className="h-10 rounded-[10px] bg-[#4F46E5] px-2 text-[13px] text-white hover:bg-[#4338CA] hover:shadow-md sm:h-11 sm:px-4 sm:text-sm" onClick={() => handleComplete(true)} disabled={isSubscriptionReadOnly || completing}>
                <span className="sm:hidden">{t('consultPad.completeNextShort', 'Complete & next')}</span>
                <span className="hidden sm:inline">{t('consultPad.completeNext', 'Complete and next patient')}</span>
              </Button>
              </div>
            </div>
          )}
        </div>

        {patient && (
          <Sheet open={pastSheetOpen} onOpenChange={setPastSheetOpen}>
            <SheetContent side="right" className="w-full overflow-y-auto p-3 sm:max-w-md" data-testid="past-visits-sheet">
              <SheetHeader className="sr-only">
                <SheetTitle>{t('consultPad.pastVisits', 'Past visits')}</SheetTitle>
                <SheetDescription>{t('consultPad.pastVisitsHint', 'View only. Repeat copies medicines onto today\u2019s prescription.')}</SheetDescription>
              </SheetHeader>
              <PastVisitsPanel
                className="mt-8 border-0 p-0"
                patientId={patient.id}
                hospitalId={hospitalId || ''}
                doctorId={doctorId || ''}
                currentAppointmentId={appointmentId || activeAppointmentId || undefined}
                onRepeat={v => { setPastSheetOpen(false); repeatVisit(v); }}
                onViewFull={v => { setPastSheetOpen(false); setPastView(v); }}
              />
            </SheetContent>
          </Sheet>
        )}

        <InkRxPad
          open={inkRxOpen && Boolean(inkRxAppointmentId)}
          onClose={() => setInkRxOpen(false)}
          templateUrl={inkRxTemplateUrl}
          appointmentId={inkRxAppointmentId}
          patientId={patientId || ''}
          hospitalId={hospitalId || ''}
          doctorId={doctorId || ''}
          patientName={patient?.name}
          patientAge={patient ? String(patient.age) : undefined}
          onGoToSettings={() => {
            setInkRxOpen(false);
            navigate('/dashboard?tab=settings&subtab=layout');
          }}
        />



        <PrescriptionPreviewModal
          open={previewModalOpen}
          onOpenChange={handlePreviewModalChange}
          request={previewRequest}
          forcePrintKeys={previewForceKeys}
          admissionAdvised={previewAdmission}
          onNavigateToSettings={() => {
            setPreviewModalOpen(false);
            // Navigate to Doctor Dashboard Settings -> Layout
            navigate('/dashboard?tab=settings&subtab=layout');
          }}
        />

      </div>
    </div >
  );
};
