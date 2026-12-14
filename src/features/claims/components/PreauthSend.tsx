import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, HelpCircle, Loader2, Paperclip, Plus, Save, Send, Trash2, Undo2, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Chip, type Tone } from './claimsUi';
import {
  ANSWER_TYPE, claimsApi, PREAUTH_STATUS, ROLES, STAGE_CHIP, rupees,
  type FormItem, type LegForm, type PreauthCancel, type PreauthSend,
} from '../services/claimsApi';

type Act = (run: () => Promise<{ message: string }>, failTitle: string) => Promise<boolean>;
type Ask = (a: { title: string; body: string; action: string; run: () => void }) => void;

const when = (s?: string | null) => (s ? new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const TYPE_LABEL: Record<string, string> = { 'application/pdf': 'PDF', 'image/jpeg': 'JPEG image', 'image/png': 'PNG image', 'image/webp': 'WebP image' };
const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';

/** Opens a stored file in a new tab (the API needs the signed-in user, so it is fetched, not linked). */
const useOpen = (hospitalId: string, caseId: string) => async (docId: number) => {
  const tab = window.open('', '_blank'); // opened before the await so the browser allows it
  const blob = await claimsApi.openDocument(hospitalId, caseId, docId);
  const url = URL.createObjectURL(blob);
  if (tab) tab.location.href = url; else window.location.assign(url);
};

// ---------------------------------------------------------------- S4 details

type DxRow = { code: string; name: string; type: string };
type TeamRow = { doctorId: string; role: string };

const IcdPicker: React.FC<{ hospitalId: string; value: DxRow; onChange: (v: DxRow) => void; disabled: boolean }> = ({ hospitalId, value, onChange, disabled }) => {
  const [text, setText] = useState('');
  const [typed, setTyped] = useState('');
  useEffect(() => { const t = setTimeout(() => setTyped(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  const q = useQuery({ queryKey: ['icd10', hospitalId, typed], queryFn: () => claimsApi.icd10(hospitalId, typed), enabled: typed.length >= 2 });
  if (value.code) {
    return (
      <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm min-h-10">
        <span className="font-mono font-semibold">{value.code}</span><span className="flex-1">{value.name}</span>
        <Button type="button" size="sm" variant="ghost" className="h-7 px-2" disabled={disabled} onClick={() => onChange({ ...value, code: '', name: '' })} aria-label="Change diagnosis"><X className="h-4 w-4" /></Button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Input placeholder="Type a diagnosis or ICD-10 code" value={text} disabled={disabled} onChange={e => setText(e.target.value)} aria-label="Diagnosis (ICD-10)" />
      {typed.length >= 2 && (
        <div className="absolute z-20 mt-1 w-full max-h-64 overflow-auto rounded-lg border bg-popover shadow-lg">
          {q.isLoading && <div className="p-3 text-sm text-muted-foreground">Loading...</div>}
          {q.data?.length === 0 && <div className="p-3 text-sm text-muted-foreground">Nothing matches that search.</div>}
          {q.data?.map(o => (
            <button key={o.code} type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-muted border-b last:border-b-0"
              onClick={() => { onChange({ ...value, code: o.code, name: o.name }); setText(''); }}>
              <span className="font-mono font-semibold mr-2">{o.code}</span>{o.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const DetailsCard: React.FC<{ hospitalId: string; caseId: string; locked: boolean; act: Act; version: number }> = ({ hospitalId, caseId, locked, act, version }) => {
  const q = useQuery({ queryKey: ['claim-details', hospitalId, caseId, version], queryFn: () => claimsApi.details(hospitalId, caseId) });
  const doctors = useQuery({ queryKey: ['claim-doctors', hospitalId], queryFn: () => claimsApi.doctors(hospitalId) });
  const [adm, setAdm] = useState('');
  const [dis, setDis] = useState('');
  const [dx, setDx] = useState<DxRow[]>([]);
  const [team, setTeam] = useState<TeamRow[]>([]);
  useEffect(() => {
    const d = q.data;
    if (!d) return;
    setAdm(d.admissionDate?.slice(0, 10) ?? '');
    setDis(d.dischargeDate?.slice(0, 10) ?? '');
    setDx(d.diagnoses.length ? d.diagnoses.map(x => ({ code: x.icd10Code, name: x.icd10Display ?? '', type: x.dxType })) : [{ code: '', name: '', type: 'provisional' }]);
    setTeam(d.team.length ? d.team.map(t => ({ doctorId: t.doctorId, role: t.role })) : [{ doctorId: '', role: 'treating' }]);
  }, [q.data]);
  if (!q.data) return <Card><CardContent className="p-5"><Loader2 className="h-5 w-5 animate-spin" /></CardContent></Card>;
  const d = q.data;
  const save = () => void act(() => claimsApi.saveDetails(hospitalId, caseId, {
    admissionDate: adm, dischargeDate: dis || undefined,
    diagnoses: dx.filter(x => x.code).map(x => ({ code: x.code, type: x.type })),
    team: team.filter(t => t.doctorId).map(t => ({ doctorId: t.doctorId, role: t.role })),
  }), 'Not saved');

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Admission, diagnosis and doctor</CardTitle></CardHeader>
      <CardContent className="space-y-5 text-sm">
        {d.savedAt && <p className="text-muted-foreground">Last saved {when(d.savedAt)} · Estimated amount {d.estimate != null ? rupees(d.estimate) : '-'}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="adm-date">Planned admission date <span className="text-red-600">*</span></Label>
            <Input id="adm-date" type="date" className="mt-1" min={d.today.slice(0, 10)} value={adm} disabled={locked} onChange={e => setAdm(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="dis-date">Expected discharge date</Label>
            <Input id="dis-date" type="date" className="mt-1" min={adm || d.today.slice(0, 10)} value={dis} disabled={locked} onChange={e => setDis(e.target.value)} />
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-semibold">Diagnosis (ICD-10)</div>
          <p className="text-muted-foreground">The diagnoses for this pre-authorisation. The insurer decides on the ICD-10 code.</p>
          {dx.map((row, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_10rem_auto] items-start">
              <IcdPicker hospitalId={hospitalId} value={row} disabled={locked} onChange={v => setDx(dx.map((x, j) => (j === i ? v : x)))} />
              <Select value={row.type} onValueChange={v => setDx(dx.map((x, j) => (j === i ? { ...x, type: v } : x)))} disabled={locked}>
                <SelectTrigger aria-label="Type"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="provisional">Provisional</SelectItem><SelectItem value="final">Final</SelectItem></SelectContent>
              </Select>
              <Button type="button" variant="ghost" className="text-red-600" disabled={locked || dx.length === 1} onClick={() => setDx(dx.filter((_, j) => j !== i))} aria-label="Remove diagnosis"><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => setDx([...dx, { code: '', name: '', type: 'provisional' }])}><Plus className="h-4 w-4 mr-1" />Add diagnosis</Button>
        </div>

        <div className="space-y-2">
          <div className="font-semibold">Treating doctor</div>
          <p className="text-muted-foreground">The doctor treating the patient (planned, if not yet admitted).</p>
          {team.map((row, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_12rem_auto]">
              <Select value={row.doctorId || 'none'} onValueChange={v => setTeam(team.map((x, j) => (j === i ? { ...x, doctorId: v === 'none' ? '' : v } : x)))} disabled={locked}>
                <SelectTrigger aria-label="Doctor"><SelectValue placeholder="Select doctor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select doctor</SelectItem>
                  {doctors.data?.map(o => <SelectItem key={o.id} value={o.id}>{o.specialty ? `${o.name} - ${o.specialty}` : o.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={row.role} onValueChange={v => setTeam(team.map((x, j) => (j === i ? { ...x, role: v } : x)))} disabled={locked}>
                <SelectTrigger aria-label="Role"><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
              </Select>
              <Button type="button" variant="ghost" className="text-red-600" disabled={locked || team.length === 1} onClick={() => setTeam(team.filter((_, j) => j !== i))} aria-label="Remove doctor"><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => setTeam([...team, { doctorId: '', role: 'treating' }])}><Plus className="h-4 w-4 mr-1" />Add doctor</Button>
        </div>

        <div className="flex justify-end"><Button onClick={save} disabled={locked}><Save className="h-4 w-4 mr-2" />Save details</Button></div>
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- forms

const Question: React.FC<{ q: FormItem; value: string; onChange: (v: string) => void; onFile: (f: File | null) => void; open: () => void; disabled: boolean }> = ({ q, value, onChange, onFile, open, disabled }) => {
  const type = (q.type ?? '').toLowerCase();
  const id = `qa-${q.linkId}`;
  let control: React.ReactNode;
  if (type === 'attachment') {
    control = (
      <div className="flex items-center gap-2">
        <Input id={id} type="file" accept={ACCEPT} disabled={disabled} onChange={e => onFile(e.target.files?.[0] ?? null)} />
        {value && <button type="button" className="text-primary text-xs underline" onClick={open}>attached</button>}
      </div>
    );
  } else if (type === 'choice' || q.options.length > 0) {
    control = (
      <Select value={value || 'none'} onValueChange={v => onChange(v === 'none' ? '' : v)} disabled={disabled}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="none">-</SelectItem>{q.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>
    );
  } else if (type === 'boolean') {
    control = (
      <Select value={value || 'none'} onValueChange={v => onChange(v === 'none' ? '' : v)} disabled={disabled}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="none">-</SelectItem><SelectItem value="yes">Yes</SelectItem><SelectItem value="no">No</SelectItem></SelectContent>
      </Select>
    );
  } else if (type === 'text') {
    control = <Textarea id={id} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} />;
  } else {
    const inputType = type === 'date' ? 'date' : type === 'datetime' ? 'datetime-local' : type === 'time' ? 'time'
      : ['integer', 'decimal', 'quantity'].includes(type) ? 'number' : type === 'url' ? 'url' : 'text';
    control = <Input id={id} type={inputType} step={type === 'integer' ? 1 : undefined} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} />;
  }
  return (
    <div style={{ marginLeft: q.depth * 16 }}>
      <Label htmlFor={id}>{q.text || q.linkId}{q.required && <span className="text-red-600"> *</span>}</Label>
      <div className="mt-1">{control}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{ANSWER_TYPE[type] ?? q.type}</div>
    </div>
  );
};

const FormEditor: React.FC<{ form: LegForm; rulingAsked: boolean; locked: boolean; save: (data: FormData) => void; open: (id: number) => void }> = ({ form, rulingAsked, locked, save, open }) => {
  const [values, setValues] = useState<Record<string, string>>(form.answers);
  const [files, setFiles] = useState<Record<string, File>>({});
  useEffect(() => { setValues(form.answers); setFiles({}); }, [form.answers]);
  const answered = form.items.filter(q => q.linkId && form.answers[q.linkId]).length;
  const submit = () => {
    const data = new FormData();
    data.append('form_url', form.url);
    form.items.forEach(q => {
      if (!q.linkId) return;
      const f = files[q.linkId];
      if (f) data.append(`qa_${q.linkId}`, f);
      else if ((q.type ?? '').toLowerCase() !== 'attachment') data.append(`qa_${q.linkId}`, values[q.linkId] ?? '');
    });
    save(data);
  };
  return (
    <AccordionItem value={form.url}>
      <AccordionTrigger className="text-sm">
        <span className="flex flex-wrap items-center gap-2">{form.title} - {answered}/{form.items.length} answered
          {rulingAsked && <Chip tone="neutral">{STAGE_CHIP[form.stage] ?? form.stage}</Chip>}
          {form.consent && <Chip tone="info">Consent</Chip>}
          {form.missing && <Chip tone="bad">Not sent by the insurer</Chip>}
        </span>
      </AccordionTrigger>
      <AccordionContent className="space-y-4">
        {form.consent && <p className="text-sm text-muted-foreground">When the insurer needs proof that the patient was present and no fingerprint or face check has been done, this form is answered and sent with the pre-authorisation. Upload the signed declaration here.</p>}
        {form.items.length === 0 ? <p className="text-sm text-muted-foreground">This form carries no questions.</p> : (
          <div className="grid gap-4 sm:grid-cols-2">
            {form.items.map((q, i) => (
              <Question key={q.linkId ?? i} q={q} value={q.linkId ? values[q.linkId] ?? '' : ''} disabled={locked}
                onChange={v => q.linkId && setValues({ ...values, [q.linkId]: v })}
                onFile={f => { if (!q.linkId) return; const n = { ...files }; if (f) n[q.linkId] = f; else delete n[q.linkId]; setFiles(n); }}
                open={() => q.linkId && open(Number(form.answers[q.linkId]))} />
            ))}
          </div>
        )}
        {form.items.length > 0 && !form.missing && <div className="flex justify-end"><Button size="sm" onClick={submit} disabled={locked}><Save className="h-4 w-4 mr-2" />Save answers</Button></div>}
      </AccordionContent>
    </AccordionItem>
  );
};

export const FormsCard: React.FC<{ hospitalId: string; caseId: string; locked: boolean; act: Act; version: number }> = ({ hospitalId, caseId, locked, act, version }) => {
  const q = useQuery({ queryKey: ['claim-forms', hospitalId, caseId, version], queryFn: () => claimsApi.legForms(hospitalId, caseId) });
  const open = useOpen(hospitalId, caseId);
  const forms = q.data?.forms ?? [];
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">The insurer's forms</CardTitle></CardHeader>
      <CardContent>
        {!q.data ? <Loader2 className="h-5 w-5 animate-spin" /> : forms.length === 0 ? (
          <p className="text-sm text-muted-foreground">The insurer lists no forms for the quoted treatment yet. Quote the treatment first; the forms its packages need appear here.</p>
        ) : (
          <Accordion type="multiple">
            {forms.map(f => <FormEditor key={f.url} form={f} rulingAsked={q.data!.rulingAsked} locked={locked} open={id => void open(id)}
              save={data => void act(() => claimsApi.saveForm(hospitalId, caseId, data), 'Not saved')} />)}
          </Accordion>
        )}
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- documents

export const DocumentsCard: React.FC<{ hospitalId: string; caseId: string; locked: boolean; act: Act; ask: Ask; version: number }> = ({ hospitalId, caseId, locked, act, ask, version }) => {
  const q = useQuery({ queryKey: ['claim-documents', hospitalId, caseId, version], queryFn: () => claimsApi.documents(hospitalId, caseId) });
  const open = useOpen(hospitalId, caseId);
  const [named, setNamed] = useState<Record<string, File>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [code, setCode] = useState('CD');
  const [label, setLabel] = useState('');
  const [key, setKey] = useState(0); // clears the file inputs after a send
  if (!q.data) return <Card><CardContent className="p-5"><Loader2 className="h-5 w-5 animate-spin" /></CardContent></Card>;
  const d = q.data;
  const reset = () => { setNamed({}); setFiles([]); setLabel(''); setKey(k => k + 1); };
  const attachNamed = async () => {
    const data = new FormData();
    data.append('named', '1');
    Object.entries(named).forEach(([c, f]) => data.append(`req_${c}`, f));
    if (await act(() => claimsApi.attach(hospitalId, caseId, data), 'Not attached')) reset();
  };
  const attach = async () => {
    const data = new FormData();
    files.forEach(f => data.append('files', f));
    data.append('code', code);
    data.append('label', label);
    if (await act(() => claimsApi.attach(hospitalId, caseId, data), 'Not attached')) reset();
  };
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Supporting documents</CardTitle></CardHeader>
      <CardContent className="space-y-6 text-sm" key={key}>
        {d.named.length > 0 && (
          <div className="space-y-3">
            <div className="font-semibold">Documents the insurer asks for</div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="text-left text-xs uppercase text-muted-foreground border-b">
                  <th className="py-2 pr-3">Code</th><th className="py-2 pr-3">Document</th>{d.rulingAsked && <th className="py-2 pr-3">Needed</th>}
                  <th className="py-2 pr-3">Attached</th><th className="py-2 pr-3">Choose a file</th><th className="py-2" />
                </tr></thead>
                <tbody>
                  {d.named.map(n => (
                    <tr key={n.code} className="border-b align-top">
                      <td className="py-2 pr-3 font-mono">{n.code}</td>
                      <td className="py-2 pr-3">{n.display || n.code}{n.forCode && <div className="text-xs text-muted-foreground">for {n.forCode}</div>}</td>
                      {d.rulingAsked && <td className="py-2 pr-3"><Chip tone="neutral">{STAGE_CHIP[n.stage] ?? n.stage}</Chip></td>}
                      <td className="py-2 pr-3">{n.attached ? <button type="button" className="text-primary underline" onClick={() => void open(n.attached!.id)}>{n.attached.filename}</button> : <span className="text-muted-foreground">not attached yet</span>}</td>
                      <td className="py-2 pr-3"><Input type="file" accept={ACCEPT} aria-label={`File for ${n.code}`} disabled={locked}
                        onChange={e => { const f = e.target.files?.[0]; const c = { ...named }; if (f) c[n.code] = f; else delete c[n.code]; setNamed(c); }} /></td>
                      <td className="py-2"><Button size="sm" variant="ghost" title="Not needed: take it off the list" aria-label={`${n.code} not needed`} disabled={locked}
                        onClick={() => void act(() => claimsApi.dismiss(hospitalId, caseId, n.code), 'Not changed')}><X className="h-4 w-4" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">Choosing a new file replaces what is attached for that code.</p>
            <div className="flex justify-end"><Button size="sm" onClick={() => void attachNamed()} disabled={locked || Object.keys(named).length === 0}><Paperclip className="h-4 w-4 mr-2" />Attach chosen files</Button></div>
          </div>
        )}

        <div className="space-y-2">
          <div className="font-semibold">Attached for the pre-authorisation</div>
          {d.attached.length === 0 ? <p className="text-muted-foreground">No documents attached yet. The insurer expects the admission note and the patient's ID as a minimum.</p> : (
            <ul className="divide-y">
              {d.attached.map(a => (
                <li key={a.id} className="py-2 flex flex-wrap items-center gap-3">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <button type="button" className="text-primary underline" onClick={() => void open(a.id)}>{a.filename}</button>
                  <span>{a.label}{a.code && <span className="text-xs text-muted-foreground"> · {a.code}</span>}</span>
                  <span className="text-xs text-muted-foreground">{TYPE_LABEL[a.contentType] ?? a.contentType} · {size(a.size)} · {when(a.uploadedAt)}</span>
                  {a.sentAt && <span className="text-xs text-muted-foreground">Sent with the {a.sentKind === 'preauth' ? 'pre-authorisation' : a.sentKind?.replace(/_/g, ' ')}</span>}
                  <Button size="sm" variant="outline" className="ml-auto text-red-600" disabled={locked}
                    onClick={() => ask({ title: 'Remove this document?', body: 'It is taken off the claim.', action: 'Remove', run: () => void act(() => claimsApi.removeDocument(hospitalId, caseId, a.id), 'Not removed') })}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_16rem_1fr_auto] items-end border-t pt-4">
          <div><Label htmlFor="doc-files">Files (PDF or image) <span className="text-red-600">*</span></Label>
            <Input id="doc-files" type="file" multiple accept={ACCEPT} className="mt-1" disabled={locked} onChange={e => setFiles(Array.from(e.target.files ?? []))} /></div>
          <div><Label>Filed as</Label>
            <Select value={code} onValueChange={setCode} disabled={locked}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>{d.codes.map(c => <SelectItem key={c.code} value={c.code}>{`${c.code} - ${c.label}`}</SelectItem>)}</SelectContent>
            </Select></div>
          <div><Label htmlFor="doc-label">Label</Label><Input id="doc-label" className="mt-1" value={label} disabled={locked} onChange={e => setLabel(e.target.value)} /></div>
          <Button onClick={() => void attach()} disabled={locked || files.length === 0}><Paperclip className="h-4 w-4 mr-2" />Attach</Button>
        </div>
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- the send card

const ITEM_TONE: Record<string, Tone> = { approved: 'ok', queried: 'warn', rejected: 'bad' };

export const SendCard: React.FC<{ s: PreauthSend; ask: Ask; submit: (reply?: string) => Promise<boolean> }> = ({ s, ask, submit }) => {
  const [reply, setReply] = useState('');
  const [label, tone] = s.status ? PREAUTH_STATUS[s.status] ?? [s.status, 'neutral' as Tone] : ['', 'neutral' as Tone];
  const decided = ['approved', 'partial', 'rejected', 'queried'].includes(s.status ?? '');
  const answerHere = s.status === 'queried' && s.queryMode !== 'communication';
  const showSend = !!s.nextKind && s.status !== 'queried';
  const send = () => {
    if (s.status === 'cancelled' || s.nextKind === 'enhancement')
      ask({ title: s.nextKind === 'enhancement' ? 'Send the enhancement?' : 'Send this pre-authorisation?',
        body: s.nextKind === 'enhancement' ? 'The added lines go to the insurer as an enhancement of this pre-authorisation.' : 'A fresh pre-authorisation goes to the insurer.',
        action: 'Send', run: () => void submit() });
    else void submit();
  };
  const items = useMemo(() => s.items ?? [], [s.items]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base flex items-center gap-2">Pre-authorisation {s.status && <Chip tone={tone}>{label}</Chip>}</CardTitle>
        {showSend && s.nextLabel && <Button onClick={send} disabled={!s.detailsSaved}><Send className="h-4 w-4 mr-2" />{s.nextLabel}</Button>}
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {!s.status && (
          <>
            <p>Everything above goes to the insurer together: the patient, the admission, the diagnoses, the doctors, the {s.lineCount} quoted line{s.lineCount === 1 ? '' : 's'} at {rupees(s.linesTotal)}, the attached documents and the answered forms.</p>
            {!s.detailsSaved && <p className="text-amber-700">Save the admission, diagnosis and doctor above first.</p>}
          </>
        )}
        {s.status === 'submitting' && (
          <p>{s.acknowledged ? 'The insurer has received it and is deciding.' : 'Sent; waiting for the insurer. This page checks every minute, or press Refresh.'}</p>
        )}
        {s.status === 'error' && <p className="text-red-600 whitespace-pre-line">{s.errorMessage || 'The exchange failed.'}</p>}
        {s.status === 'cancelling' && <p>Withdrawal sent; waiting for the insurer to confirm. This page checks every minute.</p>}
        {s.status === 'cancelled' && <p>The insurer accepted the withdrawal; this pre-authorisation is withdrawn.</p>}
        {s.errorMessage && s.status !== 'error' && <p className="text-amber-700 whitespace-pre-line">{s.errorMessage}</p>}

        {(decided || s.status === 'submitting') && (
          <div className="grid gap-3 sm:grid-cols-3">
            {([['Asked for', rupees(s.requestedAmount)], ['Approved', s.approvedAmount != null ? rupees(s.approvedAmount) : '-'], ['Pre-auth reference', s.preauthRef || '-']] as const).map(([k, v]) => (
              <div key={k} className="rounded-lg border p-3"><div className="text-xs font-semibold uppercase text-muted-foreground">{k}</div><div className="text-lg font-bold mt-1 break-all">{v}</div></div>
            ))}
          </div>
        )}
        {decided && (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Insurer's words</dt><dd>{s.disposition || '-'}</dd></div>
            <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Decided</dt><dd>{when(s.settledAt)}</dd></div>
            <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Enhancements</dt><dd>{s.enhancementNo || '-'}</dd></div>
            {s.replyText && <div className="sm:col-span-3"><dt className="text-xs font-semibold uppercase text-muted-foreground">Our reply</dt><dd className="whitespace-pre-line">{s.replyText}</dd></div>}
          </dl>
        )}
        {(s.payerErrors.length > 0 || s.payerNotes.length > 0) && (
          <div className="rounded-lg bg-muted/50 p-3 space-y-1">
            <div className="font-semibold">What the insurer said</div>
            {s.payerErrors.map((e, i) => <div key={`e${i}`} className="text-red-600">{e}</div>)}
            {s.payerNotes.map((n, i) => <div key={`n${i}`}>{n}</div>)}
          </div>
        )}
        {items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="text-left text-xs uppercase text-muted-foreground border-b"><th className="py-2 pr-3">Item</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Eligible</th><th className="py-2 pr-3">Deducted</th><th className="py-2">Insurer's note</th></tr></thead>
              <tbody>{items.map((it, i) => (
                <tr key={i} className="border-b align-top">
                  <td className="py-2 pr-3">{it.sequence ?? i + 1}</td>
                  <td className="py-2 pr-3">{it.status ? <Chip tone={ITEM_TONE[it.status] ?? 'info'}>{it.status}</Chip> : '-'}</td>
                  <td className="py-2 pr-3">{it.eligible != null ? rupees(it.eligible) : '-'}</td>
                  <td className="py-2 pr-3">{it.deductible != null ? rupees(it.deductible) : '-'}{it.deductibleReason && <div className="text-xs text-muted-foreground">{it.deductibleReason}</div>}</td>
                  <td className="py-2">{(it.reason ?? '').replace(/\|/g, ' · ').slice(0, 240) || '-'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {s.added.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-1 dark:bg-amber-950">
            <Chip tone="warn">{`Enhancement waiting: ${s.added.length} new line${s.added.length === 1 ? '' : 's'}, ${rupees(s.added.reduce((t, a) => t + a.amount, 0))}`}</Chip>
            {s.added.map(a => <div key={a.code}>{a.display || a.code}: quantity {a.quantity}, {rupees(a.amount)}</div>)}
            <p className="text-xs text-muted-foreground">Added since the insurer decided. Sending the enhancement asks for these against the same pre-authorisation.</p>
          </div>
        )}
        {s.queryNote && <div><div className="font-semibold mb-1">The insurer asks</div><pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm font-sans">{s.queryNote}</pre></div>}
        {answerHere && s.nextLabel && (
          <div className="space-y-2">
            <Label htmlFor="query-reply">Reply to the insurer's question <span className="text-red-600">*</span></Label>
            <Textarea id="query-reply" rows={4} value={reply} onChange={e => setReply(e.target.value)} />
            <p className="text-xs text-muted-foreground">Goes to the insurer with everything attached and answered on this tab since the question. Correct the lines, documents and forms above first.</p>
            <div className="flex justify-end"><Button size="sm" onClick={() => void submit(reply).then(ok => ok && setReply(''))} disabled={!reply.trim()}><Send className="h-4 w-4 mr-2" />{s.nextLabel}</Button></div>
          </div>
        )}
        {s.status === 'queried' && s.queryMode === 'communication' && (
          <p className="rounded-lg border p-3">{s.payerName || 'The insurer'} asks its questions separately; they arrive on the Messages tab and are answered there.</p>
        )}
        {s.submittedAt && <p className="text-xs text-muted-foreground">Last sent {when(s.submittedAt)}</p>}
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------- S9 withdraw and ask where it stands

const ANSWER_WORDS = (a: string | null) => (a ? a.replace(/[-_]/g, ' ') : '-');

export const WithdrawCard: React.FC<{ hospitalId: string; caseId: string; status: string | null; version: number; busy: boolean; ask: Ask; act: Act }> =
  ({ hospitalId, caseId, status, version, busy, ask, act }) => {
  const q = useQuery({
    queryKey: ['claim-cancel', hospitalId, caseId, version, status],
    queryFn: () => claimsApi.cancelCard(hospitalId, caseId),
    placeholderData: prev => prev,
    enabled: !!hospitalId && !!caseId,
    refetchInterval: query => (query.state.data?.enquiries.some(e => e.status === 'asking') ? 60_000 : false),
  });
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const c: PreauthCancel | undefined = q.data;
  if (!c) return null;
  const showStatus = c.canAskStatus || c.enquiries.length > 0;
  if (!c.canCancel && !showStatus && !c.cancelReason && !c.autoCancelAt) return null;

  const needNote = reason === 'other';
  const send = () => ask({
    title: 'Withdraw this pre-authorisation?',
    body: 'The insurer is asked to cancel it. If it agrees, the case carries on under a new claim number and a fresh pre-authorisation can be sent later.',
    action: 'Withdraw',
    run: () => void act(() => claimsApi.cancel(hospitalId, caseId, reason, note), 'Not sent').then(ok => { if (ok) { setOpen(false); setReason(''); setNote(''); } }),
  });

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base">Withdraw or check</CardTitle>
        <div className="flex gap-2">
          {c.canAskStatus && (
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void act(() => claimsApi.askStatus(hospitalId, caseId), 'Not sent')}>
              <HelpCircle className="h-4 w-4 mr-2" />Ask where it stands
            </Button>
          )}
          {c.canCancel && !open && <Button variant="outline" size="sm" disabled={busy} onClick={() => setOpen(true)}><Undo2 className="h-4 w-4 mr-2" />Withdraw</Button>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {c.autoCancelAt && (
          <p className="text-amber-700">If the patient is not admitted by {when(c.autoCancelAt)}, this pre-authorisation is withdrawn on its own ({c.autoCancelHours} hours after the approval). Link the admission on the Overview tab to keep it.</p>
        )}
        {c.cancelReason && (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Withdrawal asked</dt><dd>{when(c.cancelRequestedAt)}{c.automatic ? ' (automatic)' : ''}</dd></div>
            <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Reason</dt><dd>{c.cancelReasonLabel || c.cancelReason}</dd></div>
            <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Note</dt><dd className="whitespace-pre-line">{c.cancelNote || '-'}</dd></div>
            {c.withdrawnNumber && <div><dt className="text-xs font-semibold uppercase text-muted-foreground">Withdrawn under</dt><dd>{c.withdrawnNumber}{c.withdrawnRef ? `, insurer ref ${c.withdrawnRef}` : ''}</dd></div>}
          </dl>
        )}
        {open && (
          <div className="rounded-lg border p-3 space-y-3">
            <div><Label>Why is it being withdrawn? <span className="text-red-600">*</span></Label>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Choose a reason" /></SelectTrigger>
                <SelectContent>{Object.entries(c.reasons).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select></div>
            <div><Label htmlFor="cancel-note">Note for the insurer{needNote && <span className="text-red-600"> *</span>}</Label>
              <Textarea id="cancel-note" rows={3} className="mt-1" value={note} onChange={e => setNote(e.target.value)} />
              {needNote && <p className="text-xs text-muted-foreground mt-1">With “Other reason” the note is the only thing the insurer can read.</p>}</div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Keep it</Button>
              <Button size="sm" variant="destructive" disabled={busy || !reason || (needNote && !note.trim())} onClick={send}>Withdraw</Button>
            </div>
          </div>
        )}
        {!c.canCancel && c.cancelRefusal && status !== 'cancelled' && status !== 'cancelling' && c.cancelReason == null && (
          <p className="text-xs text-muted-foreground">{c.cancelRefusal}</p>
        )}
        {c.enquiries.length > 0 && (
          <div className="space-y-2">
            <div className="font-semibold">Where it stands</div>
            {c.enquiries.map(e => (
              <div key={e.id} className="rounded-lg border p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">Asked {when(e.requestedAt)}</span>
                  {e.status === 'asking' && <Chip tone="info">Waiting for the insurer</Chip>}
                  {e.status === 'answered' && <Chip tone="ok">{ANSWER_WORDS(e.answer)}</Chip>}
                  {e.status === 'error' && <Chip tone="bad">Not answered</Chip>}
                </div>
                {e.detail && <div className="mt-1">{e.detail}</div>}
                {e.errorMessage && <div className="mt-1 text-red-600">{e.errorMessage}</div>}
              </div>
            ))}
          </div>
        )}
        {!c.canAskStatus && c.statusRefusal && status === 'submitting' && <p className="text-xs text-muted-foreground">{c.statusRefusal}</p>}
      </CardContent>
    </Card>
  );
};
