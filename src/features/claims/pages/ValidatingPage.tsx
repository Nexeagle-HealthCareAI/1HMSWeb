import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2, RefreshCw, XCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store';
import { MemberCards } from '../components/MemberCards';
import { claimsApi } from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';
import { Steps } from './NewClaimPage';

/** S2.1: waits on the payer's answer; the case opens only once the policy is confirmed active. */
export const ValidatingPage: React.FC = () => {
  const { id = '' } = useParams();
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const { toast } = useToast();
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ['claim', hospitalId, id],
    queryFn: () => claimsApi.get(hospitalId, id),
    enabled: !!hospitalId && !!id,
    refetchInterval: query => (query.state.data?.status === 'checking' ? 4000 : false),
  });
  const c = q.data;
  useEffect(() => { setChosen(null); }, [c?.beneficiaries.length]);

  if (c && !c.provisional) return <Navigate to={`/claims/${id}`} replace />;

  const again = async () => {
    setBusy(true);
    try {
      const res = await claimsApi.validate(hospitalId, id);
      toast({ title: res.message });
      await q.refetch();
    } catch (e) {
      toast({ title: 'Not sent', description: errorMessage(e, 'The check could not be sent.'), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!chosen) return;
    setBusy(true);
    try {
      const res = await claimsApi.chooseMember(hospitalId, id, chosen);
      toast({ title: res.message });
      await q.refetch();
    } catch (e) {
      toast({ title: 'Not done', description: errorMessage(e, 'The member could not be chosen.'), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const details = c && (
    <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-3 text-sm mt-3">
      <div><dt className="text-muted-foreground">Name</dt><dd className="font-medium">{c.beneficiaryName || '-'}</dd></div>
      <div><dt className="text-muted-foreground">Policy</dt><dd className="font-medium">{c.productName || c.policyCode || '-'}</dd></div>
      <div><dt className="text-muted-foreground">Insurer</dt><dd className="font-medium">{c.payerName || c.payerId || '-'}</dd></div>
    </dl>
  );

  const waiting = c && (c.status === 'checking' || c.status === 'draft');
  const choose = c && c.status === 'eligible' && c.beneficiaries.length > 1;
  const notInForce = c && !waiting && !choose;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground"><Link to="/claims" className="text-primary hover:underline">Claims</Link> › New claim</nav>
      <Steps current={4} />
      {q.isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
      {q.isError && <Card><CardContent className="p-5 text-red-600">{errorMessage(q.error, 'Claim not found.')}</CardContent></Card>}

      {waiting && (
        <Card className="border-blue-200 bg-blue-50/60 dark:bg-blue-950/40">
          <CardContent className="p-5">
            <div className="flex items-start gap-3">
              <RefreshCw className="h-6 w-6 text-blue-600 animate-spin mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-semibold text-blue-900 dark:text-blue-200">Checking with {c!.payerName || 'the insurer'} that the policy is active</h2>
                <p className="text-sm text-blue-800 dark:text-blue-300 mt-1">This usually takes less than a minute. The claim opens by itself once the insurer answers; nothing is created until then.</p>
              </div>
            </div>
            {details}
            {c!.status === 'draft' && (
              <div className="mt-4 space-y-2">
                {c!.errorMessage && <p className="text-sm text-red-600">{c!.errorMessage}</p>}
                <Button onClick={again} disabled={busy}>{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Check again</Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {choose && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Policy active: choose the patient</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {c!.disposition ? `${c!.disposition}. ` : ''}This card covers {c!.beneficiaries.length} people. Choose the one being treated; the claim opens with that person's details.
              </p>
            </div>
            <MemberCards people={c!.beneficiaries} selected={chosen} onSelect={setChosen} disabled={busy} />
            <div className="flex justify-end">
              <Button size="lg" onClick={confirm} disabled={!chosen || busy}>{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Continue</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {notInForce && (
        <Card className="border-red-200">
          <CardContent className="p-5">
            <div className="flex items-start gap-3">
              <XCircle className="h-6 w-6 text-red-600 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-semibold">The insurer did not confirm this policy as active</h2>
                <p className="text-sm text-muted-foreground mt-1">No claim was created.</p>
                {(c!.errorMessage || c!.disposition) && <p className="text-sm mt-2"><span className="text-muted-foreground">Reason: </span>{c!.errorMessage || c!.disposition}</p>}
              </div>
            </div>
            {details}
            <div className="flex flex-wrap gap-2 mt-4">
              <Button variant="outline" asChild><Link to="/claims/new">Back to search</Link></Button>
              <Button onClick={again} disabled={busy}>{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Check again</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ValidatingPage;
