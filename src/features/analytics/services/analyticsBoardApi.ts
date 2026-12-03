import { apiClient } from '@/services/axiosClient';
import { API_ENDPOINTS } from '@/app/api';

// ---- Hospital growth -------------------------------------------------------------------------

export interface GrowthPoint { date: string; count: number }
export interface GrowthDriver { what: string; effectPercent: number }
export interface GrowthSpecialty { name: string; forecast: number; changePercent: number | null }

export interface GrowthForecast {
    key: 'day' | 'week' | 'month';
    days: number;
    total: number;
    low: number;
    high: number;
    newPatients: number;
    admissions: number;
    noShows: number;
    priorPeriodTotal: number;
    changeVsPriorPercent: number | null;
    drivers: GrowthDriver[];
    lastForecast: number | null;
    lastActual: number | null;
    lastErrorPercent: number | null;
    averageErrorPercent: number | null;
    backtestCount: number;
    history: GrowthPoint[];
    projected: GrowthPoint[];
    bySpecialty: GrowthSpecialty[];
}

export interface GrowthArea {
    label: string;
    pincode: string | null;
    city: string | null;
    district: string | null;
    state: string | null;
    patients90Days: number;
    visits90Days: number;
    growthPercent: number | null;
    nextMonthForecast: number;
    topSpecialty: string | null;
    searches90Days: number | null;
    bookedOnline90Days: number;
    topSearchedNeed: string | null;
    locality: string | null;
    latitude: number | null;
    longitude: number | null;
}

export interface GrowthDistrict {
    district: string;
    state: string | null;
    visits90Days: number;
    patients90Days: number;
    growthPercent: number | null;
    sharePercent: number;
    nextMonthForecast: number;
    topPlaces: string[];
}

export interface GrowthSegment {
    kind: 'opd' | 'ipd';
    dimension: 'sex' | 'age';
    segment: string;
    last30Days: number;
    next7Days: number;
    next30Days: number;
    changePercent: number | null;
    sharePercent: number;
}

export interface GrowthIpdCategory {
    grouping: 'specialty' | 'condition';
    category: string;
    admissions90Days: number;
    previous90Days: number;
    growthPercent: number | null;
    next30Forecast: number;
    malePercent: number | null;
    femalePercent: number | null;
    over60Percent: number | null;
    under18Percent: number | null;
    averageStayDays: number | null;
    commonDiagnoses: string[];
}

export interface GrowthDemandGap {
    city: string;
    state: string | null;
    searches90Days: number;
    visitsHere90Days: number;
    bookedOnlineHere90Days: number;
    topSearchedNeed: string | null;
}

export interface GrowthAgeBand { band: string; male: number; female: number; other: number }
export interface GrowthSeason { specialty: string; monthIndex: (number | null)[] }
export interface GrowthKpi {
    key: string;
    label: string;
    value: number | null;
    unit: 'count' | 'percent' | 'inr';
    change: number | null;
    changeUnit: 'percent' | 'points';
    higherIsBetter: boolean;
    note: string;
}
export interface GrowthJourneyStep { step: string; medianMinutes: number | null; samples: number }
export interface GrowthBusyHour { dayOfWeek: number; hour: number; predicted: number; medianWaitMinutes: number | null }
export interface GrowthSuggestion { kind: string; title: string; evidence: string }

export interface HospitalGrowthData {
    asOf: string;
    forecasts: GrowthForecast[];
    areas: GrowthArea[];
    pyramid: GrowthAgeBand[];
    seasonality: GrowthSeason[];
    kpis: GrowthKpi[];
    journey: GrowthJourneyStep[];
    busyHours: GrowthBusyHour[];
    suggestions: GrowthSuggestion[];
    demandGaps: GrowthDemandGap[];
    districts: GrowthDistrict[];
    segments: GrowthSegment[];
    ipdMix: GrowthIpdCategory[];
}

// ---- Clinical --------------------------------------------------------------------------------

export type RiskBand = 'High' | 'Medium' | 'Low–medium' | 'Low';

export interface ClinicalPoint { label: string; detail: string; points: number; source: string; at: string | null }
export interface ClinicalScorePoint { at: string; news2: number; total: number }

export interface ClinicalWorklistRow {
    admissionId: string;
    patientId: string;
    patientName: string | null;
    age: number | null;
    sex: string | null;
    diagnosis: string | null;
    bed: string | null;
    inIcu: boolean;
    dayOfStay: number;
    news2: number;
    score: number;
    band: RiskBand;
    chancePercent: number | null;
    sepsisFlag: boolean;
    lastObservationAt: string | null;
    /** Latest observations are over 24 h old: the score describes the patient back then. */
    stale?: boolean;
    topDrivers: ClinicalPoint[];
    last24h: ClinicalScorePoint[];
    laceScore: number;
    laceBand: RiskBand;
}

export interface ClinicalAttention {
    key: string;
    label: string;
    count: number;
    hint: string;
    tone: 'critical' | 'warning' | 'info';
    admissionIds: string[];
}

export interface ClinicalOutcome {
    key: string;
    label: string;
    value: number | null;
    previous: number | null;
    unit: 'count' | 'percent' | 'days';
    higherIsBetter: boolean;
    weekly: number[];
    note: string;
}

export interface ClinicalModelSummary {
    key: string;
    name: string;
    trust: 'Reliable' | 'Fair' | 'Weak' | 'Learning';
    headline: string;
    detail: string;
    caughtPercent: number | null;
}

export interface ClinicalBoardData {
    asOf: string;
    attention: ClinicalAttention[];
    worklist: ClinicalWorklistRow[];
    outcomes: ClinicalOutcome[];
    models: ClinicalModelSummary[];
}

export interface ClinicalCalibration {
    label: string;
    minScore: number;
    maxScore: number;
    scores: number;
    followedByEvent: number;
    observedPercent: number | null;
}

export interface ClinicalFeedbackSummary { agree: number; alreadyKnew: number; disagree: number; recentReasons: string[] }

export interface PatientRiskExplanation {
    patient: ClinicalWorklistRow;
    assessedAt: string;
    dataUpTo: string | null;
    points: ClinicalPoint[];
    missing: string[];
    protocol: string;
    qsofaCount: number;
    calibration: ClinicalCalibration[];
    chanceBucket: string | null;
    calibrationDays?: number;
    dataUsed: { item: string; value: string; at: string | null; source: string; abnormal: boolean }[];
    overStay: ClinicalScorePoint[];
    events: { at: string; kind: string; detail: string }[];
    feedback: ClinicalFeedbackSummary;
}

export interface ClinicalTrackRecord {
    key: string;
    name: string;
    method: string;
    from: string;
    to: string;
    kpis: { label: string; value: string; note: string }[];
    calibration: ClinicalCalibration[];
    months: { month: string; events: number; caught: number; caughtPercent: number | null }[];
    misses: { admissionId: string; patient: string; what: string; at: string; scoreBefore: string; whyMissed: string }[];
    feedback: ClinicalFeedbackSummary;
    summary: ClinicalModelSummary;
}

interface Envelope<T> { success: boolean; message: string; data: T | null }

const unwrap = <T,>(r: Envelope<T>): T => {
    if (!r?.success || r.data == null) throw new Error(r?.message || 'The server did not return analytics.');
    return r.data;
};

export const analyticsBoardApi = {
    growth: async (hospitalId: string) =>
        unwrap(await apiClient.get<Envelope<HospitalGrowthData>>(API_ENDPOINTS.HOSPITALS.GET_GROWTH_ANALYTICS(hospitalId))),
    clinical: async (hospitalId: string) =>
        unwrap(await apiClient.get<Envelope<ClinicalBoardData>>(API_ENDPOINTS.HOSPITALS.GET_CLINICAL_BOARD(hospitalId))),
    patientRisk: async (hospitalId: string, admissionId: string) =>
        unwrap(await apiClient.get<Envelope<PatientRiskExplanation>>(API_ENDPOINTS.HOSPITALS.GET_PATIENT_RISK(hospitalId, admissionId))),
    trackRecord: async (hospitalId: string, days = 90) =>
        unwrap(await apiClient.get<Envelope<ClinicalTrackRecord[]>>(API_ENDPOINTS.HOSPITALS.GET_CLINICAL_TRACK_RECORD(hospitalId, days))),
    saveFeedback: async (body: { hospitalId: string; admissionId: string; modelKey: string; score?: number; band?: string; response: 'AGREE' | 'KNEW' | 'DISAGREE'; reason?: string }) => {
        const r = await apiClient.post<{ success: boolean; message: string }>(API_ENDPOINTS.HOSPITALS.SAVE_CLINICAL_FEEDBACK, body);
        if (!r?.success) throw new Error(r?.message || 'Could not save your answer.');
        return r;
    },
};
