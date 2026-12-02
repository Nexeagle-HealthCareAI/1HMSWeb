import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ClinicalBoardData, HospitalGrowthData } from '../services/analyticsBoardApi';

vi.mock('../services/analyticsBoardApi', async () => {
    const actual = await vi.importActual<typeof import('../services/analyticsBoardApi')>('../services/analyticsBoardApi');
    return { ...actual, analyticsBoardApi: { clinical: vi.fn(), growth: vi.fn(), patientRisk: vi.fn(), trackRecord: vi.fn(), saveFeedback: vi.fn() } };
});
vi.mock('./AreaMap', () => ({ AreaMap: () => <div>map</div>, growthColour: () => '#000' }));

import { analyticsBoardApi } from '../services/analyticsBoardApi';
import { ClinicalBoard } from './ClinicalBoard';
import { GrowthBoard } from './GrowthBoard';

const wrap = (ui: React.ReactElement) =>
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

const row = (id: string, name: string, band: 'High' | 'Low', score: number) => ({
    admissionId: id, patientId: id.toUpperCase(), patientName: name, age: 68, sex: 'Male', diagnosis: 'Pneumonia', bed: 'GW-12', inIcu: false,
    dayOfStay: 3, news2: score, score, band, chancePercent: band === 'High' ? 31 : null, sepsisFlag: false, lastObservationAt: '2026-12-02T13:00:00Z',
    topDrivers: band === 'High' ? [{ label: 'Breathing rate', detail: '26 /min', points: 3, source: 'NEWS2 chart', at: null }] : [],
    last24h: [{ at: '2026-12-02T01:00:00Z', news2: 2, total: 2 }, { at: '2026-12-02T13:00:00Z', news2: score, total: score }],
    laceScore: 8, laceBand: 'Medium' as const,
});

const board: ClinicalBoardData = {
    asOf: '2026-12-02T14:00:00Z',
    attention: [
        { key: 'worse', label: 'Getting worse now', count: 1, hint: 'NEWS2 5 or more', tone: 'critical', admissionIds: ['a1'] },
        { key: 'sepsis', label: 'Sepsis screen positive', count: 0, hint: '', tone: 'critical', admissionIds: [] },
    ],
    worklist: [row('a1', 'Ramesh Yadav', 'High', 10), row('a2', 'Farzana Begum', 'Low', 0)],
    outcomes: [{ key: 'rrt', label: 'Rapid-response calls', value: 3, previous: 5, unit: 'count', higherIsBetter: false, weekly: [1, 0, 1, 1], note: '' }],
    models: [{ key: 'deterioration', name: 'Getting worse in the next 24 h', trust: 'Learning', headline: 'Warned about 1 of 1 patients who got worse.', detail: '', caughtPercent: 100 }],
};

describe('clinical board', () => {
    beforeEach(() => vi.mocked(analyticsBoardApi.clinical).mockResolvedValue(board));

    it('lists inpatients by risk with the reason and the local percentage', async () => {
        wrap(<ClinicalBoard hospitalId="h1" />);
        expect(await screen.findByText('Ramesh Yadav')).toBeInTheDocument();
        expect(screen.getByText(/Breathing rate 26 \/min/)).toBeInTheDocument();
        expect(screen.getByText(/31% here/)).toBeInTheDocument();
        expect(screen.getByText('Warned about 1 of 1 patients who got worse.')).toBeInTheDocument();
        expect(screen.getByText('−2')).toBeInTheDocument(); // 5 → 3 rapid-response calls, fewer is good
    });

    it('filters the list to the patients behind an attention count', async () => {
        wrap(<ClinicalBoard hospitalId="h1" />);
        fireEvent.click(await screen.findByRole('button', { name: /Getting worse now/ }));
        const table = screen.getByRole('table');
        expect(within(table).getByText('Ramesh Yadav')).toBeInTheDocument();
        expect(within(table).queryByText('Farzana Begum')).toBeNull();
    });
});

const growth: HospitalGrowthData = {
    asOf: '2026-12-02',
    forecasts: (['day', 'week', 'month'] as const).map((key, i) => ({
        key, days: [1, 7, 30][i], total: [140, 880, 3700][i], low: [128, 820, 3480][i], high: [156, 950, 3990][i], newPatients: 30, admissions: 6, noShows: 18,
        priorPeriodTotal: 100, changeVsPriorPercent: 9, drivers: [{ what: 'Recent trend', effectPercent: 4 }], lastForecast: 131, lastActual: 137, lastErrorPercent: -4.4,
        averageErrorPercent: 6, backtestCount: 8, history: [{ date: '2026-11-30', count: 120 }, { date: '2026-12-01', count: 137 }], projected: [], bySpecialty: [{ name: 'Paediatrics', forecast: 29, changePercent: 18 }],
    })),
    areas: [{ label: 'Old town · 855107', pincode: '855107', city: 'Old town', district: null, state: null, patients90Days: 300, visits90Days: 920, growthPercent: 2, nextMonthForecast: 318, topSpecialty: 'General medicine' }],
    pyramid: [{ band: '70+', male: 3, female: 4, other: 0 }],
    seasonality: [{ specialty: 'Paediatrics', monthIndex: Array(12).fill(1) }],
    kpis: [{ key: 'newPatients', label: 'New patients, last 30 days', value: 742, unit: 'count', change: 14, changeUnit: 'percent', higherIsBetter: true, note: '' }],
    journey: [{ step: 'Waiting for the doctor', medianMinutes: 29, samples: 120 }],
    busyHours: [{ dayOfWeek: 1, hour: 10, predicted: 12, medianWaitMinutes: 41 }],
    suggestions: [{ kind: 'wait', title: 'Add OPD cover on Mondays around 10:00', evidence: 'Patients wait a median 41 minutes.' }],
};

describe('hospital growth board', () => {
    beforeEach(() => vi.mocked(analyticsBoardApi.growth).mockResolvedValue(growth));

    it('switches forecast period and says how close the last forecast came', async () => {
        wrap(<GrowthBoard hospitalId="h1" />);
        expect((await screen.findAllByText('880')).length).toBeGreaterThan(0);
        expect(screen.getByText(/forecast 131, actual 137/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('tab', { name: 'Next 30 days' }));
        expect(screen.getAllByText('3,700').length).toBeGreaterThan(0);
        expect(screen.getByText('Old town · 855107')).toBeInTheDocument();
        expect(screen.getByText('Add OPD cover on Mondays around 10:00')).toBeInTheDocument();
    });
});
