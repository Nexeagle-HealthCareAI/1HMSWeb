import React, { useMemo, useState } from 'react';
import { Crown, Loader2, Lock, Search, UserCog } from 'lucide-react';
import { toast } from 'sonner';
import { HR_SWITCHES, useHrAccess, useSetHrAccess, type HrAccessPerson, type HrSwitchKey } from '../selfServiceApi';
import { PageHead } from './HrUi';

/**
 * "Who can do what": the Admin doctor is head of HR and switches on what each HR manager may do.
 * Everyone else uses My leave and attendance only. HR managers can see this page but not change it.
 */
export const HrAccessPanel: React.FC<{ hospitalId: string }> = ({ hospitalId }) => {
  const { data, isLoading, isError, error } = useHrAccess(hospitalId);
  const setAccess = useSetHrAccess(hospitalId);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);

  const heads = data?.people.filter(p => p.isHead) ?? [];
  const managers = data?.people.filter(p => p.isManager) ?? [];
  const others = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.people ?? [])
      .filter(p => !p.isHead && !p.isManager)
      .filter(p => !q || p.name.toLowerCase().includes(q) || (p.mobile ?? '').includes(q) || p.roles.some(r => r.toLowerCase().includes(q)));
  }, [data?.people, query]);

  const save = (person: HrAccessPerson, keys: HrSwitchKey[], done?: string) =>
    setAccess.mutate({ userId: person.userId, keys }, {
      onSuccess: () => toast.success(done ?? 'Saved'),
      onError: e => toast.error(e.message),
    });

  const flip = (person: HrAccessPerson, key: HrSwitchKey) => {
    const on = person.keys.includes(key);
    const keys = on ? person.keys.filter(k => k !== key) : [...person.keys, key];
    save(person, keys);
  };

  if (isLoading) return <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;
  if (isError || !data) return <p className="text-red-600">{(error as Error | null)?.message || 'Could not load HR access.'}</p>;
  const canEdit = data.canEdit;

  return (
    <div className="space-y-6">
      <PageHead title="Who can do what" objective="Choose HR managers and switch on what each one may do." />
      <div className="text-sm text-gray-700 dark:text-gray-300">
        The Admin doctor is head of HR and chooses one or two HR managers. Everyone else, doctors included, applies for leave and sees their own attendance on <b>My leave and attendance</b>.
        An HR manager's own leave goes to the Admin doctor. {canEdit ? '' : 'Only the Admin doctor can change these switches.'}
      </div>

      <section aria-labelledby="heads-h" className="space-y-2">
        <h2 id="heads-h" className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2"><Crown className="h-5 w-5" /> Head of HR</h2>
        <div className="flex flex-wrap gap-2">
          {heads.map(h => (
            <span key={h.userId} className="px-3 py-2 rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm">
              <b>{h.name}</b> <span className="text-gray-500">· every switch · approves HR managers' leave</span>
            </span>
          ))}
        </div>
      </section>

      <section aria-labelledby="mgr-h" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="mgr-h" className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2"><UserCog className="h-5 w-5" /> HR managers</h2>
          {canEdit && (
            <button type="button" onClick={() => setAdding(a => !a)} className="h-11 px-4 rounded-md bg-[#0f5fb8] hover:bg-[#0c4f99] text-white text-sm font-semibold">
              {adding ? 'Done' : '+ Make someone an HR manager'}
            </button>
          )}
        </div>
        {managers.length === 0 && <p className="text-sm text-gray-600 dark:text-gray-400">No HR managers yet. Until you choose one, leave requests come to you.</p>}
        <div className="grid md:grid-cols-2 gap-4">
          {managers.map(p => (
            <div key={p.userId} className="rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-gray-900 dark:text-white">{p.name}</div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">{p.staffDesignation || p.roles.join(', ') || p.mobile}</div>
                </div>
                {canEdit && p.keys.length > 0 && (
                  <button type="button" disabled={setAccess.isPending} onClick={() => save(p, [], `${p.name} is no longer an HR manager`)}
                    className="h-11 px-3 rounded-md border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-900/20">
                    Remove
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {HR_SWITCHES.map(s => {
                  const fromRole = p.keysFromRoles.includes(s.key);
                  const on = fromRole || p.keys.includes(s.key);
                  return (
                    <li key={s.key} className="flex items-center gap-3 min-h-[48px]">
                      <button type="button" role="switch" aria-checked={on} aria-label={`${s.label} for ${p.name}`}
                        disabled={!canEdit || fromRole || setAccess.isPending} onClick={() => flip(p, s.key)}
                        className={`relative h-7 w-12 flex-none rounded-full transition-colors disabled:opacity-60 ${on ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-700'}`}>
                        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
                      </button>
                      <span className="flex-1">
                        <span className="text-sm font-semibold text-gray-900 dark:text-white">{s.label}</span>
                        <span className="block text-xs text-gray-500 dark:text-gray-400">
                          {fromRole ? <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" /> From their role ({p.roles.join(', ')})</span> : s.hint}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {canEdit && adding && (
        <section aria-labelledby="pick-h" className="rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-3">
          <h2 id="pick-h" className="font-semibold text-gray-900 dark:text-white">Choose who will manage HR</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">They start with "Approve leave" on. Switch on more on their card.</p>
          <label className="relative block">
            <span className="sr-only">Find a person</span>
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, mobile or role"
              className="w-full h-11 pl-9 pr-3 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800" />
          </label>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800 max-h-80 overflow-y-auto">
            {others.map(p => (
              <li key={p.userId} className="py-2 flex items-center gap-3">
                <div className="flex-1">
                  <div className="font-medium text-gray-900 dark:text-white">{p.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{[p.staffDesignation, p.roles.join(', '), p.mobile].filter(Boolean).join(' · ')}</div>
                </div>
                <button type="button" disabled={setAccess.isPending}
                  onClick={() => save(p, ['hr.manage_leaves'], `${p.name} is now an HR manager`)}
                  className="h-11 px-4 rounded-md border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800">
                  Make HR manager
                </button>
              </li>
            ))}
            {others.length === 0 && <li className="py-3 text-sm text-gray-500">No one matches.</li>}
          </ul>
        </section>
      )}

      <p className="text-sm text-gray-500 dark:text-gray-400">
        A change reaches that person within a minute. Their menu updates the next time they open the 1HR Suite or their leave page.
      </p>
    </div>
  );
};
