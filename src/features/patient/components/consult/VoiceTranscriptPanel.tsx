import React from 'react';
import { useTranslation } from 'react-i18next';

const SPEAKER_COLORS = ['bg-violet-100 text-violet-700', 'bg-emerald-100 text-emerald-700', 'bg-sky-100 text-sky-700', 'bg-amber-100 text-amber-700'];

/** The voice transcript, at the top of the right column (consult pad redesign, step 5). */
export const VoiceTranscriptPanel: React.FC<{ transcript: string; onClose: () => void; className?: string }> = ({ transcript, onClose, className = '' }) => {
  const { t } = useTranslation();
  const lines = transcript.split('\n').filter(l => l.trim());
  return (
    <section
      aria-labelledby="voice-transcript-title"
      className={`rounded-[14px] border border-[#C7D2FE] bg-white p-3 dark:border-gray-700 dark:bg-gray-900 ${className}`}
      data-testid="voice-transcript-panel"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h2 id="voice-transcript-title" className="text-[15px] font-semibold text-[#0F172A] dark:text-gray-100">{t('consultPad.voiceTranscript', 'Transcript')}</h2>
        <button type="button" onClick={onClose} aria-label={t('consultPad.voiceCloseTranscript', 'Close transcript')} className="h-8 w-8 rounded-lg text-lg text-[#64748B] hover:bg-muted">×</button>
      </div>
      <p className="mb-2 text-xs text-[#475569] dark:text-gray-400">{t('consultPad.voiceTranscriptHint', 'What voice heard. The sections were filled from this.')}</p>
      <div className="max-h-[50vh] space-y-1.5 overflow-y-auto text-[13px] leading-[1.5] text-[#0F172A] dark:text-gray-100">
        {lines.length === 0 && <p className="text-[#64748B]">—</p>}
        {lines.map((line, i) => {
          const m = line.match(/^Speaker (\d+):\s*(.*)$/i);
          if (!m) return <p key={i}>{line}</p>;
          const n = parseInt(m[1], 10);
          return (
            <p key={i} className="flex gap-2">
              <span className={`h-fit shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${SPEAKER_COLORS[n % SPEAKER_COLORS.length]}`}>
                {t('consultPad.voiceSpeaker', 'Speaker {{n}}', { n: n + 1 })}
              </span>
              <span>{m[2]}</span>
            </p>
          );
        })}
      </div>
    </section>
  );
};

export default VoiceTranscriptPanel;
