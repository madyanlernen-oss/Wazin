import { Router, Request, Response } from 'express';
import { ai } from '../config/ai';
import { GEMINI_API_KEY, GEMINI_MODEL } from '../config/env';

export const audioTranscribeRouter = Router();

export const MAX_AUDIO_BASE64_LENGTH = 8 * 1024 * 1024; // ~6 MB binary audio ceiling
const TRANSCRIBE_TIMEOUT_MS = 15000;

export const ARABIC_TRANSCRIPTION_PROMPT =
  'استمع إلى المقطع الصوتي المرفق وفرّغ الكلام العربي بدقة (بما في ذلك اللهجة الخليجية والسعودية والفصحى). أعد النص المفرّغ فقط كنص صريح (Plain text) بدون أي مقدمات أو شروحات أو علامات تنصيص أو تنسيق Markdown. إذا كان المقطع صامتاً أو لا يحتوي على كلام واضح، أعد نصاً فارغاً تماماً.';

const SUPPORTED_GEMINI_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
  'audio/flac',
  'audio/aiff',
]);

/**
 * Strip codec suffixes (e.g. ";codecs=opus") and normalize MIME types for Gemini inlineData.
 */
export function normalizeAudioMimeType(rawMime?: string | null): string {
  const base = String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();

  if (!base) return 'audio/webm';
  if (base === 'audio/x-m4a' || base === 'audio/m4a' || base === 'video/mp4') return 'audio/mp4';
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'audio/wave' || base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/x-aac') return 'audio/aac';
  if (SUPPORTED_GEMINI_AUDIO_MIME_TYPES.has(base)) return base;
  return base.startsWith('audio/') ? base : 'audio/webm';
}

/**
 * Clean transcribed plain text from any accidental quotes, fences, or silence placeholders.
 */
export function cleanTranscribedArabicText(raw: string): string {
  let text = String(raw || '')
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[^\n]*\n?|```/g, ''))
    .replace(/^["'«»`\s]+|["'«»`\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (
    !text ||
    /^[\[\(]?\s*(صمت|صامت|لا يوجد كلام|لا يوجد صوت|silence|inaudible|no speech)\s*[\]\)]?\.?$/i.test(
      text,
    )
  ) {
    return '';
  }

  return text;
}

audioTranscribeRouter.post('/transcribe', async (req: Request, res: Response) => {
  try {
    const rawAudio = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
    const cleanBase64 = rawAudio.replace(/^data:[^;]+;base64,/, '').trim();

    if (!cleanBase64 || cleanBase64.length < 32) {
      return res.status(400).json({
        error: 'لم يتم التقاط مقطع صوتي صالح، يرجى التحدث بوضوح والمحاولة مجدداً.',
      });
    }

    if (cleanBase64.length > MAX_AUDIO_BASE64_LENGTH) {
      return res.status(413).json({
        error: 'المقطع الصوتي أطول من الحد المسموح، يرجى تسجيل رسالة أقصر.',
      });
    }

    if (!GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'خدمة تفريغ الصوت غير مهيأة حالياً (مفتاح Gemini غير متوفر على الخادم).',
      });
    }

    const mimeType = normalizeAudioMimeType(req.body?.mimeType);
    const candidateModels = Array.from(
      new Set(
        [
          GEMINI_MODEL,
          'gemini-3.5-flash-lite',
          'gemini-3.5-flash',
          'gemini-3.1-flash-lite',
          'gemini-2.5-flash',
        ].filter(Boolean) as string[],
      ),
    );

    let lastError: unknown = null;

    for (const modelName of candidateModels) {
      try {
        const apiCall = ai.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: cleanBase64,
                  },
                },
                {
                  text: ARABIC_TRANSCRIPTION_PROMPT,
                },
              ],
            },
          ],
          config: {
            temperature: 0.1,
          },
        });

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('تجاوزت خدمة تفريغ الصوت المهلة الزمنية المحددة')),
            TRANSCRIBE_TIMEOUT_MS,
          ),
        );

        const response = await Promise.race([apiCall, timeoutPromise]);
        const transcript = cleanTranscribedArabicText(response.text || '');

        return res.json({
          transcript,
          empty: transcript.length === 0,
          model: modelName,
        });
      } catch (modelErr: any) {
        lastError = modelErr;
        console.warn(`[Audio Transcribe] Model ${modelName} failed:`, modelErr?.message || modelErr);
      }
    }

    const reason =
      lastError && typeof lastError === 'object' && 'message' in lastError
        ? String((lastError as { message?: unknown }).message || '')
        : '';

    return res.status(502).json({
      error: reason.includes('المهلة')
        ? 'استغرق تفريغ الصوت وقتاً أطول من المعتاد، حاول إرسال تسجيل أقصر.'
        : 'تعذر تحويل الصوت إلى نص حالياً، يرجى المحاولة مرة أخرى.',
    });
  } catch (err: any) {
    console.error('[Audio Transcribe] Unexpected error:', err?.message || err);
    return res.status(500).json({
      error: 'حدث خطأ غير متوقع أثناء معالجة التسجيل الصوتي.',
    });
  }
});
