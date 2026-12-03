export interface SpeechRecognitionAlternativeLike {
  transcript?: string;
  confidence?: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  error?: string;
  message?: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  onstart: ((event?: unknown) => void) | null;
  onspeechstart: ((event?: unknown) => void) | null;
  onspeechend: ((event?: unknown) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((event?: unknown) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
  available?: (options: { langs: string[]; processLocally?: boolean }) => Promise<string>;
}

/**
 * Resolve the browser's SpeechRecognition constructor safely across prefixed and standard APIs.
 */
export function getSpeechRecognitionConstructor(
  win: unknown = typeof window !== 'undefined' ? window : undefined,
): SpeechRecognitionConstructor | null {
  if (!win || typeof win !== 'object') return null;
  const candidate = win as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return candidate.SpeechRecognition || candidate.webkitSpeechRecognition || null;
}

/**
 * Check whether an on-device/local speech recognition pipeline is available for the requested language.
 */
export async function isOnDeviceSpeechAvailable(
  ctor: SpeechRecognitionConstructor | null,
  lang = 'ar-SA',
): Promise<boolean> {
  if (!ctor || typeof ctor.available !== 'function') return false;
  try {
    const status = await ctor.available({ langs: [lang], processLocally: true });
    return status === 'available';
  } catch {
    return false;
  }
}

/**
 * Stop and release all tracks on an active MediaStream safely.
 */
export function stopAudioMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream || typeof stream.getTracks !== 'function') return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped track errors
    }
  }
}

/**
 * Extract finalized and interim transcript segments from a SpeechRecognition event.results list.
 */
export function extractTranscriptParts(results: SpeechRecognitionResultListLike | undefined | null): {
  finalText: string;
  interimText: string;
} {
  if (!results || typeof results.length !== 'number') {
    return { finalText: '', interimText: '' };
  }

  const finalParts: string[] = [];
  const interimParts: string[] = [];

  for (let i = 0; i < results.length; i += 1) {
    const item = results[i];
    const transcript = item?.[0]?.transcript?.trim() || '';
    if (!transcript) continue;
    if (item.isFinal) {
      finalParts.push(transcript);
    } else {
      interimParts.push(transcript);
    }
  }

  return {
    finalText: finalParts.join(' ').trim(),
    interimText: interimParts.join(' ').trim(),
  };
}

/**
 * Combine existing input text with finalized and interim speech transcripts cleanly.
 */
export function mergeTranscriptWithBase(
  baseText: string,
  finalText: string,
  interimText = '',
): string {
  return [baseText.trim(), finalText.trim(), interimText.trim()]
    .filter(Boolean)
    .join(' ')
    .trim();
}

export interface NetworkErrorDecision {
  shouldRetry: boolean;
  delayMs: number;
  userMessage: string | null;
}

/**
 * Decide whether a SpeechRecognition 'network' error should trigger a short automatic retry
 * (or on-device fallback) vs surface a clear user-facing notice.
 */
export function evaluateSpeechNetworkError(params: {
  retryCount: number;
  maxRetries?: number;
  isNavigatorOnline: boolean;
  onDeviceAvailable?: boolean;
}): NetworkErrorDecision {
  const maxRetries = params.maxRetries ?? 1;

  if (!params.isNavigatorOnline) {
    if (params.onDeviceAvailable && params.retryCount < maxRetries) {
      return { shouldRetry: true, delayMs: 250, userMessage: null };
    }
    return {
      shouldRetry: false,
      delayMs: 0,
      userMessage: 'أنت غير متصل بالإنترنت حالياً، تعذر الاتصال بخدمة التعرف الصوتي.',
    };
  }

  if (params.retryCount < maxRetries) {
    return {
      shouldRetry: true,
      delayMs: 350,
      userMessage: null,
    };
  }

  return {
    shouldRetry: false,
    delayMs: 0,
    userMessage: 'تعذر الاتصال بخدمة التعرف الصوتي، تحقق من اتصالك أو جرب Chrome/Edge.',
  };
}

/**
 * Map getUserMedia rejection errors to clear, empathetic Arabic messages.
 */
export function mapMicrophonePermissionError(err: unknown): string | null {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name || '')
      : '';

  switch (name) {
    case 'AbortError':
      return null;
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'تم رفض إذن الميكروفون. يرجى السماح بالوصول من إعدادات المتصفح.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'لم يتم العثور على ميكروفون صالح في جهازك.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'الميكروفون مشغول حالياً في تطبيق آخر، أغلقه وحاول مجدداً.';
    default:
      return 'تعذر تفعيل الميكروفون، يرجى التحقق من الأذونات والمحاولة ثانية.';
  }
}

/**
 * Map non-network SpeechRecognition errors to clear Arabic messages.
 */
export function mapSpeechRecognitionError(errorCode: string | undefined): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'تم رفض إذن الميكروفون. يرجى تفعيله من إعدادات المتصفح.';
    case 'no-speech':
      return 'لم يتم رصد أي صوت، تحدث بصوت واضح وحاول مجدداً.';
    case 'audio-capture':
      return 'لم يتم العثور على ميكروفون صالح في جهازك.';
    case 'language-not-supported':
      return 'اللغة العربية غير مدعومة حالياً في محرك التعرف الصوتي لهذا المتصفح.';
    case 'network':
      return 'تعذر الاتصال بخدمة التعرف الصوتي، تحقق من اتصالك.';
    default:
      return 'حدث خطأ في التقاط الصوت، حاول مجدداً.';
  }
}
