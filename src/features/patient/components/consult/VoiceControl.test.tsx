import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { VoiceControl } from './VoiceControl';

const base = {
  phase: 'idle' as const, seconds: 0, error: '', mode: 'dictation' as const, onModeChange: vi.fn(), language: '', onLanguageChange: vi.fn(),
  consented: false, onConsentedChange: vi.fn(), online: true, pendingCount: 0, hasTranscript: false, transcriptOpen: false,
  onStart: vi.fn(), onPause: vi.fn(), onResume: vi.fn(), onStop: vi.fn(), onConfirmAll: vi.fn(), onToggleTranscript: vi.fn(),
};

describe('VoiceControl', () => {
  it('starts listening when idle and online', () => {
    const onStart = vi.fn();
    render(<VoiceControl {...base} onStart={onStart} />);
    fireEvent.click(screen.getByTestId('voice-start'));
    expect(onStart).toHaveBeenCalled();
  });
  it('needs the patient consent before recording a consultation', () => {
    render(<VoiceControl {...base} mode="ambient" />);
    expect(screen.getByTestId('voice-start')).toBeDisabled();
    expect(screen.getByTestId('voice-consent')).toBeInTheDocument();
  });
  it('is off while offline', () => {
    render(<VoiceControl {...base} online={false} />);
    expect(screen.getByTestId('voice-start')).toBeDisabled();
  });
  it('shows Pause and Stop & fill while recording', () => {
    const onStop = vi.fn(); const onPause = vi.fn();
    render(<VoiceControl {...base} phase="recording" seconds={42} onStop={onStop} onPause={onPause} />);
    fireEvent.click(screen.getByTestId('voice-pause'));
    fireEvent.click(screen.getByTestId('voice-stop'));
    expect(onPause).toHaveBeenCalled();
    expect(onStop).toHaveBeenCalled();
    expect(screen.queryByTestId('voice-start')).toBeNull();
  });
  it('offers Confirm all and Transcript when done', () => {
    const onConfirmAll = vi.fn(); const onToggleTranscript = vi.fn();
    render(<VoiceControl {...base} phase="done" pendingCount={3} hasTranscript onConfirmAll={onConfirmAll} onToggleTranscript={onToggleTranscript} />);
    fireEvent.click(screen.getByTestId('voice-confirm-all'));
    fireEvent.click(screen.getByTestId('voice-transcript'));
    expect(onConfirmAll).toHaveBeenCalled();
    expect(onToggleTranscript).toHaveBeenCalled();
  });
});
