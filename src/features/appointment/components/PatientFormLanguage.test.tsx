import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';

// The ABHA strip talks to the server and to two wizards; here they are stand-ins.
vi.mock('@/features/abdm/services/abdmApi', () => ({ abdmApi: { getProfileShares: vi.fn().mockResolvedValue({ items: [] }) } }));
vi.mock('@/features/abdm/components/LinkExistingAbhaWizard', () => ({ LinkExistingAbhaWizard: () => null }));
vi.mock('@/features/abdm/components/CreateAbhaWizard', () => ({ CreateAbhaWizard: () => null }));

import { PatientMoreDetails, type MoreDetailsValues } from './PatientMoreDetails';
import { AbhaStrip } from '@/features/abdm/components/AbhaStrip';

const empty: MoreDetailsValues = {
  bloodGroup: '', alternateMobile: '', email: '',
  emergencyContactName: '', emergencyContactRelation: '', emergencyContactPhone: '',
};

const instance = (lng: 'en' | 'hi') => {
  const i = i18next.createInstance();
  i.init({ lng, fallbackLng: 'en', resources: { en: { translation: en }, hi: { translation: hi } }, interpolation: { escapeValue: false } });
  return i;
};

describe('Phase A texts in Hindi and in English', () => {
  it('shows the More details block in Hindi, with the values still sent in English', () => {
    render(
      <I18nextProvider i18n={instance('hi')}>
        <PatientMoreDetails values={{ ...empty, email: 'a@b.com' }} onChange={() => {}} />
      </I18nextProvider>,
    );
    expect(screen.getByRole('button', { name: /अधिक जानकारी \(वैकल्पिक\)/ })).toBeInTheDocument();
    expect(screen.getByText('रक्त समूह')).toBeInTheDocument();
    expect(screen.getByText('वैकल्पिक मोबाइल')).toBeInTheDocument();
    expect(screen.getByText('ईमेल')).toBeInTheDocument();
    expect(screen.getByText('आपातकालीन संपर्क')).toBeInTheDocument();
    expect(screen.getByText('संपर्क का नाम')).toBeInTheDocument();
    expect(screen.getByText('संबंध')).toBeInTheDocument();
    expect(screen.getByText('फ़ोन')).toBeInTheDocument();
    expect(screen.getByLabelText('वैकल्पिक मोबाइल')).toHaveAttribute('placeholder', 'वैकल्पिक');
    expect(screen.queryByText('Blood Group')).not.toBeInTheDocument();
  });

  it('keeps the More details block in English when English is chosen', () => {
    render(
      <I18nextProvider i18n={instance('en')}>
        <PatientMoreDetails values={{ ...empty, email: 'a@b.com' }} onChange={() => {}} />
      </I18nextProvider>,
    );
    expect(screen.getByText('Blood Group')).toBeInTheDocument();
    expect(screen.getByText('Emergency Contact')).toBeInTheDocument();
    expect(screen.getByLabelText('Alternate Mobile')).toHaveAttribute('placeholder', 'Optional');
  });

  it('shows the Patient Search & ABHA strip in Hindi', () => {
    render(
      <I18nextProvider i18n={instance('hi')}>
        <AbhaStrip hospitalId="h1" abhaId="" onVerified={vi.fn()} onClear={vi.fn()} search={<input aria-label="search" />} />
      </I18nextProvider>,
    );
    expect(screen.getByText('मरीज़ खोज और ABHA (हेल्थ आईडी)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ABHA QR स्कैन करें/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ABHA सत्यापित करें/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ABHA बनाएँ/ })).toBeInTheDocument();
  });

  it('shows the ABHA verified status in Hindi and in English', () => {
    const verified = { abhaNumber: '91-1111-2222-3333', source: 'otp' as const };
    const { unmount } = render(
      <I18nextProvider i18n={instance('hi')}>
        <AbhaStrip hospitalId="h1" abhaId="91-1111-2222-3333" verified={verified} onVerified={vi.fn()} onClear={vi.fn()} search={<input aria-label="search" />} />
      </I18nextProvider>,
    );
    expect(screen.getByText('ABHA सत्यापित')).toBeInTheDocument();
    unmount();
    render(
      <I18nextProvider i18n={instance('en')}>
        <AbhaStrip hospitalId="h1" abhaId="91-1111-2222-3333" verified={verified} onVerified={vi.fn()} onClear={vi.fn()} search={<input aria-label="search" />} />
      </I18nextProvider>,
    );
    expect(screen.getByText('ABHA verified')).toBeInTheDocument();
  });
});

describe('Phase A translation keys exist in both language files', () => {
  const get = (o: unknown, path: string): unknown => path.split('.').reduce<unknown>((acc, k) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[k] : undefined), o);
  const keys = [
    'bookingPopup.currentSelection',
    'patientForm.timeline.freeSinceShort',
    'patientForm.abhaStrip.title', 'patientForm.abhaStrip.scan', 'patientForm.abhaStrip.verify', 'patientForm.abhaStrip.create', 'patientForm.abhaStrip.verified', 'patientForm.abhaStrip.linked',
    'patientForm.moreDetails.title', 'patientForm.moreDetails.hint', 'patientForm.moreDetails.filled',
    'patientForm.moreDetails.bloodGroup', 'patientForm.moreDetails.selectBloodGroup', 'patientForm.moreDetails.unknownBloodGroup',
    'patientForm.moreDetails.alternateMobile', 'patientForm.moreDetails.email', 'patientForm.moreDetails.emergencyContact',
    'patientForm.moreDetails.contactName', 'patientForm.moreDetails.contactNamePlaceholder', 'patientForm.moreDetails.relation',
    'patientForm.moreDetails.select', 'patientForm.moreDetails.phone', 'patientForm.moreDetails.optional',
    ...['Spouse', 'Parent', 'Child', 'Sibling', 'Relative', 'Friend', 'Guardian', 'Other'].map(r => `patientForm.moreDetails.relations.${r}`),
  ];

  it.each(keys)('%s has English and Hindi text', (key) => {
    const e = get(en, key), h = get(hi, key);
    expect(typeof e).toBe('string');
    expect(typeof h).toBe('string');
    expect((h as string).length).toBeGreaterThan(0);
  });

  it('the Hindi text really is Hindi (Devanagari) for the labels', () => {
    for (const key of keys.filter(k => !k.includes('abhaStrip'))) {
      expect(get(hi, key) as string).toMatch(/[ऀ-ॿ]/);
    }
  });

  it('the count placeholder survives translation', () => {
    expect(get(hi, 'patientForm.moreDetails.filled') as string).toContain('{{count}}');
  });
});
