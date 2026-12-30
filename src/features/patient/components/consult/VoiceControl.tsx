import React from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Mic } from 'lucide-react';
import { formatVoiceTime, type VoicePhase, type VoiceMode } from './useVoiceRecorder';

interface VoiceControlProps {
  phase: VoicePhase;
  seconds: number;
  error: string;
  mode: VoiceMode;
  onModeChange: (m: VoiceMode) => void;
  language: string;
  onLanguageChange: (l: string) => void;
  consented: boolean;
  onConsentedChange: (v: boolean) => void;
  online: boolean;
  pendingCount: number;
  hasTranscript: boolean;
  transcriptOpen: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onConfirmAll: () => void;
  onToggleTranscript: () => void;
  className?: string;
}

const btn = 'h-9 shrink-0 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';

/** Voice in the pinned top bar, beside Type / Voice (consult pad redesign, step 5, prototype option 1). */
export const VoiceControl: React.FC<VoiceControlProps> = p => {
  const { t } = useTranslation();
  const live = p.phase === 'recording' || p.phase === 'paused';
  const needsConsent = p.mode === 'ambient' && !p.consented;

  const status = !p.online
    ? t('consultPad.voiceOffline', 'Voice needs an internet connection')
    : p.error
      ? p.error
      : p.phase === 'recording'
        ? t('consultPad.voiceListening', 'Listening · {{time}}', { time: formatVoiceTime(p.seconds) })
        : p.phase === 'paused'
          ? t('consultPad.voicePaused', 'Paused · {{time}}', { time: formatVoiceTime(p.seconds) })
          : p.phase === 'processing'
            ? t('consultPad.voiceProcessing', 'Filling the prescription…')
            : p.phase === 'done'
              ? (p.pendingCount
                ? t('consultPad.voiceDonePending', 'Done · amber items need your check')
                : t('consultPad.voiceDoneChecked', 'Done · all checked'))
              : t('consultPad.voiceReady', 'Voice is ready');
  const hint = p.phase === 'recording'
    ? t('consultPad.voiceHint', 'Talk as usual. Hindi, English or both. Stop & fill when done.')
    : p.phase === 'idle' && p.mode === 'ambient'
      ? t('consultPad.voiceAmbientHint', 'Records the whole consultation.')
      : p.phase === 'idle'
        ? t('consultPad.voiceDictateHint', 'Dictate the prescription.')
        : '';

  return (
    <div
      className={`flex min-w-0 flex-[1_1_380px] flex-wrap items-center gap-2 rounded-xl bg-[#EEF2FF] p-1 pr-1.5 dark:bg-gray-800 ${p.className || ''}`}
      data-testid="voice-control"
    >
      {(p.phase === 'idle' || p.phase === 'done') && (
        <button
          type="button"
          onClick={p.onStart}
          disabled={!p.online || needsConsent}
          className={`${btn} inline-flex items-center gap-1.5 ${p.phase === 'done' ? 'border border-[#C7D2FE] bg-white text-[#3730A3] dark:bg-gray-900' : 'bg-[#4F46E5] text-white hover:bg-[#4338CA]'}`}
          data-testid="voice-start"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          {p.phase === 'done' ? t('consultPad.voiceAgain', 'Listen again') : t('consultPad.voiceStart', 'Start listening')}
        </button>
      )}
      {live && (
        <>
          <button
            type="button"
            onClick={p.phase === 'recording' ? p.onPause : p.onResume}
            className={`${btn} ${p.phase === 'recording' ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]' : 'border border-[#C7D2FE] bg-white text-[#3730A3] dark:bg-gray-900'}`}
            data-testid="voice-pause"
          >
            {p.phase === 'recording' ? t('consultPad.voicePause', 'Pause') : t('consultPad.voiceResume', 'Resume')}
          </button>
          <button type="button" onClick={p.onStop} className={`${btn} bg-[#4F46E5] text-white hover:bg-[#4338CA]`} data-testid="voice-stop">
            {t('consultPad.voiceStop', 'Stop & fill')}
          </button>
        </>
      )}
      {p.phase === 'processing' && <Loader2 className="ml-2 h-4 w-4 shrink-0 animate-spin text-[#4F46E5]" aria-hidden="true" />}

      <div className="min-w-[140px] flex-[1_1_160px] leading-tight" aria-live="polite">
        <div className={`text-[11px] font-bold ${p.error || !p.online ? 'text-[#B91C1C]' : 'text-[#3730A3] dark:text-indigo-300'}`} data-testid="voice-status">{status}</div>
        {hint && <div className="truncate text-[12px] text-[#475569] dark:text-gray-400">{hint}</div>}
      </div>

      {p.phase === 'idle' && (
        <>
          <div className="inline-flex rounded-lg bg-white p-0.5 text-[12px] dark:bg-gray-900" role="group" aria-label={t('consultPad.voiceWhat', 'What to record')}>
            {([['dictation', t('consultPad.voiceDictate', 'Dictate')], ['ambient', t('consultPad.voiceConsult', 'Record consult')]] as const).map(([m, label]) => (
              <button
                key={m}
                type="button"
                aria-pressed={p.mode === m}
                onClick={() => { p.onModeChange(m); p.onConsentedChange(false); }}
                className={`h-8 rounded-md px-2.5 font-semibold ${p.mode === m ? 'bg-[#4F46E5] text-white' : 'text-[#334155] hover:bg-[#EEF2FF] dark:text-gray-300'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            aria-label={t('consultPad.voiceLanguage', 'Language')}
            value={p.language}
            onChange={e => p.onLanguageChange(e.target.value)}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[13px] dark:border-gray-700 dark:bg-gray-900"
          >
            <option value="">{t('consultPad.voiceAuto', 'Auto language')}</option>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
          </select>
          {p.mode === 'ambient' && (
            <label className="flex basis-full cursor-pointer items-start gap-2 px-1 pb-1 text-[12px] text-[#334155] dark:text-gray-300">
              <input type="checkbox" checked={p.consented} onChange={e => p.onConsentedChange(e.target.checked)} className="mt-0.5 accent-[#4F46E5]" data-testid="voice-consent" />
              {t('consultPad.voiceConsent', 'The patient has agreed to this consultation being recorded for the medical record.')}
            </label>
          )}
        </>
      )}

      {p.pendingCount > 0 && !live && p.phase !== 'processing' && (
        <button type="button" onClick={p.onConfirmAll} className={`${btn} bg-[#92400E] text-white hover:bg-[#78350F]`} data-testid="voice-confirm-all">
          {t('consultPad.voiceConfirmAll', 'Confirm all ({{count}})', { count: p.pendingCount })}
        </button>
      )}
      {p.hasTranscript && (
        <button
          type="button"
          aria-expanded={p.transcriptOpen}
          onClick={p.onToggleTranscript}
          className={`${btn} border border-[#C7D2FE] bg-white text-[#3730A3] hover:bg-[#EEF2FF] dark:bg-gray-900`}
          data-testid="voice-transcript"
        >
          {t('consultPad.voiceTranscript', 'Transcript')}
        </button>
      )}
    </div>
  );
};

export default VoiceControl;
