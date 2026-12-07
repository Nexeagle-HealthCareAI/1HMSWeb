import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { pushSupport, sendTest, turnOnHere, usePushStatus, useRefreshPush } from '../chatPush';

/**
 * One line about notifications on this device, with the button to turn them on.
 * Shown at the top of the chat list and in the chat bell.
 */
export function NotifyHere({ compact = false }: { compact?: boolean }) {
  const { data, isLoading } = usePushStatus();
  const refresh = useRefreshPush();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const support = pushSupport();

  if (isLoading || !data || !data.serverReady) return null;

  const box = `border-b border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-700 ${compact ? '' : 'md:text-sm'}`;

  if (data.thisDevice && support === 'ok') {
    return (
      <div className={box}>
        Notifications are on for this device.{' '}
        <button
          className="text-[#0f5fb8] underline disabled:opacity-50"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try { await sendTest(); toast({ title: 'Test sent', description: 'It should appear on this device in a few seconds.' }); }
            catch (e) { toast({ title: 'Test not sent', description: (e as Error).message, variant: 'destructive' }); }
            finally { setBusy(false); }
          }}
        >Send a test</button>
      </div>
    );
  }

  if (support === 'install') {
    return <div className={box}>To get notifications on iPhone, add 1HMS to the Home Screen (tap Share, then Add to Home Screen) and open it from there.</div>;
  }
  if (support === 'unsupported') return null;
  if (support === 'blocked') {
    return <div className={box}>Notifications are blocked for 1HMS in this browser. Allow them in the site settings to be told about tags and urgent messages.</div>;
  }

  return (
    <div className={`${box} flex items-center justify-between gap-3`}>
      <span>Get told on this device when someone tags you or posts something urgent.</span>
      <button
        className="shrink-0 rounded-md bg-[#0f5fb8] px-3 py-1 font-medium text-white disabled:opacity-50"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await turnOnHere(data.publicKey!);
            await refresh();
            toast({ title: 'Notifications are on', description: 'Press Send a test to check this device.' });
          } catch (e) {
            toast({ title: 'Not turned on', description: (e as Error).message, variant: 'destructive' });
            await refresh();
          } finally { setBusy(false); }
        }}
      >{busy ? 'Turning on…' : 'Turn on'}</button>
    </div>
  );
}
