import React, { useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { ChevronDown, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import { PRACTICE_HAS_BREAKDOWN, useMyPractice } from './myPracticeData';
import { MOCK_AGES, MOCK_GENDERS, MOCK_REGIONS } from './myPracticeMock';
import {
  buildBuckets, countFor, DEFAULT_PERIOD, granularityFor, NO_SELECTION, PERIODS, pctChange, periodRange, previousRange,
  ptsChange, rangeDays, rate, totalsFor, trendSeries, type PeriodKey, type Selection,
} from './myPracticeModel';

interface Props {
  hospitalId: string;
  doctorId: string;
}

const REGION_NAMES = MOCK_REGIONS.map((r) => r[0] as string);
const GENDER_NAMES = MOCK_GENDERS.map((r) => r[0] as string);
const AGE_NAMES = MOCK_AGES.map((r) => r[0] as string);
const fy = (d: Date) => format(d, 'd MMM yyyy');
const TOP_REGIONS = 6;

export const MyPractice: React.FC<Props> = ({ hospitalId, doctorId }) => {
  const { t } = useTranslation();
  const [pre, setPre] = useState<PeriodKey>(DEFAULT_PERIOD);
  const [compare, setCompare] = useState(true);
  const [sel, setSel] = useState<Selection>(NO_SELECTION);
  const [allRegions, setAllRegions] = useState(false);
  const { provider, isLoading, isError, refetch } = useMyPractice({ pre, hospitalId, doctorId });

  const cmp = compare && PRACTICE_HAS_BREAKDOWN;
  const today = useMemo(() => new Date(), []);
  const [from, to] = periodRange(pre, today);
  const [pFrom, pTo] = previousRange(pre, today);
  const gran = granularityFor(from, to);
  const buckets = useMemo(() => buildBuckets(from, to, gran), [pre, gran]); // eslint-disable-line react-hooks/exhaustive-deps
  const pBuckets = useMemo(() => buildBuckets(pFrom, pTo, gran), [pre, gran]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => rangeDays(from, to), [pre]); // eslint-disable-line react-hooks/exhaustive-deps
  const pDays = useMemo(() => rangeDays(pFrom, pTo), [pre]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur = totalsFor(days, provider, sel);
  const prv = totalsFor(pDays, provider, sel);
  const trend = trendSeries(buckets, provider, sel);
  const ptrend = trendSeries(pBuckets, provider, sel);
  const chart = buckets.map((b, i) => ({ label: b.label, now: trend[i], before: ptrend[i] ?? null }));

  const toggle = (k: keyof Selection, i: number) => setSel((s) => ({ ...s, [k]: s[k] === i ? -1 : i }));
  const active = sel.region >= 0 || sel.gender >= 0 || sel.age >= 0;
  const desc = [sel.region >= 0 && REGION_NAMES[sel.region], sel.gender >= 0 && GENDER_NAMES[sel.gender], sel.age >= 0 && `age ${AGE_NAMES[sel.age]}`]
    .filter(Boolean).join(', ') || t('docBoard.myPractice.allPatients', 'All patients');

  const regionRows = useMemo(
    () => REGION_NAMES.map((n, i) => ({ i, n, v: countFor(days, provider, { ...sel, region: i }) })).sort((a, b) => b.v - a.v),
    [days, provider, sel.gender, sel.age], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const maxRegion = Math.max(1, ...regionRows.map((r) => r.v));
  let topRegions = regionRows.slice(0, TOP_REGIONS);
  let restRegions = regionRows.slice(TOP_REGIONS);
  if (sel.region >= 0 && !topRegions.some((r) => r.i === sel.region)) {
    topRegions = [...topRegions, ...restRegions.filter((r) => r.i === sel.region)];
    restRegions = restRegions.filter((r) => r.i !== sel.region);
  }
  const genderVals = GENDER_NAMES.map((_, g) => countFor(days, provider, { ...sel, gender: g }));
  const genderTotal = Math.max(1, genderVals.reduce((a, b) => a + b, 0));
  const ageRows = AGE_NAMES.map((n, a) => ({
    i: a, n,
    m: countFor(days, provider, { ...sel, gender: 0, age: a }),
    f: countFor(days, provider, { ...sel, gender: 1, age: a }),
  }));
  const maxAge = Math.max(1, ...ageRows.map((r) => Math.max(r.m, r.f)));

  const Delta = ({ now, before, points }: { now: number; before: number; points?: boolean }) => {
    if (!cmp) return <div className="min-h-4" />;
    const v = points ? ptsChange(now, before) : pctChange(now, before);
    const good = points ? v <= 0 : v >= 0;
    return (
      <div className={cn('min-h-4 text-xs font-bold', good ? 'text-healthcare-success' : 'text-destructive')}>
        {v > 0 ? '+' : ''}{v}{points ? ' pts' : '%'}
      </div>
    );
  };
  const StatCard = ({ label, value, sub, delta }: { label: string; value: React.ReactNode; sub?: string; delta: React.ReactNode }) => (
    <Card className="min-w-[150px] flex-1 px-3.5 py-2.5">
      <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-2xl font-extrabold leading-tight">
        {value} {sub && <span className="text-xs font-medium text-muted-foreground">{sub}</span>}
      </div>
      {delta}
    </Card>
  );
  const pct = (n: number) => (cur.treated ? `${Math.round((n * 100) / cur.treated)}%` : '');
  const patients = t('docBoard.myPractice.patientsWord', 'patients');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <h1 className="text-xl font-bold">{t('docBoard.myPractice.title', 'My practice')}</h1>
        <span className="text-sm font-semibold text-muted-foreground">{desc}, {fy(from)} to {fy(to)}</span>
      </div>
      {USE_DOCBOARD_MOCK ? (
        <p className="text-xs text-muted-foreground">{t('docBoard.myPractice.mockNote', 'Sample numbers (USE_DOCBOARD_MOCK is on). Nothing here comes from the server.')}</p>
      ) : (
        <p className="text-xs text-muted-foreground">{t('docBoard.myPractice.needsServer', 'Region, gender, age and comparison need new server data and are not shown yet. Numbers below come from your visit records.')}</p>
      )}

      <div className="sticky top-0 z-10 space-y-2 bg-background py-2">
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label={t('docBoard.myPractice.period', 'Period')} className="inline-flex overflow-hidden rounded-md border">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={pre === p.key}
                onClick={() => setPre(p.key)}
                className={cn('px-3 py-1.5 text-sm font-semibold', pre === p.key ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-muted')}
              >
                {t(`docBoard.myPractice.period_${p.key}`, p.fallback)}
              </button>
            ))}
          </div>
          {PRACTICE_HAS_BREAKDOWN && <RegionCombo value={sel.region} onChange={(i) => setSel((s) => ({ ...s, region: i }))} />}
          <span className="flex-1" />
          {PRACTICE_HAS_BREAKDOWN && (
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="h-4 w-4" />
              {t('docBoard.myPractice.compare', 'Compare with previous period')}
            </label>
          )}
        </div>
        {PRACTICE_HAS_BREAKDOWN && (
          <div className="flex min-h-[30px] flex-wrap items-center gap-2">
            {active ? (
              <>
                {sel.region >= 0 && <FilterChip label={`Region: ${REGION_NAMES[sel.region]}`} onClick={() => toggle('region', sel.region)} />}
                {sel.gender >= 0 && <FilterChip label={GENDER_NAMES[sel.gender]} onClick={() => toggle('gender', sel.gender)} />}
                {sel.age >= 0 && <FilterChip label={`Age: ${AGE_NAMES[sel.age]}`} onClick={() => toggle('age', sel.age)} />}
                <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setSel(NO_SELECTION)}>
                  {t('docBoard.myPractice.clearAll', 'Clear all')}
                </Button>
              </>
            ) : (
              <span className="text-xs text-muted-foreground">{t('docBoard.myPractice.clickHint', 'Click any bar below to filter this page.')}</span>
            )}
            {cmp && <span className="ml-auto text-xs text-muted-foreground">{t('docBoard.myPractice.comparedWith', 'Compared with')} {fy(pFrom)} to {fy(pTo)}</span>}
          </div>
        )}
      </div>

      {isError ? (
        <Card className="p-4 text-sm">
          {t('docBoard.myPractice.error', 'Could not load your practice numbers.')}{' '}
          <Button size="sm" variant="outline" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
        </Card>
      ) : isLoading ? (
        <Card className="p-4 text-sm text-muted-foreground">{t('common.loading', 'Loading...')}</Card>
      ) : (
        <>
          <div className="flex flex-wrap items-stretch gap-3">
            <StatCard label={t('docBoard.myPractice.treated', 'Patients treated')} value={cur.treated} delta={<Delta now={cur.treated} before={prv.treated} />} />
            <StatCard label={t('docBoard.myPractice.new', 'New')} value={cur.newCount} sub={pct(cur.newCount)} delta={<Delta now={cur.newCount} before={prv.newCount} />} />
            <StatCard label={t('docBoard.myPractice.returning', 'Returning')} value={cur.returning} sub={pct(cur.returning)} delta={<Delta now={cur.returning} before={prv.returning} />} />
            <StatCard label={t('docBoard.myPractice.noShow', 'No show')} value={`${rate(cur.noShow, cur).toFixed(1)}%`} sub={`${cur.noShow} ${patients}`} delta={<Delta points now={rate(cur.noShow, cur)} before={rate(prv.noShow, prv)} />} />
            <StatCard label={t('docBoard.myPractice.cancelled', 'Cancelled')} value={`${rate(cur.cancelled, cur).toFixed(1)}%`} sub={`${cur.cancelled} ${patients}`} delta={<Delta points now={rate(cur.cancelled, cur)} before={rate(prv.cancelled, prv)} />} />
          </div>

          <Card className="p-4">
            <b>{t('docBoard.myPractice.overTime', 'Patients over time')}</b>
            <div className="text-xs text-muted-foreground">
              {t('docBoard.myPractice.treatedPer', 'Patients treated per')} {gran === 'weekly' ? t('docBoard.myPractice.week', 'week') : t('docBoard.myPractice.month', 'month')}, {desc}
            </div>
            <div className="my-2 flex gap-4 text-sm font-semibold">
              <span><i className="mr-1.5 inline-block h-0.5 w-6 bg-primary align-middle" />{cmp ? t('docBoard.myPractice.thisPeriod', 'This period') : patients} <span className="font-normal text-muted-foreground">{trend.reduce((a, b) => a + b, 0)}</span></span>
              {cmp && <span><i className="mr-1.5 inline-block h-0 w-6 border-t-2 border-dashed border-muted-foreground align-middle" />{t('docBoard.myPractice.previousPeriod', 'Previous period')} <span className="font-normal text-muted-foreground">{ptrend.reduce((a, b) => a + b, 0)}</span></span>}
            </div>
            <div className="h-[200px] w-full" role="img" aria-label={`${t('docBoard.myPractice.overTime', 'Patients over time')}: ${trend.reduce((a, b) => a + b, 0)}`}>
              <ResponsiveContainer>
                <LineChart data={chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" width={40} allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="now" name={t('docBoard.myPractice.thisPeriod', 'This period')} stroke="hsl(var(--primary))" strokeWidth={2.5} dot={buckets.length <= 14} isAnimationActive={false} />
                  {cmp && <Line type="monotone" dataKey="before" name={t('docBoard.myPractice.previousPeriod', 'Previous period')} stroke="hsl(var(--muted-foreground))" strokeWidth={2} strokeDasharray="6 3" dot={false} isAnimationActive={false} />}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {PRACTICE_HAS_BREAKDOWN && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] items-start gap-3">
              <Card className="p-3.5">
                <ChartTitle title={t('docBoard.myPractice.whereFrom', 'Where patients come from')} sub={`${regionRows.length} ${t('docBoard.myPractice.regions', 'regions')}`} />
                <div className={cn(allRegions && 'max-h-[210px] overflow-auto')}>
                  {(allRegions ? regionRows : topRegions).map((r) => (
                    <BarRow key={r.i} selected={sel.region === r.i} onClick={() => toggle('region', r.i)} cols="grid-cols-[92px_1fr_40px]">
                      <span className={cn('truncate', sel.region === r.i ? 'font-extrabold' : 'font-semibold')}>{r.n}</span>
                      <Track width={(r.v * 100) / maxRegion} dim={sel.region >= 0 && sel.region !== r.i} />
                      <span className="text-right font-bold">{r.v}</span>
                    </BarRow>
                  ))}
                </div>
                {!allRegions && restRegions.length > 0 && (
                  <>
                    <BarRow onClick={() => setAllRegions(true)} cols="grid-cols-[92px_1fr_40px]">
                      <span className="font-semibold">{t('docBoard.myPractice.other', 'Other')} ({restRegions.length})</span>
                      <Track width={(restRegions.reduce((a, r) => a + r.v, 0) * 100) / maxRegion} muted />
                      <span className="text-right font-bold">{restRegions.reduce((a, r) => a + r.v, 0)}</span>
                    </BarRow>
                    <div className="px-1 text-[11.5px] text-muted-foreground">{t('docBoard.myPractice.otherHint', 'Click Other to see all regions')}</div>
                  </>
                )}
                {allRegions && <Button size="sm" variant="outline" className="mt-1.5" onClick={() => setAllRegions(false)}>{t('docBoard.myPractice.topOnly', 'Show top 6 only')}</Button>}
              </Card>

              <Card className="p-3.5">
                <ChartTitle title={t('docBoard.myPractice.genderSplit', 'Male and female split')} sub={t('docBoard.myPractice.clickToFilter', 'click to filter')} />
                <div className="flex h-4 overflow-hidden rounded-lg bg-muted" role="img" aria-label={t('docBoard.myPractice.genderSplit', 'Male and female split')}>
                  {genderVals.map((v, g) => (
                    <i key={g} className={cn('block', GENDER_FILL[g], sel.gender >= 0 && sel.gender !== g && 'opacity-35')} style={{ width: `${(v * 100) / genderTotal}%` }} />
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {genderVals.map((v, g) => (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={sel.gender === g}
                      onClick={() => toggle('gender', g)}
                      className={cn('rounded-lg border bg-card px-2.5 py-1 text-xs font-semibold', sel.gender === g && 'border-primary')}
                    >
                      <span className={cn('mr-1.5 inline-block h-2 w-2 rounded-sm', GENDER_FILL[g])} />
                      {GENDER_NAMES[g]} {v} <span className="font-normal text-muted-foreground">{Math.round((v * 100) / genderTotal)}%</span>
                    </button>
                  ))}
                </div>
              </Card>

              <Card className="p-3.5">
                <ChartTitle title={t('docBoard.myPractice.ageGender', 'Age group and gender')} sub={t('docBoard.myPractice.otherNotDrawn', 'Other not drawn')} />
                <div className="grid grid-cols-[1fr_78px_1fr] gap-2 px-1 text-[11.5px] font-bold text-muted-foreground">
                  <span className="text-right">{GENDER_NAMES[0]}</span><span className="text-center">{t('docBoard.myPractice.age', 'Age')}</span><span>{GENDER_NAMES[1]}</span>
                </div>
                {[...ageRows].reverse().map((r) => {
                  const dim = sel.age >= 0 && sel.age !== r.i;
                  return (
                    <BarRow key={r.i} selected={sel.age === r.i} onClick={() => toggle('age', r.i)} cols="grid-cols-[1fr_78px_1fr]">
                      <span className="flex items-center justify-end gap-1">
                        <b>{r.m}</b>
                        <span className={cn('block h-3.5 rounded-l bg-primary', (dim || sel.gender === 1) && 'opacity-35')} style={{ width: `${(r.m * 100) / maxAge}%` }} />
                      </span>
                      <span className={cn('text-center', sel.age === r.i ? 'font-extrabold' : 'font-semibold')}>{r.n}</span>
                      <span className="flex items-center gap-1">
                        <span className={cn('block h-3.5 rounded-r bg-primary/50', (dim || sel.gender === 0) && 'opacity-35')} style={{ width: `${(r.f * 100) / maxAge}%` }} />
                        <b>{r.f}</b>
                      </span>
                    </BarRow>
                  );
                })}
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
};

const GENDER_FILL = ['bg-primary', 'bg-primary/50', 'bg-muted-foreground/50'];

const ChartTitle: React.FC<{ title: string; sub: string }> = ({ title, sub }) => (
  <div className="mb-1 flex items-baseline justify-between gap-2"><b>{title}</b><span className="text-xs text-muted-foreground">{sub}</span></div>
);

const FilterChip: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button type="button" aria-label={`Remove filter ${label}`} onClick={onClick} className="rounded-full border bg-muted px-2.5 py-0.5 text-xs font-semibold hover:bg-accent">
    {label} &times;
  </button>
);

const BarRow: React.FC<{ onClick: () => void; selected?: boolean; cols: string; children: React.ReactNode }> = ({ onClick, selected, cols, children }) => (
  <button type="button" aria-pressed={selected} onClick={onClick} className={cn('grid w-full items-center gap-2 rounded-lg px-1 py-0.5 text-left text-[13px] hover:bg-muted/50', cols)}>
    {children}
  </button>
);

const Track: React.FC<{ width: number; dim?: boolean; muted?: boolean }> = ({ width, dim, muted }) => (
  <span className="block h-3.5 rounded bg-muted">
    <i className={cn('block h-full rounded', muted ? 'bg-muted-foreground/60' : 'bg-primary', dim && 'opacity-35')} style={{ width: `${width}%` }} />
  </span>
);

/** Searchable Region box (D72): type to filter, arrow keys and Enter, "All regions" first. */
const RegionCombo: React.FC<{ value: number; onChange: (i: number) => void }> = ({ value, onChange }) => {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const allLabel = t('docBoard.myPractice.allRegions', 'All regions');
  const items = useMemo(() => {
    const low = q.trim().toLowerCase();
    const list: Array<{ i: number; n: string }> = [];
    if (!low || allLabel.toLowerCase().includes(low)) list.push({ i: -1, n: allLabel });
    REGION_NAMES.forEach((n, i) => { if (!low || n.toLowerCase().includes(low)) list.push({ i, n }); });
    return list;
  }, [q, allLabel]);
  const pick = (i: number) => { onChange(i); setQ(''); setOpen(false); };
  return (
    <div
      ref={ref}
      className="relative flex items-center gap-2"
      onBlur={(e) => { if (!ref.current?.contains(e.relatedTarget as Node)) setOpen(false); }}
    >
      <label htmlFor="mp-region" className="text-sm font-bold">{t('docBoard.myPractice.region', 'Region')}</label>
      <div className="relative min-w-[230px]">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          id="mp-region"
          role="combobox"
          aria-expanded={open}
          aria-controls="mp-region-list"
          autoComplete="off"
          value={q}
          placeholder={value >= 0 ? REGION_NAMES[value] : t('docBoard.myPractice.regionHint', 'All regions, type to search')}
          aria-label={t('docBoard.myPractice.regionAria', 'Region, type to search')}
          className={cn('pl-8 pr-8', value >= 0 && 'font-bold placeholder:text-foreground')}
          onFocus={() => { setOpen(true); setHi(0); }}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi((h) => Math.min(h + 1, items.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
            else if (e.key === 'Enter' && open && items[hi]) { e.preventDefault(); pick(items[hi].i); }
            else if (e.key === 'Escape') { setOpen(false); }
          }}
        />
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        {open && (
          <ul id="mp-region-list" role="listbox" className="absolute left-0 top-full z-20 mt-1 max-h-[260px] min-w-full overflow-auto rounded-md border bg-popover p-1 shadow-md">
            {items.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">{t('docBoard.myPractice.noRegion', 'No region found')}</li>}
            {items.map((it, ix) => (
              <li
                key={it.i}
                role="option"
                aria-selected={value === it.i}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setHi(ix)}
                onClick={() => pick(it.i)}
                className={cn('cursor-pointer rounded px-3 py-1.5 text-sm', ix === hi && 'bg-accent', value === it.i && 'font-bold')}
              >
                {it.n}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
