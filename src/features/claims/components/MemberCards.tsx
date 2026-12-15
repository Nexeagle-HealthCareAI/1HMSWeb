import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { initials, photoSrc, type Beneficiary } from '../services/claimsApi';

export const Avatar: React.FC<{ name?: string | null; photo?: string | null; size?: 'md' | 'lg' }> = ({ name, photo, size = 'md' }) => {
  const src = photoSrc(photo);
  const cls = size === 'lg' ? 'h-20 w-20 text-xl rounded-xl' : 'h-12 w-12 text-base rounded-full';
  return src
    ? <img src={src} alt="" className={`${cls} object-cover shrink-0`} />
    : <span className={`${cls} bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0`} aria-hidden="true">{initials(name)}</span>;
};

const title = (s?: string | null) => (s ? s[0].toUpperCase() + s.slice(1) : null);

/** One card per member on the cover; the desk picks the one being treated. */
export const MemberCards: React.FC<{ people: Beneficiary[]; selected: string | null; onSelect: (memberId: string) => void; disabled?: boolean }> = ({ people, selected, onSelect, disabled }) => (
  <div role="radiogroup" aria-label="Members on this cover" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {people.map((p, i) => {
      const on = !!p.memberId && p.memberId === selected;
      return (
        <button key={p.memberId ?? i} type="button" role="radio" aria-checked={on} disabled={disabled || !p.memberId} onClick={() => p.memberId && onSelect(p.memberId)}
          className={`text-left rounded-xl border p-4 flex gap-3 items-start transition ${on ? 'border-primary ring-2 ring-primary/40 bg-primary/5' : 'hover:border-primary/50'}`}>
          <Avatar name={p.name} photo={p.photo} />
          <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-2">
              <span className="font-semibold">{p.name || 'Unnamed member'}</span>
              {on && <CheckCircle2 className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />}
            </span>
            <span className="block font-mono text-xs text-muted-foreground">{p.memberId}</span>
            <span className="block text-sm text-muted-foreground mt-1">
              {[title(p.relationship), title(p.gender), p.dob ? `born ${p.dob}` : null].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
      );
    })}
  </div>
);
