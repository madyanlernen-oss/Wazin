import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Clock,
  HeartHandshake,
  Moon,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  EmpatheticPulseItem,
  formatLocalDateKey,
  isPulseSuppressed,
  isWithinQuietHours,
  ReminderFrequency,
  ReminderPreferences,
  saveReminderPreferences,
} from '../../utils/empatheticReminders';

interface DailyPulseCardProps {
  pulse: EmpatheticPulseItem | null;
  preferences: ReminderPreferences;
  onChangePreferences: (next: ReminderPreferences) => void;
  onCompletePulseTask?: (pulse: EmpatheticPulseItem) => void;
  onOpenPlanOrTask?: () => void;
  openLabel?: string;
}

const FREQUENCY_OPTIONS: Array<{ id: ReminderFrequency; label: string; hint: string }> = [
  { id: 'once_daily', label: 'مرة يومياً', hint: 'نبضة واحدة صباحاً أو منتصف اليوم' },
  { id: 'twice_daily', label: 'صباحاً ومساءً', hint: 'بداية هادئة + لمسة خفيفة مساءً' },
  { id: 'on_demand', label: 'عند الطلب فقط', hint: 'لا تذكير تلقائي حتى تطلبه' },
];

export const DailyPulseCard: React.FC<DailyPulseCardProps> = ({
  pulse,
  preferences,
  onChangePreferences,
  onCompletePulseTask,
  onOpenPlanOrTask,
  openLabel,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [forceOnDemandView, setForceOnDemandView] = useState(false);

  if (!pulse) return null;

  const now = new Date();
  const quietActive = isWithinQuietHours(preferences, now);
  const suppression = isPulseSuppressed(preferences, pulse.id, now, forceOnDemandView);

  const commitPrefs = (patch: Partial<ReminderPreferences>) => {
    const next: ReminderPreferences = {
      ...preferences,
      ...patch,
    };
    saveReminderPreferences(next);
    onChangePreferences(next);
  };

  const handleSnoozeLater = () => {
    setForceOnDemandView(false);
    commitPrefs({ snoozedUntil: Date.now() + 2 * 60 * 60 * 1000 });
  };

  const handleSkipWithoutGuilt = () => {
    setForceOnDemandView(false);
    commitPrefs({ skippedTodayDate: formatLocalDateKey(new Date()) });
  };

  const handleDismissSoftly = () => {
    setForceOnDemandView(false);
    const nextDismissed = Array.from(new Set([...preferences.dismissedPulseIds, pulse.id])).slice(-20);
    commitPrefs({ dismissedPulseIds: nextDismissed });
  };

  const handleToggleMuteAll = () => {
    const isMuted = Boolean(preferences.mutedUntil && preferences.mutedUntil > Date.now());
    commitPrefs({
      mutedUntil: isMuted ? null : Date.now() + 24 * 60 * 60 * 1000,
      toastsEnabled: isMuted ? true : false,
    });
  };

  const handleToggleBrowserAlerts = async () => {
    if (preferences.browserAlertsEnabled) {
      commitPrefs({ browserAlertsEnabled: false });
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission();
        commitPrefs({ browserAlertsEnabled: perm === 'granted' });
        return;
      } catch {
        commitPrefs({ browserAlertsEnabled: false });
        return;
      }
    }
    commitPrefs({
      browserAlertsEnabled:
        typeof Notification === 'undefined' || Notification.permission !== 'denied',
    });
  };

  const isMuted = Boolean(preferences.mutedUntil && preferences.mutedUntil > Date.now());

  const SettingsPanel = showSettings && (
    <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-3 text-right animate-fadeIn">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Frequency Selector */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-black text-[#0F172A] dark:text-slate-200 block">
            وتيرة التذكيرات اللطيفة:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {FREQUENCY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.hint}
                onClick={() => {
                  commitPrefs({ frequency: opt.id });
                  if (opt.id !== 'on_demand') setForceOnDemandView(false);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                  preferences.frequency === opt.id
                    ? 'bg-[#0B6E72] dark:bg-[#0E7490] text-white border-transparent shadow-2xs'
                    : 'bg-white dark:bg-[#0B161C] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0B6E72]/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quiet Hours & Toasts Control */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-black text-[#0F172A] dark:text-slate-200 block">
            حماية الهدوء والتركيز:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => commitPrefs({ quietHoursEnabled: !preferences.quietHoursEnabled })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                preferences.quietHoursEnabled
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-700/60'
                  : 'bg-white dark:bg-[#0B161C] text-slate-500 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>نافذة هدوء {preferences.quietHoursEnabled ? 'مفعّلة' : 'متوقفة'}</span>
            </button>

            {preferences.quietHoursEnabled && (
              <div className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>من</span>
                <select
                  aria-label="بداية نافذة الهدوء"
                  value={preferences.quietStartHour}
                  onChange={(e) => commitPrefs({ quietStartHour: Number(e.target.value) })}
                  dir="ltr"
                  className="px-1.5 py-1 rounded-lg bg-white dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-[#0F172A] dark:text-slate-100"
                >
                  {[20, 21, 22, 23, 0, 1].map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
                <span>إلى</span>
                <select
                  aria-label="نهاية نافذة الهدوء"
                  value={preferences.quietEndHour}
                  onChange={(e) => commitPrefs({ quietEndHour: Number(e.target.value) })}
                  dir="ltr"
                  className="px-1.5 py-1 rounded-lg bg-white dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-[#0F172A] dark:text-slate-100"
                >
                  {[5, 6, 7, 8, 9, 10].map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom toggles: In-App Reward Toasts + Optional Browser Notification */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/50 dark:border-slate-800/60">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => commitPrefs({ toastsEnabled: !preferences.toastsEnabled })}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              preferences.toastsEnabled
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {preferences.toastsEnabled ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
            <span>مكافآت الإنجاز الفورية: {preferences.toastsEnabled ? 'مفعّلة' : 'مكتومة'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleBrowserAlerts}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              preferences.browserAlertsEnabled
                ? 'bg-teal-50 dark:bg-cyan-950/50 text-[#0B6E72] dark:text-cyan-300 border-teal-200 dark:border-cyan-800/60'
                : 'bg-white dark:bg-[#0B161C] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <span>إشعارات المتصفح الاختيارية: {preferences.browserAlertsEnabled ? 'مفعّلة' : 'معطّلة'}</span>
          </button>
        </div>

        {(preferences.snoozedUntil || preferences.skippedTodayDate || preferences.mutedUntil || preferences.dismissedPulseIds.length > 0) && (
          <button
            type="button"
            onClick={() => {
              setForceOnDemandView(true);
              commitPrefs({
                snoozedUntil: null,
                skippedTodayDate: null,
                mutedUntil: null,
                dismissedPulseIds: [],
                toastsEnabled: true,
              });
            }}
            className="text-[11px] font-bold text-[#0B6E72] dark:text-cyan-300 hover:underline cursor-pointer"
          >
            استعادة عرض نبضة اليوم الآن
          </button>
        )}
      </div>
    </div>
  );

  // Quiet / Suppressed single-line calm bar (zero pressure, keeps control visible)
  if (suppression.suppressed) {
    const quietLabel =
      suppression.reason === 'quiet_hours'
        ? `نافذة الهدوء مفعّلة الآن (${String(preferences.quietStartHour).padStart(2, '0')}:00 – ${String(preferences.quietEndHour).padStart(2, '0')}:00) لحماية راحتك`
        : suppression.reason === 'muted'
          ? 'التنبيهات مكتومة حالياً بناءً على رغبتك'
          : suppression.reason === 'on_demand'
            ? 'الوضع الهادئ مفعّل (التذكيرات عند الطلب فقط)'
            : suppression.reason === 'skipped_today'
              ? 'تم تخطي تذكير اليوم بلطف ودون أي لوم — خذ يومك براحتك'
              : suppression.reason === 'snoozed'
                ? 'تم تأجيل النبضة بهدوء لتعود إليك لاحقاً'
                : 'نبضة اليوم مطوية حالياً';

    return (
      <div
        dir="rtl"
        className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B161C]/90 px-4 py-2.5 text-xs shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Moon className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
            <span className="font-semibold">{quietLabel}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setForceOnDemandView(true)}
              className="px-2.5 py-1 rounded-lg bg-[#0B6E72]/10 dark:bg-cyan-950/60 text-[#0B6E72] dark:text-cyan-300 border border-[#0B6E72]/20 dark:border-cyan-800/50 text-[11px] font-bold hover:bg-[#0B6E72]/20 transition-colors cursor-pointer"
            >
              اعرض نبضة اليوم الآن
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              title="إعدادات التذكيرات ونافذة الهدوء"
              aria-label="إعدادات التذكيرات ونافذة الهدوء"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-[#0B6E72] dark:hover:text-cyan-300 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {SettingsPanel}
      </div>
    );
  }

  const isGuiltFreeReturn = pulse.kind === 'guilt_free_return';

  return (
    <section
      aria-label="نبضة اليوم اللطيفة"
      dir="rtl"
      className={`rounded-3xl border p-4 sm:p-5 transition-all shadow-2xs ${
        isGuiltFreeReturn
          ? 'bg-gradient-to-l from-emerald-50/70 via-white to-teal-50/40 dark:from-[#0C2521] dark:via-[#101F26] dark:to-[#0B161C] border-emerald-300/80 dark:border-emerald-700/50'
          : 'bg-gradient-to-l from-teal-50/55 via-white to-slate-50/40 dark:from-[#0C2026] dark:via-[#101E26] dark:to-[#0B161C] border-teal-200/80 dark:border-cyan-900/50'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0 flex-1 text-right">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0B6E72]/12 dark:bg-cyan-950/75 text-[#0B6E72] dark:text-cyan-300 border border-[#0B6E72]/20 dark:border-cyan-800/50 text-[11px] font-black">
              {isGuiltFreeReturn ? (
                <HeartHandshake className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              ) : pulse.timeSlot === 'morning' ? (
                <Sun className="w-3.5 h-3.5 text-amber-500" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>نبضة اليوم • {pulse.timeLabel}</span>
            </span>

            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50">
              {pulse.badge}
            </span>

            {quietActive && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50">
                ضمن ساعات الهدوء (عرض يدوي)
              </span>
            )}
          </div>

          <h3 className="text-sm sm:text-base font-black text-[#0F172A] dark:text-white">
            {pulse.headline}
          </h3>
          <p className="text-xs sm:text-[13px] text-[#334155] dark:text-slate-200 leading-relaxed max-w-3xl">
            {pulse.message}
          </p>
        </div>

        {/* Quick Empathetic Actions + Settings & Mute */}
        <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
          {pulse.canCompleteDirectly && onCompletePulseTask && (
            <button
              type="button"
              onClick={() => onCompletePulseTask(pulse)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-2xs transition-colors cursor-pointer"
              title="إتمام هذه الخطوة الآن واستلام مكافأة الإنجاز الهادئة"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>تم ✓</span>
            </button>
          )}

          {onOpenPlanOrTask && openLabel && (
            <button
              type="button"
              onClick={onOpenPlanOrTask}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white text-xs font-black shadow-2xs transition-colors cursor-pointer"
            >
              <span>{openLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSnoozeLater}
            title="تأجيل بهدوء وتذكير لاحقاً خلال ساعتين"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0B6E72]/40 dark:hover:border-cyan-500/40 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>ذكّرني لاحقاً</span>
          </button>

          <button
            type="button"
            onClick={handleSkipWithoutGuilt}
            title="تخطي تذكير اليوم دون أي لوم أو خصم"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-300 dark:hover:border-amber-700/60 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <span>تخطي بدون لوم</span>
          </button>

          <button
            type="button"
            onClick={handleDismissSoftly}
            title="تجاهل بلطف"
            aria-label="تجاهل بلطف"
            className="p-2 rounded-xl bg-white dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleMuteAll}
            title={isMuted ? 'تشغيل الإشعارات الهادئة' : 'كتم مؤقت بنقرة واحدة'}
            aria-label={isMuted ? 'تشغيل الإشعارات الهادئة' : 'كتم مؤقت بنقرة واحدة'}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              isMuted || !preferences.toastsEnabled
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-300'
                : 'bg-white dark:bg-[#0B161C] border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-[#0B6E72] dark:hover:text-cyan-300'
            }`}
          >
            {isMuted || !preferences.toastsEnabled ? (
              <BellOff className="w-3.5 h-3.5" />
            ) : (
              <Bell className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            title="ضبط الوتيرة ونافذة الهدوء"
            aria-label="ضبط الوتيرة ونافذة الهدوء"
            aria-expanded={showSettings}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              showSettings
                ? 'bg-[#0B6E72] dark:bg-[#0E7490] border-transparent text-white'
                : 'bg-white dark:bg-[#0B161C] border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-[#0B6E72] dark:hover:text-cyan-300'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {SettingsPanel}
    </section>
  );
};
