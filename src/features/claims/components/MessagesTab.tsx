import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Loader2, MessageSquare, Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import { Chip, type Tone } from './claimsUi';
import { claimsApi, type CommunicationView, type LegItem, type PayerMessage } from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';
import { useOpen } from './useOpen';

type Act = (run: () => Promise<{ message: string }>, failTitle: string) => Promise<boolean>;

const when = (s?: string | null) => (s ? new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const date = (s?: string | null) => (s ? new Date(s).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '-');
const isOpen = (m: PayerMessage) => m.kind === 'query' && (m.status === 'open' || m.status === 'error');

const chipFor = (m: PayerMessage): [string, Tone] => {
  if (m.kind === 'note') return ['Noted', 'info'];
  if (m.kind === 'notification')
    return m.status === 'acknowledged' ? ['Acknowledged', 'ok'] : m.status === 'error' ? ['Acknowledgement failed', 'bad'] : ['Awaiting acknowledgement', 'warn'];
  return m.status === 'answered' ? ['Answered', 'ok'] : m.status === 'error' ? ['Reply failed', 'bad'] : ['Awaiting our reply', 'warn'];
};

const titleFor = (m: PayerMessage) => {
  if (m.kind === 'note') return `Note from the insurer ${date(m.receivedAt)}`;
  if (m.kind === 'notification')
    return `${m.reasonWords ?? 'Notice'} ${date(m.receivedAt)}, ${m.status === 'acknowledged' ? 'acknowledged' : 'not yet acknowledged'}`;
  return m.status === 'answered' ? `Question answered ${date(m.answeredAt)}` : `Question raised ${date(m.receivedAt)} - awaiting our reply`;
};

const Detail: React.FC<{ m: PayerMessage }> = ({ m }) => {
  const [word, tone] = chipFor(m);
  const cells: [string, React.ReactNode][] = [['Received', when(m.receivedAt)], ['From', m.senderCode || '-'], ['About', m.claimRef || '-']];
  if (m.kind === 'notification') cells.push(['Reason', m.reasonWords || '-']);
  cells.push(['Status', <Chip key="s" tone={tone}>{word}</Chip>]);
  return (
    <dl className={`grid gap-3 ${cells.length === 5 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'}`}>
      {cells.map(([k, v]) => (
        <div key={k}><dt className="text-xs font-semibold uppercase text-muted-foreground">{k}</dt><dd className="mt-0.5 break-words">{v}</dd></div>
      ))}
    </dl>
  );
};

const Said: React.FC<{ m: PayerMessage; heading: string; empty: string }> = ({ m, heading, empty }) => (
  <div>
    <div className="font-semibold mb-1">{heading}</div>
    {m.questions.length > 0 ? <ul className="list-disc pl-5 space-y-1">{m.questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
      : m.remarks ? <p className="whitespace-pre-line">{m.remarks}</p> : <p className="text-muted-foreground">{empty}</p>}
  </div>
);

/** The reply form of one open question (S10). */
const ReplyForm: React.FC<{ m: PayerMessage; v: CommunicationView; items: LegItem[]; busy: boolean; send: (form: FormData) => void }> =
  ({ m, v, items, busy, send }) => {
  const [text, setText] = useState(m.replyText ?? '');
  const [ticked, setTicked] = useState<number[]>([]);
  const [named, setNamed] = useState<Record<string, File | null>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [code, setCode] = useState('CD');
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState<Record<number, string>>({});
  const namedHere = v.named.filter(n => n.stage === m.stage || m.stage === 'preauth');
  const anything = text.trim() || ticked.length || files.length || Object.values(named).some(Boolean) || Object.values(notes).some(n => n.trim());

  const submit = () => {
    const form = new FormData();
    form.append('text', text);
    ticked.forEach(id => form.append('document_ids', String(id)));
    files.forEach(f => form.append('files', f));
    form.append('files_code', code);
    form.append('files_label', label);
    Object.entries(named).forEach(([c, f]) => { if (f) form.append(`req_${c}`, f); });
    Object.entries(notes).forEach(([seq, n]) => { if (n.trim()) form.append(`note_${seq}`, n); });
    send(form);
  };

  return (
    <div className="space-y-4 rounded-lg border p-3">
      <div><Label htmlFor={`reply-${m.id}`}>Reply</Label>
        <Textarea id={`reply-${m.id}`} rows={4} className="mt-1" value={text} onChange={e => setText(e.target.value)} /></div>

      {v.documents.length > 0 && (
        <div>
          <div className="font-semibold mb-1">Send documents already on the case</div>
          <div className="space-y-1">
            {v.documents.map(d => (
              <label key={d.id} className="flex items-center gap-2">
                <Checkbox checked={ticked.includes(d.id)} onCheckedChange={on => setTicked(t => (on ? [...t, d.id] : t.filter(x => x !== d.id)))} />
                <span>{d.label || d.filename}</span>
                <span className="text-xs text-muted-foreground">{d.code || '-'} · {d.stage === 'claim' ? 'claim' : 'pre-authorisation'}{d.sentAt ? ' · already with the insurer' : ''}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {namedHere.length > 0 && (
        <div>
          <div className="font-semibold mb-1">Documents the insurer named</div>
          <table className="w-full">
            <thead><tr className="text-left text-xs uppercase text-muted-foreground border-b"><th className="py-2 pr-3">Code</th><th className="py-2 pr-3">Document</th><th className="py-2">Choose a file</th></tr></thead>
            <tbody>{namedHere.map(n => (
              <tr key={n.code} className="border-b">
                <td className="py-2 pr-3 font-mono text-xs">{n.code}</td>
                <td className="py-2 pr-3">{n.display || n.code}{n.forCode && <div className="text-xs text-muted-foreground">{n.forCode}</div>}</td>
                <td className="py-2"><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" aria-label={`File for ${n.code}`}
                  onChange={e => setNamed(x => ({ ...x, [n.code]: e.target.files?.[0] ?? null }))} /></td>
              </tr>
            ))}</tbody>
          </table>
          <p className="text-xs text-muted-foreground mt-1">Each file is kept on the case and sent under the insurer's own code.</p>
        </div>
      )}

      <div>
        <div className="font-semibold mb-1">Attach anything else</div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><Label htmlFor={`files-${m.id}`}>Add files (PDF or image)</Label>
            <Input id={`files-${m.id}`} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" className="mt-1"
              onChange={e => setFiles(Array.from(e.target.files ?? []))} /></div>
          <div><Label>Filed as</Label>
            <Select value={code} onValueChange={setCode}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(v.codes).map(([c, l]) => <SelectItem key={c} value={c}>{c} - {l}</SelectItem>)}</SelectContent>
            </Select></div>
          <div><Label htmlFor={`label-${m.id}`}>Label</Label><Input id={`label-${m.id}`} className="mt-1" value={label} onChange={e => setLabel(e.target.value)} /></div>
        </div>
        <p className="text-xs text-muted-foreground mt-1">Any number of files. They are kept on the case as well as sent.</p>
      </div>

      {items.length > 0 && (
        <Accordion type="single" collapsible>
          <AccordionItem value="items" className="border-0">
            <AccordionTrigger className="py-1 text-sm font-semibold">Notes on individual items (optional)</AccordionTrigger>
            <AccordionContent>
              <table className="w-full">
                <thead><tr className="text-left text-xs uppercase text-muted-foreground border-b"><th className="py-2 pr-3">No.</th><th className="py-2 pr-3">Item</th><th className="py-2">Note to the insurer</th></tr></thead>
                <tbody>{items.map(i => (
                  <tr key={i.sequence} className="border-b">
                    <td className="py-2 pr-3">{i.sequence}</td>
                    <td className="py-2 pr-3">{i.display || i.code || '-'}{i.code && i.display && <div className="text-xs text-muted-foreground">{i.code}</div>}</td>
                    <td className="py-2"><Input aria-label={`Note on item ${i.sequence}`} placeholder="e.g. report attached" value={notes[i.sequence] ?? ''}
                      onChange={e => setNotes(x => ({ ...x, [i.sequence]: e.target.value }))} /></td>
                  </tr>
                ))}</tbody>
              </table>
              <p className="text-xs text-muted-foreground mt-1">Each note goes to the insurer against that item, so the answer is read line by line.</p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}

      <div className="flex justify-end">
        <Button disabled={busy || !anything} onClick={submit}>
          {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}Send reply to the insurer
        </Button>
      </div>
    </div>
  );
};

const Message: React.FC<{ m: PayerMessage; v: CommunicationView; busy: boolean; act: Act; hospitalId: string; caseId: string }> =
  ({ m, v, busy, act, hospitalId, caseId }) => {
  const open = useOpen(hospitalId, caseId);
  return (
  <AccordionItem value={String(m.id)}>
    <AccordionTrigger className="text-sm text-left">{titleFor(m)}</AccordionTrigger>
    <AccordionContent className="space-y-4 text-sm">
      <Detail m={m} />
      {m.kind === 'query' && <Said m={m} heading="What the insurer asked" empty="The insurer asked for more without saying what." />}
      {m.kind !== 'query' && <Said m={m} heading="What the insurer says" empty="The insurer sent no text with it." />}

      {isOpen(m) && (
        <>
          {m.errorMessage && <p className="text-red-600">{m.errorMessage} Nothing reached the insurer, send it again.</p>}
          <ReplyForm m={m} v={v} items={m.stage === 'claim' ? v.claimItems : v.preauthItems} busy={busy}
            send={form => void act(() => claimsApi.reply(hospitalId, caseId, m.id, form), 'Reply not sent')} />
        </>
      )}

      {m.kind === 'query' && m.status === 'answered' && (
        <div className="space-y-3">
          <div><div className="font-semibold mb-1">Our reply</div><pre className="whitespace-pre-wrap rounded bg-muted p-2 text-sm">{m.replyText || '-'}</pre></div>
          {m.replyItems.length > 0 && (
            <div><div className="font-semibold mb-1">Item notes</div>
              <ul className="space-y-1">{m.replyItems.map(n => <li key={n.sequence}>Item {n.sequence}{n.code ? ` (${n.code})` : ''}: {n.note}</li>)}</ul></div>
          )}
          {m.replyDocuments.length > 0 && (
            <div><div className="font-semibold mb-1">Attached</div>
              <ul className="list-disc pl-5">{m.replyDocuments.map(d => (
                <li key={d.id}><button type="button" className="underline" onClick={() => void open(d.id)}>{d.label || d.filename}</button></li>
              ))}</ul></div>
          )}
          <p className="text-muted-foreground">Sent {when(m.answeredAt)}</p>
        </div>
      )}

      {m.kind === 'notification' && (
        <>
          <p className="text-muted-foreground">A notice is kept on the case and acknowledged to the insurer; it does not change where the case stands, and nothing here needs an answer.</p>
          {m.status === 'acknowledged' ? <p>Acknowledged {when(m.acknowledgedAt)}</p> : (
            <div className="space-y-2">
              <p className="text-red-600">{m.errorMessage ? `${m.errorMessage} ` : ''}The insurer has not heard that it was seen; send it again.</p>
              <div className="flex justify-end">
                <Button disabled={busy} onClick={() => void act(() => claimsApi.acknowledge(hospitalId, caseId, m.id), 'Not sent')}>
                  <Check className="h-4 w-4 mr-2" />Send the acknowledgement
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {m.kind === 'note' && <p className="text-muted-foreground">A note from the insurer is kept on the case to read; nothing goes back and nothing waits on it.</p>}
    </AccordionContent>
  </AccordionItem>
  );
};

/** S10: everything the insurer has said on the case outside a verdict, per leg, and the way to answer it. */
export const MessagesTab: React.FC<{ hospitalId: string; caseId: string; onChanged: () => void }> = ({ hospitalId, caseId, onChanged }) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const q = useQuery({
    queryKey: ['claim-communication', hospitalId, caseId, version],
    queryFn: () => claimsApi.communication(hospitalId, caseId),
    enabled: !!hospitalId && !!caseId,
    placeholderData: prev => prev,
    refetchInterval: 60_000,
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

  if (q.isError) return <Card><CardContent className="p-5 text-red-600 text-sm">The insurer's messages could not be read.</CardContent></Card>;
  const v = q.data;
  if (!v) return <Card><CardContent className="p-5 text-sm text-muted-foreground flex items-center"><Loader2 className="h-4 w-4 mr-2 animate-spin" />Loading...</CardContent></Card>;

  if (v.preauth.length === 0 && v.claim.length === 0)
    return (
      <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">
        <MessageSquare className="h-8 w-8 mx-auto mb-2" />No messages from the insurer yet. Its questions and notices for this case will appear here.
      </CardContent></Card>
    );

  const leg = (list: PayerMessage[], which: string) => list.length > 0 && (
    <Card key={which}>
      <CardHeader className="pb-2"><CardTitle className="text-base">Insurer's messages <span className="text-muted-foreground font-normal">({which})</span></CardTitle></CardHeader>
      <CardContent>
        <Accordion type="multiple" defaultValue={list.filter(isOpen).map(m => String(m.id))}>
          {list.map(m => <Message key={m.id} m={m} v={v} busy={busy} act={act} hospitalId={hospitalId} caseId={caseId} />)}
        </Accordion>
      </CardContent>
    </Card>
  );

  return <div className="space-y-5">{leg(v.preauth, 'pre-authorisation')}{leg(v.claim, 'claim')}</div>;
};

export default MessagesTab;
