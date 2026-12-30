import { useCallback, useEffect, useRef, useState } from 'react';
import { voiceRxApi, type ParseVoiceRxResponse } from '../../services/voiceRxApi';

export type VoicePhase = 'idle' | 'recording' | 'paused' | 'processing' | 'done';
export type VoiceMode = 'dictation' | 'ambient';

interface Options {
  hospitalId: string;
  doctorId: string;
  patientId?: string;
  /** Called once the API returns the transcript and fields for the whole recording. */
  onResult: (res: ParseVoiceRxResponse) => void;
}

/**
 * Records the doctor's voice and sends the whole recording to the existing voice API once, after
 * Stop (batch; live section-by-section voice needs a streaming API, later). Same capture settings
 * as VoiceRxSheet.
 */
export function useVoiceRecorder({ hospitalId, doctorId, patientId, onResult }: Options) {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState('');
  const [mode, setMode] = useState<VoiceMode>('dictation');
  const [language, setLanguage] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const paramsRef = useRef({ hospitalId, doctorId, patientId, mode, language });
  paramsRef.current = { hospitalId, doctorId, patientId, mode, language };

  const stopTimer = () => { if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; } };
  const startTimer = () => { stopTimer(); timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000); };
  const stopTracks = () => { streamRef.current?.getTracks().forEach(tr => tr.stop()); streamRef.current = null; stopTimer(); };

  const parse = async (blob: Blob) => {
    const p = paramsRef.current;
    try {
      const res = await voiceRxApi.parse({
        audio: blob, fileName: `voice-rx.${blob.type.includes('ogg') ? 'ogg' : 'webm'}`,
        hospitalId: p.hospitalId, doctorId: p.doctorId, patientId: p.patientId, language: p.language || undefined, mode: p.mode,
      });
      if (res.success) {
        setTranscript(prev => (prev ? `${prev}\n\n${res.transcript || ''}` : res.transcript || '').trim());
        onResultRef.current(res);
        setPhase('done');
      } else {
        setError(res.message || 'Could not process the recording.');
        setPhase('idle');
      }
    } catch (e: unknown) {
      setError((e as { message?: string })?.message || 'Could not process the recording.');
      setPhase('idle');
    }
  };

  const start = useCallback(async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      streamRef.current = stream;
      chunksRef.current = [];
      const mime = typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 128000 }) : new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        stopTracks();
        void parse(new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' }));
      };
      rec.start();
      setSeconds(0);
      setPhase('recording');
      startTimer();
    } catch {
      setError('Microphone access was blocked. Allow microphone permission and try again.');
    }
  }, []);

  const pause = useCallback(() => {
    if (recorderRef.current?.state === 'recording') { recorderRef.current.pause(); stopTimer(); setPhase('paused'); }
  }, []);
  const resume = useCallback(() => {
    if (recorderRef.current?.state === 'paused') { recorderRef.current.resume(); startTimer(); setPhase('recording'); }
  }, []);
  /** Stops and sends the recording; the sections fill when the API answers. */
  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      stopTimer();
      setPhase('processing');
    }
  }, []);

  // Leaving the page stops the microphone.
  useEffect(() => () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') { recorderRef.current.onstop = null; recorderRef.current.stop(); }
    stopTracks();
  }, []);

  return { phase, seconds, error, transcript, mode, setMode, language, setLanguage, start, pause, resume, stop };
}

export const formatVoiceTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
