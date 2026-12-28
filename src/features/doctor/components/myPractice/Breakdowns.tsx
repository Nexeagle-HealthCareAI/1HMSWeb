import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { countFor, type DayProvider, type Selection } from './myPracticeModel';

interface Props {
  days: Date[];
  provider: DayProvider;
  sel: Selection;
  onSel: (update: (s: Selection) => Selection) => void;
  areaNames: string[];
  genderNames: string[];
  ageNames: string[];
}

const TOP = 6;
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand-600';
// Male indigo, Female amber, Other teal (spec decision 13)
const GENDER_BG = ['bg-brand-600', 'bg-amber-600', 'bg-teal-600'];

const Panel: React.FC<{ title: string; sub?: string; children: React.ReactNode }> = ({ title, sub, children }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-[18px]">
    <h3 className="text-base font-semibold text-slate-900">{title}</h3>
    {sub && <p className="mb-2 text-xs text-slate-600">{sub}</p>}
    {children}
  </section>
);

const AreaRow: React.FC<{ n: string; v: number; max: number; on?: boolean; dim?: boolean; muted?: boolean; onClick: () => void; pressed?: boolean }> = ({ n, v, max, on, dim, muted, onClick, pressed }) => (
  <button
    type="button"
    aria-pressed={pressed}
    onClick={onClick}
    className={cn('grid w-full grid-cols-[96px_1fr_44px] items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-brand-50', FOCUS, on && 'bg-brand-50')}
  >
    <span className={cn('truncate text-slate-900', on ? 'font-bold' : 'font-medium', dim && 'opacity-50')}>{n}</span>
    <span className="block h-3 rounded-full bg-slate-100">
      <i
        className={cn('block h-full rounded-full', muted ? 'bg-slate-400' : on ? 'bg-brand-800' : 'bg-brand-500', dim && 'opacity-35')}
        style={{ width: `${(v * 100) / max}%` }}
      />
    </span>
    <span className={cn('text-right font-bold text-slate-900', dim && 'opacity-50')}>{v}</span>
  </button>
);

/**
 * Where patients come from, Male and female split, Age group and gender.
 * Each chart ignores its own filter so its choices stay visible (spec 3.6):
 * area uses Sex and Age, the split uses Area and Age, the pyramid uses Area only and fades what is not selected.
 */
export const Breakdowns: React.FC<Props> = ({ days, provider, sel, onSel, areaNames, genderNames, ageNames }) => {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const setKey = (k: keyof Selection, i: number) => onSel((s) => ({ ...s, [k]: s[k] === i ? -1 : i }));

  const areaRows = useMemo(
    () => areaNames.map((n, i) => ({ i, n, v: countFor(days, provider, { ...sel, region: i }) })).sort((a, b) => b.v - a.v),
    [areaNames, days, provider, sel.gender, sel.age], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const maxArea = Math.max(1, ...areaRows.map((r) => r.v));
  let top = areaRows.slice(0, TOP);
  let rest = areaRows.slice(TOP);
  if (sel.region >= 0 && !top.some((r) => r.i === sel.region)) {
    top = [...top, ...rest.filter((r) => r.i === sel.region)];
    rest = rest.filter((r) => r.i !== sel.region);
  }
  const restSum = rest.reduce((a, r) => a + r.v, 0);

  const genderVals = genderNames.map((_, g) => countFor(days, provider, { ...sel, gender: g }));
  const genderTotal = Math.max(1, genderVals.reduce((a, b) => a + b, 0));

  // pyramid: area only
  const ageRows = ageNames.map((n, a) => ({
    i: a, n,
    m: countFor(days, provider, { region: sel.region, gender: 0, age: a }),
    f: countFor(days, provider, { region: sel.region, gender: 1, age: a }),
  }));
  const maxAge = Math.max(1, ...ageRows.map((r) => Math.max(r.m, r.f)));
  const dimBar = (age: number, g: number) => (sel.age >= 0 && sel.age !== age) || (sel.gender >= 0 && sel.gender !== g);
  const clickBar = (age: number, g: number) =>
    onSel((s) => (s.age === age && s.gender === g ? { ...s, age: -1, gender: -1 } : { ...s, age, gender: g }));

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] items-start gap-4">
      <Panel title={t('docBoard.myPractice.whereFrom', 'Where patients come from')} sub={t('docBoard.myPractice.selectBar', 'Select a bar to filter the page')}>
        <div className={cn(showAll && 'max-h-[300px] overflow-auto')}>
          {(showAll ? areaRows : top).map((r) => (
            <AreaRow key={r.i} n={r.n} v={r.v} max={maxArea} on={sel.region === r.i} dim={sel.region >= 0 && sel.region !== r.i} pressed={sel.region === r.i} onClick={() => setKey('region', r.i)} />
          ))}
        </div>
        {!showAll && rest.length > 0 && (
          <AreaRow n={`${t('docBoard.myPractice.other', 'Other')} (${rest.length})`} v={restSum} max={maxArea} dim={sel.region >= 0} muted onClick={() => setShowAll(true)} />
        )}
        {showAll && (
          <button type="button" onClick={() => setShowAll(false)} className={cn('mt-1 rounded-lg px-2 py-1 text-sm font-semibold text-brand-800 hover:underline', FOCUS)}>
            {t('docBoard.myPractice.topOnly', 'Show top 6 only')}
          </button>
        )}
      </Panel>

      <div className="flex flex-col gap-4">
        <Panel title={t('docBoard.myPractice.genderSplit', 'Male and female split')}>
          <div className="flex h-3.5 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={t('docBoard.myPractice.genderSplit', 'Male and female split')}>
            {genderVals.map((v, g) => v > 0 && (
              <i key={g} className={cn('block', GENDER_BG[g], sel.gender >= 0 && sel.gender !== g && 'opacity-35')} style={{ width: `${(v * 100) / genderTotal}%` }} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-0.5 rounded-xl bg-brand-50 p-1">
            {genderVals.map((v, g) => {
              const on = sel.gender === g;
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setKey('gender', g)}
                  className={cn('flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold', FOCUS, on ? 'bg-brand-600 text-white' : 'text-slate-700 hover:ring-1 hover:ring-inset hover:ring-brand-300')}
                >
                  <i className={cn('inline-block h-3 w-3 rounded-full ring-2 ring-white', GENDER_BG[g])} />
                  {genderNames[g]}
                  <b>{v}</b>
                  <span className="font-normal">{Math.round((v * 100) / genderTotal)}%</span>
                </button>
              );
            })}
          </div>
        </Panel>

        <Panel title={t('docBoard.myPractice.ageGender', 'Age group and gender')} sub={sel.gender === 2 ? t('docBoard.myPractice.otherNotDrawn', 'Other is not drawn here') : undefined}>
          <div className="grid grid-cols-[1fr_96px_1fr] gap-2 px-1 pb-1 text-xs font-semibold text-slate-600">
            <span className="text-right">{genderNames[0]}</span>
            <span />
            <span>{genderNames[1]}</span>
          </div>
          {ageRows.map((r) => (
            <div key={r.i} className="grid grid-cols-[1fr_96px_1fr] items-center gap-2 py-0.5">
              <button
                type="button"
                aria-pressed={sel.age === r.i && sel.gender === 0}
                aria-label={`${genderNames[0]}, ${r.n}, ${r.m}`}
                onClick={() => clickBar(r.i, 0)}
                className={cn('flex items-center gap-2 rounded', FOCUS, dimBar(r.i, 0) && 'opacity-35')}
              >
                <span className="w-9 text-right text-xs font-semibold text-slate-900">{r.m}</span>
                <span className="flex flex-1 justify-end"><i className="block h-3.5 rounded-l bg-brand-600" style={{ width: `${(r.m * 100) / maxAge}%` }} /></span>
              </button>
              <button
                type="button"
                aria-pressed={sel.age === r.i}
                onClick={() => setKey('age', r.i)}
                className={cn('h-8 rounded-lg border px-1 text-xs font-semibold text-slate-900', FOCUS, sel.age === r.i ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white hover:bg-brand-50')}
              >
                {r.n}
              </button>
              <button
                type="button"
                aria-pressed={sel.age === r.i && sel.gender === 1}
                aria-label={`${genderNames[1]}, ${r.n}, ${r.f}`}
                onClick={() => clickBar(r.i, 1)}
                className={cn('flex items-center gap-2 rounded', FOCUS, dimBar(r.i, 1) && 'opacity-35')}
              >
                <span className="flex flex-1 justify-start"><i className="block h-3.5 rounded-r bg-amber-600" style={{ width: `${(r.f * 100) / maxAge}%` }} /></span>
                <span className="w-9 text-xs font-semibold text-slate-900">{r.f}</span>
              </button>
            </div>
          ))}
        </Panel>
      </div>
    </div>
  );
};
