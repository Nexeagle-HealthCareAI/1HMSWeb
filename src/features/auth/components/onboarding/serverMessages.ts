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
];

export const translateServerMessage = (message: string, t: (key: string) => string): string => {
  const known = KNOWN_MESSAGES.find(([pattern]) => pattern.test(message));
  return known ? t(`onboarding.serverMessages.${known[1]}`) : message;
};
