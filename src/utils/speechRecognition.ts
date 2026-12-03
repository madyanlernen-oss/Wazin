export const AUDIO_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
] as const;

export interface MediaRecorderSupportCheck {
  supported: boolean;
  reason: string | null;
}

/**
 * Verify that the browser supports MediaRecorder and navigator.mediaDevices.getUserMedia
 * (works across Chrome, Edge, Brave, Firefox, and Safari).
 */
export function checkAudioRecordingSupport(
  win: unknown = typeof window !== 'undefined' ? window : undefined,
  nav: unknown = typeof navigator !== 'undefined' ? navigator : undefined,
): MediaRecorderSupportCheck {
  if (!win || typeof win !== 'object' || !nav || typeof nav !== 'object') {
    return { supported: false, reason: 'التسجيل الصوتي غير متاح في هذه البيئة.' };
  }

  const w = win as { MediaRecorder?: unknown; isSecureContext?: boolean };
  const n = nav as { mediaDevices?: { getUserMedia?: unknown } };

  if (w.isSecureContext === false) {
    return {
      supported: false,
      reason: 'يتطلب الميكروفون اتصالاً آمناً (HTTPS) ليعمل.',
    };
  }

  if (typeof w.MediaRecorder === 'undefined' || typeof n.mediaDevices?.getUserMedia !== 'function') {
    return {
      supported: false,
      reason: 'المتصفح الحالي لا يدعم تسجيل الصوت عبر الميكروفون.',
    };
  }

  return { supported: true, reason: null };
}

/**
 * Pick the highest-compatibility audio MIME type supported by the current browser's MediaRecorder.
 */
export function selectSupportedAudioMimeType(
  recorderCtor: { isTypeSupported?: (mime: string) => boolean } | undefined =
    typeof MediaRecorder !== 'undefined' ? MediaRecorder : undefined,
): string | undefined {
  if (!recorderCtor || typeof recorderCtor.isTypeSupported !== 'function') {
    return undefined;
  }

  for (const mime of AUDIO_MIME_CANDIDATES) {
    try {
      if (recorderCtor.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore browser-specific throws on unsupported probes
    }
  }
  return undefined;
}

/**
 * Strip codec qualifiers (e.g. ";codecs=opus") so Gemini inlineData receives a clean MIME type.
 */
export function normalizeRecordedAudioMimeType(rawMime?: string | null): string {
  const base = String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();

  if (!base) return 'audio/webm';
  if (base === 'audio/x-m4a' || base === 'audio/m4a' || base === 'video/mp4') return 'audio/mp4';
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'audio/wave' || base === 'audio/x-wav') return 'audio/wav';
  return base;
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
 * Encode an audio Blob into a raw base64 string (without data URL prefix).
 */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      if (!base64) {
        reject(new Error('تعذر قراءة بيانات التسجيل الصوتي.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => {
      reject(new Error('تعذر تحويل التسجيل الصوتي للمعالجة.'));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Merge existing input text with the newly transcribed Arabic text cleanly.
 */
export function mergeTranscriptWithBase(baseText: string, transcript: string): string {
  return [baseText.trim(), transcript.trim()]
    .filter(Boolean)
    .join(' ')
    .trim();
}

/**
 * Format elapsed recording seconds as M:SS (e.g. 0:04).
 */
export function formatRecordingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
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
 * Map HTTP / network failures during /api/gemini/transcribe to clear Arabic messages.
 */
export function mapTranscribeFailureMessage(params: {
  status?: number;
  serverError?: string;
  isNavigatorOnline: boolean;
}): string {
  if (params.serverError && params.serverError.trim()) {
    return params.serverError.trim();
  }
  if (!params.isNavigatorOnline) {
    return 'أنت غير متصل بالإنترنت حالياً؛ تعذر إرسال التسجيل الصوتي لتفريغه.';
  }
  if (params.status === 429) {
    return 'تم إرسال عدة طلبات متتالية؛ انتظر لحظة ثم أعد المحاولة.';
  }
  if (params.status === 413) {
    return 'التسجيل الصوتي طويل جداً، جرّب رسالة صوتية أقصر.';
  }
  return 'تعذر تحويل التسجيل الصوتي إلى نص حالياً، حاول مجدداً.';
}
