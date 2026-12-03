import React, { useState } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('../services/admissionApi', async () => {
    const actual = await vi.importActual<typeof import('../services/admissionApi')>('../services/admissionApi');
    return { ...actual, admissionApi: { ...actual.admissionApi, lookupPincode: vi.fn() } };
});

import { admissionApi } from '../services/admissionApi';
import { AddressCard, EMPTY_FORM, formatAddress, type FormState } from './AdmitPatientSheet';

const Harness: React.FC<{ start?: Partial<FormState>; onChange?: (f: FormState) => void }> = ({ start, onChange }) => {
    const [form, setForm] = useState<FormState>({ ...EMPTY_FORM, ...start });
    onChange?.(form);
    return <AddressCard form={form} setForm={setForm} />;
};

describe('admission address', () => {
    beforeEach(() => vi.mocked(admissionApi.lookupPincode).mockReset());

    it('fills district and state from a pincode', async () => {
        vi.mocked(admissionApi.lookupPincode).mockResolvedValue({ district: 'Kishanganj', state: 'Bihar', locality: 'Bahadurganj' });
        let last: FormState | null = null;
        render(<Harness onChange={f => { last = f; }} />);
        fireEvent.change(screen.getByPlaceholderText('6 digits'), { target: { value: '855101' } });
        await waitFor(() => expect(last!.district).toBe('Kishanganj'));
        expect(last!.state).toBe('Bihar');
        expect(screen.getByText('Bahadurganj, Kishanganj')).toBeInTheDocument();
        expect(admissionApi.lookupPincode).toHaveBeenCalledWith('855101');
    });

    it('never overwrites a district typed by hand', async () => {
        vi.mocked(admissionApi.lookupPincode).mockResolvedValue({ district: 'Kishanganj', state: 'Bihar', locality: 'Belwa' });
        let last: FormState | null = null;
        render(<Harness start={{ district: 'Purnia' }} onChange={f => { last = f; }} />);
        fireEvent.change(screen.getByPlaceholderText('6 digits'), { target: { value: '8551o7x' } });
        expect(admissionApi.lookupPincode).not.toHaveBeenCalled(); // only 5 digits survive
        fireEvent.change(screen.getByPlaceholderText('6 digits'), { target: { value: '855107' } });
        await waitFor(() => expect(last!.state).toBe('Bihar'));
        expect(last!.district).toBe('Purnia');
    });

    it('says when a pincode is unknown', async () => {
        vi.mocked(admissionApi.lookupPincode).mockResolvedValue(null);
        render(<Harness />);
        fireEvent.change(screen.getByPlaceholderText('6 digits'), { target: { value: '999999' } });
        expect(await screen.findByText(/not found in India Post/)).toBeInTheDocument();
    });

    it('writes the address as one readable line', () => {
        expect(formatAddress({ ...EMPTY_FORM, address: 'Ward 7, Belwa', block: 'Bahadurganj', district: 'Kishanganj', state: 'Bihar', pincode: '855101' }))
            .toBe('Ward 7, Belwa · Bahadurganj block, Kishanganj district · Bihar 855101, India');
        expect(formatAddress(EMPTY_FORM)).toBeNull();
    });
});
