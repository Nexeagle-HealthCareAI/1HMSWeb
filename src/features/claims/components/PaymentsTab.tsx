import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Inbox, Loader2, Receipt } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Chip, type Tone } from './claimsUi';
import { claimsApi, rupees, type PaymentRow } from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';

type Act = (run: () => Promise<{ message: string }>, failTitle: string) => Promise<boolean>;

const when = (s?: string | null) => (s ? new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const day = (s?: string | null) => (s ? new Date(s).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '-');
const money = (n?: number | null) => (n == null ? '-' : rupees(n));

const STATUS_TONE: Record<string, Tone> = { paid: 'ok', cleared: 'ok', issued: 'info', pending: 'warn', partial: 'warn', failed: 'bad', returned: 'bad' };
const ACK: Record<string, [string, Tone]> = { pending: ['Not acknowledged', 'warn'], sent: ['Acknowledged', 'ok'], error: ['Acknowledgement failed', 'bad'] };
const BILL: Record<string, [string, Tone]> = { posted: ['Posted to the bill', 'ok'], failed: ['Not posted to the bill', 'bad'] };

const Notice: React.FC<{ p: PaymentRow; busy: boolean; act: Act; hospitalId: string; caseId: string }> = ({ p, busy, act, hospitalId, caseId }) => {
  const [ackWord, ackTone] = ACK[p.ackStatus] ?? ['Not acknowledged', 'warn'];
  const bill = p.billingStatus ? BILL[p.billingStatus] : undefined;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-2">
          <CardTitle className="text-base">{p.title}</CardTitle>
          <div className="flex flex-wrap gap-2">
            {p.initiated ? <Chip tone="warn">Initiated, UTR awaited</Chip> : <Chip tone={STATUS_TONE[(p.paymentStatus ?? '').toLowerCase()] ?? 'info'}>{p.paymentStatus || 'notice'}</Chip>}
            <Chip tone={ackTone}>{ackWord}</Chip>
            {bill && <Chip tone={bill[1]}>{bill[0]}</Chip>}
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void act(() => claimsApi.postPayment(hospitalId, caseId, p.id), 'Not posted')}>
            <Receipt className="h-4 w-4 mr-2" />{p.billingStatus === 'posted' ? 'Post to bill again' : 'Post to bill'}
          </Button>
          {p.ackStatus !== 'sent' && (
            <Button size="sm" disabled={busy} onClick={() => void act(() => claimsApi.acknowledgePayment(hospitalId, caseId, p.id), 'Not acknowledged')}>
              <Check className="h-4 w-4 mr-2" />{p.ackStatus === 'error' ? 'Acknowledge again' : 'Acknowledge'}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {p.billingStatus === 'failed' && p.billingError && <p className="text-red-600">{p.billingError}</p>}
        <dl className="grid gap-3 sm:grid-cols-3">
          {([['Amount', money(p.amount)], ['Currency', p.currency || '-'], ['Payment date', day(p.paymentDate)], ['UTR', p.utr || '-'],
            ['Claim number', p.claimRef || '-'], ['Received', when(p.receivedAt)], ['Acknowledged', when(p.acknowledgedAt)]] as const).map(([k, v]) => (
            <div key={k}><dt className="text-xs font-semibold uppercase text-muted-foreground">{k}</dt><dd className="mt-0.5 break-words">{v}</dd></div>
          ))}
        </dl>
        {p.lines.length > 0 && (
          <table className="w-full">
            <thead><tr className="text-left text-xs uppercase text-muted-foreground border-b"><th className="py-2 pr-3">Reference</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Date</th><th className="py-2 text-right">Amount</th></tr></thead>
            <tbody>{p.lines.map((l, i) => (
              <tr key={i} className="border-b"><td className="py-2 pr-3 break-all">{l.reference || '-'}</td><td className="py-2 pr-3">{l.type || '-'}</td><td className="py-2 pr-3">{l.date ? day(l.date) : '-'}</td><td className="py-2 text-right">{money(l.amount)}</td></tr>
            ))}</tbody>
          </table>
        )}
        {p.ackStatus === 'error' && p.ackError && <p className="text-red-600">{p.ackError}</p>}
      </CardContent>
    </Card>
  );
};

/** S12: every payment notice the insurer has sent for this claim, and what each did to the stay's bill. */
export const PaymentsTab: React.FC<{ hospitalId: string; caseId: string; onChanged: () => void }> = ({ hospitalId, caseId, onChanged }) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const q = useQuery({
    queryKey: ['claim-payments', hospitalId, caseId, version],
    queryFn: () => claimsApi.payments(hospitalId, caseId),
    enabled: !!hospitalId && !!caseId,
    placeholderData: prev => prev,
    refetchInterval: 60_000,
  });
  const act: Act = async (run, failTitle) => {
    setBusy(true);
    try {
      toast({ title: (await run()).message });
      return true;
    } catch (e) {
      toast({ title: failTitle, description: errorMessage(e, 'Something went wrong.'), variant: 'destructive' });
      return false;
    } finally {
      setBusy(false);
      setVersion(x => x + 1);
      onChanged();
    }
  };

  if (q.isError) return <Card><CardContent className="p-5 text-red-600 text-sm">The payments could not be read.</CardContent></Card>;
  const v = q.data;
  if (!v) return <Card><CardContent className="p-5 text-sm text-muted-foreground flex items-center"><Loader2 className="h-4 w-4 mr-2 animate-spin" />Loading...</CardContent></Card>;
  const tiles: [string, string, string][] = [
    ['Notices', String(v.notices), ''],
    ['Shortfall', money(v.shortfall), v.shortfall != null && v.shortfall > 0 ? 'text-amber-700' : ''],
    ['Paid so far', money(v.paidTotal), v.paidTotal > 0 ? 'text-green-700' : ''],
    ['Approved', money(v.approved), ''],
  ];
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle className="text-base">Payments</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>The insurer starts this step: it sends a <b>payment notice</b> when money moves, usually one when the payment is started and another when it clears. Each is matched to this claim by the claim number inside it, acknowledged back at once, and put on the stay's bill once the money has cleared.</p>
          <div className="grid gap-3 sm:grid-cols-4">
            {tiles.map(([k, val, tone]) => (
              <div key={k} className="rounded-lg border p-3"><div className="text-xs uppercase text-muted-foreground">{k}</div><div className={`text-lg font-semibold ${tone}`}>{val}</div></div>
            ))}
          </div>
        </CardContent>
      </Card>
      {v.payments.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">
          <Inbox className="h-8 w-8 mx-auto mb-2" />No payment notice yet. One arrives from NHCX when the insurer moves money for this claim.
        </CardContent></Card>
      ) : v.payments.map(p => <Notice key={p.id} p={p} busy={busy} act={act} hospitalId={hospitalId} caseId={caseId} />)}
    </div>
  );
};

export default PaymentsTab;
