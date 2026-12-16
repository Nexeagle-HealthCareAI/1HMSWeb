import React, { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, RefreshCw, Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store';
import { Chip, type Tone } from '../components/claimsUi';
import { Avatar, MemberCards } from '../components/MemberCards';
import { claimsApi, rupees, STAGE_LABEL, STATUS, SUB_STAGE, type CaseView } from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';
import { PlanRowView, PreauthTab } from '../components/PreauthTab';
import { MessagesTab } from '../components/MessagesTab';
import { ClaimTab } from '../components/ClaimTab';
import { PaymentsTab } from '../components/PaymentsTab';

// Tabs arrive phase by phase; until one is built it is not shown, and no next action points at it.
const TABS: { key: string; label: string; built: boolean }[] = [
  { key: 'eligibility', label: 'Overview', built: true },
  { key: 'preauth', label: 'Pre-authorisation', built: true },
  { key: 'claim', label: 'Claim', built: true },
  { key: 'communication', label: 'Messages', built: true },
  { key: 'payments', label: 'Payments', built: true },
];

const title = (s?: string | null) => (s ? s[0].toUpperCase() + s.slice(1) : '-');
const day = (s?: string | null) => (s ? s.slice(0, 10) : null);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 break-words">{children || '-'}</dd>
  </div>
);

const Overview: React.FC<{ c: CaseView; hospitalId: string; reload: () => Promise<unknown> }> = ({ c, hospitalId, reload }) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const check = async () => {
    setBusy(true);
    try {
      const res = await claimsApi.validate(hospitalId, c.id);
      toast({ title: res.message });
      await reload();
    } catch (e) {
      toast({ title: 'Not sent', description: errorMessage(e, 'The check could not be sent.'), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const choose = async (memberId: string) => {
    setBusy(true);
    try {
      const res = await claimsApi.chooseMember(hospitalId, c.id, memberId);
      toast({ title: res.message });
      await reload();
    } catch (e) {
      toast({ title: 'Not done', description: errorMessage(e, 'The member could not be chosen.'), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const fetchPlan = async (refresh: boolean) => {
    setBusy(true);
    try {
      const res = await claimsApi.fetchPlan(hospitalId, c.id, refresh);
      toast({ title: res.message });
    } catch (e) {
      toast({ title: 'Not sent', description: errorMessage(e, 'The request could not be sent.'), variant: 'destructive' });
    } finally {
      setBusy(false);
      await reload();
    }
  };

  const [statusLabel, statusTone] = STATUS[c.status] ?? [c.status, 'neutral'];

  return (
    <div className="space-y-5">
      {c.mustChooseMember && (
        <Card className="border-amber-300">
          <CardHeader><CardTitle className="text-base">Who is the patient?</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              The insurer returned {c.beneficiaries.length} people on this card. Choose the one being treated; nothing can be sent until you do.
            </p>
            <MemberCards people={c.beneficiaries} selected={picked} onSelect={setPicked} disabled={busy} />
            <div className="flex justify-end">
              <Button onClick={() => picked && choose(picked)} disabled={!picked || busy}>This is the patient</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Patient</CardTitle></CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-5">
          <Avatar name={c.beneficiaryName} photo={c.photo} size="lg" />
          <dl className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            <Field label="Name">{c.beneficiaryName}</Field>
            <Field label="Card or member number">{c.memberId}</Field>
            <Field label="ABHA">{c.abhaNumber}</Field>
            <Field label="Mobile">{c.mobileNumber}</Field>
            <Field label="Gender">{c.gender ? title(c.gender) : null}</Field>
            <Field label="Date of birth">{c.dob}</Field>
            <Field label="Address">{c.address}</Field>
            <Field label="Found by">{c.foundBy}</Field>
            {c.patient && <Field label="Hospital record">{`${c.patient.name} · ID ${c.patient.uhid}`}</Field>}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Policy</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            <Field label="Policy number">{c.policyCode}</Field>
            <Field label="Product">{c.productName}</Field>
            <Field label="Insurer">{c.payerName || c.payerId}</Field>
            <Field label="Plan">{c.planName}</Field>
            <Field label="Valid">{c.planPeriodStart || c.planPeriodEnd ? `${day(c.planPeriodStart) ?? '?'} to ${day(c.planPeriodEnd) ?? '?'}` : null}</Field>
            <Field label="Relationship">{c.relationship ? title(c.relationship) : null}</Field>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base flex items-center gap-2">Policy check {c.status !== 'draft' && <Chip tone={statusTone}>{statusLabel}</Chip>}</CardTitle>
          {c.status === 'draft' ? (
            <Button onClick={check} disabled={busy}><Send className="h-4 w-4 mr-2" />Check the policy</Button>
          ) : c.status === 'checking' ? (
            <Button variant="outline" onClick={() => setConfirm(true)} disabled={busy}><RefreshCw className="h-4 w-4 mr-2" />Ask again</Button>
          ) : (
            <Button variant="outline" onClick={check} disabled={busy}><RefreshCw className="h-4 w-4 mr-2" />Check again</Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {c.errorMessage && <p className="text-sm text-red-600">{c.errorMessage}</p>}
          {c.status === 'checking' && <p className="text-sm text-muted-foreground">Waiting for the insurer's answer. This page checks every minute, or press Refresh above.</p>}
          {c.disposition && <p className="text-sm">{c.disposition}</p>}
          {(c.sumInsured !== null || c.used !== null) && (
            <div className="grid grid-cols-3 gap-3">
              {([['Sum insured', c.sumInsured], ['Used', c.used], ['Balance', c.balance]] as const).map(([label, v]) => (
                <div key={label} className="rounded-lg border p-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
                  <div className="text-lg font-bold mt-1">{rupees(v)}</div>
                </div>
              ))}
            </div>
          )}
          {c.checkedAt && <p className="text-xs text-muted-foreground">Last asked {new Date(c.checkedAt).toLocaleString('en-IN')}</p>}
          {c.inForce && <PlanRowView plan={c.plan} busy={busy} onFetch={fetchPlan} />}
        </CardContent>
      </Card>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ask the insurer again?</AlertDialogTitle>
            <AlertDialogDescription>The insurer has not answered the last check yet. Send the same check again?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Wait</AlertDialogCancel>
            <AlertDialogAction onClick={check}>Ask again</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

/** S6: one claim, its stage, what to do next and its tabs. */
export const ClaimCasePage: React.FC = () => {
  const { id = '' } = useParams();
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const [tab, setTab] = useState('eligibility');
  const client = useQueryClient();
  // While something is with the insurer the case re-reads itself (the integrator chose every 60 seconds); Refresh stays.
  const q = useQuery({
    queryKey: ['claim', hospitalId, id],
    queryFn: () => claimsApi.get(hospitalId, id),
    enabled: !!hospitalId && !!id,
    refetchInterval: query => {
      const v = query.state.data;
      return v && (v.status === 'checking' || v.plan?.status === 'fetching') ? Math.max(15, v.responsePollSeconds) * 1000 : false;
    },
  });
  const refreshAll = () => {
    void q.refetch();
    void client.invalidateQueries({ queryKey: ['claim-preauth', hospitalId, id] });
  };
  const c = q.data;

  if (c && c.provisional && c.purpose !== 'discovery') return <Navigate to={`/claims/${id}/validating`} replace />;

  const [subLabel, tone] = (c ? SUB_STAGE[c.subStage] ?? [c.subStage, 'neutral'] : ['', 'neutral']) as [string, Tone];
  const builtTabs = TABS.filter(t => t.built);
  const next = c?.next.filter(n => builtTabs.some(t => t.key === n.tab)) ?? [];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground"><Link to="/claims" className="text-primary hover:underline">Claims</Link> › {c?.claimNo ?? 'Claim'}</nav>
      {q.isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
      {q.isError && <Card><CardContent className="p-5 text-red-600">{errorMessage(q.error, 'Claim not found.')}</CardContent></Card>}
      {c && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{c.beneficiaryName || c.memberId}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="info">{c.claimNo}</Chip>
              <Chip tone={tone}>{STAGE_LABEL[c.stage] ?? c.stage}: {subLabel}</Chip>
              {c.openQueries > 0 && <Chip tone="warn">{c.openQueries === 1 ? '1 question from the insurer' : `${c.openQueries} questions from the insurer`}</Chip>}
              <Button variant="outline" size="sm" onClick={refreshAll} disabled={q.isFetching}>
                <RefreshCw className={`h-4 w-4 mr-2 ${q.isFetching ? 'animate-spin' : ''}`} />Refresh
              </Button>
            </div>
          </div>

          {next.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Next:</span>
              {next.map(n => (
                <Button key={n.label} size="sm" variant={n.primary ? 'default' : 'outline'} onClick={() => setTab(n.tab)}>{n.label}</Button>
              ))}
            </div>
          )}

          {builtTabs.length > 1 && (
            <div role="tablist" className="flex gap-1 border-b">
              {builtTabs.map(t => (
                <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                  className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px ${tab === t.key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {tab === 'eligibility' && <Overview c={c} hospitalId={hospitalId} reload={async () => { await q.refetch(); void client.invalidateQueries({ queryKey: ['claim-preauth', hospitalId, id] }); }} />}
          {tab === 'preauth' && <PreauthTab hospitalId={hospitalId} caseId={c.id} onChanged={() => void q.refetch()} />}
          {tab === 'claim' && <ClaimTab hospitalId={hospitalId} caseId={c.id} onChanged={() => void q.refetch()} />}
          {tab === 'payments' && <PaymentsTab hospitalId={hospitalId} caseId={c.id} onChanged={() => void q.refetch()} />}
          {tab === 'communication' && <MessagesTab hospitalId={hospitalId} caseId={c.id} onChanged={() => void q.refetch()} />}
        </>
      )}
    </div>
  );
};

export default ClaimCasePage;
