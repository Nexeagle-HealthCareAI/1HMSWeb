import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Settings2, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuthStore } from '@/store';
import { Chip } from '../components/claimsUi';
import { claimsApi, rupees, STAGE_LABEL, STATUS, SUB_STAGE } from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';

const TABS: [string, string][] = [
  ['all', 'All'], ['draft', 'Draft'], ['preauth', 'Pre-auth'], ['queried', 'Queried'], ['claim', 'Claim'], ['rejected', 'Rejected'], ['paid', 'Paid'],
];

export const ClaimsListPage: React.FC = () => {
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'all';
  const status = params.get('status') ?? '';
  const payer = params.get('payer') ?? '';
  const search = params.get('search') ?? '';
  const page = Number(params.get('page') ?? '1') || 1;
  const [typed, setTyped] = useState(search);

  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  // The list follows once typing pauses.
  useEffect(() => {
    const t = setTimeout(() => { if (typed.trim() !== search) set({ search: typed.trim() }); }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  const q = useQuery({
    queryKey: ['claims', hospitalId, tab, status, payer, search, page],
    queryFn: () => claimsApi.list(hospitalId, { tab: tab === 'all' ? undefined : tab, status: status || undefined, payer: payer || undefined, search: search || undefined, page }),
    enabled: !!hospitalId,
    placeholderData: prev => prev,
  });
  const data = q.data;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Claims</h1>
          <p className="text-sm text-muted-foreground mt-1">Cashless claims sent to insurers through NHCX.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link to="/claims/settings"><Settings2 className="h-4 w-4 mr-2" />Settings</Link></Button>
          <Button variant="outline" asChild><Link to="/claims/discover">Ask an insurer directly</Link></Button>
          <Button asChild size="lg"><Link to="/claims/new"><Plus className="h-4 w-4 mr-2" />New claim</Link></Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Claims by stage">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => set({ tab: key === 'all' ? '' : key })}
            className={`h-10 px-4 rounded-full border text-sm font-semibold ${tab === key ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'}`}>
            {label} <span className={tab === key ? 'opacity-80' : 'text-muted-foreground'}>{data?.tabs[key] ?? 0}</span>
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
            <div className="text-base font-semibold lg:mr-auto">{data ? `${data.total} claim${data.total === 1 ? '' : 's'}` : 'Claims'}</div>
            <div className="relative lg:w-72">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input value={typed} onChange={e => setTyped(e.target.value)} className="pl-9" placeholder="Patient, card number or claim number" aria-label="Search claims" />
            </div>
            <Select value={payer || 'all'} onValueChange={v => set({ payer: v === 'all' ? '' : v })}>
              <SelectTrigger className="lg:w-56" aria-label="Insurer"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All insurers</SelectItem>
                {data?.payers.map(p => <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status || 'all'} onValueChange={v => set({ status: v === 'all' ? '' : v })}>
              <SelectTrigger className="lg:w-52" aria-label="Policy check"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any policy check</SelectItem>
                {Object.entries(STATUS).map(([k, [label]]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {q.isError && <p className="text-sm text-red-600">{errorMessage(q.error, 'The claims could not be loaded.')}</p>}
          {q.isLoading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>}

          {data && data.rows.length === 0 && (
            <p className="text-sm text-muted-foreground py-8 text-center">No claims yet. Start with <Link className="text-primary hover:underline" to="/claims/new">New claim</Link>.</p>
          )}

          {data && data.rows.length > 0 && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead><TableHead>Policy</TableHead><TableHead>Insurer</TableHead>
                    <TableHead>Stage</TableHead><TableHead>Where it is</TableHead><TableHead>Opened</TableHead><TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rows.map(r => {
                    const [subLabel, tone] = SUB_STAGE[r.subStage] ?? [r.subStage, 'neutral'];
                    return (
                      <TableRow key={r.id} className="cursor-pointer" onClick={() => navigate(`/claims/${r.id}`)}>
                        <TableCell>
                          <Link to={`/claims/${r.id}`} className="font-medium text-primary hover:underline" onClick={e => e.stopPropagation()}>{r.beneficiaryName || 'Name not yet known'}</Link>
                          <div className="text-xs text-muted-foreground">{r.claimNo} · {r.memberId}</div>
                        </TableCell>
                        <TableCell>
                          <div>{r.productName || r.planName || '-'}</div>
                          <div className="text-xs text-muted-foreground">{r.policyCode}</div>
                        </TableCell>
                        <TableCell>{r.payerName || r.payerId || '-'}</TableCell>
                        <TableCell>{STAGE_LABEL[r.stage] ?? r.stage}</TableCell>
                        <TableCell><Chip tone={tone}>{subLabel}</Chip></TableCell>
                        <TableCell className="whitespace-nowrap">{r.createdAt.slice(0, 10)}</TableCell>
                        <TableCell className="text-right">{rupees(r.preauthTotal)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {data && data.pages > 1 && (
            <div className="flex items-center justify-end gap-3 text-sm">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>Previous</Button>
              <span>Page {data.page} of {data.pages}</span>
              <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => set({ page: String(page + 1) })}>Next</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ClaimsListPage;
