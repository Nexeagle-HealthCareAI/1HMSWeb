import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Loader2, Search, Undo2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store';
import { Chip } from '../components/claimsUi';
import { PatientLine, PatientPicker } from '../components/PatientPicker';
import { checkIdentifier, claimsApi, ID_TYPES, type PatientSummary, type Policy } from '../services/claimsApi';
import { errorMessage } from '../services/claimsSettingsApi';

type IdType = 'AbhaNumber' | 'MobileNo' | 'MemberId';

export const Steps: React.FC<{ current: 1 | 2 | 3 | 4 }> = ({ current }) => {
  const steps = ['Patient', 'Find insurance', 'Choose the policy', 'Policy check'];
  return (
    <ol aria-label="Steps" className="grid grid-cols-2 md:grid-cols-4 gap-2">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const now = n === current;
        return (
          <li key={label} aria-current={now ? 'step' : undefined}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold ${done ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : now ? 'bg-primary/10 text-primary ring-2 ring-primary/40' : 'bg-muted text-muted-foreground'}`}>
            <span className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 ${done ? 'bg-emerald-500 text-white' : now ? 'bg-primary text-primary-foreground' : 'bg-background'}`}>
              {done ? <Check className="h-4 w-4" aria-hidden="true" /> : n}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
};

const valueFor = (p: PatientSummary | null | undefined, t: IdType) =>
  t === 'AbhaNumber' ? p?.abhaNumber ?? '' : t === 'MobileNo' ? p?.mobile ?? '' : '';

export const NewClaimPage: React.FC = () => {
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const uhid = params.get('patient') ?? '';
  const walkIn = params.get('mode') === 'walkin';

  const patientQ = useQuery({ queryKey: ['claims-patient', hospitalId, uhid], queryFn: () => claimsApi.patient(hospitalId, uhid), enabled: !!hospitalId && !!uhid });
  const patient = patientQ.data;

  const [idType, setIdType] = useState<IdType>((params.get('idType') as IdType) || 'AbhaNumber');
  const [value, setValue] = useState(params.get('idValue') ?? '');
  const [touched, setTouched] = useState(!!params.get('idValue'));
  const [problem, setProblem] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Policy[] | null>(null);
  const [searched, setSearched] = useState<{ type: IdType; value: string } | null>(null);
  const [opening, setOpening] = useState<number | null>(null);

  // Prefill from the patient's record: ABHA when known, else the mobile, else the card number.
  useEffect(() => {
    if (!patient || touched) return;
    const t: IdType = patient.abhaNumber ? 'AbhaNumber' : patient.mobile ? 'MobileNo' : 'MemberId';
    setIdType(t);
    setValue(valueFor(patient, t));
  }, [patient, touched]);

  const recordValue = valueFor(patient, idType);
  const changed = !!patient && !!recordValue && value.trim() !== recordValue;

  const setPatient = (next: string | null, mode?: 'walkin') => {
    const p = new URLSearchParams();
    if (next) p.set('patient', next);
    if (mode) p.set('mode', mode);
    setParams(p, { replace: true });
    setResults(null);
    setTouched(false);
    if (!next) setValue('');
  };

  const changeType = (t: IdType) => {
    setIdType(t);
    if (!touched) setValue(valueFor(patient, t));
    setProblem(null);
  };

  const search = async () => {
    const issue = checkIdentifier(idType, value);
    if (issue) { setProblem(issue); return; }
    setProblem(null);
    setSearching(true);
    try {
      const found = await claimsApi.policies(hospitalId, idType, value);
      setResults(found);
      setSearched({ type: idType, value: value.trim() });
    } catch (e) {
      setProblem(errorMessage(e, 'The insurance could not be searched.'));
      setResults(null);
    } finally {
      setSearching(false);
    }
  };

  const use = async (policy: Policy, i: number) => {
    if (!searched) return;
    setOpening(i);
    try {
      const res = await claimsApi.open(hospitalId, { idType: searched.type, idValue: searched.value, patient: uhid || undefined, policy });
      toast({ title: res.message, variant: res.sent === false ? 'destructive' : undefined });
      navigate(`/claims/${res.id}/validating`);
    } catch (e) {
      setProblem(errorMessage(e, 'The claim could not be opened.'));
    } finally {
      setOpening(null);
    }
  };

  const showSearch = !!uhid || walkIn;
  const current: 1 | 2 | 3 = !showSearch ? 1 : results ? 3 : 2;
  const help = ID_TYPES.find(t => t.value === idType)?.help;
  const discoverLink = `/claims/discover?${new URLSearchParams({ ...(uhid ? { patient: uhid } : {}), idType, idValue: value.trim() }).toString()}`;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div>
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground"><Link to="/claims" className="text-primary hover:underline">Claims</Link> › New claim</nav>
        <h1 className="text-2xl font-bold tracking-tight mt-1">New claim</h1>
        <p className="text-muted-foreground mt-1">Find the patient's insurance, choose the policy, and the claim opens once the insurer confirms the policy is active.</p>
      </div>
      <Steps current={current} />

      <Card>
        <CardContent className="p-5 space-y-3">
          {uhid ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {patient ? <PatientLine p={patient} /> : patientQ.isError ? <p className="text-red-600 text-sm">{errorMessage(patientQ.error, 'That patient could not be found.')}</p> : <Loader2 className="h-5 w-5 animate-spin" />}
              <Button variant="outline" onClick={() => setPatient(null)}>Change patient</Button>
            </div>
          ) : walkIn ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground max-w-xl">No patient chosen. The claim starts from the insurance details alone; the patient can be linked later, before the claim is sent.</p>
              <Button variant="outline" onClick={() => setPatient(null)}>Choose a patient instead</Button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Who is the claim for?</h2>
                <Button variant="ghost" onClick={() => setPatient(null, 'walkin')}>Skip for now</Button>
              </div>
              <PatientPicker onPick={id => setPatient(id)} />
              <p className="text-sm text-muted-foreground">Not registered yet? <Link to="/patients" className="text-primary hover:underline">Register the patient</Link>, then find them here.</p>
            </>
          )}
        </CardContent>
      </Card>

      {showSearch && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Find the patient's insurance</h2>
              <p className="text-sm text-muted-foreground">Search by any one of these.</p>
            </div>
            <div role="radiogroup" aria-label="Search by" className="flex flex-wrap gap-2">
              {ID_TYPES.map(t => (
                <button key={t.value} type="button" role="radio" aria-checked={idType === t.value} onClick={() => changeType(t.value)}
                  className={`h-11 px-4 rounded-lg border text-sm font-semibold ${idType === t.value ? 'border-primary border-2 bg-primary/10 text-primary' : 'hover:bg-muted'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <Input value={value} onChange={e => {
                const v = e.target.value;
                setTouched(true);
                setValue(v);
                if (/[A-Za-z]/.test(v) && idType !== 'MemberId') setIdType('MemberId');
              }} onKeyDown={e => { if (e.key === 'Enter') void search(); }}
                className={`h-12 text-lg tracking-wide ${changed ? 'border-amber-400 bg-amber-50 dark:bg-amber-950' : ''}`}
                aria-label={ID_TYPES.find(t => t.value === idType)?.label} />
              <Button size="lg" className="h-12 px-6" onClick={search} disabled={searching}>
                {searching ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}Find insurance
              </Button>
            </div>
            {changed && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Chip tone="warn">Changed</Chip>
                <span>The patient's record has {recordValue}.</span>
                <button type="button" className="text-primary hover:underline inline-flex items-center gap-1" onClick={() => { setValue(recordValue); setTouched(false); }}>
                  <Undo2 className="h-3.5 w-3.5" />Use the patient's value
                </button>
              </div>
            )}
            {help && <p className="text-sm text-muted-foreground">{help}</p>}
            {problem && <p className="text-sm text-red-600" role="alert">{problem}</p>}
          </CardContent>
        </Card>
      )}

      {results && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <h2 className="text-lg font-semibold">
              {results.length === 0 ? 'No policy found for that number.' : `${results.length} ${results.length === 1 ? 'policy' : 'policies'} found. Choose the one for this treatment.`}
            </h2>
            <div className="space-y-3">
              {results.map((p, i) => (
                <div key={i} className="flex flex-wrap items-center gap-4 rounded-xl border p-4">
                  <div className="flex-1 min-w-[16rem]">
                    <div className="text-lg font-semibold">{p.productName || p.policyCode || 'Policy'}</div>
                    <div className="text-sm text-muted-foreground mt-0.5">
                      {[p.payerName || p.payerId, p.memberId ? `Card number ${p.memberId}` : null, p.policyCode && p.policyCode !== p.productName ? `Policy ${p.policyCode}` : null].filter(Boolean).join(' · ')}
                    </div>
                    {p.abhaNumber && <div className="text-sm text-muted-foreground">ABHA {p.abhaNumber}</div>}
                  </div>
                  <Button size="lg" onClick={() => use(p, i)} disabled={opening !== null}>
                    {opening === i && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Use this policy
                  </Button>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {results.length === 0 ? 'The insurance may not be linked to this number yet. ' : 'Policy not in this list? '}
              <Link to={discoverLink} className="text-primary font-semibold hover:underline">Ask the insurer directly</Link>
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default NewClaimPage;
