import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, KeyRound, Link2, Loader2, Pause, Play, ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store/authStore';
import {
  connectedAppsApi, emptyScopes, PERMISSION_LABELS,
  type ActivityRow, type ConnectedApp, type DoctorOption, type LinkScopes,
} from '../services/connectedAppsApi';

// Settings -> Connected apps. The hospital admin connects NexMarket (the marketing CRM), ticks what it may do, and gets a key
// shown once to paste into NexMarket. The key reaches only this hospital. Every call NexMarket makes is listed under Activity,
// and the admin can change the permissions, pause or revoke the key at any time (it takes effect within a minute).

const STATUS: Record<string, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-emerald-100 text-emerald-800' },
  paused: { label: 'Paused', className: 'bg-amber-100 text-amber-800' },
  revoked: { label: 'Revoked', className: 'bg-slate-200 text-slate-700' },
};

// 1HMS stores these times in UTC without a zone mark; read them as UTC.
const utc = (iso: string) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);

const when = (iso?: string | null) => {
  if (!iso) return 'never';
  const d = utc(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

type Tick = { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string };

const TickRow: React.FC<Tick & { id: string }> = ({ id, label, checked, onChange, hint }) => (
  <div className="flex items-start gap-3">
    <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} className="mt-0.5" />
    <Label htmlFor={id} className="cursor-pointer leading-snug">
      <span className="font-semibold text-sm">{label}</span>
      {hint && <span className="block text-xs text-muted-foreground font-normal mt-0.5">{hint}</span>}
    </Label>
  </div>
);

const Chip: React.FC<Tick & { id: string; disabled?: boolean }> = ({ id, label, checked, onChange, disabled }) => (
  <label htmlFor={id} className={`flex items-center gap-2 text-sm border rounded-lg px-3 py-2 ${disabled ? 'opacity-50' : 'cursor-pointer'} ${checked ? 'border-brand-300 bg-brand-50 dark:bg-brand-900/20' : 'border-gray-300 dark:border-gray-700'}`}>
    <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(v) => onChange(v === true)} />
    {label}
  </label>
);

const ScopesEditor: React.FC<{ value: LinkScopes; onChange: (s: LinkScopes) => void; doctors: DoctorOption[] }> = ({ value: s, onChange, doctors }) => {
  const set = (patch: Partial<LinkScopes>) => onChange({ ...s, ...patch });
  const opd = (patch: Partial<LinkScopes['opd']>) => set({ opd: { ...s.opd, ...patch } });
  const ipd = (patch: Partial<LinkScopes['ipd']>) => set({ ipd: { ...s.ipd, ...patch } });
  const toggleDoctor = (id: string, on: boolean) => set({ doctorIds: on ? [...s.doctorIds, id] : s.doctorIds.filter((d) => d !== id) });
  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Do</legend>
        <TickRow id="ca-book" label="Book OPD appointments" hint="Book, move and cancel visits" checked={s.bookOpd} onChange={(v) => set({ bookOpd: v })} />
        <TickRow id="ca-adm" label="Request admissions" hint="Your desk confirms the date and gives the bed" checked={s.requestAdmission} onChange={(v) => set({ requestAdmission: v })} />
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Documents</legend>
        <TickRow id="ca-rx" label="Prescriptions" hint="Written in 1HMS or uploaded by staff" checked={s.prescriptions} onChange={(v) => set({ prescriptions: v })} />
        <TickRow id="ca-ds" label="Discharge letters" hint="Only after the doctor signs, or uploaded discharge letters" checked={s.discharge} onChange={(v) => set({ discharge: v })} />
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Data</legend>
        <TickRow id="ca-opd" label="OPD records" checked={s.opd.on} onChange={(v) => opd({ on: v })} />
        <div className="flex flex-wrap gap-2 pl-7">
          <Chip id="ca-opd-c" label="Name and phone" checked={s.opd.contact} disabled={!s.opd.on} onChange={(v) => opd({ contact: v })} />
          <Chip id="ca-opd-a" label="Address" checked={s.opd.address} disabled={!s.opd.on} onChange={(v) => opd({ address: v })} />
          <Chip id="ca-opd-g" label="Age and sex" checked={s.opd.ageSex} disabled={!s.opd.on} onChange={(v) => opd({ ageSex: v })} />
          <Chip id="ca-opd-p" label="Problem" checked={s.opd.problem} disabled={!s.opd.on} onChange={(v) => opd({ problem: v })} />
          <Chip id="ca-opd-m" label="Amount paid" checked={s.opd.amount} disabled={!s.opd.on} onChange={(v) => opd({ amount: v })} />
        </div>
        <TickRow id="ca-ipd" label="IPD records" checked={s.ipd.on} onChange={(v) => ipd({ on: v })} />
        <div className="flex flex-wrap gap-2 pl-7">
          <Chip id="ca-ipd-c" label="Name and phone" checked={s.ipd.contact} disabled={!s.ipd.on} onChange={(v) => ipd({ contact: v })} />
          <Chip id="ca-ipd-a" label="Address" checked={s.ipd.address} disabled={!s.ipd.on} onChange={(v) => ipd({ address: v })} />
          <Chip id="ca-ipd-g" label="Age and sex" checked={s.ipd.ageSex} disabled={!s.ipd.on} onChange={(v) => ipd({ ageSex: v })} />
          <Chip id="ca-ipd-d" label="Diagnosis and procedure" checked={s.ipd.diagnosis} disabled={!s.ipd.on} onChange={(v) => ipd({ diagnosis: v })} />
          <Chip id="ca-ipd-b" label="Bill amount" checked={s.ipd.bill} disabled={!s.ipd.on} onChange={(v) => ipd({ bill: v })} />
          <Chip id="ca-ipd-i" label="Insurance or Ayushman" checked={s.ipd.insurance} disabled={!s.ipd.on} onChange={(v) => ipd({ insurance: v })} />
        </div>
      </fieldset>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <p className="text-sm font-semibold">Doctors</p>
          <p className="text-xs text-muted-foreground">None ticked means every doctor of this hospital.</p>
          <div className="max-h-40 overflow-y-auto space-y-2 border rounded-lg p-3">
            {doctors.length === 0 && <p className="text-sm text-muted-foreground">No doctors found.</p>}
            {doctors.map((d) => (
              <TickRow key={d.id} id={`ca-doc-${d.id}`} label={d.name} checked={s.doctorIds.includes(d.id)} onChange={(v) => toggleDoctor(d.id, v)} />
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ca-from" className="text-sm font-semibold">Records from</Label>
          <Input id="ca-from" type="date" value={s.recordsFrom ? s.recordsFrom.slice(0, 10) : ''} onChange={(e) => set({ recordsFrom: e.target.value || null })} className="h-11" />
          <p className="text-xs text-muted-foreground">Nothing older than this day is sent. Empty means all records.</p>
        </div>
      </div>
      <p className="text-sm rounded-lg bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-200 p-3">
        Names, phone numbers and addresses you tick here go to NexMarket for marketing. The hospital is responsible for how they are used. Every call is logged under Activity.
      </p>
    </div>
  );
};

export const ConnectedAppsConfig: React.FC = () => {
  const { hospitalId } = useAuthStore();
  const { toast } = useToast();
  const [apps, setApps] = useState<ConnectedApp[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; scopes: LinkScopes } | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [activity, setActivity] = useState<{ items: ActivityRow[]; more: boolean; page: number } | null>(null);

  const load = useCallback(async () => {
    if (!hospitalId) return;
    setLoading(true);
    try {
      const [list, docs] = await Promise.all([connectedAppsApi.list(hospitalId), connectedAppsApi.doctors(hospitalId)]);
      setApps(list);
      setDoctors(docs);
      setSelectedId((cur) => cur ?? list.find((a) => a.status !== 'revoked')?.id ?? null);
    } catch (e) {
      toast({ title: 'Could not load connected apps', description: connectedAppsApi.errorText(e, 'Please try again.'), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, toast]);

  useEffect(() => { void load(); }, [load]);

  const selected = useMemo(() => apps.find((a) => a.id === selectedId) ?? null, [apps, selectedId]);

  const loadActivity = useCallback(async (id: string, page = 1) => {
    if (!hospitalId) return;
    try {
      const r = await connectedAppsApi.activity(hospitalId, id, page);
      setActivity({ items: r.items, more: r.more, page });
    } catch {
      setActivity({ items: [], more: false, page });
    }
  }, [hospitalId]);

  useEffect(() => { if (selectedId) void loadActivity(selectedId); else setActivity(null); }, [selectedId, loadActivity]);

  const save = async () => {
    if (!hospitalId || !editing) return;
    setBusy(true);
    try {
      if (editing.id) {
        await connectedAppsApi.setScopes(hospitalId, editing.id, editing.scopes);
        toast({ title: 'Permissions saved', description: 'NexMarket gets the change within a minute.' });
        setEditing(null);
      } else {
        const r = await connectedAppsApi.create(hospitalId, editing.scopes);
        setNewKey(r.key);
        setSelectedId(r.id);
        setEditing(null);
      }
      await load();
    } catch (e) {
      toast({ title: 'Not saved', description: connectedAppsApi.errorText(e, 'Please try again.'), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const act = async (what: 'pause' | 'resume' | 'revoke') => {
    if (!hospitalId || !selected) return;
    setBusy(true);
    try {
      await connectedAppsApi[what](hospitalId, selected.id);
      toast({ title: what === 'pause' ? 'Paused' : what === 'resume' ? 'Turned back on' : 'Revoked', description: 'Takes effect within a minute.' });
      await load();
    } catch (e) {
      toast({ title: 'Not changed', description: connectedAppsApi.errorText(e, 'Please try again.'), variant: 'destructive' });
    } finally {
      setBusy(false);
      setConfirmRevoke(false);
    }
  };

  const copyKey = async () => {
    if (!newKey) return;
    try { await navigator.clipboard.writeText(newKey); setCopied(true); } catch { setCopied(false); }
  };

  const canSave = editing && (editing.scopes.bookOpd || editing.scopes.requestAdmission || editing.scopes.prescriptions || editing.scopes.discharge || editing.scopes.opd.on || editing.scopes.ipd.on);

  if (!hospitalId) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold flex items-center gap-2"><Link2 className="h-5 w-5" /> Connected apps</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-3xl">Apps that can work with this hospital's 1HMS. You decide what each one may do, and you can pause or revoke it at any time.</p>
      </div>

      {newKey && (
        <Card className="border-brand-300">
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><KeyRound className="h-5 w-5" /> NexMarket's key</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm">Paste this in NexMarket › Settings › Hospital software › 1HMS. It won't be shown again.</p>
            <div className="flex gap-2">
              <code className="flex-1 min-w-0 break-all rounded-lg border bg-muted px-3 py-3 text-sm font-semibold" data-testid="connected-app-key">{newKey}</code>
              <Button type="button" onClick={copyKey} className="h-12 px-5">{copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}{copied ? 'Copied' : 'Copy'}</Button>
            </div>
            <p className="text-xs text-muted-foreground">Lost it? Revoke this key and make a new one. 1HMS keeps only a scrambled copy, so nobody can show it again.</p>
            <div className="flex justify-end"><Button variant="outline" onClick={() => { setNewKey(null); setCopied(false); }}>I've copied it</Button></div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start">
        <div className="space-y-6 min-w-0">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
              <CardTitle className="text-base">Apps</CardTitle>
              <Button size="sm" onClick={() => setEditing({ id: null, scopes: emptyScopes() })} disabled={!!editing}>Connect NexMarket</Button>
            </CardHeader>
            <CardContent className="p-0">
              {loading && <div className="p-6 flex justify-center"><Loader2 className="h-5 w-5 animate-spin" /></div>}
              {!loading && apps.length === 0 && <p className="p-4 text-sm text-muted-foreground">No apps connected yet.</p>}
              {apps.map((a) => (
                <button key={a.id} type="button" onClick={() => setSelectedId(a.id)}
                  className={`w-full text-left px-4 py-3 border-t flex items-center gap-3 ${a.id === selectedId ? 'bg-brand-50 dark:bg-brand-900/20' : 'hover:bg-muted/50'}`}>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{a.appName} <span className="text-xs text-muted-foreground font-normal">key …{a.keyHint}</span></p>
                    <p className="text-sm text-muted-foreground">Last used {when(a.lastUsedAt)} · {a.callsToday} calls today</p>
                  </div>
                  <Badge className={STATUS[a.status]?.className}>{STATUS[a.status]?.label ?? a.status}</Badge>
                </button>
              ))}
            </CardContent>
          </Card>

          {selected && !editing && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                <CardTitle className="text-base">{selected.appName}: what it may do</CardTitle>
                {selected.status !== 'revoked' && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditing({ id: selected.id, scopes: { ...emptyScopes(), ...selected.scopes } })}>Permissions</Button>
                    {selected.status === 'active'
                      ? <Button size="sm" variant="outline" disabled={busy} onClick={() => act('pause')}><Pause className="h-4 w-4 mr-1" />Pause</Button>
                      : <Button size="sm" variant="outline" disabled={busy} onClick={() => act('resume')}><Play className="h-4 w-4 mr-1" />Turn on</Button>}
                    <Button size="sm" variant="outline" className="border-red-300 text-red-700" disabled={busy} onClick={() => setConfirmRevoke(true)}>Revoke</Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {selected.permissions.map((p) => <Badge key={p} className="bg-emerald-100 text-emerald-800">{PERMISSION_LABELS[p] ?? p}</Badge>)}
                </div>
                <p className="text-xs text-muted-foreground">Connected by {selected.createdBy ?? 'an admin'} on {utc(selected.createdAt).toLocaleDateString()}.</p>
              </CardContent>
            </Card>
          )}

          {selected && activity && (
            <Card>
              <CardHeader><CardTitle className="text-base">Activity</CardTitle></CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-muted-foreground"><th scope="col" className="px-4 py-2 font-semibold">Time</th><th scope="col" className="px-4 py-2 font-semibold">What</th><th scope="col" className="px-4 py-2 font-semibold">Patient</th><th scope="col" className="px-4 py-2 font-semibold">Result</th></tr></thead>
                  <tbody>
                    {activity.items.length === 0 && <tr><td colSpan={4} className="px-4 py-3 text-muted-foreground">No calls yet.</td></tr>}
                    {activity.items.map((r, i) => (
                      <tr key={i} className="border-t">
                        <td className="px-4 py-2 whitespace-nowrap">{utc(r.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                        <td className="px-4 py-2">{r.what}</td>
                        <td className="px-4 py-2">{r.patient ?? '—'}</td>
                        <td className={`px-4 py-2 font-semibold ${r.result === 'done' ? 'text-emerald-700' : r.result === 'refused' ? 'text-red-700' : 'text-amber-700'}`}>{r.result === 'done' ? 'Done' : r.result === 'refused' ? 'Not allowed' : 'Failed'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(activity.page > 1 || activity.more) && (
                  <div className="flex justify-end gap-2 p-3 border-t">
                    <Button size="sm" variant="outline" disabled={activity.page <= 1} onClick={() => selected && loadActivity(selected.id, activity.page - 1)}>Newer</Button>
                    <Button size="sm" variant="outline" disabled={!activity.more} onClick={() => selected && loadActivity(selected.id, activity.page + 1)}>Older</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {editing && (
          <Card className="shadow-lg min-w-0">
            <CardHeader>
              <p className="text-xs text-muted-foreground">{editing.id ? 'Change permissions' : 'Step 1 of 2'}</p>
              <CardTitle className="text-lg">What may NexMarket do?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <ScopesEditor value={editing.scopes} onChange={(scopes) => setEditing({ ...editing, scopes })} doctors={doctors} />
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button variant="outline" onClick={() => setEditing(null)} disabled={busy}>Cancel</Button>
                <Button onClick={save} disabled={busy || !canSave}>{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}{editing.id ? 'Save permissions' : 'Create key'}</Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={confirmRevoke} onOpenChange={setConfirmRevoke}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-red-600" /> Revoke this key?</AlertDialogTitle>
            <AlertDialogDescription>NexMarket stops working with 1HMS within a minute. This can't be undone: to connect again, make a new key.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => act('revoke')}>Revoke</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ConnectedAppsConfig;
