import { beforeEach, describe, expect, it } from 'vitest';
import { emptyQuickHospital } from '@/features/auth/components/HospitalQuickSetup';
import { clearSignupDraft, hasSignupDraft, loadSignupDraft, saveSignupDraft, type SignupDraft } from './registrationDraft';

const NOW = 1_800_000_000_000;

const verified = (patch: Partial<SignupDraft> = {}): SignupDraft => ({
  step: 3, userType: 'Doctor & Admin', mobile: '9876543210', fullName: 'Anita Sharma', email: 'anita@example.com',
  hospital: { ...emptyQuickHospital(), name: 'City Care Clinic' }, verified: true, signupToken: 'signup-token', tokenExpiresAt: NOW + 60_000, ...patch,
});

describe('new sign-up draft (same tab only)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('resumes where the person was while the proof of the number is good', () => {
    saveSignupDraft(verified({ step: 5 }));
    expect(hasSignupDraft()).toBe(true);
    expect(loadSignupDraft(NOW)).toMatchObject({ step: 5, verified: true, signupToken: 'signup-token', fullName: 'Anita Sharma' });
  });

  it('keeps the entries but asks to verify again once the proof has expired', () => {
    saveSignupDraft(verified({ step: 5, tokenExpiresAt: NOW - 1 }));
    const draft = loadSignupDraft(NOW);
    expect(draft).toMatchObject({ step: 1, verified: false, signupToken: null, tokenExpiresAt: null });
    expect(draft).toMatchObject({ mobile: '9876543210', fullName: 'Anita Sharma', email: 'anita@example.com' });
    expect(draft?.hospital.name).toBe('City Care Clinic');
  });

  it('treats a missing token as not verified', () => {
    saveSignupDraft(verified({ signupToken: null }));
    expect(loadSignupDraft(NOW)).toMatchObject({ step: 1, verified: false });
  });

  it('is in sessionStorage only, so a closed tab forgets it, and never holds a password or code', () => {
    saveSignupDraft(verified());
    expect(localStorage.length).toBe(0);
    const stored = Object.keys(sessionStorage).map(key => sessionStorage.getItem(key) ?? '').join(' ');
    expect(stored).not.toMatch(/password|otp/i);
  });

  it('discards a broken or unknown draft', () => {
    sessionStorage.setItem('nx_signup_draft_v2', '{not json');
    expect(loadSignupDraft(NOW)).toBeNull();
    expect(hasSignupDraft()).toBe(false);

    sessionStorage.setItem('nx_signup_draft_v2', JSON.stringify({ step: 9, mobile: '9876543210' }));
    expect(loadSignupDraft(NOW)).toBeNull();
    expect(hasSignupDraft()).toBe(false);
  });

  it('is gone after clear', () => {
    saveSignupDraft(verified());
    clearSignupDraft();
    expect(loadSignupDraft(NOW)).toBeNull();
  });
});
