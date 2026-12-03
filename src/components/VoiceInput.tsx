import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, AlertCircle, Loader2 } from 'lucide-react';
import {
  evaluateSpeechNetworkError,
  extractTranscriptParts,
  getSpeechRecognitionConstructor,
  isOnDeviceSpeechAvailable,
  mapMicrophonePermissionError,
  mapSpeechRecognitionError,
  mergeTranscriptWithBase,
  SpeechRecognitionConstructor,
  SpeechRecognitionErrorEventLike,
  SpeechRecognitionEventLike,
  SpeechRecognitionInstance,
  stopAudioMediaStream,
} from '../utils/speechRecognition';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  currentValue?: string;
  className?: string;
  disabled?: boolean;
  showStatusBadge?: boolean;
  resetKey?: string | number;
}

const ERROR_BANNER_TIMEOUT_MS = 5000;
const STOP_FALLBACK_TIMEOUT_MS = 650;

export const VoiceInput: React.FC<VoiceInputProps> = ({
  onTranscript,
  currentValue = '',
  className = '',
  disabled = false,
  showStatusBadge = true,
  resetKey,
}) => {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionConstructor()));
  const [isStarting, setIsStarting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeechActive, setIsSpeechActive] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const baseTextRef = useRef<string>('');
  const sessionFinalRef = useRef<string>('');

  const isMountedRef = useRef(true);
  const isStartingRef = useRef(false);
  const isRunningRef = useRef(false);
  const isRetryingRef = useRef(false);
  const manualStopRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const networkRetryCountRef = useRef(0);
  const onDeviceAvailableRef = useRef(false);

  const errorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopFallbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const clearTimers = useCallback((options?: { keepErrorTimer?: boolean }) => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    if (stopFallbackTimeoutRef.current) {
      clearTimeout(stopFallbackTimeoutRef.current);
      stopFallbackTimeoutRef.current = null;
    }
    if (!options?.keepErrorTimer && errorTimeoutRef.current) {
      clearTimeout(errorTimeoutRef.current);
      errorTimeoutRef.current = null;
    }
  }, []);

  const stopMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      stopAudioMediaStream(mediaStreamRef.current);
      mediaStreamRef.current = null;
    }
  }, []);

  const showTimedError = useCallback((message: string) => {
    if (!isMountedRef.current) return;
    if (errorTimeoutRef.current) {
      clearTimeout(errorTimeoutRef.current);
    }
    setErrorMessage(message);
    errorTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setErrorMessage(null);
      }
      errorTimeoutRef.current = null;
    }, ERROR_BANNER_TIMEOUT_MS);
  }, []);

  const resetSessionFlags = useCallback(() => {
    isStartingRef.current = false;
    isRunningRef.current = false;
    isRetryingRef.current = false;
    if (isMountedRef.current) {
      setIsStarting(false);
      setIsListening(false);
      setIsSpeechActive(false);
      setStatusNote(null);
    }
  }, []);

  // Immediate abort cleanup (used on unmount, resetKey switch, or fallback recovery)
  const abortListening = useCallback(() => {
    manualStopRef.current = true;
    cancelRequestedRef.current = true;
    clearTimers();

    const active = recognitionRef.current;
    recognitionRef.current = null;
    if (active) {
      try {
        active.abort();
      } catch {
        // Ignore abort errors on already-ended instances
      }
    }

    stopMediaStream();
    resetSessionFlags();
  }, [clearTimers, resetSessionFlags, stopMediaStream]);

  // Graceful stop (allows pending final transcript to settle before releasing mic)
  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    cancelRequestedRef.current = true;

    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }

    isRetryingRef.current = false;
    isStartingRef.current = false;

    const active = recognitionRef.current;
    if (active && isRunningRef.current) {
      if (isMountedRef.current) {
        setIsListening(false);
        setIsSpeechActive(false);
        setIsStarting(false);
        setStatusNote(null);
      }

      try {
        active.stop();
      } catch {
        abortListening();
        return;
      }

      if (stopFallbackTimeoutRef.current) {
        clearTimeout(stopFallbackTimeoutRef.current);
      }
      stopFallbackTimeoutRef.current = setTimeout(() => {
        if (recognitionRef.current === active) {
          recognitionRef.current = null;
          try {
            active.abort();
          } catch {
            // Ignore
          }
          stopMediaStream();
          resetSessionFlags();
        }
        stopFallbackTimeoutRef.current = null;
      }, STOP_FALLBACK_TIMEOUT_MS);
      return;
    }

    abortListening();
  }, [abortListening, resetSessionFlags, stopMediaStream]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortListening();
    };
  }, [abortListening]);

  // Stop active listening cleanly when station/advisor changes or input becomes disabled
  useEffect(() => {
    if (
      isListening ||
      isStarting ||
      isStartingRef.current ||
      isRunningRef.current ||
      isRetryingRef.current ||
      recognitionRef.current
    ) {
      abortListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, disabled]);

  const startRecognitionInstance = useCallback(
    (SpeechRecognitionCtor: SpeechRecognitionConstructor, options?: { useOnDevice?: boolean }) => {
      if (!isMountedRef.current || cancelRequestedRef.current || manualStopRef.current) {
        stopMediaStream();
        resetSessionFlags();
        return;
      }

      // Guard against overlapping instances
      if (recognitionRef.current) {
        const stale = recognitionRef.current;
        recognitionRef.current = null;
        try {
          stale.abort();
        } catch {
          // Ignore
        }
      }

      try {
        const recognition = new SpeechRecognitionCtor();
        recognition.lang = 'ar-SA';
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        if (options?.useOnDevice && 'processLocally' in recognition) {
          try {
            recognition.processLocally = true;
          } catch {
            // Ignore if read-only in this browser version
          }
        }

        recognition.onstart = () => {
          if (!isMountedRef.current || recognitionRef.current !== recognition) return;
          isStartingRef.current = false;
          isRunningRef.current = true;
          isRetryingRef.current = false;
          setIsStarting(false);
          setIsListening(true);
          setStatusNote(null);
          setErrorMessage(null);
        };

        recognition.onspeechstart = () => {
          if (!isMountedRef.current || recognitionRef.current !== recognition) return;
          setIsSpeechActive(true);
          setStatusNote(null);
        };

        recognition.onspeechend = () => {
          if (!isMountedRef.current || recognitionRef.current !== recognition) return;
          setIsSpeechActive(false);
        };

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          if (!isMountedRef.current || recognitionRef.current !== recognition) return;

          const { finalText, interimText } = extractTranscriptParts(event.results);
          if (finalText) {
            sessionFinalRef.current = finalText;
          }

          if (finalText || interimText) {
            const combined = mergeTranscriptWithBase(
              baseTextRef.current,
              finalText,
              interimText,
            );
            onTranscriptRef.current(combined);
          }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
          if (!isMountedRef.current || recognitionRef.current !== recognition) return;

          const errCode = event?.error;
          recognitionRef.current = null;
          isRunningRef.current = false;
          isStartingRef.current = false;
          setIsSpeechActive(false);
          setIsStarting(false);

          if (errCode === 'aborted') {
            if (!manualStopRef.current && !cancelRequestedRef.current && !isRetryingRef.current) {
              setIsListening(false);
              setStatusNote(null);
              stopMediaStream();
            }
            return;
          }

          if (errCode === 'network') {
            if (sessionFinalRef.current) {
              baseTextRef.current = mergeTranscriptWithBase(
                baseTextRef.current,
                sessionFinalRef.current,
              );
              sessionFinalRef.current = '';
            }

            const isNavigatorOnline =
              typeof navigator === 'undefined' ? true : navigator.onLine !== false;
            const decision = evaluateSpeechNetworkError({
              retryCount: networkRetryCountRef.current,
              maxRetries: 1,
              isNavigatorOnline,
              onDeviceAvailable: onDeviceAvailableRef.current,
            });

            if (decision.shouldRetry && !manualStopRef.current && !cancelRequestedRef.current) {
              networkRetryCountRef.current += 1;
              isRetryingRef.current = true;
              setIsListening(true);
              setStatusNote('جارٍ إعادة الاتصال بالخدمة الصوتية...');

              if (retryTimeoutRef.current) {
                clearTimeout(retryTimeoutRef.current);
              }
              retryTimeoutRef.current = setTimeout(() => {
                retryTimeoutRef.current = null;
                startRecognitionInstance(SpeechRecognitionCtor, {
                  useOnDevice: onDeviceAvailableRef.current,
                });
              }, decision.delayMs);
              return;
            }

            isRetryingRef.current = false;
            setIsListening(false);
            setStatusNote(null);
            stopMediaStream();
            showTimedError(decision.userMessage || mapSpeechRecognitionError('network'));
            return;
          }

          console.warn('VoiceInput speech recognition error:', errCode);
          isRetryingRef.current = false;
          setIsListening(false);
          setStatusNote(null);
          stopMediaStream();
          showTimedError(mapSpeechRecognitionError(errCode));
        };

        recognition.onend = () => {
          if (!isMountedRef.current) return;
          if (recognitionRef.current !== recognition && recognitionRef.current !== null) {
            return;
          }

          recognitionRef.current = null;
          isRunningRef.current = false;
          isStartingRef.current = false;

          if (stopFallbackTimeoutRef.current) {
            clearTimeout(stopFallbackTimeoutRef.current);
            stopFallbackTimeoutRef.current = null;
          }

          setIsSpeechActive(false);
          setIsStarting(false);

          if (isRetryingRef.current && !manualStopRef.current && !cancelRequestedRef.current) {
            // Keep UI active & mic stream open while the single retry runs
            return;
          }

          setIsListening(false);
          setStatusNote(null);
          stopMediaStream();
        };

        recognitionRef.current = recognition;
        isRunningRef.current = true;
        recognition.start();
      } catch (err) {
        console.error('Failed to start speech recognition:', err);
        recognitionRef.current = null;
        isRetryingRef.current = false;
        stopMediaStream();
        resetSessionFlags();
        showTimedError('تعذر تشغيل الميكروفون، يرجى المحاولة ثانية.');
      }
    },
    [resetSessionFlags, showTimedError, stopMediaStream],
  );

  const toggleListening = async () => {
    if (disabled || !isSupported) return;

    if (errorTimeoutRef.current) {
      clearTimeout(errorTimeoutRef.current);
      errorTimeoutRef.current = null;
    }
    setErrorMessage(null);

    // Prevent calling recognition.start() if already starting, running, or retrying
    if (
      isListening ||
      isStarting ||
      isStartingRef.current ||
      isRunningRef.current ||
      isRetryingRef.current ||
      recognitionRef.current
    ) {
      stopListening();
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      showTimedError('المتصفح لا يدعم التعرف الصوتي (يرجى تجربة Chrome أو Edge)');
      return;
    }

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      showTimedError('يتطلب الإدخال الصوتي اتصالاً آمناً (HTTPS) ليعمل.');
      return;
    }

    manualStopRef.current = false;
    cancelRequestedRef.current = false;
    isRetryingRef.current = false;
    networkRetryCountRef.current = 0;
    baseTextRef.current = (currentValue || '').trim();
    sessionFinalRef.current = '';

    isStartingRef.current = true;
    setIsStarting(true);
    setStatusNote('جاري تفعيل الميكروفون...');

    // Explicitly request microphone access before starting the SpeechRecognition engine
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        if (!mediaStreamRef.current) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (!isMountedRef.current || cancelRequestedRef.current || manualStopRef.current) {
            stopAudioMediaStream(stream);
            resetSessionFlags();
            return;
          }
          mediaStreamRef.current = stream;
        }
      } catch (permErr) {
        const mappedMsg = mapMicrophonePermissionError(permErr);
        stopMediaStream();
        resetSessionFlags();
        if (mappedMsg) {
          showTimedError(mappedMsg);
        }
        return;
      }
    }

    const onDeviceReady = await isOnDeviceSpeechAvailable(SpeechRecognitionCtor, 'ar-SA');
    if (!isMountedRef.current || cancelRequestedRef.current || manualStopRef.current) {
      stopMediaStream();
      resetSessionFlags();
      return;
    }
    onDeviceAvailableRef.current = onDeviceReady;

    const offlineWithoutLocal =
      typeof navigator !== 'undefined' && navigator.onLine === false && !onDeviceReady;
    if (offlineWithoutLocal) {
      stopMediaStream();
      resetSessionFlags();
      showTimedError('أنت غير متصل بالإنترنت حالياً، تعذر الاتصال بخدمة التعرف الصوتي.');
      return;
    }

    startRecognitionInstance(SpeechRecognitionCtor, {
      useOnDevice: typeof navigator !== 'undefined' && navigator.onLine === false && onDeviceReady,
    });
  };

  const isButtonDisabled = disabled || !isSupported;
  const isActive = isListening || isStarting;

  const badgeText =
    errorMessage ||
    statusNote ||
    (isSpeechActive
      ? 'تم التقاط صوتك... تحدث الآن'
      : isStarting
        ? 'جاري تفعيل الميكروفون...'
        : 'جارٍ الاستماع... تحدث الآن');

  const buttonTitle = !isSupported
    ? 'المتصفح لا يدعم الإدخال الصوتي (يرجى تجربة Chrome أو Edge)'
    : isActive
      ? 'إيقاف التسجيل الصوتي'
      : 'تحدث بالصوت (تحويل الصوت إلى نص)';

  const buttonAriaLabel = !isSupported
    ? 'الإدخال الصوتي غير مدعوم في هذا المتصفح'
    : isActive
      ? 'إيقاف التسجيل الصوتي'
      : 'بدء الإدخال الصوتي باللغة العربية';

  return (
    <div className="relative inline-flex items-center flex-shrink-0">
      {/* Floating Status / Error Feedback Badge (No layout displacement) */}
      {showStatusBadge && (isActive || errorMessage) && (
        <div
          role={errorMessage ? 'alert' : 'status'}
          aria-live={errorMessage ? 'assertive' : 'polite'}
          className={`absolute bottom-full mb-2.5 start-0 z-40 flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shadow-lg backdrop-blur-md animate-fadeIn select-none pointer-events-none transition-all ${
            errorMessage
              ? 'bg-amber-50 dark:bg-amber-950/95 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/80 shadow-amber-900/10'
              : isSpeechActive
                ? 'bg-emerald-50 dark:bg-emerald-950/95 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700/80 shadow-emerald-900/10'
                : 'bg-rose-50 dark:bg-rose-950/95 text-rose-700 dark:text-rose-200 border border-rose-300 dark:border-rose-700/80 shadow-rose-900/10'
          }`}
        >
          {errorMessage ? (
            <>
              <AlertCircle
                className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </>
          ) : isStarting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600 dark:text-rose-300 flex-shrink-0" aria-hidden="true" />
              <span>{badgeText}</span>
            </>
          ) : (
            <>
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    isSpeechActive ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                    isSpeechActive ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                />
              </span>
              <span>{badgeText}</span>
            </>
          )}
        </div>
      )}

      {/* Touch-friendly, high-contrast Microphone Button */}
      <button
        type="button"
        onClick={toggleListening}
        disabled={isButtonDisabled}
        aria-disabled={isButtonDisabled}
        aria-label={buttonAriaLabel}
        title={buttonTitle}
        aria-pressed={isListening}
        className={
          className ||
          `w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl flex items-center justify-center transition-all flex-shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0c1827] ${
            isSpeechActive
              ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/40 ring-4 ring-rose-500/30 border border-rose-400 scale-[1.03]'
              : isListening
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/30 animate-pulse border border-rose-500'
                : isStarting
                  ? 'bg-amber-500/15 dark:bg-amber-950/50 border border-amber-400 dark:border-amber-600 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-100 hover:bg-slate-200/90 dark:bg-[#102033] dark:hover:bg-[#162a42] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#0B6E72] dark:hover:text-cyan-300 hover:border-[#0B6E72] dark:hover:border-cyan-500'
          } ${isButtonDisabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}`
        }
      >
        {isStarting ? (
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
        ) : isListening ? (
          <MicOff className="w-5 h-5 animate-pulse" aria-hidden="true" />
        ) : (
          <Mic className="w-5 h-5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
};
