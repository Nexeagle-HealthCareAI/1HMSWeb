import React, { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Check, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { devOtpFor, useDevOtp } from '@/features/auth/services/devOtp';
import { FIELD_CLASS, MAIN_ACTION_CLASS, useFieldsInView } from './mobileForm';
import { translateServerMessage } from './serverMessages';

/** Why the number just entered cannot be registered, as answered by the register call. */
export interface MobileBlock {
  type: 'registered' | 'deactivated';
  message: string;
}

/** The register call answers with a sentence only, so the two refusals are told apart by their wording (UserRegistrationHandler.cs). */
export const getMobileBlock = (message: string | undefined): MobileBlock | null => {
  if (!message) return null;
  if (/deactivated account/i.test(message)) return { type: 'deactivated', message };
  if (/already exists/i.test(message)) return { type: 'registered', message };
  return null;
};

/** Digits only, at most ten. A pasted or autofilled "+91…" or leading 0 is dropped first. */
export const toTenDigitMobile = (value: string): string => {
  let digits = value.replace(/\D/g, '');
  if (value.trim().startsWith('+91') || (digits.length === 12 && digits.startsWith('91'))) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
};

interface StepYouProps {
  name: string;
  onNameChange: (name: string) => void;
  treatsPatients: boolean;
  onTreatsPatientsChange: (value: boolean) => void;
  mobile: string;
  onMobileChange: (mobile: string) => void;
  mobileBlock: MobileBlock | null;
  /** Why the last code could not be sent (too many codes, a short wait, a network problem); empty when there is nothing to say. */
  sendError?: string;
  otp: string;
  onOtpChange: (otp: string) => void;
  otpSent: boolean;
  otpChannel: 'whatsapp' | 'email' | null;
  otpError: string;
  verified: boolean;
  resendTimer: number;
  isSending: boolean;
  isVerifying: boolean;
  onSendOtp: () => void;
  onVerifyOtp: (code: string) => void;
  onResendOtp: () => void;
  onChangeNumber: () => void;
  onUseDifferentNumber: () => void;
  onContinue: () => void;
  onSignIn: () => void;
}

/** Step 1: name, role and mobile number, with the number verified on the same screen. */
export const StepYou: React.FC<StepYouProps> = ({
  name, onNameChange, treatsPatients, onTreatsPatientsChange, mobile, onMobileChange, mobileBlock, sendError,
  otp, onOtpChange, otpSent, otpChannel, otpError, verified, resendTimer, isSending, isVerifying,
  onSendOtp, onVerifyOtp, onResendOtp, onChangeNumber, onUseDifferentNumber, onContinue, onSignIn,
}) => {
  const { t } = useTranslation();
  const id = useId();
  const mobileRef = useRef<HTMLInputElement>(null);
  const formProps = useFieldsInView();
  // Set only for a tester number on the Dev server (features/auth/services/devOtp.ts); null everywhere else.
  const devCode = devOtpFor(useDevOtp(), mobile);

  const showOtp = otpSent && !verified;
  const hasName = name.trim().length >= 2;
  const canSend = hasName && mobile.length === 10 && !isSending;
  // The name stays editable after verification, so Continue still asks for it.
  const canContinue = verified ? hasName : canSend;
  const missing = !hasName
    ? t('onboarding.you.needName')
    : !verified && mobile.length !== 10 ? t('onboarding.you.needMobile') : '';

  const subtitle = verified
    ? t('onboarding.you.subtitleVerified')
    : otpSent
      ? t('onboarding.you.subtitleOtp', { mobile })
      : t('onboarding.you.subtitleStart');

  // Six digits verify by themselves. An unchanged value is ignored, so an extra keystroke never spends another attempt.
  const enterOtp = (value: string) => {
    const code = value.replace(/\D/g, '').slice(0, 6);
    if (code === otp) return;
    onOtpChange(code);
    if (code.length === 6) onVerifyOtp(code);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (verified) { if (canContinue) onContinue(); }
    else if (!otpSent) { if (canSend) onSendOtp(); }
    else if (otp.length === 6 && !isVerifying) onVerifyOtp(otp);
  };

  return (
    <form {...formProps} onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-bold tracking-tight">{t('onboarding.you.title')}</h1>
        <p className="text-sm text-muted-foreground" aria-live="polite">{subtitle}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${id}-name`} className="text-sm font-medium">{t('onboarding.you.nameLabel')}</Label>
        <Input
          id={`${id}-name`}
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={e => onNameChange(e.target.value)}
          placeholder={t(treatsPatients ? 'onboarding.you.namePlaceholderDoctor' : 'onboarding.you.namePlaceholderAdmin')}
          className={FIELD_CLASS}
        />
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2">
        <label htmlFor={`${id}-role`} className="flex min-h-[44px] flex-1 cursor-pointer flex-col justify-center">
          <span className="text-sm font-medium">{t('onboarding.you.roleLabel')}</span>
          <span id={`${id}-role-hint`} className="text-xs text-muted-foreground">
            {t('onboarding.you.roleHint')}
          </span>
        </label>
        <Switch
          id={`${id}-role`}
          checked={treatsPatients}
          onCheckedChange={onTreatsPatientsChange}
          disabled={isSending}
          aria-describedby={`${id}-role-hint`}
        />
      </div>

      <div className="space-y-2">
        <div className="flex min-h-[24px] items-center justify-between gap-2">
          <Label htmlFor={`${id}-mobile`} className="text-sm font-medium">{t('onboarding.you.mobileLabel')}</Label>
          <div className="flex items-center gap-3">
            {(showOtp || verified) && (
              <Button type="button" variant="link" onClick={onChangeNumber} disabled={isVerifying || isSending} className="h-auto min-h-[44px] md:min-h-0 p-0 text-xs">
                {t('onboarding.you.change')}
              </Button>
            )}
            {verified && (
              <span role="status" className="flex items-center gap-1 text-xs font-semibold text-green-700 dark:text-green-400">
                <Check className="h-4 w-4" aria-hidden="true" />
                {t('onboarding.you.verified')}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <span aria-hidden="true" className="flex h-12 items-center rounded-md border border-input bg-muted px-3 text-sm font-semibold text-muted-foreground">
            +91
          </span>
          <Input
            ref={mobileRef}
            id={`${id}-mobile`}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={mobile}
            onChange={e => onMobileChange(toTenDigitMobile(e.target.value))}
            placeholder={t('onboarding.you.mobilePlaceholder')}
            disabled={otpSent || verified || isSending}
            aria-invalid={mobileBlock ? true : undefined}
            aria-describedby={mobileBlock ? `${id}-block` : undefined}
            className={`${FIELD_CLASS} flex-1 ${mobileBlock ? 'border-red-500' : ''}`}
          />
        </div>
      </div>

      {mobileBlock && (
        <div id={`${id}-block`} role="alert" className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <div className="flex gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {t(mobileBlock.type === 'registered' ? 'onboarding.you.alreadyTitle' : 'onboarding.you.deactivatedTitle')}
              </p>
              <p>{mobileBlock.type === 'registered' ? t('onboarding.you.alreadyBody') : translateServerMessage(mobileBlock.message, t)}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {mobileBlock.type === 'registered' && (
              <Button type="button" onClick={onSignIn}>{t('onboarding.you.signIn')}</Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onUseDifferentNumber();
                mobileRef.current?.focus();
              }}
            >
              {t('onboarding.you.differentNumber')}
            </Button>
          </div>
        </div>
      )}

      {sendError && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {sendError}
        </p>
      )}

      {showOtp && (
        <div className="space-y-3 border-t border-border pt-4">
          {/* Dev server + tester number: the code comes back from the API instead of WhatsApp. Never set in production. */}
          {devCode && (
            <div
              role="status"
              data-testid="dev-otp"
              className="flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-100"
            >
              <span>
                {t('onboarding.you.testCode')}{' '}
                <span data-testid="dev-otp-code" className="font-mono text-base font-semibold tracking-widest">{devCode}</span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 border-amber-400 bg-white text-amber-900 hover:bg-amber-100 dark:bg-transparent dark:text-amber-100"
                onClick={() => enterOtp(devCode)}
                disabled={isVerifying}
              >
                {t('onboarding.you.useIt')}
              </Button>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor={`${id}-otp`} className="text-sm font-medium">{t('mobileVerification.labels.otp')}</Label>
            <Input
              id={`${id}-otp`}
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={e => enterOtp(e.target.value)}
              placeholder={t('mobileVerification.placeholders.otp')}
              readOnly={isVerifying}
              aria-invalid={otpError ? true : undefined}
              aria-describedby={otpError ? `${id}-otp-error` : undefined}
              className={`${FIELD_CLASS} text-center font-mono tracking-widest ${otpError ? 'border-red-500' : ''}`}
            />
            {otpError && (
              <p id={`${id}-otp-error`} role="alert" className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {otpError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t('mobileVerification.buttons.verifying')}
                </>
              ) : otpChannel ? (
                t(otpChannel === 'whatsapp' ? 'onboarding.you.sentWhatsapp' : 'onboarding.you.sentEmail')
              ) : null}
            </span>
            <Button
              type="button"
              variant="link"
              onClick={onResendOtp}
              disabled={resendTimer > 0 || isSending || isVerifying}
              className="h-auto min-h-[44px] p-0 text-sm"
            >
              <RefreshCw aria-hidden="true" />
              {resendTimer > 0
                ? t('mobileVerification.buttons.resendIn', { seconds: resendTimer })
                : t('mobileVerification.buttons.resendOtp')}
            </Button>
          </div>
        </div>
      )}

      {(!otpSent || verified) && (
        <div className={MAIN_ACTION_CLASS}>
          <Button type="submit" disabled={!canContinue} aria-describedby={`${id}-missing`} className="h-12 w-full text-base">
            {isSending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                {t('mobileVerification.buttons.sendingOtp')}
              </>
            ) : (
              t('onboarding.you.continue')
            )}
          </Button>
          <p id={`${id}-missing`} aria-live="polite" className="mt-1 min-h-[1rem] text-center text-xs text-muted-foreground">
            {missing}
          </p>
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">{t('onboarding.you.terms')}</p>

      <p className="border-t border-border pt-2 text-center text-sm text-muted-foreground">
        {t('onboarding.you.haveAccount')}{' '}
        <button
          type="button"
          onClick={onSignIn}
          disabled={isSending || isVerifying}
          className="min-h-[44px] font-medium text-primary hover:underline"
        >
          {t('onboarding.you.signInHere')}
        </button>
      </p>
    </form>
  );
};
