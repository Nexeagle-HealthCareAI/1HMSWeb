import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const STEPS = ['you', 'clinic', 'secure'] as const;
const LOGO = '/Images/77834bc6-d9bc-41d2-8676-026af7cf79bc.png';
const SEGMENT_CLASS = { done: 'bg-primary', current: 'bg-primary/40', upcoming: 'bg-secondary' };

interface OnboardingLayoutProps {
  children: React.ReactNode;
  currentStep: 1 | 2 | 3;
  onBack: () => void;
  /** Desktop's text for the back control; tablet and phone show an arrow. */
  backLabel: string;
  backDisabled?: boolean;
  /** Shown in the tablet's top strip. */
  liveName?: string;
  /** Step 1's line in the desktop stepper, when it differs by role. */
  youSub?: string;
}

/**
 * Frame for the three-step registration. Desktop: a left stepper is the only progress indicator. Tablet and phone: a top strip with Back,
 * "Step n of 3" and a three-part progress bar. The step is rendered once for every screen size, so its field ids are never duplicated.
 */
export const OnboardingLayout: React.FC<OnboardingLayoutProps> = ({
  children, currentStep, onBack, backLabel, backDisabled = false, liveName, youSub,
}) => {
  const { t } = useTranslation();
  const stepOf = t('onboarding.stepOf', { current: currentStep, total: STEPS.length });

  return (
    <div className="h-[100dvh] flex flex-col lg:flex-row overflow-hidden bg-slate-50 dark:bg-gray-950">
      {/* Desktop: stepper */}
      <aside className="relative hidden lg:flex w-2/3 flex-col justify-center overflow-y-auto bg-gradient-to-br from-brand-600 via-purple-600 to-brand-700 p-12 text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(circle at 25% 25%, white 2px, transparent 2px)', backgroundSize: '50px 50px' }}
        />
        <div className="relative z-10 max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <img src={LOGO} alt="NexEagle Logo" className="h-14 w-14 object-contain drop-shadow-xl" />
            <span className="text-2xl font-bold tracking-tight">NexEagle</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight mb-2">{t('onboarding.panel.title')}</h2>
          <p className="text-sm text-white/90 mb-8">{t('onboarding.panel.subtitle')}</p>
          <ol className="space-y-5" aria-label={t('onboarding.progressLabel')}>
            {STEPS.map((key, index) => {
              const number = index + 1;
              const done = number < currentStep;
              const current = number === currentStep;
              return (
                <li key={key} aria-current={current ? 'step' : undefined} className="flex items-center gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      done || current ? 'bg-white text-brand-600' : 'border-2 border-white/60 text-white'
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" aria-hidden="true" /> : number}
                  </span>
                  <span>
                    {done && <span className="sr-only">{t('onboarding.done')}: </span>}
                    <span className={`block text-base font-semibold ${current || done ? '' : 'text-white/75'}`}>{t(`onboarding.steps.${key}.label`)}</span>
                    <span className="block text-xs text-white/80">{key === 'you' && youSub ? youSub : t(`onboarding.steps.${key}.sub`)}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>

      {/* From 1024 px the form side is never narrower than 420 px, so field hints are not cut off; the side panel gives way. */}
      <div className="flex min-h-0 flex-1 flex-col lg:min-w-[420px]">
        {/* Tablet and phone: top strip */}
        <header className="lg:hidden shrink-0 border-b border-border bg-white dark:bg-slate-950">
          <div className="flex min-h-[56px] items-center gap-2 px-2 pr-4">
            <Button type="button" variant="ghost" size="icon" onClick={onBack} disabled={backDisabled} aria-label={t('onboarding.back')}>
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Button>
            <span className="flex-1 text-sm font-semibold">
              {stepOf} · {t(`onboarding.steps.${STEPS[currentStep - 1]}.label`)}
            </span>
            {liveName && <span className="hidden md:block max-w-[40%] truncate text-xs text-muted-foreground">{liveName}</span>}
          </div>
          {/* One part per step: finished solid, current lighter, upcoming grey. */}
          <div
            role="progressbar"
            aria-label={stepOf}
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={currentStep}
            className="flex h-1 gap-1"
          >
            {STEPS.map((key, index) => {
              const state = index + 1 < currentStep ? 'done' : index + 1 === currentStep ? 'current' : 'upcoming';
              return <span key={key} data-state={state} className={`flex-1 ${SEGMENT_CLASS[state]}`} />;
            })}
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Phones: the extra space under the card keeps the step's fixed main button from covering the last lines. */}
          <div className="flex min-h-full items-start justify-center p-3 max-md:pb-32 md:p-8">
            <Card className="w-full max-w-lg lg:my-auto shadow-elegant border-slate-200/60 dark:border-slate-800">
              <CardContent className="p-4 md:p-8">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onBack}
                  disabled={backDisabled}
                  className="hidden lg:inline-flex -ml-3 -mt-2 mb-2 text-muted-foreground"
                >
                  <ArrowLeft aria-hidden="true" />
                  {backLabel}
                </Button>
                {children}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
};
