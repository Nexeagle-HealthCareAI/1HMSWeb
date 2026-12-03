import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { AreaMap } from './AreaMap';
import type { GrowthArea } from '../services/analyticsBoardApi';

const area = (label: string, locality: string, visits: number, lat: number, lon: number, growth: number | null): GrowthArea => ({
    label, pincode: label.split(' · ')[1] ?? null, city: locality, district: 'Purnia', state: 'Bihar', patients90Days: 1, visits90Days: visits,
    growthPercent: growth, nextMonthForecast: 2, topSpecialty: 'Rhinology', searches90Days: 0, bookedOnline90Days: 0, topSearchedNeed: null,
    locality, latitude: lat, longitude: lon,
});

const areas = [
    area('Purnia · 854301', 'Purnia', 6, 25.78, 87.47, null),
    area('Kasba · 854330', 'Kasba', 4, 25.85, 87.53, -33),
];

describe('AreaMap', () => {
    it('labels the busiest areas on the map and has a legend', async () => {
        render(<AreaMap areas={areas} />);
        // Both areas are in Purnia district, so each label names its own place.
        expect(await screen.findByText('Purnia ·', { exact: false })).toBeInTheDocument();
        expect(screen.getByText('Kasba ·', { exact: false })).toBeInTheDocument();
        expect(screen.getByText('bigger circle, more visits', { exact: false })).toBeInTheDocument();
    });

    it('opens a larger map with every area listed', async () => {
        render(<AreaMap areas={areas} />);
        fireEvent.click(screen.getByRole('button', { name: /Larger map/ }));
        const dialog = await screen.findByRole('dialog');
        const items = within(dialog).getAllByRole('listitem');
        expect(items).toHaveLength(2);
        expect(items[0]).toHaveTextContent('Purnia · 854301');
        fireEvent.click(within(items[1]).getByRole('button'));
        expect(within(items[1]).getByRole('button').className).toContain('bg-brand-50');
    });

    it('puts areas on the same spot into one circle', async () => {
        const same = [area('Purnia · 854301', 'Purnea', 6, 25.78, 87.47, null), area('Purnia', 'Purnia', 1, 25.781, 87.471, null)];
        render(<AreaMap areas={same} />);
        expect(await screen.findByText('7')).toBeInTheDocument(); // one label, visits added
        fireEvent.click(screen.getByRole('button', { name: /Larger map/ }));
        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getAllByRole('listitem')).toHaveLength(1);
        expect(within(dialog).getByText('Purnia (2 areas)')).toBeInTheDocument();
        expect(screen.queryByText(/could not be placed/)).toBeNull();
    });

    it('says when there are no addresses', () => {
        render(<AreaMap areas={[]} />);
        expect(screen.getByText(/No patient addresses/)).toBeInTheDocument();
    });
});
