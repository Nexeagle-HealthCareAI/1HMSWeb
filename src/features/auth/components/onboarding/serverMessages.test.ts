import { describe, it, expect } from 'vitest';
import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';
import { signupSendMessage, translateServerMessage } from './serverMessages';

const lookup = (locale: unknown) => (key: string) =>
  String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], locale) ?? key);

// The sentences exactly as the API sends them.
const FROM_SERVER = {
  otpInvalid: 'Invalid or already used OTP.',
  otpExpired: 'OTP has expired.',
  otpLocked: 'Too many incorrect attempts. Please request a new OTP.',
  emailInUse: 'Email is already in use by another user.',
  deactivated: 'This mobile number belongs to a deactivated account. Contact your hospital admin to reactivate it.',
  // Sign-up without an account first (SignupCompleteHandler.cs, SignupOtpSendHandler.cs).
  tokenExpired: 'Your mobile number check has expired. Please verify your number again.',
  alreadyCreated: 'Your account was created. Please sign in.',
  passwordRule: 'Use at least 8 characters with a letter and a number.',
  tryAgain: 'Please try again in a moment.',
};

// Where the screen words a sentence its own way in English.
const OWN_ENGLISH: Record<string, string> = { alreadyCreated: 'Your account was created. Please login.' };

describe('server messages in the new registration (UI-08)', () => {
  it.each(Object.entries(FROM_SERVER))('%s: shown in the screen wording, in English and Hindi', (key, sentence) => {
    expect(translateServerMessage(sentence, lookup(en))).toBe(OWN_ENGLISH[key] ?? sentence);

    const hindi = translateServerMessage(sentence, lookup(hi));
    expect(hindi).toBe(hi.onboarding.serverMessages[key as keyof typeof FROM_SERVER]);
    expect(hindi).toMatch(/[ऀ-ॿ]/);
  });

  it('leaves any other message as the server sent it', () => {
    expect(translateServerMessage('Server is busy.', lookup(hi))).toBe('Server is busy.');
  });

  it('maps the other "try again" sentence of the final save too', () => {
    expect(translateServerMessage('Could not finish sign-up. Please try again.', lookup(hi))).toBe(hi.onboarding.serverMessages.tryAgain);
  });
});

describe('refused sign-up codes say how long to wait', () => {
  const refusal = (errorCode: string, extra: Record<string, number> = {}) => ({ message: 'server wording', errorCode, ...extra });
  // Mirrors i18next: replaces {{name}} in the chosen language.
  const translate = (locale: unknown) => (key: string, values: Record<string, unknown> = {}) =>
    lookup(locale)(key).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) => String(values[name]));

  it('names the minutes, seconds or hours in English and Hindi', () => {
    expect(signupSendMessage(refusal('TOO_MANY_CODES', { retryAfterMinutes: 7 }), translate(en))).toContain('try again in 7 min');
    expect(signupSendMessage(refusal('TOO_SOON', { retryAfterSeconds: 12 }), translate(en))).toContain('wait 12 seconds');
    expect(signupSendMessage(refusal('DAILY_LIMIT', { retryAfterMinutes: 150 }), translate(en))).toContain('about 3 hr');
    expect(signupSendMessage(refusal('TOO_MANY_CODES', { retryAfterMinutes: 7 }), translate(hi))).toMatch(/7.*[ऀ-ॿ]|[ऀ-ॿ].*7/);
  });

  it('never shows less than one unit, and falls back to the server wording for other reasons', () => {
    expect(signupSendMessage(refusal('TOO_SOON', { retryAfterSeconds: 0 }), translate(en))).toContain('wait 1 seconds');
    expect(signupSendMessage({ message: 'Something else.', errorCode: 'TRY_AGAIN' }, translate(en))).toBe('Something else.');
    expect(signupSendMessage({ message: 'Please try again in a moment.', errorCode: 'TRY_AGAIN' }, translate(hi))).toBe(hi.onboarding.serverMessages.tryAgain);
  });
});
