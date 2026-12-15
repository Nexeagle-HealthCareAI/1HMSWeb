import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Fingerprint, Loader2, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Chip, type Tone } from './claimsUi';
import { claimsApi, type BioStep } from '../services/claimsApi';

type Act = (run: () => Promise<{ message: string }>, failTitle: string) => Promise<boolean>;
type Method = 'FINGERPRINT' | 'IRIS' | 'FACE_AUTH';

const METHODS: [Method, string][] = [['FINGERPRINT', 'Fingerprint'], ['IRIS', 'Iris'], ['FACE_AUTH', 'Face']];
const STATUS_TONE: Record<string, Tone> = { verified: 'ok', failed: 'bad', initiated: 'info', captured: 'info' };
const STATUS_WORD: Record<string, string> = { verified: 'Verified', failed: 'Failed', initiated: 'Initiated', captured: 'Captured' };
const time = (s?: string | null) => (s ? new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const clock = (s?: string | null) => (s ? new Date(s).toLocaleTimeString('en-IN', { timeStyle: 'short' }) : '-');

const toB64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

/** The WADH the device must sign over: Base64(SHA-256(ver + ra + rc + lr + de + pfr)), with lr Y (A18, else K-547). */
const wadh = async (method: Method) => {
  const ra = method === 'IRIS' ? 'I' : 'F';
  return toB64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`2.5${ra}YYNN`)));
};

/** Asks the RD service on this machine for a capture, port by port, and returns the PidData XML. */
const captureFromDevice = async (method: Method): Promise<string> => {
  const iris = method === 'IRIS';
  const opts = `<PidOptions ver="1.0"><Opts fCount="${iris ? 0 : 1}" fType="2" iCount="${iris ? 1 : 0}" iType="0" pCount="0" format="0" pidVer="2.0" timeout="15000" env="P" wadh="${await wadh(method)}" posh="UNKNOWN"/></PidOptions>`;
  for (let port = 11100; port <= 11120; port++) {
    let text: string;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/rd/capture`, { method: 'CAPTURE', headers: { 'Content-Type': 'text/xml' }, body: opts });
      text = await res.text();
    } catch {
      continue;
    }
    if (!text.includes('PidData')) continue;
    const err = /errCode="(\d+)"/.exec(text)?.[1];
    if (err && err !== '0') throw new Error(/errInfo="([^"]*)"/.exec(text)?.[1] || `The device answered error ${err}.`);
    return text;
  }
  throw new Error('No RD service answered on this machine (ports 11100 to 11120); paste the PID block from the device instead.');
};

/** Seals the Aadhaar number in this page under the ABHA service's public key, so it never leaves the browser in clear. */
const sealAadhaar = async (hospitalId: string, aadhaar: string) => {
  const { publicKey } = await claimsApi.abhaCertificate(hospitalId);
  const der = Uint8Array.from(atob(publicKey), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('spki', der, { name: 'RSA-OAEP', hash: 'SHA-1' }, false, ['encrypt']);
  return toB64(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, key, new TextEncoder().encode(aadhaar)));
};

/**
 * S18: proves the beneficiary is at the hospital by authenticating them against their ABHA. The token that results rides on
 * the sends to the insurer at this card's stage; the card never shows the token itself.
 */
export const BeneficiaryCard: React.FC<{ hospitalId: string; caseId: string; stage: 'Preauth' | 'Discharge'; busy: boolean; act: Act; version: number }> =
  ({ hospitalId, caseId, stage, busy, act, version }) => {
  const q = useQuery({
    queryKey: ['claim-bio', hospitalId, caseId, stage, version],
    queryFn: () => claimsApi.biometric(hospitalId, caseId, stage),
    enabled: !!hospitalId && !!caseId,
    placeholderData: prev => prev,
  });
  const [method, setMethod] = useState<Method>('FINGERPRINT');
  const [step, setStep] = useState<BioStep | null>(null);
  const [pid, setPid] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [mobile, setMobile] = useState('');
  const [reading, setReading] = useState(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [captured, setCaptured] = useState(false);

  const attemptId = step?.attempt.id;
  const face = step?.attempt.method === 'face';
  // Face: poll the capture every 4 seconds until the patient has finished on their phone.
  useEffect(() => {
    if (!attemptId || !face || captured) return undefined;
    const t = window.setInterval(() => {
      void claimsApi.bioCapture(hospitalId, caseId, attemptId).then(s => { if (s.captureStatus === 'COMPLETE') setCaptured(true); }).catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(t);
  }, [attemptId, face, captured, hospitalId, caseId]);

  const v = q.data;
  if (q.isError) return <Card><CardContent className="p-5 text-red-600 text-sm">Beneficiary verification could not be read.</CardContent></Card>;
  if (!v) return null;

  // Shown where the insurer needs proof of presence; elsewhere only once the desk has used it on this case.
  if (!v.required && v.attempts.length === 0 && !step) return null;
  const current = stage === 'Preauth' ? v.preauth : v.discharge;
  const everVerified = v.attempts.some(a => a.stage === stage && a.status === 'verified');
  const close = () => { setStep(null); setPid(''); setAadhaar(''); setMobile(''); setCaptured(false); setDeviceError(null); };

  const start = () => void act(async () => {
    const s = await claimsApi.bioInit(hospitalId, caseId, stage, method);
    setStep(s);
    setCaptured(false);
    return { message: s.message };
  }, 'Not started');

  const readDevice = async () => {
    setReading(true);
    setDeviceError(null);
    try { setPid(await captureFromDevice(method)); } catch (e) { setDeviceError(e instanceof Error ? e.message : 'The device could not be read.'); } finally { setReading(false); }
  };

  const verify = () => void act(async () => {
    if (!attemptId) throw new Error('Start an authentication first.');
    let res: BioStep;
    if (face) {
      const digits = aadhaar.replace(/\D/g, '');
      if (digits.length !== 12) throw new Error('An Aadhaar number has 12 digits.');
      const sealed = await sealAadhaar(hospitalId, digits);
      res = await claimsApi.bioVerify(hospitalId, caseId, attemptId, { aadhaarEncrypted: sealed, mobile });
    } else {
      res = await claimsApi.bioVerify(hospitalId, caseId, attemptId, { pid });
    }
    close();
    return { message: res.message };
  }, 'Not verified');

  let chip: [string, Tone];
  if (current) chip = ['Verified, token live', 'ok'];
  else if (everVerified) chip = ['Verified, token lapsed', 'warn'];
  else if (v.required) chip = ['Not verified: the consent form stands in on the send', 'warn'];
  else chip = ['Not verified: the sends carry no token', 'warn'];
  const word = METHODS.find(([m]) => m === method)![1];
  const panelOpen = !!step && step.attempt.stage === stage;

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">{stage === 'Preauth' ? 'Beneficiary verification' : 'Discharge verification'}</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={v.required ? 'info' : 'neutral'}>{v.required ? 'Required by this insurer' : 'Optional for this insurer'}</Chip>
          <Chip tone={chip[1]}>{chip[0]}</Chip>
          {current && (
            <span className="text-muted-foreground">
              by {current.method} at {clock(current.verifiedAt)}{current.tokenValid ? `, token until ${clock(current.tokenExpiresAt)}` : ''}
            </span>
          )}
          {current?.refreshable && (
            <Button size="sm" variant="outline" disabled={busy} className="ml-auto"
              onClick={() => void act(async () => ({ message: (await claimsApi.bioRefresh(hospitalId, caseId, current.id)).message }), 'Not refreshed')}>
              <RefreshCw className="h-4 w-4 mr-2" />Refresh token
            </Button>
          )}
        </div>
        {v.refusal && <p className="text-red-600">{v.refusal}</p>}

        {!panelOpen && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Method">
              {METHODS.map(([m, label]) => (
                <Button key={m} size="sm" variant={method === m ? 'default' : 'ghost'} aria-pressed={method === m} onClick={() => setMethod(m)}>{label}</Button>
              ))}
            </div>
            <Button size="sm" disabled={busy || !!v.refusal} onClick={start}>{everVerified ? 'Authenticate again' : 'Authenticate the beneficiary'}</Button>
          </div>
        )}

        {panelOpen && !face && (
          <div className="rounded-lg border p-3 space-y-3">
            <p className="font-medium">{word}: {method === 'IRIS' ? 'hold the eye to the device' : 'place the finger on the device'}</p>
            <Button size="sm" variant="outline" disabled={reading} onClick={() => void readDevice()}>
              {reading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Fingerprint className="h-4 w-4 mr-2" />}Capture from the device
            </Button>
            {deviceError && <p className="text-red-600">{deviceError}</p>}
            <div><Label htmlFor="bio-pid">PID block from the device (pasted, when the device is not on this machine)</Label>
              <Textarea id="bio-pid" rows={4} className="mt-1 font-mono text-xs" value={pid} onChange={e => setPid(e.target.value)} /></div>
            <div className="flex gap-2">
              <Button size="sm" disabled={busy || !pid.trim()} onClick={verify}><Check className="h-4 w-4 mr-2" />Verify</Button>
              <Button size="sm" variant="ghost" onClick={close}>Cancel</Button>
            </div>
          </div>
        )}

        {panelOpen && face && (
          <div className="rounded-lg border p-3 flex flex-wrap gap-4">
            {step?.qrUrl && <div className="bg-white p-2 rounded"><QRCodeSVG value={step.qrUrl} size={144} /></div>}
            <div className="space-y-3 flex-1 min-w-[16rem]">
              <p className="font-medium">Scan the code with the ABHA app</p>
              {!captured && <p className="text-muted-foreground flex items-center"><Loader2 className="h-4 w-4 mr-2 animate-spin" />Awaiting the capture...</p>}
              {captured && (
                <>
                  <div><Label htmlFor="bio-aadhaar">Aadhaar number</Label>
                    <Input id="bio-aadhaar" inputMode="numeric" autoComplete="off" className="mt-1" value={aadhaar} onChange={e => setAadhaar(e.target.value)} />
                    <p className="text-xs text-muted-foreground mt-1">Sealed in this page under the ABHA service's key, never sent or stored in clear.</p></div>
                  <div><Label htmlFor="bio-mobile">Aadhaar-linked mobile</Label>
                    <Input id="bio-mobile" inputMode="tel" autoComplete="off" className="mt-1" value={mobile} onChange={e => setMobile(e.target.value)} /></div>
                </>
              )}
              <div className="flex gap-2">
                <Button size="sm" disabled={busy || !captured || !aadhaar.trim()} onClick={verify}><Check className="h-4 w-4 mr-2" />Verify</Button>
                <Button size="sm" variant="ghost" onClick={close}>Cancel</Button>
              </div>
            </div>
          </div>
        )}

        {v.attempts.length > 0 && (
          <Accordion type="single" collapsible>
            <AccordionItem value="all" className="border-0">
              <AccordionTrigger className="py-1 text-sm">Every attempt ({v.attempts.length})</AccordionTrigger>
              <AccordionContent>
                <table className="w-full">
                  <thead><tr className="text-left text-xs uppercase text-muted-foreground border-b"><th className="py-2 pr-3">Stage</th><th className="py-2 pr-3">Method</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Time</th><th className="py-2">Reason</th></tr></thead>
                  <tbody>{v.attempts.map(a => (
                    <tr key={a.id} className="border-b">
                      <td className="py-2 pr-3">{a.stage === 'Preauth' ? 'Pre-authorisation' : 'Discharge'}</td>
                      <td className="py-2 pr-3">{a.method}</td>
                      <td className="py-2 pr-3"><Chip tone={STATUS_TONE[a.status] ?? 'neutral'}>{STATUS_WORD[a.status] ?? a.status}</Chip></td>
                      <td className="py-2 pr-3">{time(a.verifiedAt ?? a.createdAt)}</td>
                      <td className="py-2">{a.message || '-'}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </CardContent>
    </Card>
  );
};

export default BeneficiaryCard;
