import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link2, Loader2, Save, Send, Unlink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Chip, type Tone } from './claimsUi';
import { claimsApi, rupees, type ClaimView } from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';
import { DocumentsCard, FormsCard, type Act } from './PreauthSend';
import { BeneficiaryCard } from './BeneficiaryCard';

type Ask = { title: string; body: string; action: string; run: () => void } | null;

const when = (s?: string | null) => (s ? new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const day = (s?: string | null) => (s ? new Date(s).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '-');
const iso = (s?: string | null) => (s ? s.slice(0, 10) : '');

const STATUS_TONE: Record<string, Tone> = { draft: 'warn', submitting: 'info', approved: 'ok', partial: 'ok', queried: 'warn', rejected: 'bad', error: 'bad' };
const DISCHARGE_CHIP: Record<string, [string, Tone]> = {
  submitting: ['Discharge with payer', 'info'], approved: ['Discharge approved', 'ok'], partial: ['Discharge approved', 'ok'],
  queried: ['Discharge queried', 'warn'], rejected: ['Discharge rejected', 'bad'], error: ['Discharge refused', 'bad'],
};
const DISCHARGE_WORDS: Record<string, string> = {
  approved: 'The insurer validated the discharge. Proceed to the final claim.',
  partial: 'The insurer validated the discharge. Proceed to the final claim.',
  rejected: 'The insurer rejected the discharge. Correct what it names, then submit the discharge again.',
  queried: 'The insurer queried the discharge. Answer below.',
  submitting: 'The discharge is with the insurer; the final claim opens once it is approved.',
};
const MODES: [string, string][] = [['normal', 'Normal discharge'], ['lama', 'LAMA'], ['dama', 'DAMA'], ['death', 'Death']];
const STAGES = ['Before Surgery', 'During Surgery', 'After Surgery'];

const Confirm: React.FC<{ ask: Ask; close: () => void }> = ({ ask, close }) => (
  <AlertDialog open={!!ask} onOpenChange={o => !o && close()}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{ask?.title}</AlertDialogTitle>
        <AlertDialogDescription>{ask?.body}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction onClick={() => { ask?.run(); close(); }}>{ask?.action}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

const AdmissionCard: React.FC<{ v: ClaimView; hospitalId: string; caseId: string; busy: boolean; act: Act; ask: (a: Ask) => void }> =
  ({ v, hospitalId, caseId, busy, act, ask }) => {
  const a = v.admission;
  if (a.linked) {
    const s = a.linked;
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Linked admission</CardTitle>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => ask({
            title: 'Detach this claim from the admission?', body: 'The pre-authorisation details are kept.', action: 'Unlink',
            run: () => void act(() => claimsApi.unlinkAdmission(hospitalId, caseId), 'Not unlinked'),
          })}><Unlink className="h-4 w-4 mr-2" />Unlink</Button>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-3 text-sm">
            {([['Patient', s.patientName || '-'], ['MRN', s.mrn || '-'], ['Admission', s.admissionNo], ['Admitted', when(s.admittedAt)],
              ['Discharged', s.dischargedAt ? when(s.dischargedAt) : '-'], ['Consultant', s.doctor || '-']] as const).map(([k, val]) => (
              <div key={k}><dt className="text-xs font-semibold uppercase text-muted-foreground">{k}</dt><dd className="mt-0.5">{val}</dd></div>
            ))}
          </dl>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Link the IPD admission</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        {a.blocked ? <p className="text-amber-700">{a.blocked}</p> : (
          <>
            <p>Link the claim to <b>{a.who || 'the patient'}</b>'s IPD stay (ABHA {a.abha}). The claim bills this admission.</p>
            {a.candidates.length === 0 ? (
              <p className="text-muted-foreground">No IPD admission matches this ABHA number. Register the patient with this ABHA and admit them first.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr className="text-left text-xs uppercase text-muted-foreground border-b">
                    <th className="py-2 pr-3">Patient</th><th className="py-2 pr-3">MRN</th><th className="py-2 pr-3">Admission</th><th className="py-2 pr-3">Admitted</th><th className="py-2 pr-3">Doctor</th><th className="py-2" />
                  </tr></thead>
                  <tbody>{a.candidates.map(s => (
                    <tr key={s.admissionId} className="border-b">
                      <td className="py-2 pr-3">{s.patientName || '-'}</td>
                      <td className="py-2 pr-3">{s.mrn || '-'}</td>
                      <td className="py-2 pr-3">{s.admissionNo}{s.dischargedAt && <div className="text-xs text-muted-foreground">discharged {day(s.dischargedAt)}</div>}</td>
                      <td className="py-2 pr-3">{when(s.admittedAt)}</td>
                      <td className="py-2 pr-3">{s.doctor || '-'}</td>
                      <td className="py-2 text-right">
                        <Button size="sm" disabled={busy} onClick={() => void act(() => claimsApi.linkAdmission(hospitalId, caseId, s.admissionId), 'Not linked')}>
                          <Link2 className="h-4 w-4 mr-2" />Link
                        </Button>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

const DischargeCard: React.FC<{ v: ClaimView; hospitalId: string; caseId: string; busy: boolean; act: Act }> = ({ v, hospitalId, caseId, busy, act }) => {
  const d = v.discharge;
  const [mode, setMode] = useState(d.mode ?? '');
  const [stage, setStage] = useState(d.stage ?? '');
  const [date, setDate] = useState(iso(d.date));
  const [surgery, setSurgery] = useState(iso(d.surgeryDate));
  const [death, setDeath] = useState(d.death ? d.death.slice(0, 16) : '');
  useEffect(() => {
    setMode(d.mode ?? ''); setStage(d.stage ?? ''); setDate(iso(d.date)); setSurgery(iso(d.surgeryDate)); setDeath(d.death ? d.death.slice(0, 16) : '');
  }, [d.mode, d.stage, d.date, d.surgeryDate, d.death]);
  const lama = !!v.lamaProcedure && (mode === 'lama' || mode === 'dama') && (stage === 'Before Surgery' || stage === 'During Surgery');
  const withPayer = v.status === 'submitting';

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Discharge</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label>Discharge type <span className="text-red-600">*</span></Label>
            <Select value={mode} onValueChange={setMode}><SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>{MODES.map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select>
            <p className="text-xs text-muted-foreground mt-1">Normal discharge, LAMA, DAMA or death in hospital.</p></div>
          <div><Label>Stage <span className="text-red-600">*</span></Label>
            <Select value={stage} onValueChange={setStage}><SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>{STAGES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
            <p className="text-xs text-muted-foreground mt-1">Whether that was before, during or after surgery.</p></div>
          <div><Label htmlFor="dis-date">Discharge date <span className="text-red-600">*</span></Label>
            <Input id="dis-date" type="date" className="mt-1" min={v.dischargeMin ?? undefined} max={v.dischargeMax} value={date} onChange={e => setDate(e.target.value)} /></div>
          <div><Label htmlFor="dis-surgery">Surgery date</Label>
            <Input id="dis-surgery" type="date" className="mt-1" max={v.dischargeMax} value={surgery} onChange={e => setSurgery(e.target.value)} />
            <p className="text-xs text-muted-foreground mt-1">Leave blank for a conservative case.</p></div>
          {mode === 'death' && (
            <div><Label htmlFor="dis-death">Date and time of death <span className="text-red-600">*</span></Label>
              <Input id="dis-death" type="datetime-local" className="mt-1" value={death} onChange={e => setDeath(e.target.value)} /></div>
          )}
        </div>
        {lama && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950">
            <Chip tone="warn">{`Claimed as ${v.lamaProcedure} only`}</Chip>
            <p className="mt-1">The insurer accepts only <b>{v.lamaProcedure}</b> for a LAMA / DAMA case that ended before or during surgery, and disqualifies everything the pre-authorisation approved. The claim below quotes that procedure alone.</p>
          </div>
        )}
        {!withPayer && (
          <div className="flex justify-end">
            <Button disabled={busy} onClick={() => void act(() => claimsApi.saveDischarge(hospitalId, caseId,
              { mode, stage, date, surgeryDate: surgery || undefined, death: mode === 'death' ? death : undefined }), 'Not saved')}>
              <Save className="h-4 w-4 mr-2" />Save discharge
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const ClaimSendCard: React.FC<{ v: ClaimView; hospitalId: string; caseId: string; busy: boolean; act: Act; ask: (a: Ask) => void }> =
  ({ v, hospitalId, caseId, busy, act, ask }) => {
  const [reply, setReply] = useState('');
  const answering = v.nextKind?.endsWith('_query_response') ?? false;
  const sent = !!v.status && v.status !== 'draft';
  const discharge = v.nextKind?.startsWith('discharge') ?? false;
  const send = () => ask({
    title: discharge ? 'Send the discharge to the insurer?' : 'Send this claim to the insurer?',
    body: discharge ? 'The insurer validates the discharge first; the final claim follows once it is approved.' : 'The claim goes to the insurer with everything on this tab.',
    action: v.nextLabel ?? 'Send',
    run: () => void act(() => claimsApi.submitClaim(hospitalId, caseId), 'Not sent'),
  });
  const dChip = v.dischargeStatus ? DISCHARGE_CHIP[v.dischargeStatus] : undefined;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base flex items-center gap-2">{discharge && !sent ? 'Discharge' : 'Claim'} {v.status && <Chip tone={STATUS_TONE[v.status] ?? 'info'}>{v.statusLabel}</Chip>}</CardTitle>
        {v.nextKind && !answering && (
          <Button disabled={busy} onClick={send}>{busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}{v.nextLabel}</Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {v.dischargeStep && !sent && (
          <div className="rounded-lg border p-3 bg-muted/40">
            <div className="font-semibold">Discharge validation first</div>
            <p>This insurer validates the discharge before the final claim: the first send is the discharge with the summary and the documents, and the final claim follows once it is approved.</p>
          </div>
        )}
        {dChip && (
          <div className="rounded-lg border p-3 space-y-1">
            <div className="font-semibold flex items-center gap-2">Discharge stage <Chip tone={dChip[1]}>{dChip[0]}</Chip></div>
            <p>{v.dischargeStatus === 'error' ? v.errorMessage || 'The exchange refused the discharge; send it again.' : DISCHARGE_WORDS[v.dischargeStatus!]}</p>
            {v.dischargeDisposition && <p>Insurer: {v.dischargeDisposition}</p>}
            {v.dischargeApproved != null && <p>Approved: {rupees(v.dischargeApproved)}</p>}
          </div>
        )}

        {!sent && (
          v.quote.length === 0 ? <p className="text-muted-foreground">Nothing to claim, quote the line items on the pre-authorisation tab first.</p> : (
            <table className="w-full">
              <thead><tr className="text-left text-xs uppercase text-muted-foreground border-b"><th className="py-2 pr-3">Kind</th><th className="py-2 pr-3">Item</th><th className="py-2 pr-3">Quantity</th><th className="py-2 text-right">Amount</th></tr></thead>
              <tbody>{v.quote.map((l, i) => (
                <tr key={i} className="border-b">
                  <td className="py-2 pr-3"><Chip tone={l.kind === 'Implant' ? 'warn' : 'info'}>{l.kind}</Chip></td>
                  <td className="py-2 pr-3">{l.display || l.code}<div className="text-xs text-muted-foreground">{l.code}</div></td>
                  <td className="py-2 pr-3">{l.quantity}</td>
                  <td className="py-2 text-right">{rupees(l.amount)}</td>
                </tr>
              ))}
                <tr><td colSpan={4} className="py-2 text-right font-semibold">Total {rupees(v.quoteTotal)}</td></tr>
              </tbody>
            </table>
          )
        )}

        {v.status === 'submitting' && (
          <p>{v.acknowledged ? 'Acknowledged by the insurer. The claim is under adjudication.' : 'Claim submitted; waiting for the insurer\'s reply. This page checks every minute.'}</p>
        )}
        {v.status === 'error' && v.dischargeStatus !== 'error' && <p className="text-red-600">{v.errorMessage || 'The exchange failed.'}</p>}
        {v.status !== 'error' && v.errorMessage && v.status !== 'queried' && <p className="text-red-600">{v.errorMessage}</p>}

        {sent && v.status !== 'error' && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {([['Claimed', v.requestedAmount != null ? rupees(v.requestedAmount) : '-'], ['Approved', v.approvedAmount != null ? rupees(v.approvedAmount) : '-'], ['Status', v.statusLabel ?? '-']] as const).map(([k, val]) => (
                <div key={k} className="rounded-lg border p-3"><div className="text-xs uppercase text-muted-foreground">{k}</div><div className="text-lg font-semibold">{val}</div></div>
              ))}
            </div>
            <dl className="grid gap-3 sm:grid-cols-3">
              {([['Disposition', v.disposition || '-'], ['Outcome', v.outcome ? `${v.outcome}${v.adjudication ? ` · ${v.adjudication}` : ''}` : '-'], ['Claimed under', v.claimRef || '-'],
                ['Sent', when(v.submittedAt)], ['Settled', when(v.settledAt)], ['Sent as', v.sentAs || '-']] as const).map(([k, val]) => (
                <div key={k}><dt className="text-xs font-semibold uppercase text-muted-foreground">{k}</dt><dd className="mt-0.5">{val}</dd></div>
              ))}
            </dl>
            {v.replyText && <div><div className="font-semibold mb-1">Our reply</div><pre className="whitespace-pre-wrap rounded bg-muted p-2">{v.replyText}</pre></div>}
          </>
        )}

        {answering && (
          <div className="space-y-2">
            {(v.queryNote || v.disposition) && <div><div className="font-semibold mb-1">The insurer's query</div><pre className="whitespace-pre-wrap rounded bg-muted p-2">{v.queryNote || v.disposition}</pre></div>}
            {v.status === 'queried' && v.errorMessage && <p className="text-red-600">{v.errorMessage} The answer did not reach the insurer; send it again.</p>}
            <Label htmlFor="claim-reply">Reply to the insurer's query <span className="text-red-600">*</span></Label>
            <Textarea id="claim-reply" rows={4} value={reply} onChange={e => setReply(e.target.value)} />
            <p className="text-xs text-muted-foreground">Goes to the insurer as the claim query detail, with everything attached and answered on this tab since the query.</p>
            <div className="flex justify-end">
              <Button size="sm" disabled={busy || !reply.trim()} onClick={() => void act(() => claimsApi.submitClaim(hospitalId, caseId, reply), 'Not sent').then(ok => { if (ok) setReply(''); })}>
                <Send className="h-4 w-4 mr-2" />{v.nextLabel}
              </Button>
            </div>
          </div>
        )}
        {v.openQueries > 0 && (
          <p className="text-amber-700">The insurer has asked {v.openQueries} question(s) on the claim. Answer them on the Messages tab.</p>
        )}
        {v.refusal && !v.nextKind && v.status !== 'submitting' && <p className="text-xs text-muted-foreground">{v.refusal}</p>}
      </CardContent>
    </Card>
  );
};

/** S11: the claim, filed once the patient has left, against the stay it bills. */
export const ClaimTab: React.FC<{ hospitalId: string; caseId: string; onChanged: () => void }> = ({ hospitalId, caseId, onChanged }) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask>(null);
  const [version, setVersion] = useState(0);
  const q = useQuery({
    queryKey: ['claim-leg', hospitalId, caseId, version],
    queryFn: () => claimsApi.claimCard(hospitalId, caseId),
    enabled: !!hospitalId && !!caseId,
    placeholderData: prev => prev,
    refetchInterval: query => (query.state.data?.status === 'submitting' ? 60_000 : false),
  });

  const act: Act = async (run, failTitle) => {
    setBusy(true);
    try {
      const res = await run();
      toast({ title: res.message });
      return true;
    } catch (e) {
      const own = e instanceof Error && !(e as { isAxiosError?: boolean }).isAxiosError ? e.message : 'Something went wrong.';
      toast({ title: failTitle, description: errorMessage(e, own), variant: 'destructive' });
      return false;
    } finally {
      setBusy(false);
      setVersion(x => x + 1);
      onChanged();
    }
  };

  if (q.isError) return <Card><CardContent className="p-5 text-red-600 text-sm">The claim could not be read.</CardContent></Card>;
  const v = q.data;
  if (!v) return <Card><CardContent className="p-5 text-sm text-muted-foreground flex items-center"><Loader2 className="h-4 w-4 mr-2 animate-spin" />Loading...</CardContent></Card>;
  if (!v.open)
    return <Card><CardHeader><CardTitle className="text-base">Claim</CardTitle></CardHeader><CardContent className="text-sm">{v.closed}</CardContent></Card>;

  const sent = !!v.status && v.status !== 'draft';
  const send = <ClaimSendCard key="send" v={v} hospitalId={hospitalId} caseId={caseId} busy={busy} act={act} ask={setAsk} />;
  return (
    <div className="space-y-5">
      <BeneficiaryCard hospitalId={hospitalId} caseId={caseId} stage="Discharge" busy={busy} act={act} version={version} />
      {sent && send}
      <AdmissionCard v={v} hospitalId={hospitalId} caseId={caseId} busy={busy} act={act} ask={setAsk} />
      <DischargeCard v={v} hospitalId={hospitalId} caseId={caseId} busy={busy} act={act} />
      <DocumentsCard hospitalId={hospitalId} caseId={caseId} locked={false} act={act} ask={a => setAsk(a)} version={version} leg="claim" />
      <FormsCard hospitalId={hospitalId} caseId={caseId} locked={false} act={act} version={version} leg="claim" />
      {!sent && send}
      <Confirm ask={ask} close={() => setAsk(null)} />
    </div>
  );
};

export default ClaimTab;
