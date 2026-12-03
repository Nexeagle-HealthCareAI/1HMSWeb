import { describe, it, expect } from 'vitest';
import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';
import { translateServerMessage } from './serverMessages';

const lookup = (locale: unknown) => (key: string) =>
  String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], locale) ?? key);

// The sentences exactly as the API sends them.
const FROM_SERVER = {
  otpInvalid: 'Invalid or already used OTP.',
  otpExpired: 'OTP has expired.',
  otpLocked: 'Too many incorrect attempts. Please request a new OTP.',
  emailInUse: 'Email is already in use by another user.',
  deactivated: 'This mobile number belongs to a deactivated account. Contact your hospital admin to reactivate it.',
};

describe('server messages in the new registration (UI-08)', () => {
  it.each(Object.entries(FROM_SERVER))('%s: English is unchanged and Hindi is shown in Hindi', (key, sentence) => {
    expect(translateServerMessage(sentence, lookup(en))).toBe(sentence);

    const hindi = translateServerMessage(sentence, lookup(hi));
    expect(hindi).toBe(hi.onboarding.serverMessages[key as keyof typeof FROM_SERVER]);
    expect(hindi).toMatch(/[ऀ-ॿ]/);
  });

  it('leaves any other message as the server sent it', () => {
    expect(translateServerMessage('Server is busy.', lookup(hi))).toBe('Server is busy.');
  });
});
