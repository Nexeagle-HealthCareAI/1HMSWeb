import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Check, CheckCircle2, Circle, Eye, EyeOff, Gift, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ValidationUtils } from '@/utils/validation';
import { FIELD_CLASS, MAIN_ACTION_CLASS, useFieldsInView } from './mobileForm';

/** The code carried by an invite link (/login?ref=CODE), or an empty string. */
export const getInviteCode = (): string =>
  (new URLSearchParams(window.location.search).get('ref') ?? '').trim().toUpperCase().slice(0, 40);

const RULES: { key: string; met: (password: string) => boolean }[] = [
  { key: 'length', met: password => password.length >= 8 },
  { key: 'letter', met: password => /\p{L}/u.test(password) },
  { key: 'number', met: password => /\d/.test(password) },
];

interface StepSecureProps {
  /** The verified mobile number, which the person signs in with. */
  mobile: string;
  email: string;
  onEmailChange: (email: string) => void;
  /** The email and password were saved by an earlier attempt, so only the rest is left to save. */
  accountSaved: boolean;
  password: string;
  onPasswordChange: (password: string) => void;
  confirmPassword: string;
  onConfirmPasswordChange: (password: string) => void;
  referralCode: string;
  onReferralCodeChange: (code: string) => void;
  inviteCode: string;
  isSaving: boolean;
  /** Why the last attempt failed; empty before the first attempt and while saving. */
  error: string;
  onStart: () => void;
}

/** Step 3: the account's email and password, and an optional referral code. */
export const StepSecure: React.FC<StepSecureProps> = ({
  mobile, email, onEmailChange, accountSaved, password, onPasswordChange, confirmPassword, onConfirmPasswordChange, referralCode, onReferralCodeChange,
  inviteCode, isSaving, error, onStart,
}) => {
  const { t } = useTranslation();
  const id = useId();
  const formProps = useFieldsInView();
  const [visible, setVisible] = useState(false);
  const invited = !!inviteCode && referralCode === inviteCode;
  const [showReferral, setShowReferral] = useState(!!referralCode && !invited);

  // The email is marked once the person has left the field.
  const [emailTouched, setEmailTouched] = useState(false);
  const emailValid = !!email.trim() && !ValidationUtils.validateEmail(email);
  const emailInvalid = emailTouched && !emailValid;

  const rulesMet = RULES.every(rule => rule.met(password));
  const matches = password === confirmPassword;
  const mismatch = !!confirmPassword && !matches;
  const canStart = !isSaving && (accountSaved || (emailValid && rulesMet && matches));
  const hint = accountSaved
    ? ''
    : !emailValid
      ? t('onboarding.secure.need.email')
      : !rulesMet
        ? t('onboarding.secure.need.rules')
        : !confirmPassword
          ? t('onboarding.secure.need.confirm')
          : !matches ? t('onboarding.secure.need.match') : '';

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (canStart) onStart();
  };

  return (
    <form {...formProps} onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-bold tracking-tight">{t('onboarding.secure.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('onboarding.secure.subtitle')}</p>
      </div>

      {/* Lets a password manager save the mobile number together with the password. */}
      <input type="text" name="username" autoComplete="username" value={mobile} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />

      {accountSaved ? (
        // The server will not save the same email twice, and a change here would be ignored, so the fields are not shown again.
        <p role="status" className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-3 text-sm">
          <Check className="h-4 w-4 shrink-0 text-green-700 dark:text-green-400" aria-hidden="true" />
          {t('onboarding.secure.accountSaved')}
        </p>
      ) : (
        <>
          <div className="space-y-2">
            <Label htmlFor={`${id}-email`} className="text-sm font-medium">{t('onboarding.secure.emailLabel')}</Label>
            <Input
              id={`${id}-email`}
              type="email"
              autoComplete="email"
              maxLength={100}
              value={email}
              onChange={e => onEmailChange(e.target.value)}
              onBlur={() => setEmailTouched(true)}
              placeholder={t('onboarding.secure.emailPlaceholder')}
              disabled={isSaving}
              aria-invalid={emailInvalid ? true : undefined}
              aria-describedby={emailInvalid ? `${id}-email-error` : undefined}
              className={`${FIELD_CLASS} ${emailInvalid ? 'border-red-500' : ''}`}
            />
            {emailInvalid && (
              <p id={`${id}-email-error`} role="alert" className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('onboarding.secure.emailError')}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${id}-password`} className="text-sm font-medium">{t('onboarding.secure.passwordLabel')}</Label>
            <div className="relative">
              <Input
                id={`${id}-password`}
                type={visible ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={128}
                value={password}
                onChange={e => onPasswordChange(e.target.value)}
                placeholder={t('onboarding.secure.passwordPlaceholder')}
                disabled={isSaving}
                aria-describedby={`${id}-rules`}
                className={`${FIELD_CLASS} pr-12`}
              />
              <button
                type="button"
                onClick={() => setVisible(previous => !previous)}
                aria-label={t(visible ? 'onboarding.secure.hide' : 'onboarding.secure.show')}
                aria-pressed={visible}
                className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {visible ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
              </button>
            </div>
            <ul id={`${id}-rules`} className="space-y-1">
              {RULES.map(rule => {
                const met = rule.met(password);
                return (
                  <li key={rule.key} className={`flex items-center gap-2 text-xs ${met ? 'text-green-700 dark:text-green-400' : 'text-muted-foreground'}`}>
                    {met ? <Check className="h-4 w-4" aria-hidden="true" /> : <Circle className="h-4 w-4" aria-hidden="true" />}
                    {t(`onboarding.secure.rules.${rule.key}`)}
                    <span className="sr-only">{t(met ? 'onboarding.secure.ruleMet' : 'onboarding.secure.ruleNotMet')}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${id}-confirm`} className="text-sm font-medium">{t('onboarding.secure.confirmLabel')}</Label>
            <Input
              id={`${id}-confirm`}
              type={visible ? 'text' : 'password'}
              autoComplete="new-password"
              maxLength={128}
              value={confirmPassword}
              onChange={e => onConfirmPasswordChange(e.target.value)}
              placeholder={t('onboarding.secure.confirmPlaceholder')}
              disabled={isSaving}
              aria-invalid={mismatch ? true : undefined}
              aria-describedby={`${id}-match`}
              className={`${FIELD_CLASS} ${mismatch ? 'border-red-500' : ''}`}
            />
            <p
              id={`${id}-match`}
              aria-live="polite"
              className={`flex items-center gap-1 text-xs empty:hidden ${mismatch ? 'text-red-600' : 'text-green-700 dark:text-green-400'}`}
            >
              {confirmPassword && (
                <>
                  {mismatch ? <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  {t(mismatch ? 'onboarding.secure.mismatch' : 'onboarding.secure.match')}
                </>
              )}
            </p>
          </div>
        </>
      )}

      {invited && !showReferral ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2">
          <span className="flex items-center gap-2 text-sm">
            <Gift className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {t('onboarding.secure.inviteApplied', { code: inviteCode })}
          </span>
          <Button type="button" variant="link" onClick={() => onReferralCodeChange('')} disabled={isSaving} className="h-auto min-h-[44px] p-0 text-sm">
            {t('onboarding.secure.remove')}
          </Button>
        </div>
      ) : showReferral ? (
        <div className="space-y-2">
          <Label htmlFor={`${id}-referral`} className="text-sm font-medium">{t('onboarding.secure.referralLabel')}</Label>
          <Input
            id={`${id}-referral`}
            maxLength={40}
            value={referralCode}
            onChange={e => onReferralCodeChange(e.target.value.toUpperCase())}
            placeholder={t('onboarding.secure.referralPlaceholder')}
            disabled={isSaving}
            className={FIELD_CLASS}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowReferral(true)}
          disabled={isSaving}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          <Gift className="h-4 w-4" aria-hidden="true" />
          {t('onboarding.secure.haveReferral')}
        </button>
      )}

      {error && (
        <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t('onboarding.secure.errorTitle')}</p>
            <p>{error}</p>
            <p>{t('onboarding.secure.errorKept')}</p>
          </div>
        </div>
      )}

      <div className={MAIN_ACTION_CLASS}>
        <Button type="submit" disabled={!canStart} aria-describedby={`${id}-missing`} className="h-12 w-full text-base">
          {isSaving ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              {t('onboarding.secure.creating')}
            </>
          ) : (
            t(error ? 'onboarding.secure.tryAgain' : 'onboarding.secure.start')
          )}
        </Button>
        <p id={`${id}-missing`} aria-live="polite" className="mt-1 min-h-[1rem] text-center text-xs text-muted-foreground">
          {hint}
        </p>
      </div>
    </form>
  );
};

/** Shown for a moment after the account and clinic are saved, before the first screen of the app. */
export const SetupDone: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-10 text-center">
      <CheckCircle2 className="h-12 w-12 text-green-600" aria-hidden="true" />
      <h1 className="text-xl font-bold tracking-tight">{t('onboarding.secure.done.title')}</h1>
      <p className="text-sm text-muted-foreground">{t('onboarding.secure.done.subtitle')}</p>
    </div>
  );
};
