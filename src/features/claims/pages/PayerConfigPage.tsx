import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Loader2, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store';
import { claimsSettingsApi, errorMessage, type PayerBehaviour, type PayerDetail, type ParticipantRow } from '../services/claimsSettingsApi';
import { Chip } from '../components/claimsUi';
import { formatWhen } from '../utils/format';

type Key = Exclude<keyof PayerBehaviour, 'workflowIds'>;
type Field =
  | { key: Key; label: string; help?: string; type: 'choice'; options: { value: string; label: string; help?: string }[] }
  | { key: Key; label: string; help?: string; type: 'switch' }
  | { key: Key; label: string; help?: string; type: 'number'; unit?: string }
  | { key: Key; label: string; help?: string; type: 'text'; noneAllowed?: boolean; placeholder?: string }
  | { key: Key; label: string; help?: string; type: 'stages' };

const CHECK_CHOICES = [
  { value: 'auto', label: 'Automatic', help: 'Sent by itself whenever the line items change and before each pre-auth or enhancement.' },
  { value: 'manual', label: 'When staff ask', help: 'Staff send it from the card; nothing goes unasked.' },
  { value: 'off', label: 'Not used', help: 'The insurer does not answer this check: the card is hidden.' },
];
const CHECK_WORD: Record<string, string> = { auto: 'Automatic', manual: 'When staff ask', off: 'Not used' };

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: 'Checks on the procedures', fields: [
      { key: 'authRequirements', label: 'Authorisation requirements check', type: 'choice', options: CHECK_CHOICES },
      { key: 'coverageBenefits', label: 'Benefits check', type: 'choice', options: CHECK_CHOICES },
      { key: 'customLines', label: 'Allow custom line items', type: 'switch', help: 'Staff can add an item or procedure that is not on the insurer\'s plan, with the hospital\'s own code, name and price.' },
      { key: 'checkPollSeconds', label: 'Look for an answer every', type: 'number', unit: 'seconds', help: '0 to 300. 0 looks only when the case is opened.' },
    ],
  },
  {
    title: 'Policy and identity', fields: [
      { key: 'payerSystem', label: 'Insurer code system', type: 'text', placeholder: 'https://…' },
      { key: 'programmeCode', label: 'Programme code', type: 'text', noneAllowed: true },
      { key: 'programmeDisplay', label: 'Programme name', type: 'text', noneAllowed: true },
      { key: 'proofOfPresence', label: 'Patient presence check', type: 'choice', options: [{ value: 'required', label: 'Required' }, { value: 'optional', label: 'Optional' }] },
    ],
  },
  {
    title: 'Pre-authorisation', fields: [
      { key: 'packageMaster', label: 'Insurer publishes a package list', type: 'switch' },
      { key: 'preauthDocumentStages', label: 'Documents asked at pre-auth', type: 'stages' },
      { key: 'procedureFactors', label: 'Multiple-procedure factors', type: 'text', noneAllowed: true, placeholder: '1,0.5,0.25', help: 'Decimals between 0 and 1, separated by commas.' },
      { key: 'recordsAsFhir', label: 'Send health records as FHIR', type: 'switch', help: 'Off sends them as PDF.' },
    ],
  },
  {
    title: 'Queries and follow-ups', fields: [
      { key: 'queryMode', label: 'How the insurer asks for more', type: 'choice', options: [{ value: 'resubmit', label: 'Staff send the request again' }, { value: 'communication', label: 'A message to answer' }] },
      { key: 'communicationReply', label: 'Reply format', type: 'choice', options: [{ value: 'pmjay', label: 'PMJAY' }, { value: 'generic', label: 'Standard' }] },
      { key: 'taskCaseInput', label: 'Case reference name on tasks', type: 'text' },
      { key: 'statusEnquiry', label: 'Answers a status question', type: 'switch' },
      { key: 'claimSearch', label: 'Use claim search for "Ask where it stands"', type: 'switch', help: 'For an insurer that does not answer the status question.' },
      { key: 'reprocessReasons', label: 'Reprocess reason codes', type: 'text', help: 'Separated by commas.' },
      { key: 'reprocessMemberType', label: 'Reprocess member ID type', type: 'text' },
    ],
  },
  {
    title: 'Claim', fields: [
      { key: 'dischargeStep', label: 'Send the discharge before the final claim', type: 'switch', help: 'The final claim goes once the insurer approves the discharge. Off sends the claim directly.' },
      { key: 'lamaDamaProcedure', label: 'LAMA / DAMA procedure', type: 'text', noneAllowed: true, help: 'A LAMA or DAMA discharge before or during surgery claims this one package instead of the pre-authorised lines.' },
      { key: 'adjudicationDesk', label: 'Test adjudication desk (sandbox)', type: 'choice', options: [{ value: 'nhcx-payer-service', label: 'NHCX payer service' }, { value: '', label: 'None' }] },
    ],
  },
];

const WORKFLOWS: [string, string][] = [
  ['preauth', 'Pre-auth'], ['preauth_resubmit', 'Pre-auth sent again'], ['preauth_query_response', 'Pre-auth query answer'],
  ['enhancement', 'Enhancement'], ['enhancement_resubmit', 'Enhancement sent again'], ['cancel', 'Cancel'],
  ['claim', 'Claim'], ['claim_query_response', 'Claim query answer'], ['discharge', 'Discharge'],
  ['discharge_query_response', 'Discharge query answer'], ['payment_ack', 'Payment acknowledgement'],
  ['reprocess', 'Reprocess'], ['release', 'Release'], ['communication_preauth', 'Message reply (pre-auth)'],
  ['communication_claim', 'Message reply (claim)'],
];

const show = (f: Field, v: unknown): string => {
  if (v === null || v === undefined) return '-';
  if (f.type === 'switch') return v ? 'On' : 'Off';
  if (f.type === 'choice') return f.options.find(o => o.value === v)?.label ?? String(v);
  if (f.type === 'stages') return String(v).split(',').map(s => (s === 'pre' ? 'Pre-auth documents' : s === 'post' ? 'Claim documents' : s)).join(', ');
  if (v === '') return 'None';
  return String(v);
};

// ---------------------------------------------------------------- editor

const Editor: React.FC<{ hospitalId: string; detail: PayerDetail; canEdit: boolean; onDone: () => void }> = ({ hospitalId, detail, canEdit, onDone }) => {
  const { toast } = useToast();
  const [values, setValues] = useState<PayerBehaviour>(detail.values);
  const [base, setBase] = useState(detail.base);
  const [active, setActive] = useState(detail.active);
  const [note, setNote] = useState(detail.note ?? '');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isPayer = detail.kind === 'payer';
  const ro = !canEdit;
  const defaults = detail.defaults;

  const set = (k: Key, v: unknown) => setValues(prev => ({ ...prev, [k]: v }));
  const setWorkflow = (k: string, v: string) => setValues(prev => {
    const w = { ...(prev.workflowIds ?? {}) };
    if (v.trim() === '') delete w[k]; else w[k] = v.trim();
    return { ...prev, workflowIds: Object.keys(w).length ? w : null };
  });

  const save = async () => {
    setSaving(true);
    try {
      await claimsSettingsApi.savePayer(hospitalId, detail.id, { base, active, note: note.trim() || null, values });
      toast({ title: 'Insurer settings saved.' });
      onDone();
    } catch (e) {
      toast({ title: 'Not saved', description: errorMessage(e, 'The settings could not be saved.'), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      const res = await claimsSettingsApi.deletePayer(hospitalId, detail.id);
      toast({ title: res.message });
      onDone();
    } catch (e) {
      toast({ title: 'Not removed', description: errorMessage(e, 'The settings could not be removed.'), variant: 'destructive' });
    }
  };

  const control = (f: Field) => {
    const v = values[f.key];
    const effective = v ?? defaults[f.key];
    const id = `f-${f.key}`;
    switch (f.type) {
      case 'choice':
        return (
          <RadioGroup value={effective === null || effective === undefined ? undefined : String(effective)} onValueChange={x => set(f.key, x)}
            disabled={ro} className="gap-2" aria-label={f.label}>
            {f.options.map(o => (
              <label key={o.value} className="flex items-start gap-2 text-sm cursor-pointer">
                <RadioGroupItem value={o.value} className="mt-0.5" />
                <span><span className="font-medium">{o.label}</span>{o.help && <span className="block text-xs text-muted-foreground">{o.help}</span>}</span>
              </label>
            ))}
          </RadioGroup>
        );
      case 'switch':
        return <Switch id={id} checked={!!effective} onCheckedChange={x => set(f.key, x)} disabled={ro} aria-label={f.label} />;
      case 'number':
        return (
          <div className="flex items-center gap-2">
            <Input id={id} type="number" min={0} max={300} className="w-28" disabled={ro}
              value={v === null || v === undefined ? '' : String(v)} placeholder={isPayer ? String(defaults[f.key] ?? '') : ''}
              onChange={e => set(f.key, e.target.value === '' ? null : Number(e.target.value))} />
            {f.unit && <span className="text-sm text-muted-foreground">{f.unit}</span>}
          </div>
        );
      case 'stages': {
        const list = String(effective ?? '').split(',').filter(Boolean);
        const toggle = (stage: string, on: boolean) => {
          const next = on ? Array.from(new Set([...list, stage])) : list.filter(x => x !== stage);
          set(f.key, next.join(','));
        };
        return (
          <div className="flex flex-wrap gap-4">
            {[['pre', 'Pre-auth documents'], ['post', 'Claim documents']].map(([s, label]) => (
              <label key={s} className="flex items-center gap-2 text-sm">
                <Checkbox checked={list.includes(s)} onCheckedChange={c => toggle(s, c === true)} disabled={ro} />{label}
              </label>
            ))}
          </div>
        );
      }
      default:
        return (
          <Input id={id} disabled={ro} value={v === null || v === undefined ? '' : String(v)}
            placeholder={v === '' ? 'None' : isPayer ? show(f, defaults[f.key]) : (f.placeholder ?? '')}
            onChange={e => set(f.key, e.target.value === '' ? (isPayer ? null : '') : e.target.value)} />
        );
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-lg">{detail.payerName}</CardTitle>
          {detail.payerCode && <div className="font-mono text-xs text-muted-foreground">{detail.payerCode}</div>}
          {!isPayer && <CardDescription>Changes here apply to every insurer that follows this default and does not set the field itself.</CardDescription>}
        </div>
        <div className="flex items-center gap-2">
          {isPayer && (
            <>
              <Label className="text-sm">Follows</Label>
              <Select value={base} onValueChange={x => setBase(x as 'gov' | 'pvt')} disabled={ro}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="gov">GOV default</SelectItem><SelectItem value="pvt">PVT default</SelectItem></SelectContent>
              </Select>
            </>
          )}
          <Button variant="ghost" size="icon" onClick={onDone} aria-label="Close"><X className="h-4 w-4" /></Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {SECTIONS.map((section, i) => (
          <section key={section.title} className="space-y-3">
            <h3 className="text-sm font-semibold">{i + 1}. {section.title}</h3>
            <div className="grid gap-4 md:grid-cols-2">
              {section.fields.map(f => {
                const own = values[f.key];
                const isSet = own !== null && own !== undefined;
                return (
                  <div key={f.key} className="rounded-lg border p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <Label htmlFor={`f-${f.key}`} className="text-sm font-medium">{f.label}</Label>
                      {isPayer && !ro && isSet && (
                        <button type="button" className="text-xs text-primary hover:underline whitespace-nowrap" onClick={() => set(f.key, null)}>Use default</button>
                      )}
                      {isPayer && !ro && !isSet && f.type === 'text' && f.noneAllowed && (
                        <button type="button" className="text-xs text-primary hover:underline whitespace-nowrap" onClick={() => set(f.key, '')}>Set to none</button>
                      )}
                    </div>
                    {control(f)}
                    {f.help && <p className="text-xs text-muted-foreground">{f.help}</p>}
                    {isPayer && <p className="text-xs text-muted-foreground">Default: {show(f, defaults[f.key])}{!isSet && ' (in use)'}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">{SECTIONS.length + 1}. Workflow IDs</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WORKFLOWS.map(([k, label]) => (
              <div key={k} className="space-y-1">
                <Label htmlFor={`w-${k}`} className="text-xs">{label}</Label>
                <Input id={`w-${k}`} disabled={ro} value={values.workflowIds?.[k] ?? ''}
                  placeholder={isPayer ? (defaults.workflowIds?.[k] ?? 'none') : 'none'} onChange={e => setWorkflow(k, e.target.value)} />
              </div>
            ))}
          </div>
          {Object.keys(detail.overrides).length > 0 && (
            <p className="text-xs text-muted-foreground">
              This server overrides: {Object.entries(detail.overrides).map(([k, v]) => `${k} ${v}`).join(', ')}.
            </p>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">{SECTIONS.length + 2}. Note</h3>
          <Textarea rows={2} value={note} onChange={e => setNote(e.target.value)} disabled={ro} aria-label="Note" />
          {isPayer && (
            <label className="flex items-start justify-between gap-4 rounded-lg border p-3">
              <span>
                <span className="block text-sm font-medium">Use these settings</span>
                <span className="block text-xs text-muted-foreground">Off: the insurer follows its default and these settings are kept.</span>
              </span>
              <Switch checked={active} onCheckedChange={setActive} disabled={ro} aria-label="Use these settings" />
            </label>
          )}
        </section>

        {!ro && (
          <div className="flex justify-between gap-3">
            {isPayer ? <Button variant="outline" className="text-red-700 border-red-300" onClick={() => setConfirmDelete(true)}>Remove</Button> : <span />}
            <Button onClick={save} disabled={saving}>{saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Save</Button>
          </div>
        )}
      </CardContent>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove the settings for {detail.payerName}?</AlertDialogTitle>
            <AlertDialogDescription>It will follow the {detail.base.toUpperCase()} default.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

// ---------------------------------------------------------------- add dialog

const AddPayerDialog: React.FC<{ hospitalId: string; open: boolean; onClose: () => void; onAdded: (id: number) => void }> = ({ hospitalId, open, onClose, onAdded }) => {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [picked, setPicked] = useState<ParticipantRow | null>(null);
  const [base, setBase] = useState<'gov' | 'pvt'>('pvt');
  const [saving, setSaving] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => { if (!open) { setSearch(''); setPicked(null); setBase('pvt'); } }, [open]);
  const payers = useQuery({
    queryKey: ['claims-settings', hospitalId, 'pick', debounced],
    queryFn: async () => {
      const [a, b] = await Promise.all([
        claimsSettingsApi.participants(hospitalId, 'PAYER', debounced),
        claimsSettingsApi.participants(hospitalId, 'TPA', debounced),
      ]);
      return [...a.rows, ...b.rows].slice(0, 30);
    },
    enabled: open && debounced.length > 0,
  });
  const typedCode = /^\d+(@hcx)?$/i.test(search.trim()) ? search.trim() : null;

  const add = async () => {
    const code = picked?.code ?? typedCode;
    if (!code) { toast({ title: 'Choose the insurer.', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      const res = await claimsSettingsApi.addPayer(hospitalId, code, base);
      toast({ title: res.message });
      onAdded(res.id!);
    } catch (e) {
      toast({ title: 'Not added', description: errorMessage(e, 'The insurer could not be added.'), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add insurer settings</DialogTitle>
          <DialogDescription>The insurer starts exactly like its default; change only what differs.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="pick">Insurer or TPA</Label>
            <Input id="pick" value={picked ? `${picked.name} (${picked.code})` : search} autoFocus
              onChange={e => { setPicked(null); setSearch(e.target.value); }} placeholder="Type a name or participant code" />
          </div>
          {!picked && debounced && (
            <div className="max-h-60 overflow-auto rounded-lg border divide-y">
              {(payers.data ?? []).map(p => (
                <button key={p.code} type="button" className="w-full text-left px-3 py-2 hover:bg-muted text-sm flex justify-between gap-3"
                  onClick={() => { setPicked(p); setBase(p.kind); }}>
                  <span><span className="font-medium">{p.name || p.code}</span><span className="block font-mono text-xs text-muted-foreground">{p.code}</span></span>
                  {p.kind === 'gov' ? <Chip tone="info">Government</Chip> : <Chip tone="neutral">Private</Chip>}
                </button>
              ))}
              {payers.data?.length === 0 && (
                <div className="px-3 py-2 text-sm text-muted-foreground">
                  {typedCode ? `Not on the list; ${typedCode} will be added as typed.` : 'Nothing matches.'}
                </div>
              )}
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Follows</Label>
            <Select value={base} onValueChange={x => setBase(x as 'gov' | 'pvt')}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="gov">GOV default (government schemes)</SelectItem><SelectItem value="pvt">PVT default (other insurers)</SelectItem></SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={add} disabled={saving}>{saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Add</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ---------------------------------------------------------------- page

export const PayerConfigPage: React.FC = () => {
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const settings = useQuery({ queryKey: ['claims-settings', hospitalId], queryFn: () => claimsSettingsApi.get(hospitalId), enabled: !!hospitalId });
  const list = useQuery({ queryKey: ['claims-settings', hospitalId, 'payers'], queryFn: () => claimsSettingsApi.payers(hospitalId), enabled: !!hospitalId });
  const detail = useQuery({
    queryKey: ['claims-settings', hospitalId, 'payer', openId],
    queryFn: () => claimsSettingsApi.payer(hospitalId, openId!),
    enabled: !!hospitalId && openId !== null,
  });
  const canEdit = !!settings.data?.canEdit;
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const payerRows = useMemo(() => rows.filter(r => r.kind === 'payer'), [rows]);

  const done = async () => {
    setOpenId(null);
    await qc.invalidateQueries({ queryKey: ['claims-settings', hospitalId] });
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
            <Link to="/claims" className="text-primary hover:underline">Claims</Link> › <Link to="/claims/settings" className="text-primary hover:underline">Settings</Link> › Insurer settings
          </nav>
          <h1 className="text-2xl font-bold tracking-tight mt-1">Insurer settings</h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
            Every government scheme follows the GOV default and every other insurer the PVT default, unless it has settings of its own here.
            Settings of its own change only what they set.
          </p>
        </div>
        {canEdit && <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4 mr-2" />Add insurer</Button>}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Insurer</TableHead><TableHead>Follows</TableHead><TableHead>Changes</TableHead>
                <TableHead>Authorisation check</TableHead><TableHead>Benefits check</TableHead><TableHead>Status</TableHead><TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.isLoading && <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Loading…</TableCell></TableRow>}
              {rows.map(r => (
                <TableRow key={r.id} className={`cursor-pointer ${openId === r.id ? 'bg-muted' : ''}`} onClick={() => setOpenId(r.id)}>
                  <TableCell>
                    <div className="font-medium">{r.payerName}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.kind === 'default' ? (r.base === 'gov' ? 'Every government scheme without settings of its own' : 'Every other insurer without settings of its own') : <span className="font-mono">{r.payerCode}</span>}
                    </div>
                  </TableCell>
                  <TableCell>{r.base === 'gov' ? <Chip tone="info">GOV</Chip> : <Chip tone="neutral">PVT</Chip>}</TableCell>
                  <TableCell className="text-sm">{r.kind === 'default' ? '-' : r.changes === 0 ? `Same as ${r.base.toUpperCase()} default` : `${r.changes} change${r.changes === 1 ? '' : 's'}`}</TableCell>
                  <TableCell className="text-sm">{CHECK_WORD[r.authRequirements] ?? r.authRequirements}</TableCell>
                  <TableCell className="text-sm">{CHECK_WORD[r.coverageBenefits] ?? r.coverageBenefits}</TableCell>
                  <TableCell>{r.kind === 'default' ? '-' : r.active ? <Chip tone="ok">In use</Chip> : <Chip tone="neutral">Switched off</Chip>}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.updatedAt ? `${formatWhen(r.updatedAt)}${r.updatedBy ? ` · ${r.updatedBy}` : ''}` : '-'}</TableCell>
                </TableRow>
              ))}
              {!list.isLoading && payerRows.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center py-4 text-sm text-muted-foreground">No insurer has settings of its own; each follows its default.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {openId !== null && detail.isLoading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>}
      {openId !== null && detail.data && (
        <Editor key={`${detail.data.id}-${detail.dataUpdatedAt}`} hospitalId={hospitalId} detail={detail.data} canEdit={canEdit} onDone={done} />
      )}

      <AddPayerDialog hospitalId={hospitalId} open={adding} onClose={() => setAdding(false)}
        onAdded={async id => { setAdding(false); await qc.invalidateQueries({ queryKey: ['claims-settings', hospitalId] }); setOpenId(id); }} />
    </div>
  );
};

export default PayerConfigPage;
