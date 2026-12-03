import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, Square, AlertCircle, Loader2, X } from 'lucide-react';
import {
  blobToBase64,
  checkAudioRecordingSupport,
  formatRecordingDuration,
  mapMicrophonePermissionError,
  mapTranscribeFailureMessage,
  mergeTranscriptWithBase,
  normalizeRecordedAudioMimeType,
  selectSupportedAudioMimeType,
  stopAudioMediaStream,
} from '../utils/speechRecognition';

export type VoiceInputFeedbackKind = 'recording' | 'transcribing' | 'error' | 'info';

export interface VoiceInputFeedback {
  kind: VoiceInputFeedbackKind;
  message: string;
}

interface VoiceFeedbackBannerProps {
  feedback: VoiceInputFeedback | null;
  onDismiss?: () => void;
}

/**
 * Non-overlapping in-flow feedback strip placed safely below the chat input row
 * so warning or recording notices never cover the quick-reply suggestion pills above.
 */
export const VoiceFeedbackBanner: React.FC<VoiceFeedbackBannerProps> = ({
  feedback,
  onDismiss,
}) => {
  if (!feedback) return null;

  const isError = feedback.kind === 'error';
  const isInfo = feedback.kind === 'info';
  const isTranscribing = feedback.kind === 'transcribing';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      dir="rtl"
      className={`mt-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all animate-fadeIn ${
        isError
          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300/90 dark:border-amber-700/70'
          : isInfo
            ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-300/80 dark:border-slate-700'
            : isTranscribing
              ? 'bg-teal-50 dark:bg-cyan-950/60 text-[#0F6E6E] dark:text-cyan-200 border-teal-200 dark:border-cyan-800/70'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800/70'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {isError || isInfo ? (
          <AlertCircle
            className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0"
            aria-hidden="true"
          />
        ) : isTranscribing ? (
          <Loader2
            className="w-4 h-4 animate-spin text-[#0F6E6E] dark:text-cyan-400 flex-shrink-0"
            aria-hidden="true"
          />
        ) : (
          <span className="relative flex h-2.5 w-2.5 flex-shrink-0" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600" />
          </span>
        )}
        <span className="leading-snug">{feedback.message}</span>
      </div>

      {(isError || isInfo) && onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إغلاق التنبيه"
          className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer flex-shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  currentValue?: string;
  className?: string;
  disabled?: boolean;
  showStatusBadge?: boolean;
  onFeedbackChange?: (feedback: VoiceInputFeedback | null) => void;
  resetKey?: string | number;
}

const MAX_RECORDING_SECONDS = 90;
const MIN_AUDIO_BLOB_BYTES = 300;
const FEEDBACK_AUTO_DISMISS_MS = 5500;

export const VoiceInput: React.FC<VoiceInputProps> = ({
  onTranscript,
  currentValue = '',
  className = '',
  disabled = false,
  showStatusBadge = true,
  onFeedbackChange,
  resetKey,
}) => {
  const [supportCheck] = useState(() => checkAudioRecordingSupport());
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'recording' | 'transcribing'>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [localBanner, setLocalBanner] = useState<VoiceInputFeedback | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const baseTextRef = useRef<string>('');
  const abortControllerRef = useRef<AbortController | null>(null);

  const isMountedRef = useRef(true);
  const cancelRequestedRef = useRef(false);
  const phaseRef = useRef<'idle' | 'requesting' | 'recording' | 'transcribing'>('idle');

  const durationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;
  const onFeedbackChangeRef = useRef(onFeedbackChange);
  onFeedbackChangeRef.current = onFeedbackChange;

  const setPhaseSynced = useCallback(
    (next: 'idle' | 'requesting' | 'recording' | 'transcribing') => {
      phaseRef.current = next;
      if (isMountedRef.current) {
        setPhase(next);
      }
    },
    [],
  );

  const emitFeedback = useCallback((feedback: VoiceInputFeedback | null, autoDismiss = false) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }

    if (onFeedbackChangeRef.current) {
      onFeedbackChangeRef.current(feedback);
    } else if (isMountedRef.current) {
      setLocalBanner(feedback);
    }

    if (feedback && autoDismiss) {
      feedbackTimerRef.current = setTimeout(() => {
        if (onFeedbackChangeRef.current) {
          onFeedbackChangeRef.current(null);
        } else if (isMountedRef.current) {
          setLocalBanner(null);
        }
        feedbackTimerRef.current = null;
      }, FEEDBACK_AUTO_DISMISS_MS);
    }
  }, []);

  const stopDurationTimer = useCallback(() => {
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
  }, []);

  const stopMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      stopAudioMediaStream(mediaStreamRef.current);
      mediaStreamRef.current = null;
    }
  }, []);

  // Immediate cancel/cleanup (unmount, station switch, or disabled change)
  const abortEverything = useCallback(() => {
    cancelRequestedRef.current = true;
    stopDurationTimer();

    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }

    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      abortControllerRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors
      }
    }

    chunksRef.current = [];
    stopMediaStream();
    if (isMountedRef.current) {
      setRecordingSeconds(0);
    }
    setPhaseSynced('idle');
    emitFeedback(null);
  }, [emitFeedback, setPhaseSynced, stopDurationTimer, stopMediaStream]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortEverything();
    };
  }, [abortEverything]);

  // Cancel cleanly when switching advisor/station or disabling input
  useEffect(() => {
    if (phaseRef.current !== 'idle' || mediaRecorderRef.current || mediaStreamRef.current) {
      abortEverything();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, disabled]);

  const transcribeRecordedBlob = useCallback(
    async (audioBlob: Blob, rawMimeType: string) => {
      if (!isMountedRef.current || cancelRequestedRef.current) {
        setPhaseSynced('idle');
        return;
      }

      if (audioBlob.size < MIN_AUDIO_BLOB_BYTES) {
        setPhaseSynced('idle');
        emitFeedback(
          { kind: 'info', message: 'التسجيل قصير جداً؛ اضغط الميكروفون وتحدث بوضوح ثم أوقف التسجيل.' },
          true,
        );
        return;
      }

      setPhaseSynced('transcribing');
      emitFeedback({
        kind: 'transcribing',
        message: 'جارٍ تفريغ صوتك إلى نص عربي واضح...',
      });

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const audioBase64 = await blobToBase64(audioBlob);
        if (!isMountedRef.current || cancelRequestedRef.current) return;

        const normalizedMime = normalizeRecordedAudioMimeType(rawMimeType);
        const res = await fetch('/api/gemini/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64,
            mimeType: normalizedMime,
          }),
          signal: controller.signal,
        });

        let payload: { transcript?: string; empty?: boolean; error?: string } = {};
        try {
          payload = await res.json();
        } catch {
          // Ignore non-JSON body on error status
        }

        if (!isMountedRef.current || cancelRequestedRef.current) return;

        if (!res.ok) {
          const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
          emitFeedback(
            {
              kind: 'error',
              message: mapTranscribeFailureMessage({
                status: res.status,
                serverError: payload.error,
                isNavigatorOnline: isOnline,
              }),
            },
            true,
          );
          setPhaseSynced('idle');
          return;
        }

        const transcript = (payload.transcript || '').trim();
        if (!transcript) {
          emitFeedback(
            {
              kind: 'info',
              message: 'لم يتم رصد كلام واضح في التسجيل، جرّب التحدث بصوت أقرب.',
            },
            true,
          );
          setPhaseSynced('idle');
          return;
        }

        const combined = mergeTranscriptWithBase(baseTextRef.current, transcript);
        onTranscriptRef.current(combined);
        emitFeedback(null);
        setPhaseSynced('idle');
      } catch (err: any) {
        if (err?.name === 'AbortError' || cancelRequestedRef.current || !isMountedRef.current) {
          setPhaseSynced('idle');
          return;
        }
        const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
        emitFeedback(
          {
            kind: 'error',
            message: mapTranscribeFailureMessage({ isNavigatorOnline: isOnline }),
          },
          true,
        );
        setPhaseSynced('idle');
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [emitFeedback, setPhaseSynced],
  );

  const stopRecording = useCallback(() => {
    stopDurationTimer();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
        return;
      } catch {
        // Fall through to full cleanup if stop throws
      }
    }
    stopMediaStream();
    setPhaseSynced('idle');
    emitFeedback(null);
  }, [emitFeedback, setPhaseSynced, stopDurationTimer, stopMediaStream]);

  const startRecording = useCallback(async () => {
    cancelRequestedRef.current = false;
    baseTextRef.current = (currentValue || '').trim();
    chunksRef.current = [];
    setRecordingSeconds(0);
    setPhaseSynced('requesting');
    emitFeedback({ kind: 'info', message: 'جارٍ تجهيز الميكروفون...' });

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (permErr) {
      stopMediaStream();
      setPhaseSynced('idle');
      const msg = mapMicrophonePermissionError(permErr);
      if (msg) {
        emitFeedback({ kind: 'error', message: msg }, true);
      } else {
        emitFeedback(null);
      }
      return;
    }

    if (!isMountedRef.current || cancelRequestedRef.current) {
      stopAudioMediaStream(stream);
      setPhaseSynced('idle');
      return;
    }

    mediaStreamRef.current = stream;

    try {
      const chosenMimeType = selectSupportedAudioMimeType();
      const recorder = chosenMimeType
        ? new MediaRecorder(stream, { mimeType: chosenMimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        stopDurationTimer();
        mediaRecorderRef.current = null;
        chunksRef.current = [];
        stopMediaStream();
        setPhaseSynced('idle');
        emitFeedback(
          { kind: 'error', message: 'حدث تعثّر أثناء تسجيل الصوت، حاول مرة أخرى.' },
          true,
        );
      };

      recorder.onstop = () => {
        stopDurationTimer();
        mediaRecorderRef.current = null;
        const collectedChunks = chunksRef.current;
        chunksRef.current = [];
        const resolvedMime =
          recorder.mimeType || chosenMimeType || collectedChunks[0]?.type || 'audio/webm';
        stopMediaStream();

        if (!isMountedRef.current || cancelRequestedRef.current) {
          setPhaseSynced('idle');
          return;
        }

        const audioBlob = new Blob(collectedChunks, { type: resolvedMime });
        void transcribeRecordedBlob(audioBlob, resolvedMime);
      };

      try {
        recorder.start(250);
      } catch {
        recorder.start();
      }

      setPhaseSynced('recording');
      emitFeedback({
        kind: 'recording',
        message: 'جارٍ تسجيل صوتك (0:00) — اضغط زر الإيقاف عند الانتهاء',
      });

      const startedAt = Date.now();
      durationIntervalRef.current = setInterval(() => {
        if (!isMountedRef.current || phaseRef.current !== 'recording') return;
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setRecordingSeconds(elapsed);
        emitFeedback({
          kind: 'recording',
          message: `جارٍ تسجيل صوتك (${formatRecordingDuration(elapsed)}) — اضغط زر الإيقاف عند الانتهاء`,
        });
        if (elapsed >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch (recErr) {
      console.error('MediaRecorder start error:', recErr);
      stopDurationTimer();
      mediaRecorderRef.current = null;
      stopMediaStream();
      setPhaseSynced('idle');
      emitFeedback(
        { kind: 'error', message: 'تعذر بدء التسجيل الصوتي في هذا المتصفح، حاول مجدداً.' },
        true,
      );
    }
  }, [
    currentValue,
    emitFeedback,
    setPhaseSynced,
    stopDurationTimer,
    stopMediaStream,
    stopRecording,
    transcribeRecordedBlob,
  ]);

  const handleMicClick = () => {
    if (disabled || !supportCheck.supported) return;

    if (phaseRef.current === 'recording') {
      stopRecording();
      return;
    }

    if (phaseRef.current === 'requesting' || phaseRef.current === 'transcribing') {
      abortEverything();
      return;
    }

    void startRecording();
  };

  const isButtonDisabled = disabled || !supportCheck.supported;
  const isRecording = phase === 'recording';
  const isTranscribing = phase === 'transcribing';
  const isRequesting = phase === 'requesting';

  const buttonTitle = !supportCheck.supported
    ? supportCheck.reason || 'التسجيل الصوتي غير مدعوم في هذا المتصفح'
    : isRecording
      ? `إيقاف التسجيل (${formatRecordingDuration(recordingSeconds)}) وتفريغ النص`
      : isTranscribing
        ? 'جارٍ تحويل الصوت إلى نص... اضغط للإلغاء'
        : isRequesting
          ? 'جارٍ تفعيل الميكروفون...'
          : 'تحدث بالصوت (تسجيل صوتي وتحويل فوري إلى نص)';

  const buttonAriaLabel = !supportCheck.supported
    ? 'التسجيل الصوتي غير مدعوم في هذا المتصفح'
    : isRecording
      ? 'إيقاف التسجيل الصوتي وإرسال الصوت للتفريغ'
      : isTranscribing
        ? 'إلغاء تفريغ الصوت'
        : 'بدء التسجيل الصوتي باللغة العربية';

  return (
    <div className="relative inline-flex flex-col items-start flex-shrink-0">
      {/* Touch-friendly, high-contrast Microphone / Stop Button */}
      <button
        type="button"
        onClick={handleMicClick}
        disabled={isButtonDisabled}
        aria-disabled={isButtonDisabled}
        aria-label={buttonAriaLabel}
        title={buttonTitle}
        aria-pressed={isRecording}
        className={
          className ||
          `w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl flex items-center justify-center transition-all flex-shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0c1827] ${
            isRecording
              ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/35 ring-4 ring-rose-500/25 border border-rose-400 animate-pulse'
              : isTranscribing
                ? 'bg-[#0F6E6E]/15 dark:bg-cyan-950/60 border border-[#0F6E6E]/50 dark:border-cyan-500/50 text-[#0F6E6E] dark:text-cyan-300'
                : isRequesting
                  ? 'bg-amber-500/15 dark:bg-amber-950/50 border border-amber-400 dark:border-amber-600 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-100 hover:bg-slate-200/90 dark:bg-[#102033] dark:hover:bg-[#162a42] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#0B6E72] dark:hover:text-cyan-300 hover:border-[#0B6E72] dark:hover:border-cyan-500'
          } ${isButtonDisabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}`
        }
      >
        {isTranscribing || isRequesting ? (
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
        ) : isRecording ? (
          <Square className="w-4 h-4 fill-current" aria-hidden="true" />
        ) : (
          <Mic className="w-5 h-5" aria-hidden="true" />
        )}
      </button>

      {/* Fallback standalone toast (positioned BELOW button so it never covers pills above) */}
      {showStatusBadge && !onFeedbackChange && localBanner && (
        <div className="absolute top-full mt-2 start-0 z-40 min-w-[240px] max-w-xs">
          <VoiceFeedbackBanner feedback={localBanner} onDismiss={() => setLocalBanner(null)} />
        </div>
      )}
    </div>
  );
};
