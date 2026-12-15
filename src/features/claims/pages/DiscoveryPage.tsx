import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Search, Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store';
import { Chip } from '../components/claimsUi';
import { Avatar } from '../components/MemberCards';
import { PatientLine, PatientPicker } from '../components/PatientPicker';
import { claimsApi, rupees, type PayerPick } from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';

/** The same order of checks the server makes. */
const checkForm = (payer: PayerPick | null, policyNo: string, memberId: string, aadhaar: string, mobile: string, abha: string): string | null => {
  if (!payer) return 'Choose the insurer to ask.';
  if (!policyNo.trim() && !memberId.trim()) return 'Enter the policy number or the card number; at least one is needed.';
  if (aadhaar.trim() && !/^\d{12}$/.test(aadhaar.replace(/[\s-]/g, ''))) return 'An Aadhaar number has 12 digits.';
  if (mobile.trim() && !/^\d{10}$/.test(mobile.replace(/[\s-]/g, '').replace(/^\+91/, ''))) return 'A mobile number has 10 digits.';
  if (abha.trim() && !/^\d{14}$/.test(abha.replace(/[\s-]/g, ''))) return 'An ABHA number has 14 digits.';
  return null;
};

const PayerChooser: React.FC<{ hospitalId: string; value: PayerPick | null; onChange: (p: PayerPick | null) => void }> = ({ hospitalId, value, onChange }) => {
  const [term, setTerm] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(term.trim()), 300); return () => clearTimeout(t); }, [term]);
  const q = useQuery({ queryKey: ['claims-payers', hospitalId, debounced], queryFn: () => claimsApi.payers(hospitalId, debounced), enabled: !!hospitalId && !value });
  const typedCode = /^\d{4,}(@hcx)?$/i.test(term.trim()) ? term.trim() : null;

  if (value) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
        <span className="font-semibold">{value.name || value.code}</span>
        {value.kind === 'gov' ? <Chip tone="info">Government</Chip> : <Chip tone="neutral">Private</Chip>}
        <span className="font-mono text-xs text-muted-foreground">{value.code}</span>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => onChange(null)}>Change insurer</Button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input value={term} onChange={e => setTerm(e.target.value)} className="pl-9 h-11" placeholder="Type the insurer's name or participant code" aria-label="Insurer" />
      </div>
      <div className="max-h-64 overflow-auto rounded-lg border divide-y">
        {q.isLoading && <div className="p-3 text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading the list…</div>}
        {q.data?.map(p => (
          <button key={p.code} type="button" onClick={() => onChange(p)} className="w-full text-left px-3 py-2 hover:bg-muted flex items-center justify-between gap-3 text-sm">
            <span className="font-medium">{p.name || p.code}</span>
            <span className="flex items-center gap-2 shrink-0">
              {p.kind === 'gov' ? <Chip tone="info">Government</Chip> : <Chip tone="neutral">Private</Chip>}
              <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
            </span>
          </button>
        ))}
        {q.data?.length === 0 && (
          <div className="p-3 text-sm text-muted-foreground">
            {typedCode
              ? <button type="button" className="text-primary hover:underline" onClick={() => onChange({ code: typedCode, name: typedCode, role: 'PAYER', kind: 'pvt', state: '', active: true })}>Ask {typedCode} as typed</button>
              : 'No insurer matches.'}
          </div>
        )}
      </div>
    </div>
  );
};

/** S17: ask an insurer directly who a person is to it, with every handle the desk knows. */
export const DiscoveryPage: React.FC = () => {
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const uhid = params.get('patient') ?? '';
  const carriedType = params.get('idType');
  const carriedValue = params.get('idValue') ?? '';

  const patientQ = useQuery({ queryKey: ['claims-patient', hospitalId, uhid], queryFn: () => claimsApi.patient(hospitalId, uhid), enabled: !!hospitalId && !!uhid });
  const patient = patientQ.data;
  const sentQ = useQuery({ queryKey: ['claims-discoveries', hospitalId, uhid], queryFn: () => claimsApi.discoveries(hospitalId, uhid), enabled: !!hospitalId && !!uhid });

  const [payer, setPayer] = useState<PayerPick | null>(null);
  const [policyNo, setPolicyNo] = useState('');
  const [memberId, setMemberId] = useState(carriedType === 'MemberId' ? carriedValue : '');
  const [aadhaar, setAadhaar] = useState('');
  const [mobile, setMobile] = useState(carriedType === 'MobileNo' ? carriedValue : '');
  const [abha, setAbha] = useState(carriedType === 'AbhaNumber' ? carriedValue : '');
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [using, setUsing] = useState<string | null>(null);

  useEffect(() => {
    if (!patient) return;
    setMobile(m => m || patient.mobile || '');
    setAbha(a => a || patient.abhaNumber || '');
  }, [patient]);

  const network = useQuery({
    queryKey: ['claims-network', hospitalId, payer?.code],
    queryFn: () => claimsApi.inNetwork(hospitalId, payer!.code),
    enabled: !!hospitalId && !!payer,
    retry: false,
  });

  const answer = useQuery({
    queryKey: ['claim', hospitalId, caseId],
    queryFn: () => claimsApi.get(hospitalId, caseId!),
    enabled: !!hospitalId && !!caseId,
    refetchInterval: query => (waiting && query.state.data?.status === 'checking' ? 3000 : false),
  });
  const c = answer.data;
  useEffect(() => { if (c && c.status !== 'checking') setWaiting(false); }, [c]);

  const send = async () => {
    const issue = checkForm(payer, policyNo, memberId, aadhaar, mobile, abha);
    if (issue) { setProblem(issue); return; }
    setProblem(null);
    setSending(true);
    try {
      const res = await claimsApi.discover(hospitalId, {
        patient: uhid || undefined, payerCode: payer!.code, policyNo: policyNo.trim() || undefined, memberId: memberId.trim() || undefined,
        aadhaar: aadhaar.trim() || undefined, mobile: mobile.trim() || undefined, abha: abha.trim() || undefined,
      });
      setCaseId(res.id ?? null);
      setWaiting(true);
      void sentQ.refetch();
    } catch (e) {
      setProblem(errorMessage(e, 'The question could not be sent.'));
    } finally {
      setSending(false);
    }
  };

  const use = async (member: string | null) => {
    if (!caseId) return;
    setUsing(member ?? '');
    try {
      const res = await claimsApi.useCover(hospitalId, caseId, member);
      toast({ title: res.message, variant: res.sent === false ? 'destructive' : undefined });
      navigate(`/claims/${caseId}/validating`);
    } catch (e) {
      toast({ title: 'Not done', description: errorMessage(e, 'The policy could not be used.'), variant: 'destructive' });
    } finally {
      setUsing(null);
    }
  };

  const setPatient = (next: string | null) => {
    const p = new URLSearchParams(params);
    if (next) p.set('patient', next); else p.delete('patient');
    setParams(p, { replace: true });
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div>
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground"><Link to="/claims" className="text-primary hover:underline">Claims</Link> › Ask an insurer</nav>
        <h1 className="text-2xl font-bold tracking-tight mt-1">Ask an insurer directly</h1>
        <p className="text-muted-foreground mt-1">When the search finds no policy, ask the insurer who the person is. Give every detail you have so the insurer can match them.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Patient (optional)</CardTitle></CardHeader>
        <CardContent>
          {uhid ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {patient ? <PatientLine p={patient} /> : <Loader2 className="h-5 w-5 animate-spin" />}
              <Button variant="outline" onClick={() => setPatient(null)}>Change patient</Button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Not needed to ask. Pick a registered patient to link the claim now, or leave it empty.</p>
              <PatientPicker onPick={id => setPatient(id)} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">What to ask</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label>Insurer</Label>
            <PayerChooser hospitalId={hospitalId} value={payer} onChange={setPayer} />
            {payer && network.data?.onNetwork && (
              <p className="text-sm text-emerald-700 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" />This hospital already works with {payer.name || payer.code} on NHCX.</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold">The policy</div>
            <p className="text-sm text-muted-foreground">Give the policy number, the card number, or both.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="pol">Policy number</Label><Input id="pol" value={policyNo} onChange={e => setPolicyNo(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="mem">Card or member number</Label><Input id="mem" value={memberId} onChange={e => setMemberId(e.target.value)} /></div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold">More about the person (optional)</div>
            <p className="text-sm text-muted-foreground">Sent with the question so the insurer has more to match on.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5"><Label htmlFor="adn">Aadhaar number</Label><Input id="adn" inputMode="numeric" autoComplete="off" value={aadhaar} onChange={e => setAadhaar(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="mob">Mobile number</Label><Input id="mob" inputMode="numeric" value={mobile} onChange={e => setMobile(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="abha">ABHA number</Label><Input id="abha" inputMode="numeric" value={abha} onChange={e => setAbha(e.target.value)} /></div>
            </div>
          </div>

          {problem && <p className="text-sm text-red-600" role="alert">{problem}</p>}
          <div className="flex flex-wrap items-center gap-3">
            {waiting ? (
              <>
                <span className="text-sm flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Waiting for {payer?.name || payer?.code} to answer</span>
                <Button variant="outline" onClick={() => setWaiting(false)}>Stop waiting</Button>
              </>
            ) : (
              <Button size="lg" onClick={send} disabled={sending}>{sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}Ask the insurer</Button>
            )}
          </div>
        </CardContent>
      </Card>

      {c && c.status !== 'checking' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">The insurer's answer</CardTitle>
            {c.disposition && <CardDescription>{c.disposition}</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-3">
            {c.status === 'error' && <p className="text-sm text-red-600">{c.errorMessage || 'The insurer refused the question.'}</p>}
            {c.status !== 'error' && c.beneficiaries.length === 0 && (
              <p className="text-sm text-muted-foreground">The insurer found no cover for this person. Check the details and ask again, or ask another insurer.</p>
            )}
            {c.beneficiaries.map((b, i) => (
              <button key={b.memberId ?? i} type="button" onClick={() => use(b.memberId)} disabled={using !== null}
                className="w-full text-left rounded-xl border p-4 flex flex-wrap gap-4 items-center hover:border-primary">
                <Avatar name={b.name} photo={b.photo} />
                <span className="flex-1 min-w-[14rem]">
                  <span className="block font-semibold">{b.name || 'Unnamed member'}</span>
                  <span className="block text-sm text-muted-foreground">
                    {[b.relationship, b.gender, b.dob ? `born ${b.dob}` : null, b.memberId ? `Card ${b.memberId}` : null].filter(Boolean).join(' · ')}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {[b.planName || c.productName || c.payerName, b.policyCode ? `Policy ${b.policyCode}` : null,
                      c.beneficiaries.length > 1 ? `${c.beneficiaries.length} people on this card` : null].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="text-sm text-right">
                  <span className="block">Sum insured {rupees(c.sumInsured)}</span>
                  {c.planPeriodEnd && <span className="block text-muted-foreground">Valid until {c.planPeriodEnd.slice(0, 10)}</span>}
                </span>
                <span className="inline-flex items-center h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-semibold">
                  {using === b.memberId ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Use this policy'}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {uhid && (sentQ.data?.length ?? 0) > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Questions already sent for this patient</CardTitle></CardHeader>
          <CardContent className="divide-y">
            {sentQ.data!.map(d => (
              <div key={d.id} className="py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <Chip tone={d.status === 'waiting' ? 'info' : d.status === 'failed' ? 'bad' : 'ok'}>
                  {d.status === 'waiting' ? 'Waiting' : d.status === 'failed' ? 'Failed' : 'Answered'}
                </Chip>
                <span className="font-medium">{d.payerName || d.payerId}</span>
                <span className="text-muted-foreground">{d.sentAt ? new Date(d.sentAt).toLocaleString('en-IN') : ''}</span>
                <span className="text-muted-foreground">{[d.policyNo && `Policy ${d.policyNo}`, d.memberId && `Card ${d.memberId}`, d.mobile && `Mobile ${d.mobile}`, d.aadhaarLast4 && `Aadhaar ${d.aadhaarLast4}`].filter(Boolean).join(' · ')}</span>
                {d.errorMessage && <span className="text-red-600">{d.errorMessage}</span>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default DiscoveryPage;
