import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  userProfileApi,
  type ContactChannel,
  type ContactChangeRequestResult,
} from '@/features/profile/services/userProfileApi';

interface ContactChangeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel: ContactChannel;
  currentValue: string;
  /** Admins and admin-doctors give the current password; everyone else needs only the code sent to the new value. */
  isAdmin: boolean;
  /** Called with the saved value after the change is confirmed. */
  onChanged: (newValue: string) => void;
}

const TEN_DIGITS = /^[0-9]{10}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Change your OWN mobile number or e-mail. Step 1: the new value (and, for an admin, the current password) is sent and a code goes to
 * the new value. Step 2: the code is entered and only then is the new value saved. An admin whose account has no password also gets a
 * code on the current mobile number and enters both. The server decides all of this; the page only shows what it asks for.
 */
export const ContactChangeDialog: React.FC<ContactChangeDialogProps> = ({ open, onOpenChange, channel, currentValue, isAdmin, onChanged }) => {
  const { t } = useTranslation();
  const isMobile = channel === 'mobile';

  const [step, setStep] = useState<'enter' | 'verify'>('enter');
  const [newValue, setNewValue] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [currentOtp, setCurrentOtp] = useState('');
  const [needsCurrentOtp, setNeedsCurrentOtp] = useState(false);
  const [devCodes, setDevCodes] = useState<{ code?: string | null; current?: string | null }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep('enter');
    setNewValue('');
    setPassword('');
    setOtp('');
    setCurrentOtp('');
    setNeedsCurrentOtp(false);
    setDevCodes({});
    setBusy(false);
    setError(null);
  }, [open, channel]);

  const label = isMobile
    ? t('profilePage.contactChange.mobileLabel', 'mobile number')
    : t('profilePage.contactChange.emailLabel', 'e-mail address');

  const requestError = (r: ContactChangeRequestResult): string => {
    if (r.errorCode === 'TOO_SOON' || r.errorCode === 'TOO_MANY_CODES' || r.errorCode === 'PASSWORD_LOCKED') {
      const secs = r.retryAfterSeconds ?? 0;
      const wait = secs >= 60 ? `${Math.ceil(secs / 60)} min` : `${Math.max(secs, 1)} s`;
      return `${r.message ?? ''} (${wait})`.trim();
    }
    return r.message ?? t('profilePage.contactChange.failed', 'Something went wrong. Please try again.');
  };

  const sendCode = async () => {
    setError(null);
    const value = newValue.trim();
    if (isMobile ? !TEN_DIGITS.test(value) : !EMAIL.test(value)) {
      setError(isMobile
        ? t('profilePage.contactChange.badMobile', 'Enter a valid 10-digit mobile number.')
        : t('profilePage.contactChange.badEmail', 'Enter a valid e-mail address.'));
      return;
    }
    setBusy(true);
    try {
      const result = await userProfileApi.requestContactChange({
        channel,
        newValue: value,
        currentPassword: isAdmin && password ? password : undefined,
      });
      if (!result.success) {
        setError(requestError(result));
        return;
      }
      setNeedsCurrentOtp(!!result.needsCurrentOtp);
      setDevCodes({ code: result.devCode, current: result.devCurrentCode });
      setOtp('');
      setCurrentOtp('');
      setStep('verify');
    } catch (e: any) {
      setError(e?.response?.data?.message ?? t('profilePage.contactChange.failed', 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setError(null);
    if (!otp.trim() || (needsCurrentOtp && !currentOtp.trim())) {
      setError(t('profilePage.contactChange.enterCodes', 'Enter the code.'));
      return;
    }
    setBusy(true);
    try {
      const result = await userProfileApi.confirmContactChange({
        channel,
        otp: otp.trim(),
        currentOtp: needsCurrentOtp ? currentOtp.trim() : undefined,
      });
      if (!result.success) {
        setError(result.message ?? t('profilePage.contactChange.failed', 'Something went wrong. Please try again.'));
        // A locked or expired request cannot be retried with the same code: go back and ask for a new one.
        if (result.errorCode === 'LOCKED' || result.errorCode === 'EXPIRED' || result.errorCode === 'NO_REQUEST') setStep('enter');
        return;
      }
      onChanged(result.newValue ?? newValue.trim());
      onOpenChange(false);
    } catch (e: any) {
      setError(e?.response?.data?.message ?? t('profilePage.contactChange.failed', 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('profilePage.contactChange.title', 'Change your {{what}}', { what: label })}</DialogTitle>
          <DialogDescription>
            {step === 'enter'
              ? t('profilePage.contactChange.intro', 'Current: {{current}}. We will send a code to the new one. It changes only after you enter the code.', { current: currentValue || '-' })
              : t('profilePage.contactChange.sent', 'A code was sent to {{to}}. It is valid for 3 minutes.', { to: newValue.trim() })}
          </DialogDescription>
        </DialogHeader>

        {step === 'enter' ? (
          <div className="space-y-3">
            <div>
              <Label htmlFor="cc-new">{t('profilePage.contactChange.newLabel', 'New {{what}}', { what: label })}</Label>
              <Input
                id="cc-new"
                type={isMobile ? 'tel' : 'email'}
                inputMode={isMobile ? 'numeric' : 'email'}
                value={newValue}
                onChange={(e) => setNewValue(isMobile ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value)}
                className="mt-1"
                autoFocus
              />
            </div>
            {isAdmin && (
              <div>
                <Label htmlFor="cc-password">{t('profilePage.contactChange.passwordLabel', 'Current password')}</Label>
                <Input
                  id="cc-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {t('profilePage.contactChange.passwordHint', 'If you sign in with a code only and have no password, leave this empty. A second code will go to your current mobile number.')}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <Label htmlFor="cc-otp">{t('profilePage.contactChange.codeNew', 'Code sent to the new {{what}}', { what: label })}</Label>
              <Input id="cc-otp" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} className="mt-1" autoFocus />
              {devCodes.code && (
                <p className="text-xs text-amber-600 mt-1">{t('profilePage.contactChange.devCode', 'Test number: the code is {{code}}', { code: devCodes.code })}</p>
              )}
            </div>
            {needsCurrentOtp && (
              <div>
                <Label htmlFor="cc-current-otp">{t('profilePage.contactChange.codeCurrent', 'Code sent to your current mobile number')}</Label>
                <Input id="cc-current-otp" inputMode="numeric" maxLength={6} value={currentOtp} onChange={(e) => setCurrentOtp(e.target.value.replace(/\D/g, ''))} className="mt-1" />
                {devCodes.current && (
                  <p className="text-xs text-amber-600 mt-1">{t('profilePage.contactChange.devCode', 'Test number: the code is {{code}}', { code: devCodes.current })}</p>
                )}
              </div>
            )}
          </div>
        )}

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        <DialogFooter className="gap-2">
          {step === 'verify' && (
            <Button variant="ghost" type="button" disabled={busy} onClick={() => { setError(null); setStep('enter'); }}>
              {t('profilePage.contactChange.back', 'Back')}
            </Button>
          )}
          <Button variant="outline" type="button" disabled={busy} onClick={() => onOpenChange(false)}>
            {t('profilePage.contactChange.cancel', 'Cancel')}
          </Button>
          {step === 'enter' ? (
            <Button type="button" disabled={busy || !newValue.trim()} onClick={sendCode}>
              {busy ? t('profilePage.contactChange.sending', 'Sending...') : t('profilePage.contactChange.sendCode', 'Send code')}
            </Button>
          ) : (
            <Button type="button" disabled={busy} onClick={confirm}>
              {busy ? t('profilePage.contactChange.verifying', 'Verifying...') : t('profilePage.contactChange.confirm', 'Verify and save')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
