import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Check, Download, Printer, LogOut, Clock3, AlertTriangle, Settings2, Eye, RefreshCcw, Share2, MessageCircle, Copy } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useHospitalApi } from '@/hooks/useApi';
import { useAuthStore } from '@/store/authStore';
import { dischargeSummaryApi, type AiDictationResult, type AiSectionKey, type ConditionAtDischarge, type HospitalDischargePreferences, type MedicationSuggestion, type RewriteStyle, type SaveDischargeSummaryFields } from '../services/dischargeSummaryApi';
import {
    FOLLOW_UP_QUICK, PATIENT_ADVICE_SECTIONS, applyMedicationSuggestion, applyProposal, buildSignChecks, emptyAiSections, followUpDateFromDays,
    isAiSection, markEdited, parseSources, parseTranslations, sectionStatus, serializeSources, serializeTranslations, staleTranslations, textOf, usefulProposals,
    type PatientAdviceKey, type Proposals, hasTranslation, translationLanguage } from '../utils/dischargeSections';
import { AiProposalBlock, DischargeStageBar, DischargeWriteBar, FollowUpQuickPicks, MedicationSuggestionList, SectionMeta, SignChecklist } from './discharge/DischargeAssistParts';
import { DischargeDictationDialog } from './discharge/DischargeDictationDialog';
import { PatientAdviceTranslation } from './discharge/PatientAdviceTranslation';
import { DischargeTemplateBar } from './discharge/DischargeTemplates';
import { useDoctorCredentials } from '../hooks/useDoctorCredentials';
import { useDischargeCustomFields } from '../hooks/useDischargeCustomFields';
import { AbdmLinkButton } from '@/features/abdm/components/AbdmLinkButton';
import { irdaiDischargeApi, type TpaSplit, type IrdaiClocks, type CoverageUtilization } from '../services/irdaiDischargeApi';
import { bedBoardApi } from '../services/bedBoardApi';
import { buildPrintSettingsFromHospital } from '@/features/billing/utils/opdDocuments';
import { downloadHtmlAsPdf, openPrintHtml, htmlToPdfBlob } from '@/utils/printUtils';
import { buildDischargeSummaryA4 } from '@/printTemplates/dischargeSummaryA4';
import { API_BASE_URL } from '@/app/api';
import { LookupAutosuggestField } from './LookupAutosuggestField';
import { Icd10CodePicker } from './Icd10CodePicker';
import { DischargeMedicationsEditor } from './DischargeMedicationsEditor';
import { DischargeFieldLayoutEditor } from './DischargeFieldLayoutEditor';
import { ConsentPanel } from './ConsentPanel';
import { SignaturePad } from './SignaturePad';
import { consentApi } from '../services/consentApi';
import { useDischargeFieldLayout } from '../hooks/useDischargeFieldLayout';
import type { DischargeFieldConfigItem } from '../services/dischargeFieldLayoutApi';
import { dischargeSettingsApi } from '../services/dischargeSettingsApi';
import { DischargePreviewModal } from '@/components/shared/discharge-preview/components/DischargePreviewModal';
import { type DischargeTemplateBoundOptions } from '@/components/shared/discharge-preview/services/dischargePreviewRenderer';
import { generateDefaultLetterheadTemplate } from '@/components/shared/prescription-preview';
import { formatIstDateTime } from '../utils/istDate';
import type { ActiveAdmissionItem } from '../services/admissionApi';
import { InkDischargePad } from './InkDischargePad';
import { eprescriptionApi } from '@/features/patient/services/eprescriptionApi';
import { FieldTranslationTool } from '@/features/patient/components/FieldTranslationTool';
import { doctorApi } from '@/features/doctor/services/doctorApi';
import { ageSex } from '../utils/ageSex';

interface Props {
    admission: ActiveAdmissionItem;
    isActive: boolean;
    onDischarged: () => void;
}

const CONDITIONS: ConditionAtDischarge[] = ['STABLE', 'IMPROVED', 'RECOVERED', 'REFERRED', 'LAMA', 'EXPIRED'];
const SEX_LABEL: Record<string, string> = { M: 'Male', F: 'Female', O: 'Other' };

const EMPTY_FORM: SaveDischargeSummaryFields = {};

export const DischargeSummaryPanel: React.FC<Props> = ({ admission, isActive, onDischarged }) => {
    const { toast } = useToast();
    const hospitalId = useAuthStore.getState().getHospitalId() ?? '';
    const medicationSearchDoctorId = admission.primaryDoctorId || useAuthStore.getState().doctorId || '';
    const { data: hospitalData } = useHospitalApi.getHospitalById(hospitalId);

    const [loading, setLoading] = useState(true);
    const [isSigned, setIsSigned] = useState(false);
    const [signedByDoctorName, setSignedByDoctorName] = useState<string | null>(null);
    const [signedAt, setSignedAt] = useState<string | null>(null);
    const [form, setForm] = useState<SaveDischargeSummaryFields>({ ...EMPTY_FORM });
    const [saving, setSaving] = useState(false);
    const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const lastSavedRef = useRef<string>('');
    const [signOpen, setSignOpen] = useState(false);
    const [signing, setSigning] = useState(false);
    const [unsigning, setUnsigning] = useState(false);

    const [dischargeOpen, setDischargeOpen] = useState(false);
    const [dischargeNotes, setDischargeNotes] = useState('');
    const [dischargeBusy, setDischargeBusy] = useState(false);

    const [tpaSplit, setTpaSplit] = useState<TpaSplit | null>(null);
    const [clocks, setClocks] = useState<IrdaiClocks | null>(null);
    const [stampingKey, setStampingKey] = useState<'CLAIM_SUBMITTED' | 'INSURER_APPROVAL' | null>(null);

    const [coverageUtilization, setCoverageUtilization] = useState<CoverageUtilization | null>(null);
    const [enhancementMode, setEnhancementMode] = useState<'request' | 'approve' | null>(null);
    const [enhancementAmount, setEnhancementAmount] = useState('');
    const [enhancementBusy, setEnhancementBusy] = useState(false);


    const [lamaOpen, setLamaOpen] = useState(false);
    const [lamaReason, setLamaReason] = useState('');
    const [lamaBusy, setLamaBusy] = useState(false);
    const [lamaTemplateId, setLamaTemplateId] = useState('');
    const [lamaSignedByName, setLamaSignedByName] = useState('');
    const [lamaSignerRelation, setLamaSignerRelation] = useState('Self');
    const [lamaSignatureDataUrl, setLamaSignatureDataUrl] = useState<string | null>(null);

    const [customizeOpen, setCustomizeOpen] = useState(false);
    // Scoped to the admission's assigned doctor, not whoever is currently logged in viewing/
    // editing this discharge summary — a nurse, front-desk user, or a different doctor must see
    // the same field layout and letterhead as the assigned doctor would, not their own (or none).
    const { fields: layoutFields, hasSavedLayout, doctorId: layoutDoctorId } = useDischargeFieldLayout(admission.primaryDoctorId || undefined);
    const layoutByKey = useMemo(() => new Map(layoutFields.map(f => [f.key, f])), [layoutFields]);
    const doctorCredentials = useDoctorCredentials(layoutDoctorId);
    const isVisible = (key: string) => (hasSavedLayout ? layoutByKey.get(key)?.showInPad ?? true : true);

    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewOptions, setPreviewOptions] = useState<DischargeTemplateBoundOptions | null>(null);

    const [inkDischargeOpen, setInkDischargeOpen] = useState(false);
    const [inkDischargeTemplateUrl, setInkDischargeTemplateUrl] = useState<string | null>(null);

    useEffect(() => {
        if (layoutDoctorId && hospitalId) {
            // The doctor's own letterhead, else the hospital's (see pickEffectiveLetterhead).
            dischargeSettingsApi.getEffectiveDischargeSettings(layoutDoctorId, hospitalId)
                .then(res => setInkDischargeTemplateUrl(res?.uri || null))
                .catch(() => {});
        }
    }, [layoutDoctorId, hospitalId]);

    // ── AI help + hospital preferences ───────────────────────────────────────────────────
    const [prefs, setPrefs] = useState<HospitalDischargePreferences | null>(null);
    useEffect(() => {
        if (!hospitalId) return;
        dischargeSummaryApi.getHospitalPreferences(hospitalId).then(setPrefs).catch(() => setPrefs(null));
    }, [hospitalId]);
    const aiReady = !!prefs?.aiAvailable && prefs.aiAssistEnabled;
    const aiNote = !prefs ? null : !prefs.aiAvailable ? 'AI help is not set up on this server yet.' : !prefs.aiAssistEnabled ? 'AI help is switched off for this hospital (Admin → Configuration → Discharge letterhead).' : null;
    const hospitalLanguage = prefs?.patientLanguage || null;

    const [proposals, setProposals] = useState<Proposals>({});
    const [proposalOrigin, setProposalOrigin] = useState<Partial<Record<AiSectionKey, string>>>({});
    const [drafting, setDrafting] = useState(false);
    const [sourceSummary, setSourceSummary] = useState<string | null>(null);
    // What the last "Draft with AI" did, kept on screen: a toast alone was easy to miss, and a
    // draft that found nothing in the records looked as if the button had done nothing.
    const navigate = useNavigate();
    const openStayBill = () => {
        if (!admission.encounterId) return;
        navigate(`/billing/${admission.encounterId}?patientId=${encodeURIComponent(admission.patientId || '')}&from=ipd`);
    };
    const [draftResult, setDraftResult] = useState<{ tone: 'ok' | 'empty' | 'error'; text: string } | null>(null);
    const [rewriting, setRewriting] = useState<string | null>(null);
    const [dictateOpen, setDictateOpen] = useState(false);
    const [medSuggestions, setMedSuggestions] = useState<MedicationSuggestion[]>([]);
    const [translating, setTranslating] = useState(false);
    // English text each translation was made from (this session), to flag translations gone stale.
    const [translatedFrom, setTranslatedFrom] = useState<Record<string, string>>({});

    // Custom field values persist on the server (discharge-summary/custom-fields). A signed summary
    // is frozen: the server rejects writes, so the hook is read-only once signed.
    const { values: customFieldValues, setValues: setCustomFieldValues, saveError: customFieldSaveError } =
        useDischargeCustomFields(admission.admissionId, isSigned);
    useEffect(() => {
        if (customFieldSaveError) toast({ title: 'Custom fields not saved', description: customFieldSaveError, variant: 'destructive' });
    }, [customFieldSaveError]); // eslint-disable-line react-hooks/exhaustive-deps

    const isCash = admission.payerType === 'CASH';
    const isDischarged = admission.statusCode === 'DISCHARGED';

    const load = () => {
        setLoading(true);
        dischargeSummaryApi.getDraft(admission.admissionId)
            .then(draft => {
                if (!draft) return;
                setIsSigned(draft.isSigned);
                setSignedByDoctorName(draft.signedByDoctorName ?? null);
                setSignedAt(draft.signedAt ?? null);
                setForm({
                    admittingDiagnosis: draft.admittingDiagnosis ?? undefined,
                    finalDiagnosis: draft.finalDiagnosis ?? undefined,
                    // These two were not restored on load, so the next auto-save wiped the ICD-10 code.
                    finalDiagnosisIcd10Code: draft.finalDiagnosisIcd10Code ?? undefined,
                    finalDiagnosisIcd10Name: draft.finalDiagnosisIcd10Name ?? undefined,
                    chiefComplaint: draft.chiefComplaint ?? undefined,
                    historyOfPresentIllness: draft.historyOfPresentIllness ?? undefined,
                    courseInHospital: draft.courseInHospital ?? undefined,
                    proceduresPerformed: draft.proceduresPerformed ?? undefined,
                    conditionAtDischarge: (draft.conditionAtDischarge as ConditionAtDischarge) ?? undefined,
                    dischargeMedications: draft.dischargeMedications ?? undefined,
                    medications: draft.medications ?? [],
                    followUpInstructions: draft.followUpInstructions ?? undefined,
                    followUpDate: draft.followUpDate ?? undefined,
                    dietInstructions: draft.dietInstructions ?? undefined,
                    activityRestrictions: draft.activityRestrictions ?? undefined,
                    additionalNotes: draft.additionalNotes ?? undefined,
                    keyInvestigations: draft.keyInvestigations ?? undefined,
                    warningSigns: draft.warningSigns ?? undefined,
                    patientAdviceTranslationsJson: draft.patientAdviceTranslationsJson ?? undefined,
                    sectionSourcesJson: draft.sectionSourcesJson ?? undefined,
                });
            })
            .catch(() => toast({ title: 'Could not load the discharge summary', variant: 'destructive' }))
            .finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, [admission.admissionId]); // eslint-disable-line react-hooks/exhaustive-deps

    // Snapshot the just-loaded draft as "already saved" once loading settles, so the auto-save
    // effect below doesn't immediately fire for data that just came from the server.
    useEffect(() => {
        if (!loading) lastSavedRef.current = JSON.stringify(form);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading]);

    const reloadCoverageUtilization = () =>
        irdaiDischargeApi.getCoverageUtilization(admission.admissionId).then(setCoverageUtilization).catch(() => setCoverageUtilization(null));

    useEffect(() => {
        if (isCash) return;
        irdaiDischargeApi.getTpaSplit(admission.admissionId).then(setTpaSplit).catch(() => setTpaSplit(null));
        irdaiDischargeApi.getClocks(admission.admissionId).then(setClocks).catch(() => setClocks(null));
        reloadCoverageUtilization();
    }, [admission.admissionId, isCash]); // eslint-disable-line react-hooks/exhaustive-deps

    const setField = (patch: Partial<SaveDischargeSummaryFields>) => setForm(f => ({ ...f, ...patch }));

    const sources = useMemo(() => parseSources(form.sectionSourcesJson), [form.sectionSourcesJson]);
    const translations = useMemo(() => parseTranslations(form.patientAdviceTranslationsJson), [form.patientAdviceTranslationsJson]);
    // The printout is English by default. A translation (printed in brackets) is added per discharge
    // with one tap; this is the language it is offered in.
    const secondLanguage = translationLanguage(hospitalLanguage, translations, prefs?.languageOptions ?? []);
    const secondLanguageName = prefs?.languageOptions.find(l => l.code === secondLanguage)?.name ?? 'Hindi';
    const translationOn = hasTranslation(translations, secondLanguage);

    /** A doctor typing in a section: save the text and mark the section as written by the doctor. */
    const editField = (key: keyof SaveDischargeSummaryFields, value: string) =>
        setForm(f => ({ ...f, [key]: value, sectionSourcesJson: serializeSources(markEdited(parseSources(f.sectionSourcesJson), key)) }));

    const addProposals = (incoming: Proposals, origin: string) => {
        const useful = usefulProposals(form, incoming);
        const keys = Object.keys(useful) as AiSectionKey[];
        if (keys.length === 0) return 0;
        setProposals(p => ({ ...p, ...useful }));
        setProposalOrigin(o => ({ ...o, ...Object.fromEntries(keys.map(k => [k, origin])) }));
        return keys.length;
    };

    const clearProposal = (key: AiSectionKey) => {
        setProposals(p => { const n = { ...p }; delete n[key]; return n; });
        setProposalOrigin(o => { const n = { ...o }; delete n[key]; return n; });
    };

    const acceptProposal = (key: AiSectionKey, mode: 'replace' | 'append') => {
        const text = proposals[key];
        if (!text) return;
        setForm(f => {
            const next = applyProposal(f, key, text, mode);
            // Appending to the doctor's own text keeps it the doctor's; otherwise the section is AI-written.
            const src = parseSources(f.sectionSourcesJson);
            const keepDoctor = mode === 'append' && src[key] === 'DOCTOR' && textOf(f, key).trim();
            return { ...next, sectionSourcesJson: serializeSources({ ...src, [key]: keepDoctor ? 'DOCTOR' : 'AI' }) };
        });
        clearProposal(key);
    };

    const emptySections = emptyAiSections(form, isVisible);

    const draftWithAi = async () => {
        if (emptySections.length === 0) return;
        setDrafting(true);
        setDraftResult(null);
        try {
            const r = await dischargeSummaryApi.aiDraft(admission.admissionId, emptySections);
            setSourceSummary(r.sourceSummary ?? null);
            const n = addProposals(r.sections, 'from this stay\'s records');
            setDraftResult(n > 0
                ? { tone: 'ok', text: `AI suggested ${n} section${n === 1 ? '' : 's'}. Each one is shown under its section: check it and tap Accept.` }
                : { tone: 'empty', text: `${r.message || 'Nothing in this stay\'s records fits the empty sections.'} Type them in, dictate, or add round notes and orders first.` });
            toast(n > 0
                ? { title: `AI suggested ${n} section${n === 1 ? '' : 's'}`, description: 'Check each one and tap Accept — nothing is in the summary yet.' }
                : { title: 'Nothing to suggest', description: r.message || 'There are no records yet for the empty sections.' });
        } catch (err) {
            const text = err instanceof Error ? err.message : 'Please try again.';
            setDraftResult({ tone: 'error', text: `Could not draft with AI: ${text}` });
            toast({ title: 'Could not draft with AI', description: text, variant: 'destructive' });
        } finally {
            setDrafting(false);
        }
    };

    const handleDictation = (r: AiDictationResult) => {
        const n = addProposals(r.sections, 'from your dictation');
        if (r.medicationChanges.length) setMedSuggestions(m => [...m, ...r.medicationChanges]);
        if (r.followUpAfterDays && !form.followUpDate) setField({ followUpDate: followUpDateFromDays(r.followUpAfterDays) });
        toast({ title: 'Dictation sorted', description: `${n} section suggestion${n === 1 ? '' : 's'}${r.medicationChanges.length ? ` and ${r.medicationChanges.length} medicine change${r.medicationChanges.length === 1 ? '' : 's'}` : ''} to review.` });
    };

    const rewrite = async (key: AiSectionKey, style: RewriteStyle) => {
        const text = textOf(form, key).trim();
        if (!text) return;
        setRewriting(key);
        try {
            const out = await dischargeSummaryApi.aiRewrite(admission.admissionId, key, style, text);
            const label = style === 'SHORTER' ? 'shorter' : style === 'DETAIL' ? 'clearer' : 'plain words';
            if (!addProposals({ [key]: out }, label)) toast({ title: 'AI had nothing to change.' });
        } catch (err) {
            toast({ title: 'Could not rewrite', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setRewriting(null);
        }
    };

    const applyMedSuggestion = (index: number) => {
        const s = medSuggestions[index];
        if (!s) return;
        setForm(f => ({
            ...f,
            medications: applyMedicationSuggestion(f.medications ?? [], s),
            sectionSourcesJson: serializeSources(markEdited(parseSources(f.sectionSourcesJson), 'dischargeMedications')),
        }));
        setMedSuggestions(m => m.filter((_, i) => i !== index));
    };

    const staleAdvice: PatientAdviceKey[] = staleTranslations(form, translations, secondLanguage, translatedFrom);

    const removeTranslation = () => {
        setForm(f => {
            const t = parseTranslations(f.patientAdviceTranslationsJson);
            delete t[secondLanguage];
            return { ...f, patientAdviceTranslationsJson: serializeTranslations(t) };
        });
        setTranslatedFrom({});
    };

    const translateAdvice = async () => {
        if (!secondLanguage) return;
        const keys = (staleAdvice.length ? staleAdvice : PATIENT_ADVICE_SECTIONS.filter(k => textOf(form, k).trim())) as PatientAdviceKey[];
        if (keys.length === 0) return;
        const english = Object.fromEntries(keys.map(k => [k, textOf(form, k).trim()]));
        setTranslating(true);
        try {
            const out = await dischargeSummaryApi.aiTranslateAdvice(admission.admissionId, secondLanguage, english);
            setForm(f => {
                const t = parseTranslations(f.patientAdviceTranslationsJson);
                t[secondLanguage] = { ...(t[secondLanguage] ?? {}), ...out };
                return { ...f, patientAdviceTranslationsJson: serializeTranslations(t) };
            });
            setTranslatedFrom(prev => ({ ...prev, ...Object.fromEntries(Object.keys(out).map(k => [k, english[k]])) }));
        } catch (err) {
            toast({ title: 'Could not translate', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setTranslating(false);
        }
    };

    const editTranslation = (key: PatientAdviceKey, value: string) => {
        if (!secondLanguage) return;
        setForm(f => {
            const t = parseTranslations(f.patientAdviceTranslationsJson);
            t[secondLanguage] = { ...(t[secondLanguage] ?? {}), [key]: value };
            return { ...f, patientAdviceTranslationsJson: serializeTranslations(t) };
        });
        setTranslatedFrom(prev => ({ ...prev, [key]: textOf(form, key).trim() }));
    };

    const pendingKeys = Object.keys(proposals);
    const signChecks = buildSignChecks({
        form, sources, pending: pendingKeys, visible: isVisible,
        secondLanguage, translations, translatedFrom,
    });

    /** Status chip, AI tools and any pending suggestion, shown under an AI-capable section. */
    const renderAssist = (key: string) => {
        if (!isAiSection(key)) return null;
        const proposal = proposals[key];
        return (
            <>
                <SectionMeta
                    status={sectionStatus(form, key, sources)}
                    canRewrite={aiReady && !isSigned}
                    busy={rewriting === key}
                    onRewrite={style => rewrite(key, style)}
                />
                {proposal && !isSigned && (
                    <AiProposalBlock
                        text={proposal}
                        origin={proposalOrigin[key] ?? 'AI'}
                        hasCurrent={!!textOf(form, key).trim()}
                        onReplace={() => acceptProposal(key, 'replace')}
                        onAppend={() => acceptProposal(key, 'append')}
                        onDiscard={() => clearProposal(key)}
                    />
                )}
            </>
        );
    };

    // Mirrors EPrescriptionPad.tsx's saveMedicineToDrPreference — a freehand-typed medicine (not
    // picked from Medicine Master) should still show up under "Personal" the next time anyone
    // searches for it here or in a prescription, same as it already does for prescriptions.
    // Fire-and-forget per medicine: never blocks the save/sign flow, and a failure here shouldn't
    // surface as a discharge-summary error.
    const syncMedicationsToPersonalList = (meds: SaveDischargeSummaryFields['medications']) => {
        if (!hospitalId || !medicationSearchDoctorId || !meds?.length) return;
        meds.forEach(med => {
            const name = med.medicineName?.trim();
            if (!name) return;
            eprescriptionApi.saveDoctorPreference({
                preferrredId: null,
                doctorId: medicationSearchDoctorId,
                hospitalId,
                source: 'discharge',
                medicine: {
                    medicineName: name,
                    manufacturer: '',
                    genericName: med.saltName || '',
                    brandName: '',
                    dosageForm: '',
                    strength: med.dosage || '',
                },
            }).catch(() => { /* best-effort, non-blocking */ });
        });
    };

    const save = async () => {
        setSaving(true);
        try {
            await dischargeSummaryApi.save(admission.admissionId, form);
            lastSavedRef.current = JSON.stringify(form);
            setAutoSaveStatus('saved');
            syncMedicationsToPersonalList(form.medications);
            toast({ title: 'Discharge summary saved.' });
        } catch (err) {
            toast({ title: 'Could not save', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    // Auto-save — same design as the e-prescription pad's AutoSaveHandler (2s debounce, only fires
    // when something actually changed since the last save), reimplemented locally here rather than
    // shared, since EPrescriptionPad's version is hand-rolled around its own data shape.
    useEffect(() => {
        if (loading || isSigned) return;
        const snapshot = JSON.stringify(form);
        if (snapshot === lastSavedRef.current) return;

        const timer = setTimeout(async () => {
            setAutoSaveStatus('saving');
            try {
                await dischargeSummaryApi.save(admission.admissionId, form);
                lastSavedRef.current = snapshot;
                setAutoSaveStatus('saved');
            } catch {
                setAutoSaveStatus('error');
            }
        }, 2000);

        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form, loading, isSigned, admission.admissionId]);

    const confirmSign = async () => {
        setSigning(true);
        try {
            await dischargeSummaryApi.save(admission.admissionId, form);
            await dischargeSummaryApi.sign(admission.admissionId);
            syncMedicationsToPersonalList(form.medications);
            toast({ title: 'Discharge summary signed.' });
            setSignOpen(false);
            load();
        } catch (err) {
            toast({ title: 'Could not sign', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setSigning(false);
        }
    };

    const revokeSign = async () => {
        const reason = window.prompt('Why is the signed discharge summary being reopened? (at least 5 characters; kept in the audit trail)')?.trim();
        if (!reason || reason.length < 5) {
            toast({ title: 'A reason is required', description: 'Enter at least 5 characters to reopen a signed discharge summary.', variant: 'destructive' });
            return;
        }
        setUnsigning(true);
        try {
            await dischargeSummaryApi.unsign(admission.admissionId, reason);
            toast({ title: 'Signature revoked. The summary is now editable.' });
            load();
        } catch (err) {
            toast({ title: 'Could not revoke signature', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setUnsigning(false);
        }
    };

    const stampMilestone = async (key: 'CLAIM_SUBMITTED' | 'INSURER_APPROVAL') => {
        setStampingKey(key);
        try {
            await irdaiDischargeApi.stampMilestone(admission.admissionId, key);
            toast({ title: 'Milestone recorded.' });
            irdaiDischargeApi.getClocks(admission.admissionId).then(setClocks).catch(() => {});
        } catch (err) {
            toast({ title: 'Could not record milestone', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setStampingKey(null);
        }
    };

    const openEnhancementDialog = (mode: 'request' | 'approve') => {
        setEnhancementMode(mode);
        setEnhancementAmount(mode === 'approve' && coverageUtilization?.enhancedSanctionedAmount != null
            ? String(coverageUtilization.enhancedSanctionedAmount)
            : '');
    };

    const submitEnhancement = async () => {
        if (!enhancementMode) return;
        const amount = enhancementAmount ? Number(enhancementAmount) : undefined;
        if (enhancementMode === 'request' && (!amount || amount <= 0)) {
            toast({ title: 'Enter a valid amount', variant: 'destructive' });
            return;
        }
        setEnhancementBusy(true);
        try {
            if (enhancementMode === 'request') {
                await irdaiDischargeApi.requestEnhancement(admission.admissionId, amount!);
                toast({ title: 'Enhancement request recorded.' });
            } else {
                await irdaiDischargeApi.approveEnhancement(admission.admissionId, amount);
                toast({ title: 'Enhancement approval recorded.' });
            }
            setEnhancementMode(null);
            reloadCoverageUtilization();
        } catch (err) {
            toast({ title: 'Could not save', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setEnhancementBusy(false);
        }
    };

    const confirmDischarge = async () => {
        setDischargeBusy(true);
        try {
            const result = await bedBoardApi.dischargeAdmission(admission.admissionId, dischargeNotes || undefined);
            toast({ title: 'Patient discharged.' });
            if (result.hasOutstandingBalance || result.hasUnfinalizedInvoice) {
                toast({
                    title: 'Billing not settled',
                    description: result.hasOutstandingBalance
                        ? `₹${result.outstandingAmount.toLocaleString('en-IN')} still outstanding on this encounter.`
                        : 'This encounter still has an unfinalized invoice.',
                    variant: 'destructive',
                });
            }
            setDischargeOpen(false);
            onDischarged();
        } catch (err) {
            toast({ title: 'Could not discharge', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setDischargeBusy(false);
        }
    };

    // Patient left the premises without receiving (or completing) treatment — a distinct exit
    // path from the normal discharge flow. Reuses the existing LAMA status transition (auto-
    // releases the bed, closes the admission) — no separate "zero treatment" concept in the schema.
    const confirmLama = async () => {
        setLamaBusy(true);
        try {
            // Signature capture is best-effort: a missing LAMA consent template (not every
            // hospital has run the seed script yet) or a signing failure never blocks the actual
            // LAMA status transition -- it just falls back to today's reason-only record.
            if (lamaTemplateId && lamaSignedByName.trim()) {
                try {
                    await consentApi.sign(admission.admissionId, lamaTemplateId, {
                        signedByName: lamaSignedByName.trim(),
                        signerRelation: lamaSignerRelation,
                        signatureImageBase64: lamaSignatureDataUrl ?? undefined,
                    });
                } catch {
                    toast({ title: 'Could not record the LAMA consent signature — continuing with the status change.', variant: 'destructive' });
                }
            }
            await bedBoardApi.updateAdmissionStatus(admission.admissionId, 'LAMA', lamaReason || undefined);
            toast({ title: 'Recorded — patient left without treatment.' });
            setLamaOpen(false);
            onDischarged();
        } catch (err) {
            toast({ title: 'Could not record', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setLamaBusy(false);
        }
    };

    // The medication editor writes to `form.medications` (structured rows), not the legacy
    // `form.dischargeMedications` string -- format the rows into print-ready lines here so what the
    // doctor actually entered is what appears on the printed/letterhead summary.
    const formatMedicationsForPrint = (meds?: SaveDischargeSummaryFields['medications']): string | undefined => {
        if (!meds || meds.length === 0) return undefined;
        const lines = meds
            .filter(m => m.medicineName?.trim())
            .map(m => [m.medicineName, m.dosage, m.route, m.frequency, m.durations, m.instructions].filter(Boolean).join(' — '));
        return lines.length > 0 ? lines.join('\n') : undefined;
    };

    const buildPrintData = () => {
        const physicalDischargeAt = clocks?.milestones.find(m => m.key === 'PHYSICAL_DISCHARGE')?.at;
        return {
            admissionNo: admission.admissionNo,
            patientName: admission.patientName || admission.patientId || '',
            patientId: admission.patientId || '',
            ageGender: ageSex(admission.patientAge, admission.patientSex),
            mobile: admission.mobile || '',
            patientAddress: admission.patientAddress || undefined,
            admittedAt: admission.admittedAt,
            dischargedAt: physicalDischargeAt || new Date().toISOString(),
            referredBy: admission.referralName || undefined,
            admittingDiagnosis: form.admittingDiagnosis,
            finalDiagnosis: form.finalDiagnosis,
            finalDiagnosisIcd10Code: form.finalDiagnosisIcd10Code,
            finalDiagnosisIcd10Name: form.finalDiagnosisIcd10Name,
            chiefComplaint: form.chiefComplaint,
            historyOfPresentIllness: form.historyOfPresentIllness,
            courseInHospital: form.courseInHospital,
            proceduresPerformed: form.proceduresPerformed,
            conditionAtDischarge: form.conditionAtDischarge || 'STABLE',
            dischargeMedications: formatMedicationsForPrint(form.medications),
            medications: (form.medications ?? []).filter(m => m.medicineName?.trim()).map(m => ({
                name: m.medicineName!.trim(), dose: m.dosage, route: m.route, frequency: m.frequency, duration: m.durations, instructions: m.instructions,
            })),
            consultant: admission.primaryDoctorName || undefined,
            wardBed: admission.bedCode ? `${admission.wardName ? `${admission.wardName} · ` : ''}${admission.bedCode}` : undefined,
            payer: admission.payerName ? `${admission.payerName} (${admission.payerType})` : admission.payerType,
            hospitalPhone: buildPrintSettingsFromHospital(hospitalData).phone || undefined,
            doctorQualification: doctorCredentials.qualification,
            doctorSpeciality: doctorCredentials.speciality,
            doctorRegistration: doctorCredentials.registration,
            followUpInstructions: form.followUpInstructions,
            followUpDate: form.followUpDate,
            dietInstructions: form.dietInstructions,
            activityRestrictions: form.activityRestrictions,
            additionalNotes: form.additionalNotes,
            keyInvestigations: form.keyInvestigations,
            warningSigns: form.warningSigns,
            secondLanguage: translationOn
                ? { code: secondLanguage, name: secondLanguageName, fields: { ...translations[secondLanguage] } }
                : undefined,
            signedByDoctorName: signedByDoctorName ?? undefined,
            signedAt: signedAt ?? undefined,
            tpaSplit: tpaSplit && !isCash ? {
                payableTotal: tpaSplit.payableTotal,
                nonPayableTotal: tpaSplit.nonPayableTotal,
                unclassifiedTotal: tpaSplit.unclassifiedTotal,
                nonPayableLines: tpaSplit.lines.filter(l => l.isIRDAIPayable === false).map(l => ({ displayName: l.displayName || '—', netAmount: l.netAmount })),
            } : undefined,
        };
    };

    // Mints (or refreshes) the AccessToken the Share dialog also uses, then fetches the
    // backend-rendered QR (NexEagle logo centered, encoding the WhatsApp-delivery link — see
    // GetDischargeSummaryQrCodeHandler) for embedding directly on the letterhead. Always
    // re-uploads so the link reflects the current signed content, not a stale earlier snapshot.
    // Only ever called once signed (see the qrImageBytes line below), so an unsigned draft never
    // gets a shareable QR baked into it.
    const ensureQrImageBytes = async (): Promise<ArrayBuffer | undefined> => {
        try {
            const settings = buildPrintSettingsFromHospital(hospitalData);
            const html = buildDischargeSummaryA4(buildPrintData(), settings);
            const blob = await htmlToPdfBlob(html);
            const token = await dischargeSummaryApi.uploadPdf(admission.admissionId, blob);
            setShareToken(token);
            return await dischargeSummaryApi.getQrCode(admission.admissionId, hospitalId);
        } catch {
            return undefined;
        }
    };

    // If this doctor+hospital has a Discharge letterhead configured (a template PDF actually
    // uploaded, not just default settings) AND UseSystemDefaultLetterhead isn't explicitly on,
    // render through the pdf-lib template-bound renderer — same personalized field layout that
    // drives the workspace form. Without an uploaded/usable template, allowBlank=true callers
    // (the in-app Preview) get a system-generated default letterhead (hospital + assigned doctor
    // identity — see prescription-preview's defaultLetterhead.ts, reused here) instead of a bare
    // blank canvas; allowBlank=false callers (Download/Print) return null so they keep falling
    // back to today's generic hospital-branded HTML print, unchanged — that path was already
    // properly branded, just via a different (HTML, not pdf-lib) renderer.
    const buildLetterheadPreviewOptions = async ({ allowBlank }: { allowBlank: boolean }): Promise<DischargeTemplateBoundOptions | null> => {
        if (!hospitalId) return null;
        // The doctor's own letterhead, else the hospital's letterhead, else the generated default.
        const settings = layoutDoctorId ? await dischargeSettingsApi.getEffectiveDischargeSettings(layoutDoctorId, hospitalId) : null;
        const margins = {
            top: settings?.headerHeight ?? 20,
            bottom: settings?.footerHeight ?? 20,
            left: settings?.contentLeftMargin ?? 20,
            right: settings?.contentRightMargin ?? 20,
        };
        // A deliberately-chosen system default skips the upload fetch entirely — it isn't "no
        // letterhead configured", so no fetch-failure toast applies here either.
        let templateFile: File | null = null;
        if (!settings?.useSystemDefaultLetterhead && settings?.uri) {
            templateFile = await dischargeSettingsApi.fetchTemplateFile(settings.uri);
        }
        // fetchTemplateFile resolves to null on any fetch failure — it never throws, it has its
        // own internal try/catch (see dischargeSettingsApi.ts) — so a configured uri that still
        // came back with no file can only mean the fetch itself failed, not "not configured".
        const letterheadFetchFailed = !settings?.useSystemDefaultLetterhead && Boolean(settings?.uri) && !templateFile;
        if (!templateFile) {
            if (!allowBlank) return null;
            // 'no letterhead configured' is the normal/expected case for a doctor who hasn't
            // uploaded one yet — only a fetch failure means THEIR OWN letterhead silently didn't
            // apply, which is worth a visible notice instead of a silent swap to the default.
            if (letterheadFetchFailed) {
                toast({
                    title: 'Could not load your letterhead',
                    description: "We couldn't load the uploaded discharge letterhead just now, so the default layout was used instead. Your discharge summary content is unaffected — try again, or re-upload the letterhead in Discharge Settings.",
                    variant: 'destructive',
                });
            }
            const doctorProfile = layoutDoctorId ? await doctorApi.getDoctorProfile(layoutDoctorId).catch(() => null) : null;
            templateFile = await generateDefaultLetterheadTemplate({
                // Discharge's margins ARE the header/footer band (no separate headerHeight split
                // the way prescriptions have) — headerHeight/footerHeight: 0 keeps the default's
                // reserved band the same size buildDischargeTemplateBoundPreview will respect.
                layout: { margins, headerHeight: 0, footerHeight: 0, overflowStrategy: 'reuse-template' },
                hospital: hospitalData && {
                    name: hospitalData.name,
                    location: hospitalData.location,
                    city: hospitalData.city,
                    state: hospitalData.state,
                    pincode: hospitalData.pincode,
                    contact: hospitalData.contact,
                    alternateContact: hospitalData.alternateContact,
                    email: hospitalData.email,
                    website: hospitalData.website,
                    registrationNumber: hospitalData.registrationNumber,
                    nabhNumber: hospitalData.nabhNumber,
                },
                doctor: {
                    name: admission.primaryDoctorName || null,
                    qualification: doctorProfile?.qualifications?.length ? doctorProfile.qualifications.join(', ') : null,
                    specialization: doctorProfile?.primaryMedicalSpecialityName ?? null,
                    department: doctorProfile?.primaryDepartmentName ?? null,
                    registration: doctorProfile?.licenseNumber ?? null,
                    medicalCouncil: doctorProfile?.medicalCouncil ?? null,
                    registrationYear: doctorProfile?.registrationYear ?? null,
                    experienceYears: doctorProfile?.experienceYears ?? null,
                },
            });
        }

        const data = buildPrintData();
        const formatDateOnly = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : undefined);

        return {
            templateFile,
            margins,
            overflowStrategy: settings?.overFlowPage === false ? 'blank' : 'reuse-template',
            typography: {
                family: (settings?.fontFamily as 'Helvetica' | 'Times' | 'Courier' | 'Arial' | 'Georgia') ?? 'Helvetica',
                size: settings?.fontSize ?? 11,
                weight: (settings?.fontWeight as 'regular' | 'medium' | 'bold') ?? 'regular',
                color: settings?.textColour ?? '#111827',
            },
            payload: {
                admissionNo: data.admissionNo,
                patientName: data.patientName,
                patientId: data.patientId,
                patientAge: admission.patientAge,
                patientSex: admission.patientSex ? (SEX_LABEL[admission.patientSex] ?? admission.patientSex) : undefined,
                mobile: data.mobile || undefined,
                patientAddress: data.patientAddress,
                assignedDoctorName: admission.primaryDoctorName || undefined,
                referredBy: data.referredBy,
                admittedAt: data.admittedAt,
                dischargedAt: data.dischargedAt,
                conditionAtDischarge: data.conditionAtDischarge,
                signedByDoctorName: data.signedByDoctorName,
                signedAt: data.signedAt,
                qrImageBytes: isSigned ? await ensureQrImageBytes() : undefined,
                fields: {
                    admittingDiagnosis: data.admittingDiagnosis,
                    finalDiagnosis: data.finalDiagnosis,
                    finalDiagnosisIcd10: data.finalDiagnosisIcd10Code
                        ? `${data.finalDiagnosisIcd10Code} — ${data.finalDiagnosisIcd10Name ?? ''}`
                        : undefined,
                    chiefComplaint: data.chiefComplaint,
                    historyOfPresentIllness: data.historyOfPresentIllness,
                    courseInHospital: data.courseInHospital,
                    proceduresPerformed: data.proceduresPerformed,
                    dischargeMedications: data.dischargeMedications,
                    followUpInstructions: data.followUpInstructions,
                    followUpDate: formatDateOnly(data.followUpDate),
                    dietInstructions: data.dietInstructions,
                    activityRestrictions: data.activityRestrictions,
                    additionalNotes: data.additionalNotes,
                    keyInvestigations: data.keyInvestigations,
                    warningSigns: data.warningSigns,
                },
                customFieldValues,
                medications: data.medications,
                wardBed: data.wardBed,
                payer: data.payer,
                hospitalPhone: data.hospitalPhone,
                doctorQualification: data.doctorQualification,
                doctorSpeciality: data.doctorSpeciality,
                doctorRegistration: data.doctorRegistration,
                tpaSplit: data.tpaSplit,
                secondLanguage: data.secondLanguage,
            },
            printFields: layoutFields.map(f => ({ key: f.key, label: f.label, showInPrint: f.showInPrint })),
        };
    };

    // In-app Preview always shows something — a real letterhead if one's configured, otherwise the
    // same content laid out on a blank A4 canvas (with the configured/default margins applied)
    // rather than a toast-and-nothing dead end.
    const openLetterheadPreview = async () => {
        const options = await buildLetterheadPreviewOptions({ allowBlank: true });
        if (!options) {
            toast({ title: 'Could not load the discharge preview.', variant: 'destructive' });
            return false;
        }
        setPreviewOptions(options);
        setPreviewOpen(true);
        return true;
    };

    // Download/Print only route through the letterhead-bound preview when a real letterhead is
    // configured; without one they keep using today's generic hospital-branded HTML print (nicer
    // for actual output than a blank canvas), unchanged.
    const openLetterheadPreviewIfConfigured = async () => {
        const options = await buildLetterheadPreviewOptions({ allowBlank: false });
        if (!options) return false;
        setPreviewOptions(options);
        setPreviewOpen(true);
        return true;
    };

    const download = async () => {
        if (await openLetterheadPreviewIfConfigured()) return;
        const settings = buildPrintSettingsFromHospital(hospitalData);
        const html = buildDischargeSummaryA4(buildPrintData(), settings);
        await downloadHtmlAsPdf(html, `discharge-summary-${admission.admissionNo}.pdf`);
    };
    const print = async () => {
        if (await openLetterheadPreviewIfConfigured()) return;
        const settings = buildPrintSettingsFromHospital(hospitalData);
        openPrintHtml(buildDischargeSummaryA4(buildPrintData(), settings));
    };

    // "View on mobile" QR + WhatsApp send — uses the standard hospital template (not a doctor's
    // custom letterhead upload, which is an interactive pdf-lib preview flow rather than a byte
    // source this can pull from directly).
    const [shareOpen, setShareOpen] = useState(false);
    const [shareBusy, setShareBusy] = useState(false);
    const [shareToken, setShareToken] = useState<string | null>(null);
    const [whatsAppBusy, setWhatsAppBusy] = useState(false);
    const shareUrl = shareToken ? `${API_BASE_URL}/public-discharge/${shareToken}` : null;

    const openShare = async () => {
        setShareOpen(true);
        if (shareToken) return;
        setShareBusy(true);
        try {
            const settings = buildPrintSettingsFromHospital(hospitalData);
            const html = buildDischargeSummaryA4(buildPrintData(), settings);
            const blob = await htmlToPdfBlob(html);
            const token = await dischargeSummaryApi.uploadPdf(admission.admissionId, blob);
            setShareToken(token);
        } catch (err) {
            toast({ title: 'Could not generate the shareable link', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
            setShareOpen(false);
        } finally {
            setShareBusy(false);
        }
    };

    const sendViaWhatsApp = async () => {
        setWhatsAppBusy(true);
        try {
            await dischargeSummaryApi.sendWhatsApp(admission.admissionId);
            toast({ title: 'Discharge summary sent via WhatsApp.' });
        } catch (err) {
            toast({ title: 'Could not send via WhatsApp', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
        } finally {
            setWhatsAppBusy(false);
        }
    };

    const copyShareLink = async () => {
        if (!shareUrl) return;
        try {
            await navigator.clipboard.writeText(shareUrl);
            toast({ title: 'Link copied.' });
        } catch {
            toast({ title: 'Could not copy the link', variant: 'destructive' });
        }
    };

    // One case per DEFAULT_DISCHARGE_FIELDS built-in key — visibility/label/order come from the
    // doctor's saved layout (see isVisible/layoutByKey above); what's INSIDE each case is unchanged
    // from before personalization existed.
    const renderBuiltinField = (key: string, label: string): React.ReactNode => {
        switch (key) {
            case 'admittingDiagnosis':
                return <LookupAutosuggestField label={label} value={form.admittingDiagnosis} readOnly={isSigned} onChange={v => editField('admittingDiagnosis', v)} lookupType="DIAGNOSIS" hospitalId={hospitalId} doctorId={medicationSearchDoctorId} />;
            case 'finalDiagnosis':
                return <LookupAutosuggestField label={label} value={form.finalDiagnosis} readOnly={isSigned} onChange={v => editField('finalDiagnosis', v)} lookupType="DIAGNOSIS" hospitalId={hospitalId} doctorId={medicationSearchDoctorId} />;
            case 'finalDiagnosisIcd10':
                return (
                    <Icd10CodePicker
                        label={label}
                        code={form.finalDiagnosisIcd10Code}
                        name={form.finalDiagnosisIcd10Name}
                        readOnly={isSigned}
                        onSelect={(code, name) => setField({ finalDiagnosisIcd10Code: code, finalDiagnosisIcd10Name: name })}
                        onClear={() => setField({ finalDiagnosisIcd10Code: undefined, finalDiagnosisIcd10Name: undefined })}
                        hospitalId={hospitalId}
                        doctorId={medicationSearchDoctorId}
                    />
                );
            case 'chiefComplaint':
                return <LookupAutosuggestField label={label} value={form.chiefComplaint} readOnly={isSigned} onChange={v => editField('chiefComplaint', v)} lookupType="CHIEF_COMPLAINT" hospitalId={hospitalId} doctorId={medicationSearchDoctorId} />;
            case 'conditionAtDischarge':
                return (
                    <div>
                        <Label className="text-[11px] font-semibold text-slate-600">{label}</Label>
                        {isSigned ? (
                            <p className="text-base mt-1.5 text-slate-800">{form.conditionAtDischarge ?? '—'}</p>
                        ) : (
                            <select value={form.conditionAtDischarge ?? ''} onChange={e => setField({ conditionAtDischarge: e.target.value as ConditionAtDischarge })}
                                className="h-12 mt-1.5 w-full text-base border border-slate-200 rounded-xl px-3 bg-slate-50 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-shadow">
                                <option value="">— Select —</option>
                                {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        )}
                    </div>
                );
            case 'historyOfPresentIllness':
                return <TextField label={label} value={form.historyOfPresentIllness} readOnly={isSigned} onChange={v => editField('historyOfPresentIllness', v)} />;
            case 'courseInHospital':
                return (
                    <div>
                        <TextField label={label} value={form.courseInHospital} readOnly={isSigned} onChange={v => editField('courseInHospital', v)} rows={6} />
                    </div>
                );
            case 'proceduresPerformed':
                return <LookupAutosuggestField label={label} value={form.proceduresPerformed} readOnly={isSigned} onChange={v => editField('proceduresPerformed', v)} lookupType="PROCEDURE" hospitalId={hospitalId} doctorId={medicationSearchDoctorId} multiline />;
            case 'dischargeMedications':
                return (
                    <div>
                        {isSigned ? (
                            <SignedMedicationList label={label} meds={form.medications ?? []} />
                        ) : (
                        <DischargeMedicationsEditor
                            value={form.medications ?? []}
                            onChange={meds => setForm(f => ({ ...f, medications: meds, sectionSourcesJson: serializeSources(markEdited(parseSources(f.sectionSourcesJson), 'dischargeMedications')) }))}
                            hospitalId={hospitalId}
                            doctorId={medicationSearchDoctorId}
                            disabled={isSigned}
                        />
                        )}
                        <p className="mt-1.5 text-[11px] text-slate-500">Filled from the active medicine orders — AI never adds or changes a medicine on its own.</p>
                        {!isSigned && (
                            <MedicationSuggestionList items={medSuggestions} onApply={applyMedSuggestion} onDismiss={i => setMedSuggestions(m => m.filter((_, j) => j !== i))} />
                        )}
                    </div>
                );
            case 'followUpInstructions':
                return <LookupAutosuggestField label={label} value={form.followUpInstructions} readOnly={isSigned} onChange={v => editField('followUpInstructions', v)} lookupType="FOLLOW_UP_INSTRUCTIONS" hospitalId={hospitalId} doctorId={medicationSearchDoctorId} multiline rows={2} />;
            case 'followUpDate':
                return (
                    <div>
                        <Label className="text-[11px] font-semibold text-slate-600">{label}</Label>
                        <Input type="date" value={form.followUpDate ? form.followUpDate.substring(0, 10) : ''} onChange={e => setField({ followUpDate: e.target.value || undefined })}
                            className="h-12 mt-1.5 text-base bg-slate-50" disabled={isSigned} />
                        {!isSigned && <FollowUpQuickPicks options={FOLLOW_UP_QUICK} disabled={isSigned} onPick={days => setField({ followUpDate: followUpDateFromDays(days) })} />}
                    </div>
                );
            case 'dietInstructions':
                return <LookupAutosuggestField label={label} value={form.dietInstructions} readOnly={isSigned} onChange={v => editField('dietInstructions', v)} lookupType="DIET_INSTRUCTIONS" hospitalId={hospitalId} doctorId={medicationSearchDoctorId} multiline rows={2} />;
            case 'activityRestrictions':
                return <LookupAutosuggestField label={label} value={form.activityRestrictions} readOnly={isSigned} onChange={v => editField('activityRestrictions', v)} lookupType="ACTIVITY_RESTRICTIONS" hospitalId={hospitalId} doctorId={medicationSearchDoctorId} multiline rows={2} />;
            case 'keyInvestigations':
                return <TextField label={label} value={form.keyInvestigations} readOnly={isSigned} onChange={v => editField('keyInvestigations', v)} rows={4} />;
            case 'warningSigns':
                return <TextField label={label} value={form.warningSigns} readOnly={isSigned} onChange={v => editField('warningSigns', v)} rows={2} />;
            case 'additionalNotes':
                return <TextField label={label} value={form.additionalNotes} readOnly={isSigned} onChange={v => editField('additionalNotes', v)} rows={2} />;
            default:
                return null;
        }
    };

    const renderCustomField = (f: DischargeFieldConfigItem): React.ReactNode => {
        const value = customFieldValues[f.key] ?? '';
        const setValue = (v: string) => setCustomFieldValues(prev => ({ ...prev, [f.key]: v }));
        if (isSigned) {
            return (
                <div>
                    <Label className="text-[11px] font-semibold text-slate-600">{f.label}</Label>
                    <p className={cn('text-base mt-1.5 text-slate-800 whitespace-pre-wrap', !value && 'text-slate-400')}>{value || '—'}</p>
                </div>
            );
        }
        switch (f.type) {
            case 'paragraph':
                return <TextField label={f.label} value={value} readOnly={false} onChange={setValue} rows={3} />;
            case 'number':
                return <div><Label className="text-[11px] font-semibold text-slate-600">{f.label}</Label><Input type="number" value={value} onChange={e => setValue(e.target.value)} className="h-12 mt-1.5 text-base bg-slate-50" /></div>;
            case 'date':
                return <div><Label className="text-[11px] font-semibold text-slate-600">{f.label}</Label><Input type="date" value={value} onChange={e => setValue(e.target.value)} className="h-12 mt-1.5 text-base bg-slate-50" /></div>;
            case 'boolean':
                return (
                    <div>
                        <Label className="text-[11px] font-semibold text-slate-600">{f.label}</Label>
                        <select value={value} onChange={e => setValue(e.target.value)} className="h-12 mt-1.5 w-full text-base border border-slate-200 rounded-xl px-3 bg-slate-50 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-shadow">
                            <option value="">— Select —</option>
                            <option value="Yes">Yes</option>
                            <option value="No">No</option>
                        </select>
                    </div>
                );
            case 'select':
                return (
                    <div>
                        <Label className="text-[11px] font-semibold text-slate-600">{f.label}</Label>
                        <select value={value} onChange={e => setValue(e.target.value)} className="h-12 mt-1.5 w-full text-base border border-slate-200 rounded-xl px-3 bg-slate-50 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-shadow">
                            <option value="">— Select —</option>
                            {(f.options ?? []).map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                    </div>
                );
            default:
                return <Field label={f.label} value={value} readOnly={false} onChange={setValue} />;
        }
    };

    const getBuiltInSpan = (key: string) => {
        // Fields that need real room to read/type stay full-width; short, naturally-compact
        // controls (selects, date pickers) pair up two-per-row (grid-flow-row-dense on the
        // container pulls a later compact field up to fill the gap even when it isn't adjacent in
        // the doctor's saved field order) so the form isn't one long column of tiny fields.
        const fullWidth = ['admittingDiagnosis', 'finalDiagnosis', 'chiefComplaint', 'courseInHospital', 'historyOfPresentIllness', 'dischargeMedications', 'proceduresPerformed', 'keyInvestigations', 'followUpInstructions', 'dietInstructions', 'activityRestrictions', 'warningSigns', 'additionalNotes'];
        return fullWidth.includes(key) ? 'col-span-1 md:col-span-2' : 'col-span-1';
    };

    const getCustomSpan = (f: DischargeFieldConfigItem) => {
        return f.type === 'paragraph' ? 'col-span-1 md:col-span-2' : 'col-span-1';
    };

    if (loading) {
        return <div className="py-12 text-center text-sm text-slate-400 flex items-center justify-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;
    }

    return (
        <div className="space-y-4">
            <DischargeStageBar stages={[
                { title: 'Summary', sub: 'Write, check and sign', state: isSigned ? 'done' : 'now', chip: isSigned ? 'Signed' : pendingKeys.length ? `${pendingKeys.length} to review` : 'In progress' },
                { title: 'Clearance', sub: isCash ? 'Settle the final bill in Billing' : 'Bill, scheme or insurer approval', state: isDischarged ? 'done' : isSigned ? 'now' : 'later', chip: isDischarged ? 'Done' : isCash ? 'Check bill' : `${(clocks?.milestones ?? []).filter(m => m.at).length} of ${(clocks?.milestones ?? []).length || 0} steps`,
                    // Opens this stay's own bill, so ward, lab and room charges land on the IPD bill
                    // and not on an earlier OPD invoice of the same patient.
                    onChip: !isDischarged && isCash && admission.encounterId ? openStayBill : undefined },
                { title: 'Hand over', sub: 'Print, WhatsApp, release the bed', state: isDischarged ? 'done' : 'later', chip: isDischarged ? 'Discharged' : 'Waiting' },
            ]} />

            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
                <div className="space-y-4 min-w-0">
                    {!isSigned && isActive && (
                        <DischargeWriteBar
                            aiReady={aiReady}
                            aiNote={aiNote}
                            drafting={drafting}
                            emptyCount={emptySections.length}
                            sourceSummary={sourceSummary}
                            result={draftResult}
                            disabled={false}
                            onDraft={draftWithAi}
                            onDictate={() => setDictateOpen(true)}
                            onHandwrite={() => setInkDischargeOpen(true)}
                        />
                    )}
                    <DischargeTemplateBar
                        form={form}
                        canApply={!isSigned && isActive}
                        onApply={(result, templateName) => {
                            // Template text is the doctor's own wording, so those sections are marked as written by the doctor.
                            const sources = result.applied.reduce((map, key) => markEdited(map, key === 'medications' ? 'dischargeMedications' : key), parseSources(result.form.sectionSourcesJson));
                            setForm({ ...result.form, sectionSourcesJson: serializeSources(sources) });
                            toast({ title: `Template "${templateName}" applied`, description: 'Review and edit, then save the summary.' });
                        }}
                    />
                    {isSigned && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                                <span className="text-sm font-semibold text-emerald-800">Signed by {signedByDoctorName ?? '—'} on {signedAt ? formatIstDateTime(signedAt) : '—'}</span>
                            </div>
                            <div className="flex items-center gap-1 self-start sm:self-auto">
                                {/* A signed discharge summary is what makes the admission worth linking to ABHA. */}
                                <AbdmLinkButton hospitalId={hospitalId} sourceType="IPD" sourceId={admission.admissionId} variant="full" />
                                {isActive && (
                                    <Button variant="outline" size="sm" onClick={revokeSign} disabled={unsigning} className="h-9 sm:h-8 border-emerald-300 text-emerald-700 hover:bg-emerald-100">
                                        {unsigning ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <RefreshCcw className="h-3.5 w-3.5 mr-1.5" />} Edit Again
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-6 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:grid-flow-row-dense">
                            {layoutFields.filter(f => f.builtIn && f.key !== 'nonPayableAnnexure' && isVisible(f.key)).map(f => (
                                <div key={f.key} id={`discharge-field-${f.key}`} style={{ order: f.order }} className={getBuiltInSpan(f.key)}>
                                    {/* Own wrapper so a field's h-full doesn't stretch over the assist row below it. */}
                                    <div>{renderBuiltinField(f.key, f.label)}</div>
                                    {renderAssist(f.key)}
                                </div>
                            ))}
                            {layoutFields.filter(f => !f.builtIn && isVisible(f.key)).map(f => (
                                <div key={f.key} style={{ order: f.order }} className={getCustomSpan(f)}>
                                    {renderCustomField(f)}
                                </div>
                            ))}
                        </div>

                    </div>

                    {(!isSigned || translationOn) && (
                        <PatientAdviceTranslation
                            active={translationOn}
                            onRemove={removeTranslation}
                            languageCode={secondLanguage}
                            languageName={secondLanguageName}
                            form={form}
                            translations={translations}
                            stale={staleAdvice}
                            readOnly={isSigned}
                            aiReady={aiReady}
                            busy={translating}
                            onTranslate={translateAdvice}
                            onEdit={editTranslation}
                        />
                    )}
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <ConsentPanel admissionId={admission.admissionId} isActive={isActive} prefilterTypeCode="DISCHARGE" />
                    </div>

                </div>

                <aside className="space-y-4 xl:sticky xl:top-4">
                    <section aria-label="Printout" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                        <h3 className="text-sm font-bold text-slate-900">Printout</h3>
                        <p className="text-xs text-slate-500">
                            {inkDischargeTemplateUrl ? 'Prints on the letterhead.' : 'No letterhead uploaded — prints on the standard layout.'}
                            {translationOn ? ` Patient advice in English with ${secondLanguageName} in brackets.` : ' In English.'}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                            <Button variant="outline" size="sm" className="h-10" onClick={openLetterheadPreview}><Eye className="h-3.5 w-3.5 mr-1.5" /> Preview</Button>
                            <Button variant="outline" size="sm" className="h-10" onClick={() => setCustomizeOpen(true)}><Settings2 className="h-3.5 w-3.5 mr-1.5" /> Fields</Button>
                            {isSigned && (
                                <>
                                    <Button variant="outline" size="sm" className="h-10" onClick={print}><Printer className="h-3.5 w-3.5 mr-1.5" /> Print</Button>
                                    <Button variant="outline" size="sm" className="h-10" onClick={openShare}><Share2 className="h-3.5 w-3.5 mr-1.5" /> Share</Button>
                                    <Button size="sm" className="h-10 col-span-2 bg-brand-600 hover:bg-brand-700 font-semibold" onClick={download}><Download className="h-3.5 w-3.5 mr-1.5" /> Download bundle</Button>
                                </>
                            )}
                        </div>
                    </section>

                    {!isSigned && isActive && (
                        <section aria-label="Sign" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                            <SignChecklist checks={signChecks} />
                            <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-xs">
                                    {!saving && autoSaveStatus === 'saving' && <span className="text-slate-400 flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Saving…</span>}
                                    {!saving && autoSaveStatus === 'saved' && <span className="text-emerald-600 flex items-center gap-1"><Check className="h-3 w-3" /> Saved</span>}
                                    {!saving && autoSaveStatus === 'error' && <span className="text-red-500" title="Could not save. It will retry automatically on your next edit.">Save failed</span>}
                                </span>
                                <Button variant="outline" size="sm" className="h-9" disabled={saving} onClick={save}>
                                    {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null} Save draft
                                </Button>
                            </div>
                            <Button className="w-full h-11 bg-brand-600 hover:bg-brand-700 font-bold" onClick={() => setSignOpen(true)}>
                                <Check className="h-4 w-4 mr-2" /> Sign summary
                            </Button>
                            <p className="text-[11px] text-slate-500 text-center">Signing locks it. "Edit again" stays available, with a reason.</p>
                        </section>
                    )}

                    {!isCash && coverageUtilization?.isApproachingLimit && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div className="flex items-start gap-2">
                                <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                                <div>
                                    <p className="text-sm font-semibold text-amber-800">
                                        Approaching sanctioned limit — ₹{coverageUtilization.runningTotal.toLocaleString('en-IN')} of ₹{coverageUtilization.effectiveSanctionedAmount.toLocaleString('en-IN')} billed
                                        {coverageUtilization.utilizationPercent != null ? ` (${coverageUtilization.utilizationPercent}%)` : ''}.
                                    </p>
                                    {coverageUtilization.enhancementRequestedAt && !coverageUtilization.enhancementApprovedAt ? (
                                        <p className="text-[11px] text-amber-700 mt-0.5">
                                            Enhancement to ₹{coverageUtilization.enhancedSanctionedAmount?.toLocaleString('en-IN')} requested {formatIstDateTime(coverageUtilization.enhancementRequestedAt)} — awaiting approval.
                                        </p>
                                    ) : (
                                        <p className="text-[11px] text-amber-700 mt-0.5">Consider requesting a sanction enhancement from the insurer/TPA.</p>
                                    )}
                                </div>
                            </div>
                            <div className="shrink-0 flex gap-2">
                                {coverageUtilization.enhancementRequestedAt && !coverageUtilization.enhancementApprovedAt && (
                                    <Button size="sm" variant="outline" className="h-9 sm:h-8 text-[11px] border-amber-300" onClick={() => openEnhancementDialog('approve')}>
                                        Mark approved
                                    </Button>
                                )}
                                <Button size="sm" className="h-9 sm:h-8 text-[11px] bg-amber-600 hover:bg-amber-700" onClick={() => openEnhancementDialog('request')}>
                                    Request enhancement
                                </Button>
                            </div>
                        </div>
                    )}

                    {!isCash && (
                        <div className="grid grid-cols-1 gap-4">
                            <div className="rounded-xl border border-slate-200 bg-white p-4">
                                <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-3">IRDAI Discharge Clocks</h3>
                                {clocks?.message && clocks.milestones.length === 0 ? (
                                    <p className="text-sm text-slate-400">{clocks.message}</p>
                                ) : (
                                    <div className="space-y-2">
                                        {(clocks?.milestones ?? []).map(m => (
                                            <div key={m.key} className="flex items-center justify-between gap-2 text-sm">
                                                <div className="flex items-center gap-2">
                                                    <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                                                    <span className="text-slate-700">{m.label}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {(() => {
                                                        if (m.at) {
                                                            return <span className="text-[11px] text-slate-500">{formatIstDateTime(m.at)}{m.durationFromPreviousMinutes != null ? ` (+${m.durationFromPreviousMinutes}m)` : ''}</span>;
                                                        }
                                                        const stampableKey = m.key === 'CLAIM_SUBMITTED' || m.key === 'INSURER_APPROVAL' ? m.key : null;
                                                        if (stampableKey && isActive) {
                                                            return (
                                                                <Button size="sm" variant="outline" className="h-8 sm:h-7 text-[11px]" disabled={stampingKey === stampableKey} onClick={() => stampMilestone(stampableKey)}>
                                                                    {stampingKey === stampableKey ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                                                                    Mark {stampableKey === 'CLAIM_SUBMITTED' ? 'submitted' : 'approved'}
                                                                </Button>
                                                            );
                                                        }
                                                        return <span className="text-[11px] text-slate-300">—</span>;
                                                    })()}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-white p-4">
                                <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-3">TPA Payable / Non-Payable Split</h3>
                                {tpaSplit ? (
                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2">
                                            <p className="text-[9px] font-bold uppercase text-emerald-600">Payable</p>
                                            <p className="text-sm font-black text-emerald-800">₹{tpaSplit.payableTotal.toLocaleString('en-IN')}</p>
                                        </div>
                                        <div className="rounded-lg bg-rose-50 border border-rose-200 p-2">
                                            <p className="text-[9px] font-bold uppercase text-rose-600">Non-Payable</p>
                                            <p className="text-sm font-black text-rose-800">₹{tpaSplit.nonPayableTotal.toLocaleString('en-IN')}</p>
                                        </div>
                                        <div className="rounded-lg bg-slate-50 border border-slate-200 p-2">
                                            <p className="text-[9px] font-bold uppercase text-slate-500">Unclassified</p>
                                            <p className="text-sm font-black text-slate-700">₹{tpaSplit.unclassifiedTotal.toLocaleString('en-IN')}</p>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-400">No charges to split yet.</p>
                                )}
                            </div>
                        </div>
                    )}

                    {isActive && !isDischarged && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col gap-3">
                            <h3 className="text-sm font-bold text-slate-900">Hand over</h3>
                            <p className="text-xs text-slate-600">Signing and discharging are separate: sign whenever ready, discharge when the patient physically leaves. This releases the bed.</p>
                            <div className="flex flex-col-reverse gap-2">
                                <Button variant="outline" className="h-11 sm:h-10 text-slate-500 hover:text-rose-600" onClick={() => {
                                    setLamaReason(''); setLamaTemplateId(''); setLamaSignedByName(''); setLamaSignerRelation('Self'); setLamaSignatureDataUrl(null);
                                    setLamaOpen(true);
                                    consentApi.getTemplates('LAMA').then(t => setLamaTemplateId(t[0]?.consentTemplateId ?? '')).catch(() => setLamaTemplateId(''));
                                }}>
                                    Left without treatment
                                </Button>
                                <Button className="h-11 sm:h-10 bg-amber-600 hover:bg-amber-700 font-semibold" onClick={() => { setDischargeNotes(''); setDischargeOpen(true); }}>
                                    <LogOut className="h-4 w-4 mr-2" /> Discharge now
                                </Button>
                            </div>
                        </div>
                    )}

                </aside>
            </div>

            <DischargeDictationDialog open={dictateOpen} onOpenChange={setDictateOpen} admissionId={admission.admissionId} onResult={handleDictation} />

            <Dialog open={shareOpen} onOpenChange={setShareOpen}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Share discharge summary</DialogTitle>
                        <DialogDescription>Scan to view as a PDF on any phone, anytime — or send it straight to WhatsApp.</DialogDescription>
                    </DialogHeader>
                    {shareBusy ? (
                        <div className="py-10 flex flex-col items-center justify-center gap-2 text-sm text-slate-400">
                            <Loader2 className="h-5 w-5 animate-spin" /> Preparing the shareable link…
                        </div>
                    ) : shareUrl ? (
                        <div className="flex flex-col items-center gap-4 py-2">
                            <div className="p-3 rounded-xl border border-slate-200 bg-white">
                                <QRCodeSVG value={shareUrl} size={168} level="H" />
                            </div>
                            <div className="flex items-center gap-2 w-full">
                                <Input value={shareUrl} readOnly className="h-10 text-xs font-mono" />
                                <Button variant="outline" size="sm" className="h-10 shrink-0" onClick={copyShareLink}><Copy className="h-3.5 w-3.5" /></Button>
                            </div>
                            <Button className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 font-semibold" disabled={whatsAppBusy} onClick={sendViaWhatsApp}>
                                {whatsAppBusy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <MessageCircle className="h-4 w-4 mr-2" />} Send via WhatsApp
                            </Button>
                        </div>
                    ) : null}
                </DialogContent>
            </Dialog>

            <Dialog open={customizeOpen} onOpenChange={setCustomizeOpen}>
                <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Customize discharge summary fields</DialogTitle>
                        <DialogDescription>Applies to the discharge summaries of {admission.primaryDoctorName || 'this consultant'} at this hospital — the form and the printout.</DialogDescription>
                    </DialogHeader>
                    {/* Edit the same layout this screen and the printout read: the admitting consultant's. */}
                    <DischargeFieldLayoutEditor overrideDoctorId={layoutDoctorId || undefined} doctorName={admission.primaryDoctorName} />
                </DialogContent>
            </Dialog>

            <DischargePreviewModal
                open={previewOpen}
                onOpenChange={setPreviewOpen}
                options={previewOptions}
                fileName={`discharge-summary-${admission.admissionNo}.pdf`}
            />

            <InkDischargePad
                open={inkDischargeOpen}
                onClose={() => setInkDischargeOpen(false)}
                templateUrl={inkDischargeTemplateUrl}
                admissionId={admission.admissionId}
                patientId={admission.patientId || ''}
                hospitalId={hospitalId}
                doctorId={admission.primaryDoctorId || ''}
                patientName={admission.patientName || undefined}
                patientAge={admission.patientAge != null ? String(admission.patientAge) : undefined}
                onSaved={() => toast({ title: 'Discharge note saved', description: 'Filed as a PDF in the admission documents.' })}
            />

            <Dialog open={signOpen} onOpenChange={setSignOpen}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Sign discharge summary?</DialogTitle>
                        <DialogDescription>This locks the summary from further edits.</DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <Button variant="ghost" className="h-11 sm:h-10" onClick={() => setSignOpen(false)}>Cancel</Button>
                        <Button disabled={signing} className="h-11 sm:h-10 bg-amber-600 hover:bg-amber-700" onClick={confirmSign}>
                            {signing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />} Sign & finalize
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={enhancementMode !== null} onOpenChange={open => { if (!open) setEnhancementMode(null); }}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>{enhancementMode === 'approve' ? 'Record enhancement approval' : 'Request sanction enhancement'}</DialogTitle>
                        <DialogDescription>
                            {enhancementMode === 'approve'
                                ? 'Confirm the amount the insurer/TPA sanctioned. Leave as-is if it matches what was requested.'
                                : 'Manual internal tracking only — record the new total sanctioned amount being requested from the insurer/TPA.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div>
                        <Label className="text-xs font-semibold text-slate-700">
                            {enhancementMode === 'approve' ? 'Approved sanctioned amount' : 'Requested sanctioned amount'}
                        </Label>
                        <Input type="number" min={0} value={enhancementAmount} onChange={e => setEnhancementAmount(e.target.value)} className="h-9 mt-1" placeholder="₹" />
                    </div>
                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <Button variant="ghost" className="h-11 sm:h-10" onClick={() => setEnhancementMode(null)}>Cancel</Button>
                        <Button disabled={enhancementBusy} className="h-11 sm:h-10 bg-amber-600 hover:bg-amber-700" onClick={submitEnhancement}>
                            {enhancementBusy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />} Save
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={dischargeOpen} onOpenChange={setDischargeOpen}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Discharge {admission.patientName || 'patient'}?</DialogTitle>
                        <DialogDescription>This closes the admission and releases the bed.</DialogDescription>
                    </DialogHeader>
                    <div>
                        <Label className="text-xs font-semibold text-slate-700">Discharge notes</Label>
                        <Textarea rows={3} value={dischargeNotes} onChange={e => setDischargeNotes(e.target.value)} className="text-sm mt-1" placeholder="Optional" />
                    </div>
                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <Button variant="ghost" className="h-11 sm:h-10" onClick={() => setDischargeOpen(false)}>Cancel</Button>
                        <Button disabled={dischargeBusy} className="h-11 sm:h-10 bg-amber-600 hover:bg-amber-700" onClick={confirmDischarge}>
                            {dischargeBusy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />} Confirm discharge
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={lamaOpen} onOpenChange={setLamaOpen}>
                <DialogContent className="max-w-sm max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{admission.patientName || 'Patient'} left without treatment?</DialogTitle>
                        <DialogDescription>Records the admission as LAMA (left against medical advice), closes it, and releases the bed. This cannot be undone.</DialogDescription>
                    </DialogHeader>
                    <div>
                        <Label className="text-xs font-semibold text-slate-700">Reason</Label>
                        <Textarea rows={3} value={lamaReason} onChange={e => setLamaReason(e.target.value)} className="text-sm mt-1" placeholder="Optional" />
                    </div>
                    {lamaTemplateId ? (
                        <>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <Label className="text-[11px] font-semibold text-slate-600">Signed by</Label>
                                    <Input value={lamaSignedByName} onChange={e => setLamaSignedByName(e.target.value)} className="h-9 mt-1" />
                                </div>
                                <div>
                                    <Label className="text-[11px] font-semibold text-slate-600">Relation</Label>
                                    <select value={lamaSignerRelation} onChange={e => setLamaSignerRelation(e.target.value)} className="h-9 mt-1 w-full text-sm border border-slate-200 rounded-lg px-2 bg-white">
                                        {['Self', 'Father', 'Mother', 'Spouse', 'Guardian', 'Other'].map(r => <option key={r} value={r}>{r}</option>)}
                                    </select>
                                </div>
                            </div>
                            <SignaturePad onChange={setLamaSignatureDataUrl} />
                            <p className="text-[11px] text-slate-400">Signature is optional but recommended — it's attached as a LAMA consent record documenting that the risks of leaving early were explained.</p>
                        </>
                    ) : (
                        <p className="text-[11px] text-amber-600">No LAMA consent template is configured for this hospital yet — this will only record the reason above.</p>
                    )}
                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <Button variant="ghost" className="h-11 sm:h-10" onClick={() => setLamaOpen(false)}>Cancel</Button>
                        <Button disabled={lamaBusy} className="h-11 sm:h-10 bg-rose-600 hover:bg-rose-700" onClick={confirmLama}>
                            {lamaBusy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />} Confirm
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

/** A signed summary's medicines, as they print: one plain line each. The editor's greyed-out
 * inputs cut the values short and read as if nothing had been saved. */
const SignedMedicationList: React.FC<{ label: string; meds: SaveDischargeSummaryFields['medications'] }> = ({ label, meds }) => {
    const rows = (meds ?? []).filter(m => m.medicineName?.trim());
    return (
        <div className="flex flex-col h-full">
            <Label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">{label}</Label>
            <div className="flex-1 bg-slate-50/50 border border-slate-100 rounded-xl p-4 shadow-sm">
                {rows.length === 0 ? (
                    <p className="text-base text-slate-400 italic">No discharge medicines.</p>
                ) : (
                    <ol className="space-y-1.5 list-decimal pl-5">
                        {rows.map((m, i) => (
                            <li key={`${m.medicineName}-${i}`} className="text-base text-slate-800">
                                <span className="font-semibold">{m.medicineName}</span>
                                {[m.dosage, m.route, m.frequency, m.durations].filter(x => x?.trim()).map(x => <span key={x}> · {x}</span>)}
                                {m.instructions?.trim() && <span className="text-slate-500"> · {m.instructions}</span>}
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </div>
    );
};

const Field: React.FC<{ label: string; value?: string; readOnly: boolean; onChange: (v: string) => void }> = ({ label, value, readOnly, onChange }) => (
    <div className="flex flex-col h-full">
        <Label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">{label}</Label>
        {readOnly ? (
            <div className="flex-1 bg-slate-50/50 border border-slate-100 rounded-xl p-3.5 shadow-sm">
                <p className="text-base text-slate-800 font-medium">{value || '—'}</p>
            </div>
        ) : (
            <div className="relative">
                <div className="absolute top-1.5 right-1.5 z-10">
                    <FieldTranslationTool text={value ?? ''} onTranslated={onChange} />
                </div>
                <Input
                    value={value ?? ''}
                    onChange={e => onChange(e.target.value)}
                    className="h-12 text-base bg-slate-50 border-slate-200 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-shadow rounded-xl pr-8"
                />
            </div>
        )}
    </div>
);

const TextField: React.FC<{ label: string; value?: string; readOnly: boolean; onChange: (v: string) => void; rows?: number }> = ({ label, value, readOnly, onChange, rows = 3 }) => (
    <div className="flex flex-col h-full">
        <Label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">{label}</Label>
        {readOnly ? (
            <div className="flex-1 bg-slate-50/50 border border-slate-100 rounded-xl p-4 shadow-sm">
                <p className={cn('text-base text-slate-800 whitespace-pre-wrap font-medium', !value && 'text-slate-400 italic')}>{value || '—'}</p>
            </div>
        ) : (
            <div className="relative">
                <div className="absolute top-2 right-2 z-10">
                    <FieldTranslationTool text={value ?? ''} onTranslated={onChange} />
                </div>
                <Textarea
                    rows={rows}
                    value={value ?? ''}
                    onChange={e => onChange(e.target.value)}
                    className="text-base leading-relaxed bg-slate-50 border-slate-200 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-shadow rounded-xl pr-8"
                />
            </div>
        )}
    </div>
);
