/**
 * The API answers sign-up refusals with an English sentence only. The ones a person can meet while registering are recognised here by
 * their wording (OtpVerifyHandler.cs, SetOrResetPasswordHandler.cs, UserRegistrationHandler.cs) and shown in the chosen language.
 * Any other message is shown as the server sent it.
 */
const KNOWN_MESSAGES: [RegExp, string][] = [
  [/invalid or already used otp/i, 'otpInvalid'],
  [/otp has expired/i, 'otpExpired'],
  [/too many incorrect attempts/i, 'otpLocked'],
  [/email is already in use/i, 'emailInUse'],
  [/belongs to a deactivated account/i, 'deactivated'],
  // Sign-up without an account first (SignupOtpSendHandler.cs, SignupCompleteHandler.cs).
  [/mobile number check has expired/i, 'tokenExpired'],
  [/your account was created/i, 'alreadyCreated'],
  [/at least 8 characters with a letter and a number/i, 'passwordRule'],
  [/please try again in a moment|could not finish sign-up/i, 'tryAgain'],
];

// i18next's `t`, reduced to what is used here.
type Translate = (key: string, options?: Record<string, unknown>) => string;

/** A refused sign-up code, as answered by auth/signup/otp/send. */
export interface SignupSendRefusal {
  message: string;
  errorCode?: string | null;
  retryAfterSeconds?: number | null;
  retryAfterMinutes?: number | null;
}

/** The sentence for a refused sign-up code: the limits say how long to wait; anything else is the server's own wording, translated if known. */
export const signupSendMessage = (refusal: SignupSendRefusal, t: Translate): string => {
  const seconds = Math.max(1, refusal.retryAfterSeconds ?? 30);
  const minutes = Math.max(1, refusal.retryAfterMinutes ?? Math.ceil(seconds / 60));
  switch (refusal.errorCode) {
    case 'TOO_SOON':
      return t('onboarding.serverMessages.tooSoon', { seconds });
    case 'TOO_MANY_CODES':
      return t('onboarding.serverMessages.tooManyCodes', { minutes });
    case 'DAILY_LIMIT':
      return t('onboarding.serverMessages.dailyLimit', { hours: Math.max(1, Math.ceil(minutes / 60)) });
    default:
      return translateServerMessage(refusal.message, t);
  }
};

export const translateServerMessage = (message: string, t: (key: string) => string): string => {
  const known = KNOWN_MESSAGES.find(([pattern]) => pattern.test(message));
  return known ? t(`onboarding.serverMessages.${known[1]}`) : message;
};
