import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Loader2, Plus, RefreshCw, Save, Search, ShieldCheck, Trash2, Wallet } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Chip, type Tone } from './claimsUi';
import {
  claimsApi, LINE_KIND, PLAN_STATUS, RULING_STATUS, STAGE_CHIP, rupees,
  type BenefitMatch, type LineInput, type PlanRow, type PlanSummary, type PreauthDesk, type RulingRequirement,
} from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';
import { DetailsCard, DocumentsCard, FormsCard, SendCard, WithdrawCard } from './PreauthSend';
import { BeneficiaryCard } from './BeneficiaryCard';

const when = (s?: string | null) => (s ? new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const TEN_MINUTES = 10 * 60 * 1000;

type Ask = { title: string; body: string; action: string; run: () => void } | null;

/** One confirm dialog for the whole tab: every remove and every "ask again" goes through it. */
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

const priceOf = (m: BenefitMatch) => {
  if (m.kind === 'Benefit' || m.open) return m.tiers > 0 && m.rate === 0 ? 'tiers only' : 'open';
  if (m.tiers > 0 && m.rate === 0) return 'tiers only';
  if (m.tiers > 0) return `${rupees(m.rate)} +${m.tiers} tier${m.tiers === 1 ? '' : 's'}, up to ${rupees(m.highestWithTier)}`;
  return rupees(m.rate);
};

// ---------------------------------------------------------------- S7 insurance plan

/** The plan line at the foot of the policy check on the Overview tab. */
export const PlanRowView: React.FC<{ plan: PlanRow | null; busy: boolean; onFetch: (refresh: boolean) => void }> = ({ plan, busy, onFetch }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
    <span>
      <span className="font-semibold">Insurer's package list: </span>
      {!plan ? 'not asked for yet'
        : plan.status === 'fetching' ? 'being fetched from the insurer…'
        : plan.status === 'ready' ? `received ${when(plan.fetchedAt)}`
        : plan.status === 'empty' ? 'the insurer returned no list for this policy'
        : 'the last request failed'}
    </span>
    <Button variant="outline" size="sm" disabled={busy || plan?.status === 'fetching'} onClick={() => onFetch(!!plan)}>
      <RefreshCw className={`h-4 w-4 mr-2 ${plan?.status === 'fetching' ? 'animate-spin' : ''}`} />
      {plan ? 'Get the list again' : 'Get the package list'}
    </Button>
  </div>
);

const PlanCard: React.FC<{ plan: PlanSummary | null; busy: boolean; onFetch: (refresh: boolean) => void; confirm: (a: Ask) => void }> = ({ plan, busy, onFetch, confirm }) => {
  const [label, tone] = plan ? PLAN_STATUS[plan.status] : ['', 'neutral' as Tone];
  const again = () => confirm(plan?.status === 'fetching'
    ? { title: 'Ask the insurer again?', body: 'The insurer has not sent the list yet. Send the request again?', action: 'Ask again', run: () => onFetch(true) }
    : { title: 'Get the list again?', body: 'The packages stored for this claim are replaced by whatever the insurer sends.', action: 'Get it again', run: () => onFetch(true) });
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base flex items-center gap-2">Insurance plan {plan && <Chip tone={tone}>{label}</Chip>}</CardTitle>
        {!plan ? (
          <Button onClick={() => onFetch(false)} disabled={busy}><Download className="h-4 w-4 mr-2" />Get the package list</Button>
        ) : (
          <Button variant={plan.status === 'error' ? 'default' : 'outline'} onClick={again} disabled={busy}>
            <RefreshCw className="h-4 w-4 mr-2" />Get it again
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          The insurer's list of packages and rates for this policy at this hospital. Treatment is quoted only from this list. The request
          carries the policy number and the hospital's HFR ID, nothing about the patient's health.
        </p>
        {plan?.status === 'fetching' && (
          <>
            <p>Request sent; waiting for the insurer. This page checks every minute, or press Refresh.</p>
            <p className="text-xs text-muted-foreground">Sent {when(plan.requestedAt)}</p>
          </>
        )}
        {plan?.status === 'error' && <p className="text-red-600">{plan.errorMessage || 'The exchange failed.'}</p>}
        {plan?.status === 'empty' && <p>{plan.errorMessage || 'The insurer returned no packages for this policy.'}</p>}
      </CardContent>
    </Card>
  );
};

const PlanFacts: React.FC<{ plan: PlanSummary }> = ({ plan }) => (
  <Accordion type="single" collapsible>
    <AccordionItem value="plan" className="border rounded-lg px-4">
      <AccordionTrigger className="text-sm">
        <span>
          <span className="font-semibold">{plan.planTitle || 'Insurance plan'}</span>
          <span className="text-muted-foreground"> · {plan.quotable} packages{plan.sumInsured != null ? ` · sum insured ${rupees(plan.sumInsured)}` : ''} · received {when(plan.fetchedAt)}</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="space-y-4 text-sm">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Plan type</dt><dd>{plan.planType || '-'}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Plan ID</dt><dd className="break-all">{plan.planIdentifier || '-'}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Valid</dt>
            <dd>{plan.details?.period ? `${plan.details.period.start ?? '?'} to ${plan.details.period.end ?? '?'}` : '-'}</dd></div>
        </dl>
        {plan.proofOfPresence && <p><Chip tone="warn">Fingerprint or face check</Chip> <span className="ml-1">This policy asks for proof that the patient was present.</span></p>}
        {plan.policyDocuments.length > 0 && (
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground mb-1">Asked for on every claim under this policy</div>
            <ul className="space-y-1">
              {plan.policyDocuments.map((d, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <Chip tone={d.form ? 'info' : 'warn'}>{d.form ? 'Form' : 'Document'}</Chip>
                  <span>{d.display || d.code}</span>
                  <Chip tone="neutral">{STAGE_CHIP[d.stage] ?? d.stage}</Chip>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(plan.details?.exclusions?.length ?? 0) > 0 && (
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground mb-1">Not covered</div>
            <ul className="list-disc pl-5 space-y-1">
              {plan.details!.exclusions!.map((x, i) => <li key={i}><span className="font-medium">{x.display}</span>{x.statement ? `: ${x.statement}` : ''}</li>)}
            </ul>
          </div>
        )}
      </AccordionContent>
    </AccordionItem>
  </Accordion>
);

// ---------------------------------------------------------------- S8.1 line items

const CodeSearch: React.FC<{
  hospitalId: string; caseId: string; plan: PlanSummary; disabled: boolean; onPick: (m: BenefitMatch) => void;
}> = ({ hospitalId, caseId, plan, disabled, onPick }) => {
  const [text, setText] = useState('');
  const [typed, setTyped] = useState('');
  const [category, setCategory] = useState('all');
  const [kind, setKind] = useState('all');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { const t = setTimeout(() => setTyped(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  useEffect(() => {
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const active = typed.length >= 2 || category !== 'all';
  const q = useQuery({
    queryKey: ['claim-plan-search', hospitalId, caseId, typed, category, kind],
    queryFn: () => claimsApi.searchPlan(hospitalId, caseId, { search: typed, category: category === 'all' ? undefined : category, kind: kind === 'all' ? undefined : kind }),
    enabled: active,
  });
  const cats = plan.categories.filter(c => c.quotable > 0);
  const pick = (m: BenefitMatch) => { onPick(m); setText(''); setTyped(''); setOpen(false); };

  return (
    <div className="grid gap-3 md:grid-cols-[1fr_14rem_10rem]" ref={box}>
      <div className="relative">
        <Label htmlFor="line-code" className="text-xs">Package code or name</Label>
        <div className="relative mt-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input id="line-code" className="pl-9" placeholder="Type a code or a name, for example knee" value={text} disabled={disabled}
            onChange={e => { setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
            onKeyDown={e => {
              if (e.key === 'Escape') setOpen(false);
              if (e.key === 'Enter' && q.data?.[0]) { e.preventDefault(); pick(q.data[0]); }
            }} />
        </div>
        {open && active && (
          <div role="listbox" className="absolute z-20 mt-1 w-full max-h-80 overflow-auto rounded-lg border bg-popover shadow-lg">
            {q.isLoading && <div className="p-3 text-sm text-muted-foreground">Loading...</div>}
            {q.data && q.data.length === 0 && <div className="p-3 text-sm text-muted-foreground">Nothing matches that search.</div>}
            {q.data?.map(m => (
              <button key={m.id} type="button" role="option" aria-selected={false} onClick={() => pick(m)}
                className="w-full text-left px-3 py-2 hover:bg-muted flex items-start justify-between gap-3 border-b last:border-b-0">
                <span className="min-w-0">
                  <span className="block font-medium truncate">{m.display || m.code}</span>
                  <span className="block text-xs text-muted-foreground">{m.code} · {m.categoryDisplay || m.categoryCode || '-'}</span>
                </span>
                <span className="text-right shrink-0">
                  <Chip tone={(LINE_KIND[m.kind ?? ''] ?? ['', 'neutral'])[1]}>{(LINE_KIND[m.kind ?? ''] ?? [m.kind ?? '-'])[0]}</Chip>
                  <span className="block text-xs mt-1">{priceOf(m)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <Label className="text-xs">Category</Label>
        <Select value={category} onValueChange={v => { setCategory(v); setOpen(true); }} disabled={disabled}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            {cats.map(c => <SelectItem key={c.code ?? ''} value={c.code ?? ''}>{`${c.display ?? c.code} (${c.quotable})`}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Type</Label>
        <Select value={kind} onValueChange={setKind} disabled={disabled || !plan.hasPackageMaster}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="Procedure">Procedure</SelectItem>
            <SelectItem value="Implant">Implant</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

const CustomLine: React.FC<{ plan: PlanSummary | null; disabled: boolean; onAdd: (l: LineInput) => Promise<boolean> }> = ({ plan, disabled, onAdd }) => {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ code: '', display: '', kind: 'Procedure', category: 'none', price: '' });
  const [sending, setSending] = useState(false);
  const reset = () => { setF({ code: '', display: '', kind: 'Procedure', category: 'none', price: '' }); setOpen(false); };
  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)} disabled={disabled}><Plus className="h-4 w-4 mr-2" />Add a custom line</Button>;
  const add = async () => {
    setSending(true);
    const ok = await onAdd({ custom: true, code: f.code, display: f.display, kind: f.kind, categoryCode: f.category === 'none' ? null : f.category, unitPrice: f.price });
    setSending(false);
    if (ok) reset();
  };
  return (
    <div className="rounded-lg border border-dashed p-4 space-y-3">
      <div className="font-semibold text-sm">Custom line</div>
      <p className="text-sm text-muted-foreground">For an item or procedure that is not on the insurer's list. Enter its code, name and price as the hospital bills it.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div><Label className="text-xs">Code</Label><Input className="mt-1" value={f.code} onChange={e => setF({ ...f, code: e.target.value })} /></div>
        <div className="lg:col-span-2"><Label className="text-xs">Name</Label><Input className="mt-1" value={f.display} onChange={e => setF({ ...f, display: e.target.value })} /></div>
        <div><Label className="text-xs">Type</Label>
          <Select value={f.kind} onValueChange={v => setF({ ...f, kind: v })}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="Procedure">Procedure</SelectItem><SelectItem value="Implant">Implant</SelectItem></SelectContent>
          </Select>
        </div>
        <div><Label className="text-xs">Rate (₹)</Label><Input className="mt-1" type="number" min={0} step="0.01" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></div>
        {plan && plan.categories.some(c => c.quotable > 0) && (
          <div className="sm:col-span-2"><Label className="text-xs">Category (optional)</Label>
            <Select value={f.category} onValueChange={v => setF({ ...f, category: v })}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">-</SelectItem>
                {plan.categories.filter(c => c.quotable > 0).map(c => <SelectItem key={c.code ?? ''} value={c.code ?? ''}>{c.display ?? c.code}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={add} disabled={!f.code.trim() || !f.display.trim() || sending}>
          {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}Add line
        </Button>
        <Button size="sm" variant="ghost" onClick={reset}>Cancel</Button>
      </div>
    </div>
  );
};

const LineItems: React.FC<{
  d: PreauthDesk; hospitalId: string; caseId: string; busy: boolean; ready: boolean;
  add: (l: LineInput) => Promise<boolean>; save: (rows: { id: number; quantity?: string; unitPrice?: string }[]) => void;
  remove: (lineId: number, isTier: boolean) => void;
}> = ({ d, hospitalId, caseId, busy, ready, add, save, remove }) => {
  const sig = d.lines.map(l => `${l.id}:${l.quantity}:${l.unitPrice}:${l.tiers.length}`).join('|');
  const [edits, setEdits] = useState<Record<number, { quantity?: string; unitPrice?: string }>>({});
  useEffect(() => setEdits({}), [sig]);
  const locked = busy || d.readOnly;

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Treatment to quote</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        {d.readOnly && <p className="text-sm text-amber-700">The claim has gone to the insurer, so these lines can no longer be changed.</p>}
        {ready && d.plan && <CodeSearch hospitalId={hospitalId} caseId={caseId} plan={d.plan} disabled={locked}
          onPick={m => void add(m.kind === 'Benefit' ? { kind: 'Benefit', benefitId: m.id, code: m.code, categoryCode: m.categoryCode } : { kind: m.kind ?? 'Procedure', code: m.code, categoryCode: m.categoryCode })} />}
        {d.modes.customLines && <CustomLine plan={d.plan} disabled={locked} onAdd={add} />}

        {d.lines.length === 0 ? (
          <p className="text-sm text-muted-foreground border-t pt-4">
            Nothing quoted yet. {ready ? 'Type a package code or name above to add it from the insurer\'s list.' : 'Add a custom line above.'}
          </p>
        ) : (
          <div className="border-t pt-4 space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-muted-foreground border-b">
                    <th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Item</th><th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Ward / ICU</th><th className="py-2 pr-3">Rate</th><th className="py-2 pr-3">Quantity</th>
                    <th className="py-2 pr-3 text-right">Amount</th><th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {d.lines.map(l => {
                    const [kl, kt] = LINE_KIND[l.kind] ?? [l.kind, 'neutral' as Tone];
                    const e = edits[l.id] ?? {};
                    return (
                      <tr key={l.id} className="border-b align-top">
                        <td className="py-2 pr-3"><Chip tone={kt}>{kl}</Chip></td>
                        <td className="py-2 pr-3 min-w-[12rem]">
                          <div className="font-medium">{l.display || l.code}</div>
                          <div className="text-xs text-muted-foreground flex flex-wrap gap-2 items-center">
                            {l.code}{l.cycle > 1 && <span>cycle {l.cycle}</span>}{l.custom && <Chip tone="neutral">Custom</Chip>}
                          </div>
                        </td>
                        <td className="py-2 pr-3">{l.categoryDisplay || l.categoryCode || '-'}</td>
                        <td className="py-2 pr-3">
                          {l.tiers.length === 0 ? '-' : l.tiers.map(t => (
                            <div key={t.id} className="flex items-center gap-2 mb-1">
                              <Chip tone="neutral">{t.display || t.code} · {t.code}</Chip>
                              <span className="text-xs">+{rupees(t.amount)}</span>
                              <Button size="sm" variant="ghost" className="h-7 px-2 text-red-600" disabled={locked} onClick={() => remove(t.id, true)} aria-label={`Remove ${t.code}`}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ))}
                        </td>
                        <td className="py-2 pr-3 w-32">
                          {l.open ? (
                            <Input type="number" min={0} step="0.01" aria-label={`Rate of ${l.code}`} disabled={locked}
                              value={e.unitPrice ?? String(l.unitPrice)} onChange={ev => setEdits({ ...edits, [l.id]: { ...e, unitPrice: ev.target.value } })} />
                          ) : rupees(l.unitPrice)}
                        </td>
                        <td className="py-2 pr-3 w-24">
                          <Input type="number" min={1} step={1} aria-label={`Quantity of ${l.code}`} disabled={locked}
                            value={e.quantity ?? String(l.quantity)} onChange={ev => setEdits({ ...edits, [l.id]: { ...e, quantity: ev.target.value } })} />
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold">{rupees(l.amount + l.tiers.reduce((s, t) => s + t.amount, 0))}</td>
                        <td className="py-2">
                          <Button size="sm" variant="outline" className="text-red-600" disabled={locked} onClick={() => remove(l.id, false)}>Remove</Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-base font-bold">Total {rupees(d.total)}</div>
              <Button onClick={() => save(Object.entries(edits).map(([id, v]) => ({ id: Number(id), ...v })))} disabled={locked || Object.keys(edits).length === 0}>
                <Save className="h-4 w-4 mr-2" />Save changes
              </Button>
            </div>
          </div>
        )}

        {(d.implants.length > 0 || d.tiers.length > 0) && (
          <div className="border-t pt-4">
            <div className="font-semibold text-sm mb-2">Suggested from the insurer's list</div>
            <Accordion type="multiple" defaultValue={['implants', 'tiers']}>
              {d.implants.length > 0 && (
                <AccordionItem value="implants">
                  <AccordionTrigger className="text-sm">Implants allowed for these procedures</AccordionTrigger>
                  <AccordionContent>
                    <ul className="divide-y">
                      {d.implants.map(i => (
                        <li key={i.code} className="flex items-center justify-between gap-3 py-2 text-sm">
                          <span><span className="font-medium">{i.display || i.code}</span> <span className="text-muted-foreground">{i.code}</span></span>
                          <span className="flex items-center gap-3">{rupees(i.rate)}
                            <Button size="sm" disabled={locked} onClick={() => void add({ kind: 'Implant', code: i.code, categoryCode: i.categoryCode })}><Plus className="h-4 w-4 mr-1" />Add</Button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              )}
              {d.tiers.length > 0 && (
                <AccordionItem value="tiers">
                  <AccordionTrigger className="text-sm">Ward and ICU</AccordionTrigger>
                  <AccordionContent>
                    <ul className="divide-y">
                      {d.tiers.map(t => (
                        <li key={`${t.forCode}-${t.code}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                          <span><span className="font-medium">{t.label || t.code}</span> <span className="text-muted-foreground">{t.code} · for {t.forDisplay || t.forCode}</span></span>
                          <span className="flex items-center gap-3">{rupees(t.rate)}
                            <Button size="sm" disabled={locked} onClick={() => void add({ kind: 'Stratification', code: t.code, parentCode: t.forCode })}><Plus className="h-4 w-4 mr-1" />Add</Button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              )}
            </Accordion>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- the two checks

type Coded = { coding?: { code?: string; display?: string }[]; text?: string };
type RawBenefit = { type?: Coded; allowedMoney?: { value?: number }; allowedUnsignedInt?: number; allowedString?: string; usedMoney?: { value?: number }; usedUnsignedInt?: number; usedString?: string };
type RawItem = {
  productOrService?: Coded; category?: Coded; description?: string; excluded?: boolean; authorizationRequired?: boolean;
  term?: Coded; network?: Coded; benefit?: RawBenefit[]; authorizationSupporting?: Coded[]; wallet?: boolean;
};
const coded = (c?: Coded) => c?.coding?.[0]?.display || c?.text || c?.coding?.[0]?.code || null;
const amount = (money?: { value?: number }, count?: number, text?: string) =>
  money?.value != null ? rupees(money.value) : count != null ? String(count) : text ?? null;

const BenefitsCard: React.FC<{ d: PreauthDesk; busy: boolean; ask: () => void; overdue: boolean }> = ({ d, busy, ask, overdue }) => {
  const b = d.benefits;
  const waiting = b.status === 'checking';
  const rows = (Array.isArray(b.items) ? b.items : []) as RawItem[];
  const n = d.lines.length;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base flex items-center gap-2">What the policy covers {d.modes.coverageBenefits === 'auto' && <Chip tone="info">Automatic</Chip>}</CardTitle>
        <Button variant="outline" size="sm" onClick={ask} disabled={busy || waiting}>
          <Wallet className="h-4 w-4 mr-2" />{waiting ? 'Waiting for the insurer' : b.asked ? 'Ask again' : 'Ask the insurer'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">Asks the insurer how much of the {n} quoted line{n === 1 ? '' : 's'} the policy covers. Optional; the pre-authorisation can be sent without it.</p>
        {b.asked && <p>Last asked {when(b.checkedAt)}{waiting ? ', waiting for the answer.' : '.'}</p>}
        {overdue && waiting && <p className="text-amber-700">Still waiting for the insurer. Use Ask again or Refresh.</p>}
        {b.errorMessage && <p className="text-red-600">{b.errorMessage}</p>}
        {b.stale && !waiting && <Chip tone="warn">The lines have changed since the insurer answered</Chip>}
        {b.asked && !waiting && b.disposition && <div className="rounded-lg bg-muted/50 p-3"><div className="font-semibold">What the insurer answered</div><div>{b.disposition}</div></div>}
        {b.asked && !waiting && (rows.length === 0 ? <p className="text-muted-foreground">The insurer listed no itemised benefits on its last answer.</p> : (
          <ul className="divide-y">
            {rows.map((r, i) => (
              <li key={i} className="py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{coded(r.productOrService) || 'Policy wallet'}</span>
                  {r.excluded === true && <Chip tone="bad">Not covered</Chip>}
                  {r.excluded === false && <Chip tone="ok">Covered</Chip>}
                  {r.authorizationRequired != null && <Chip tone="neutral">{r.authorizationRequired ? 'Approval needed' : 'No approval needed'}</Chip>}
                </div>
                <div className="text-xs text-muted-foreground">
                  {[r.productOrService?.coding?.[0]?.code, coded(r.category), r.wallet ? 'Policy wallet' : null, r.description].filter(Boolean).join(' · ')}
                </div>
                {(r.term || r.network) && <div className="text-xs">{[r.term && `Term: ${coded(r.term)}`, r.network && `Network: ${coded(r.network)}`].filter(Boolean).join(' · ')}</div>}
                {(r.benefit ?? []).map((x, j) => {
                  const used = amount(x.usedMoney, x.usedUnsignedInt, x.usedString);
                  return <div key={j} className="text-xs">{coded(x.type) ?? 'Benefit'}: allowed {amount(x.allowedMoney, x.allowedUnsignedInt, x.allowedString) ?? '-'}{used ? ` · used ${used}` : ''}</div>;
                })}
                {(r.authorizationSupporting?.length ?? 0) > 0 && (
                  <div className="text-xs">Documents: {r.authorizationSupporting!.map(coded).filter(Boolean).join(', ')}</div>
                )}
              </li>
            ))}
          </ul>
        ))}
      </CardContent>
    </Card>
  );
};

const Requirements: React.FC<{ rows: RulingRequirement[] }> = ({ rows }) => rows.length === 0 ? <p className="text-sm text-muted-foreground">Nothing listed.</p> : (
  <ul className="divide-y text-sm">
    {rows.map(r => (
      <li key={r.id} className="py-2 flex flex-wrap items-center gap-2">
        <Chip tone={r.kind === 'form' ? 'info' : 'warn'}>{r.kind === 'form' ? 'Form' : 'Document'}</Chip>
        <span className="font-medium">{r.display || r.code}</span>
        <span className="text-xs text-muted-foreground">{r.code}{r.forCode ? ` · for ${r.forCode}` : ''}</span>
        <Chip tone="neutral">{STAGE_CHIP[r.stage ?? 'pre'] ?? r.stage}</Chip>
      </li>
    ))}
  </ul>
);

const RulingCard: React.FC<{ d: PreauthDesk; busy: boolean; ask: () => void; overdue: boolean }> = ({ d, busy, ask, overdue }) => {
  const r = d.ruling;
  const n = d.lines.filter(l => l.kind !== 'Stratification').length;
  const [label, tone] = r ? RULING_STATUS[r.status] ?? [r.status, 'neutral' as Tone] : ['', 'neutral' as Tone];
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base flex items-center gap-2">
          Approval and documents needed {r && <Chip tone={tone}>{label}</Chip>} {d.modes.authRequirements === 'auto' && <Chip tone="info">Automatic</Chip>}
        </CardTitle>
        <Button variant={r ? 'outline' : 'default'} size="sm" onClick={ask} disabled={busy}>
          {r ? <RefreshCw className="h-4 w-4 mr-2" /> : <ShieldCheck className="h-4 w-4 mr-2" />}{r ? 'Ask again' : 'Ask the insurer'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!r && (d.modes.authRequirements === 'auto'
          ? <p className="text-muted-foreground">The quoted treatment goes to the insurer by itself whenever the lines change; it is on its way.</p>
          : <p className="text-muted-foreground">Sends the {n} quoted line{n === 1 ? '' : 's'} to the insurer, which says for each whether approval is needed and which documents and forms it wants. Optional; the pre-authorisation can be sent without it.</p>)}
        {r?.status === 'checking' && (
          <>
            <p>Sent; waiting for the insurer's answer. {d.modes.checkPollSeconds > 0 ? `Checking every ${d.modes.checkPollSeconds} seconds.` : 'Press Refresh to look again.'}</p>
            <p className="text-xs text-muted-foreground">Sent {when(r.requestedAt)}</p>
            {overdue && <p className="text-amber-700">Still waiting for the insurer. Use Ask again or Refresh.</p>}
          </>
        )}
        {r?.status === 'error' && <p className="text-red-600">{r.errorMessage || 'The exchange failed.'}</p>}
        {r?.status === 'ready' && (
          <>
            {r.stale && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950">
                <Chip tone="warn">The lines have changed since this answer</Chip>
                <p className="mt-1">The insurer answered about a different set of lines. Ask again so the documents and forms listed are the ones this treatment needs.</p>
              </div>
            )}
            {r.disposition && <p>{r.disposition}</p>}
            <p className="text-xs text-muted-foreground">Answered {when(r.settledAt)}</p>
            <Accordion type="multiple" defaultValue={['lines', 'now', 'later']}>
              <AccordionItem value="lines">
                <AccordionTrigger className="text-sm">The insurer's answer on {r.items.length} line{r.items.length === 1 ? '' : 's'}</AccordionTrigger>
                <AccordionContent>
                  {r.items.length === 0 ? <p className="text-muted-foreground">The insurer said nothing about the lines.</p> : (
                    <ul className="divide-y">
                      {r.items.map(i => (
                        <li key={i.id} className="py-2 flex flex-wrap items-center gap-2">
                          <span className="font-medium">{i.display || i.code}</span><span className="text-xs text-muted-foreground">{i.code}</span>
                          {i.authRequired != null && <Chip tone="neutral">{i.authRequired ? 'Approval needed' : 'No approval needed'}</Chip>}
                          {i.excluded && <Chip tone="bad">Not covered</Chip>}
                          {i.allowedAmount != null && <span className="text-xs">allows {rupees(i.allowedAmount)}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="now">
                <AccordionTrigger className="text-sm">Needed for the pre-authorisation ({r.now.length})</AccordionTrigger>
                <AccordionContent><Requirements rows={r.now} /></AccordionContent>
              </AccordionItem>
              {r.later.length > 0 && (
                <AccordionItem value="later">
                  <AccordionTrigger className="text-sm">Needed later, with the claim ({r.later.length})</AccordionTrigger>
                  <AccordionContent>
                    <p className="text-xs text-muted-foreground mb-2">The insurer wants these after the treatment, so they are not asked for now.</p>
                    <Requirements rows={r.later} />
                  </AccordionContent>
                </AccordionItem>
              )}
            </Accordion>
          </>
        )}
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- the tab

/** The Pre-authorisation tab as far as phase 5 goes: the insurer's package list, the treatment quoted from it and the two checks. */
export const PreauthTab: React.FC<{ hospitalId: string; caseId: string; onChanged: () => void }> = ({ hospitalId, caseId, onChanged }) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask>(null);
  const [version, setVersion] = useState(0);
  const started = useRef(Date.now());
  const send = useQuery({
    queryKey: ['claim-send', hospitalId, caseId],
    queryFn: () => claimsApi.sendCard(hospitalId, caseId),
    enabled: !!hospitalId && !!caseId,
    refetchInterval: query => (query.state.data?.status === 'submitting' || query.state.data?.status === 'cancelling' ? 60_000 : false),
  });

  const q = useQuery({
    queryKey: ['claim-preauth', hospitalId, caseId],
    queryFn: () => claimsApi.preauth(hospitalId, caseId),
    enabled: !!hospitalId && !!caseId,
    refetchInterval: query => {
      const d = query.state.data;
      if (!d) return false;
      if (d.plan?.status === 'fetching') return d.responsePollSeconds * 1000;
      const out = d.ruling?.status === 'checking' || d.benefits.status === 'checking';
      if (out && Date.now() - started.current < TEN_MINUTES) return Math.max(d.modes.checkPollSeconds, 15) * 1000;
      return false;
    },
  });
  const d = q.data;
  const outKey = `${d?.ruling?.status}-${d?.benefits.status}`;
  useEffect(() => { started.current = Date.now(); }, [outKey]);
  const overdue = Date.now() - started.current >= TEN_MINUTES;

  const act = async (run: () => Promise<{ message: string }>, failTitle: string): Promise<boolean> => {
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
      setVersion(v => v + 1);
      await Promise.all([q.refetch(), send.refetch()]);
      onChanged();
    }
  };

  const ready = d?.plan?.status === 'ready';
  const view = useMemo(() => d, [d]);
  if (q.isLoading) return <Loader2 className="h-5 w-5 animate-spin" />;
  if (q.isError || !view) return <Card><CardContent className="p-5 text-red-600">{errorMessage(q.error, 'The pre-authorisation could not be loaded.')}</CardContent></Card>;

  const sendCard = send.data && (
    <SendCard s={send.data} ask={a => setAsk(a)} submit={reply => act(() => claimsApi.submit(hospitalId, caseId, reply), 'Not sent')} />
  );
  if (!view.inForce) {
    return (
      <Card><CardHeader><CardTitle className="text-base">Pre-authorisation</CardTitle></CardHeader>
        <CardContent className="text-sm">The pre-authorisation opens once the insurer has confirmed the policy is active. Check the policy on the Overview tab first.</CardContent></Card>
    );
  }
  const locked = busy || view.readOnly;

  return (
    <div className="space-y-5">
      <BeneficiaryCard hospitalId={hospitalId} caseId={caseId} stage="Preauth" busy={busy} act={act} version={version} />
      {send.data?.status && sendCard}
      {send.data?.status && (
        <WithdrawCard hospitalId={hospitalId} caseId={caseId} status={send.data.status} version={version} busy={busy} ask={a => setAsk(a)} act={act} />
      )}
      {!ready && <PlanCard plan={view.plan} busy={busy} confirm={setAsk} onFetch={refresh => void act(() => claimsApi.fetchPlan(hospitalId, caseId, refresh), 'Not sent')} />}
      {ready && view.plan && <PlanFacts plan={view.plan} />}
      {(ready || view.modes.customLines) && (
        <LineItems d={view} hospitalId={hospitalId} caseId={caseId} busy={busy} ready={ready}
          add={l => act(() => claimsApi.addLine(hospitalId, caseId, l), 'Not added')}
          save={rows => void act(() => claimsApi.updateLines(hospitalId, caseId, rows), 'Not saved')}
          remove={(lineId, isTier) => setAsk({
            title: isTier ? 'Take this ward or ICU charge off?' : 'Take this line off?',
            body: 'It is removed from the pre-authorisation.', action: 'Remove',
            run: () => void act(() => claimsApi.removeLine(hospitalId, caseId, lineId), 'Not removed'),
          })} />
      )}
      {view.lines.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          {view.modes.coverageBenefits !== 'off' && (
            <BenefitsCard d={view} busy={busy} overdue={overdue} ask={() => void act(() => claimsApi.benefitsCheck(hospitalId, caseId), 'Not sent')} />
          )}
          {view.modes.authRequirements !== 'off' && (
            <RulingCard d={view} busy={busy} overdue={overdue} ask={() => void act(() => claimsApi.authRequirements(hospitalId, caseId), 'Not sent')} />
          )}
        </div>
      )}
      <DetailsCard hospitalId={hospitalId} caseId={caseId} locked={locked} version={version} act={act} />
      {ready && <FormsCard hospitalId={hospitalId} caseId={caseId} locked={locked} version={version} act={act} />}
      <DocumentsCard hospitalId={hospitalId} caseId={caseId} locked={locked} version={version} act={act} ask={a => setAsk(a)} />
      {!send.data?.status && sendCard}
      <Confirm ask={ask} close={() => setAsk(null)} />
    </div>
  );
};

export default PreauthTab;
