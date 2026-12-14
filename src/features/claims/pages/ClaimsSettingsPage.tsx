import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, ShieldCheck, Loader2, Copy } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store';
import { claimsSettingsApi, errorMessage, type FacilitySettings, type KeySlot } from '../services/claimsSettingsApi';
import { Chip } from '../components/claimsUi';
import { formatDay, formatWhen } from '../utils/format';

const IDENTIFIER_TYPES = ['NHRR', 'ROHINI', 'PMJAY', 'OIN', 'PRN'];

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-1 sm:gap-4 py-2 border-b last:border-b-0 text-sm">
    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground pt-0.5">{label}</div>
    <div className="min-w-0 break-words">{children}</div>
  </div>
);

// ---------------------------------------------------------------- card 1

const FacilityCard: React.FC<{ hospitalId: string; settings: FacilitySettings }> = ({ hospitalId, settings }) => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [hfrId, setHfrId] = useState(settings.hfrId ?? '');
  const [type, setType] = useState(settings.identifierTypeCode);
  const [code, setCode] = useState(settings.participantCode ?? '');
  const [registration, setRegistration] = useState(settings.registrationRequired);
  const [memberId, setMemberId] = useState(settings.captureMemberId);
  const [saving, setSaving] = useState(false);
  const ro = !settings.canEdit;

  const save = async () => {
    setSaving(true);
    try {
      await claimsSettingsApi.save(hospitalId, {
        hfrId: settings.hfrFromAbdm ? undefined : hfrId,
        identifierTypeCode: type,
        participantCode: code,
        registrationRequired: registration,
        captureMemberId: memberId,
      });
      toast({ title: 'Claims settings saved.' });
      await qc.invalidateQueries({ queryKey: ['claims-settings', hospitalId] });
    } catch (e) {
      toast({ title: 'Not saved', description: errorMessage(e, 'The settings could not be saved.'), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Hospital on NHCX</CardTitle>
        <CardDescription>Every claim names the hospital by these two IDs.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="hfr">HFR facility ID</Label>
            {settings.hfrFromAbdm ? (
              <>
                <Input id="hfr" value={settings.hfrFromAbdm} readOnly disabled />
                <p className="text-xs text-muted-foreground">Taken from the ABDM setup of this hospital.</p>
              </>
            ) : (
              <>
                <Input id="hfr" value={hfrId} onChange={e => setHfrId(e.target.value)} disabled={ro} placeholder="IN0000000000" />
                <p className="text-xs text-muted-foreground">The hospital's ID in the Health Facility Registry.</p>
              </>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>ID type</Label>
            <Select value={type} onValueChange={setType} disabled={ro}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{IDENTIFIER_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pcode">NHCX participant code</Label>
            <Input id="pcode" value={code} onChange={e => setCode(e.target.value)} disabled={ro}
              placeholder={settings.gatewayDefaultCode ?? '1000000000@hcx'} />
            <p className="text-xs text-muted-foreground">
              {settings.gatewayDefaultCode
                ? `Leave blank to use this server's code, ${settings.gatewayDefaultCode}.`
                : 'The hospital\'s address on NHCX, ending @hcx.'}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-sm font-semibold">How a claim starts</div>
          <label className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <span>
              <span className="block text-sm font-medium">A claim needs a registered patient</span>
              <span className="block text-xs text-muted-foreground mt-0.5">
                On: staff pick the patient from the register first. Off: a claim can also start for a walk-in from the policy details alone.
              </span>
            </span>
            <Switch checked={registration} onCheckedChange={setRegistration} disabled={ro} aria-label="A claim needs a registered patient" />
          </label>
          <label className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <span>
              <span className="block text-sm font-medium">Ask for the member ID at the start</span>
              <span className="block text-xs text-muted-foreground mt-0.5">
                On: the insurer's member ID can be used to find the policy, beside the ABHA number and mobile number.
              </span>
            </span>
            <Switch checked={memberId} onCheckedChange={setMemberId} disabled={ro} aria-label="Ask for the member ID at the start" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {settings.effectiveParticipantCode
              ? <>Claims are sent from participant code <span className="font-medium text-foreground">{settings.effectiveParticipantCode}</span>.</>
              : 'Set the participant code before raising claims.'}
          </p>
          {!ro && (
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Save
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- card 2

const RegistryCard: React.FC<{ hospitalId: string; canEdit: boolean }> = ({ hospitalId, canEdit }) => {
  const { toast } = useToast();
  const [recheck, setRecheck] = useState(false);
  const [endpoint, setEndpoint] = useState('');
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ['claims-settings', hospitalId, 'registry', recheck],
    queryFn: () => claimsSettingsApi.registry(hospitalId, recheck),
    enabled: !!hospitalId,
    staleTime: 60_000,
    retry: false,
  });
  const r = q.data;

  const update = async () => {
    setBusy(true);
    try {
      const res = await claimsSettingsApi.registerEndpoint(hospitalId, endpoint.trim());
      toast({ title: res.message });
      setEndpoint('');
      await q.refetch();
    } catch (e) {
      toast({ title: 'Registry not updated', description: errorMessage(e, 'The registry could not be updated.'), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const runRecheck = async () => {
    if (recheck) await q.refetch();
    else setRecheck(true);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Participant registry</CardTitle>
        <CardDescription>What NHCX holds for this hospital: where it delivers replies, and the certificate insurers encrypt with.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {q.isLoading || q.isFetching ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Asking the registry…</div>
        ) : q.isError ? (
          <p className="text-sm text-red-600">{errorMessage(q.error, 'The registry could not be asked.')}</p>
        ) : r ? (
          <div>
            {r.error && <p className="text-sm text-red-600 mb-2">{r.error}</p>}
            <Row label="Participant code">{r.code ?? '-'}</Row>
            {!r.error && (
              <>
                <Row label="Name">{r.name ?? '-'}</Row>
                <Row label="Status">
                  <span className="flex flex-wrap items-center gap-2">{r.status ?? '-'}{r.statusWarning && <Chip tone="warn">Not active</Chip>}</span>
                </Row>
                <Row label="Roles">
                  <span className="flex flex-wrap items-center gap-2">{r.roles.join(', ') || '-'}{r.rolesWarning && <Chip tone="warn">Not registered as a provider</Chip>}</span>
                </Row>
                <Row label="Replies are delivered to">
                  <span className="flex flex-col gap-1.5">
                    <span>{r.endpointUrl || 'Nothing registered'}</span>
                    {r.endpointVerdict === 'reaches' && <span><Chip tone="ok">Replies reach this server</Chip></span>}
                    {r.endpointVerdict === 'elsewhere' && <span><Chip tone="bad">Replies go elsewhere</Chip></span>}
                    {r.endpointVerdict === 'no-public-url' && <span><Chip tone="neutral">This server's public address is not set, so it cannot be compared</Chip></span>}
                  </span>
                </Row>
                <Row label="This server answers at">{r.publicUrl ?? '-'}</Row>
                <Row label="Registry certificate">
                  <span className="flex flex-col gap-1.5">
                    <span className="font-mono text-xs break-all">{r.registryFingerprint ?? '-'}</span>
                    {r.certVerdict === 'match' && <span><Chip tone="ok">Matches this server's key</Chip></span>}
                    {r.certVerdict === 'mismatch' && <span><Chip tone="bad">Does not match this server's key</Chip></span>}
                    {r.certVerdict === 'missing' && <span><Chip tone="bad">No certificate registered</Chip></span>}
                    {r.certVerdict === 'not-hosted' && <span><Chip tone="neutral">This server does not hold this code's key</Chip></span>}
                  </span>
                </Row>
              </>
            )}
          </div>
        ) : null}

        {r?.checks && (
          <ul className="space-y-1.5 rounded-lg border p-3" aria-label="Check results">
            {r.checks.map((c, i) => (
              <li key={i} className="text-sm flex gap-2">
                <Chip tone={c.ok ? 'ok' : 'bad'}>{c.ok ? 'OK' : 'Problem'}</Chip>
                <span><span className="font-medium">{c.name}</span>: <span className="text-muted-foreground break-words">{c.detail}</span></span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col md:flex-row md:items-end gap-3">
          {canEdit && r?.hosted && (
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="endpoint">Address to register</Label>
              <Input id="endpoint" value={endpoint} onChange={e => setEndpoint(e.target.value)} placeholder={r?.publicUrl ?? 'https://…'} />
              <p className="text-xs text-muted-foreground">Leave blank to register this server's own address.</p>
            </div>
          )}
          <div className="flex gap-2">
            {canEdit && r?.hosted && (
              <Button variant="outline" onClick={update} disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Update the registry
              </Button>
            )}
            <Button variant="outline" onClick={runRecheck} disabled={q.isFetching}>
              <ShieldCheck className="h-4 w-4 mr-2" />Check again
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- card 3

const SLOT_LABEL: Record<KeySlot['name'], string> = { active: 'In use', staged: 'Waiting', previous: 'Previous' };

const KeysCard: React.FC<{ hospitalId: string; canEdit: boolean }> = ({ hospitalId, canEdit }) => {
  const { toast } = useToast();
  const [keyPem, setKeyPem] = useState('');
  const [certPem, setCertPem] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmRetire, setConfirmRetire] = useState(false);
  const q = useQuery({
    queryKey: ['claims-settings', hospitalId, 'keys'],
    queryFn: () => claimsSettingsApi.keys(hospitalId),
    enabled: !!hospitalId,
    retry: false,
  });
  const k = q.data;
  const editable = canEdit && !!k?.canRotate;
  const staged = k?.slots.find(s => s.name === 'staged');
  const previous = k?.slots.find(s => s.name === 'previous');

  const step = async (action: 'stage' | 'register' | 'activate' | 'retire') => {
    setBusy(action);
    try {
      const res = await claimsSettingsApi.rotate(hospitalId, action, action === 'stage' ? keyPem : undefined, action === 'stage' ? certPem : undefined);
      toast({ title: res.message });
      if (action === 'stage') { setKeyPem(''); setCertPem(''); }
      await q.refetch();
    } catch (e) {
      toast({ title: 'Not done', description: errorMessage(e, 'The key step failed.'), variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  };

  const copy = (text: string) => { void navigator.clipboard?.writeText(text); toast({ title: 'Copied' }); };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Encryption key</CardTitle>
        <CardDescription>
          Insurers lock their replies with this key's certificate. To change it without stopping 1HMS: add the new key, register its certificate,
          switch to it, then remove the old key a day later.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {q.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>
        ) : k ? (
          <>
            {k.reason && <p className="text-sm text-muted-foreground">{k.reason}</p>}
            <div>
              {k.slots.map(s => (
                <Row key={s.name} label={SLOT_LABEL[s.name]}>
                  {s.empty ? <span className="text-muted-foreground">Empty</span> : (
                    <span className="flex flex-col gap-0.5">
                      <button type="button" className="font-mono text-xs break-all text-left hover:underline inline-flex gap-1 items-start"
                        onClick={() => copy(s.fingerprint!)} title="Copy">
                        {s.fingerprint}<Copy className="h-3 w-3 shrink-0 mt-0.5" aria-hidden="true" />
                      </button>
                      <span className="text-xs text-muted-foreground">
                        {s.certificateValidUntil && `Certificate valid until ${formatDay(s.certificateValidUntil)}`}
                        {s.certificateValidUntil && s.since && ' · '}
                        {s.since && `since ${formatWhen(s.since)}`}
                      </span>
                    </span>
                  )}
                </Row>
              ))}
              <Row label="Registry holds">
                {k.registryError ? <span className="text-red-600">{k.registryError}</span> : (
                  <span className="flex flex-col gap-1.5">
                    <span className="font-mono text-xs break-all">{k.registryFingerprint ?? '-'}</span>
                    <span>
                      {k.registryMatches === 'active' && <Chip tone="ok">The key in use</Chip>}
                      {k.registryMatches === 'staged' && <Chip tone="info">The waiting key: switch to it next</Chip>}
                      {k.registryMatches === 'previous' && <Chip tone="bad">The previous key</Chip>}
                      {k.registryMatches === 'neither' && <Chip tone="bad">Neither key</Chip>}
                    </span>
                  </span>
                )}
              </Row>
            </div>

            {editable && k.activeKeyInline && (
              <p className="text-sm text-amber-700">
                The server's settings hold the key itself rather than a key file, so a new key cannot be switched to from here. Ask the server
                administrator to move the key to a file first.
              </p>
            )}

            {editable && (
              <div className="space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="newkey">New private key (PEM)</Label>
                    <Textarea id="newkey" rows={5} value={keyPem} onChange={e => setKeyPem(e.target.value)} className="font-mono text-xs"
                      autoComplete="off" spellCheck={false} />
                    <p className="text-xs text-muted-foreground">Goes to the server's key store only. It is not saved in 1HMS and never shown again.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="newcert">Its certificate (PEM)</Label>
                    <Textarea id="newcert" rows={5} value={certPem} onChange={e => setCertPem(e.target.value)} className="font-mono text-xs"
                      spellCheck={false} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => step('stage')} disabled={!!busy}>{busy === 'stage' && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}1. Add new key</Button>
                  <Button variant="outline" onClick={() => step('register')} disabled={!!busy || staged?.empty}>{busy === 'register' && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}2. Register its certificate</Button>
                  <Button variant="outline" onClick={() => step('activate')} disabled={!!busy || staged?.empty || k.activeKeyInline}>{busy === 'activate' && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}3. Switch to it</Button>
                  <Button variant="outline" onClick={() => setConfirmRetire(true)} disabled={!!busy || previous?.empty}>{busy === 'retire' && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}4. Remove the previous key</Button>
                </div>
              </div>
            )}
          </>
        ) : null}
      </CardContent>
      <AlertDialog open={confirmRetire} onOpenChange={setConfirmRetire}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove the previous key?</AlertDialogTitle>
            <AlertDialogDescription>
              A reply still locked with it could no longer be opened. NHCX only retries for a few minutes, so remove it a day after switching.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => step('retire')}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

// ---------------------------------------------------------------- card 4

const ParticipantsCard: React.FC<{ hospitalId: string; canEdit: boolean; gatewayOpen: boolean }> = ({ hospitalId, canEdit, gatewayOpen }) => {
  const { toast } = useToast();
  const [role, setRole] = useState<'PAYER' | 'TPA'>('PAYER');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  const q = useQuery({
    queryKey: ['claims-settings', hospitalId, 'participants', role, debounced],
    queryFn: () => claimsSettingsApi.participants(hospitalId, role, debounced),
    enabled: !!hospitalId,
    placeholderData: prev => prev,
  });
  const s = q.data;

  const refresh = async () => {
    setRefreshing(true);
    try {
      const res = await claimsSettingsApi.refreshParticipants(hospitalId);
      toast({ title: res.message });
      await q.refetch();
    } catch (e) {
      toast({ title: 'Not refreshed', description: errorMessage(e, 'The registry could not be read, so nothing changed.'), variant: 'destructive' });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-base">Insurers and TPAs on NHCX</CardTitle>
          <CardDescription>
            Every insurer, government scheme and TPA registered on NHCX{s ? ` in the last ${s.windowYears} year${s.windowYears === 1 ? '' : 's'}` : ''}.
            Updated every day. Staff pick the insurer from this list.
          </CardDescription>
        </div>
        {canEdit && (
          <Button variant="outline" size="sm" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />Refresh now
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {s && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {([['Insurers and schemes', s.payers], ['TPAs', s.tpas]] as const).map(([label, c]) => (
                <div key={label} className="rounded-lg border p-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
                  <div className="text-2xl font-bold mt-1">{c.active}</div>
                  <div className="text-xs text-muted-foreground">{c.government} government · {c.private} private</div>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-2">
              {s.lastRefreshed ? <>Last updated {formatWhen(s.lastRefreshed)}.{s.stale && <Chip tone="warn">More than a day old</Chip>}</>
                : !gatewayOpen ? 'Not fetched yet. The list fills once NHCX is switched on for this server.'
                  : canEdit ? 'Not fetched yet. The list fills on the first insurer search, or with Refresh now.'
                  : 'Not fetched yet. The list fills on the first insurer search.'}
            </p>
          </>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <Select value={role} onValueChange={v => setRole(v as 'PAYER' | 'TPA')}>
            <SelectTrigger className="sm:w-56" aria-label="Show"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="PAYER">Insurers and schemes</SelectItem>
              <SelectItem value="TPA">TPAs</SelectItem>
            </SelectContent>
          </Select>
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Find by name or code" aria-label="Find" />
        </div>
        <div className="max-h-80 overflow-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Name</TableHead><TableHead>Participant code</TableHead><TableHead>Kind</TableHead><TableHead>State</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {s?.rows.length ? s.rows.map(p => (
                <TableRow key={p.code}>
                  <TableCell className="font-medium">{p.name || '-'}</TableCell>
                  <TableCell className="font-mono text-xs">{p.code}</TableCell>
                  <TableCell>{p.kind === 'gov' ? <Chip tone="info">Government</Chip> : <Chip tone="neutral">Private</Chip>}</TableCell>
                  <TableCell>{p.state || '-'}</TableCell>
                </TableRow>
              )) : (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">{q.isLoading ? 'Loading…' : 'Nothing matches.'}</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- page

export const ClaimsSettingsPage: React.FC = () => {
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const q = useQuery({
    queryKey: ['claims-settings', hospitalId],
    queryFn: () => claimsSettingsApi.get(hospitalId),
    enabled: !!hospitalId,
  });
  const settings = q.data;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div>
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground"><Link to="/claims" className="text-primary hover:underline">Claims</Link> › Settings</nav>
        <h1 className="text-2xl font-bold tracking-tight mt-1">Claims settings</h1>
        <p className="text-sm text-muted-foreground mt-1">How this hospital sends cashless claims through NHCX.</p>
      </div>

      {q.isLoading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>}
      {q.isError && <p className="text-sm text-red-600">{errorMessage(q.error, 'The claims settings could not be loaded.')}</p>}

      {settings && (
        <>
          {!settings.gatewayOpen && (
            <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950">
              <CardContent className="py-4 text-sm">
                NHCX is not switched on for this server yet, so the registry, keys and insurer list cannot be read. Details: {settings.gatewayError}
              </CardContent>
            </Card>
          )}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Environment</span>
            {settings.env === 'production' ? <Chip tone="ok">Live</Chip> : <Chip tone="warn">Sandbox (test)</Chip>}
            {!settings.canEdit && <span className="text-muted-foreground">· Only an administrator can change these settings.</span>}
          </div>
          <FacilityCard key={JSON.stringify(settings)} hospitalId={hospitalId} settings={settings} />
          {settings.gatewayOpen && (
            <>
              <RegistryCard hospitalId={hospitalId} canEdit={settings.canEdit} />
              <KeysCard hospitalId={hospitalId} canEdit={settings.canEdit} />
            </>
          )}
          <ParticipantsCard hospitalId={hospitalId} canEdit={settings.canEdit && settings.gatewayOpen} gatewayOpen={settings.gatewayOpen} />
          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Insurer settings</CardTitle>
                <CardDescription>
                  How the desk works with each insurer: automatic checks, queries, the discharge step and workflow IDs. Government schemes
                  follow the GOV default and every other insurer the PVT default, unless set here.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm">{settings.payerRows === 0 ? 'No insurer has settings of its own.' : `${settings.payerRows} insurer${settings.payerRows === 1 ? '' : 's'} with settings of their own`}</span>
                <Button asChild variant="outline"><Link to="/claims/settings/payers">Open insurer settings</Link></Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Doctors on claims</CardTitle>
                <CardDescription>A doctor named on a claim needs an HPR ID and a registration number.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">HPR IDs are added on each doctor's profile.</span>
                <Button asChild variant="outline"><Link to="/admin">Open doctors and staff</Link></Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};

export default ClaimsSettingsPage;
