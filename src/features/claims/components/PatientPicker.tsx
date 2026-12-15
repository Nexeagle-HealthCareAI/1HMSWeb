import React, { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { patientService } from '@/features/billing/services/patientService';
import { initials, type PatientSummary } from '../services/claimsApi';

interface Option { patientId: string; name: string; mobile?: string; age?: number; sex?: string }

/** The hospital's own patients by name (2 letters or more) or UHID; picking one hands back its UHID. */
export const PatientPicker: React.FC<{ onPick: (uhid: string) => void; placeholder?: string }> = ({ onPick, placeholder }) => {
  const [term, setTerm] = useState('');
  const [options, setOptions] = useState<Option[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = term.trim();
    const looksLikeId = /\d/.test(t) && /^[A-Za-z0-9/-]+$/.test(t);
    if (t.length < 2 && !looksLikeId) { setOptions([]); return; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const found = await patientService.searchPatients(t, looksLikeId ? 'patientId' : 'name');
        if (!cancelled) setOptions((found as Option[]).slice(0, 10));
      } catch {
        if (!cancelled) setOptions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [term]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input value={term} onChange={e => setTerm(e.target.value)} className="pl-9 h-11 text-base"
          placeholder={placeholder ?? 'Search by name or patient ID'} aria-label="Find the patient" />
        {loading && <Loader2 className="h-4 w-4 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
      </div>
      {term.trim().length > 0 && term.trim().length < 2 && <p className="text-sm text-muted-foreground">Type at least two letters of the name, or the patient ID.</p>}
      {options.length > 0 && (
        <ul className="rounded-lg border divide-y max-h-72 overflow-auto" role="listbox" aria-label="Patients">
          {options.map(o => (
            <li key={o.patientId}>
              <button type="button" className="w-full text-left px-3 py-2.5 hover:bg-muted flex items-center gap-3" onClick={() => onPick(o.patientId)}>
                <span className="h-9 w-9 rounded-full bg-primary/10 text-primary font-semibold text-sm flex items-center justify-center shrink-0">{initials(o.name)}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{o.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {[o.age ? `${o.age} years` : null, o.sex === 'F' ? 'Female' : o.sex === 'M' ? 'Male' : null, `ID ${o.patientId}`, o.mobile].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!loading && term.trim().length >= 2 && options.length === 0 && <p className="text-sm text-muted-foreground">No patient found.</p>}
    </div>
  );
};

/** One line about a chosen patient. */
export const PatientLine: React.FC<{ p: PatientSummary }> = ({ p }) => (
  <div className="flex items-center gap-3 min-w-0">
    <span className="h-12 w-12 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">{initials(p.name)}</span>
    <div className="min-w-0">
      <div className="font-semibold text-lg leading-tight">{p.name}</div>
      <div className="text-sm text-muted-foreground">
        {[p.age, p.gender, `Patient ID ${p.uhid}`, p.mobile ? `Mobile ${p.mobile}` : null, p.abhaNumber ? `ABHA ${p.abhaNumber}` : null].filter(Boolean).join(' · ')}
      </div>
    </div>
  </div>
);
