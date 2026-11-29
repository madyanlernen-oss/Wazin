import {
  EisenhowerGoalItem,
  EisenhowerQuadrant,
  LifeAreaId,
  ThirtyDayPlanState,
} from '../types/lifeBalance';
import { getDomainArabicName, localizeDomainText } from './arabicDomainLabels';
import {
  resolveActivePlanDayAndWeek,
  resolveDailyGoalStatus,
  resolveDayGoals,
} from './thirtyDayPlanGenerator';

export type ReminderFrequency = 'once_daily' | 'twice_daily' | 'on_demand';
export type TimeOfDaySlot = 'morning' | 'midday' | 'evening' | 'night';
export type PulseKind =
  | 'guilt_free_return'
  | 'final_days'
  | 'weekly_reflection'
  | 'daily_step'
  | 'presence_checkin'
  | 'quadrant_focus'
  | 'evening_winddown';

export interface ReminderPreferences {
  frequency: ReminderFrequency;
  quietHoursEnabled: boolean;
  quietStartHour: number; // 0..23, e.g. 22
  quietEndHour: number; // 0..23, e.g. 7
  toastsEnabled: boolean;
  browserAlertsEnabled: boolean;
  mutedUntil: number | null;
  snoozedUntil: number | null;
  skippedTodayDate: string | null;
  dismissedPulseIds: string[];
  lastPlanActivityAt: number | null;
  lastMatrixActivityAt: number | null;
}

export interface EmpatheticPulseItem {
  id: string;
  surface: 'thirty_day_plan' | 'eisenhower' | 'dashboard';
  kind: PulseKind;
  badge: string;
  headline: string;
  message: string;
  timeSlot: TimeOfDaySlot;
  timeLabel: string;
  daysAway?: number;
  targetDayNumber?: number;
  targetGoalId?: string;
  targetGoalText?: string;
  targetQuadrant?: EisenhowerQuadrant;
  canCompleteDirectly: boolean;
}

export interface CompletionRewardNote {
  id?: string;
  title: string;
  message: string;
  xpDelta?: string;
  progressDeltaLabel?: string;
  domainId?: LifeAreaId;
  accent: 'emerald' | 'teal' | 'amber';
}

export const REMINDER_PREFS_STORAGE_KEY = 'wazan_empathetic_reminders_v1';

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  frequency: 'twice_daily',
  quietHoursEnabled: true,
  quietStartHour: 22,
  quietEndHour: 7,
  toastsEnabled: true,
  browserAlertsEnabled: false,
  mutedUntil: null,
  snoozedUntil: null,
  skippedTodayDate: null,
  dismissedPulseIds: [],
  lastPlanActivityAt: null,
  lastMatrixActivityAt: null,
};

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadReminderPreferences(): ReminderPreferences {
  try {
    const raw = localStorage.getItem(REMINDER_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_REMINDER_PREFERENCES };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_REMINDER_PREFERENCES,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      dismissedPulseIds: Array.isArray(parsed?.dismissedPulseIds)
        ? parsed.dismissedPulseIds.slice(-20)
        : [],
    };
  } catch {
    return { ...DEFAULT_REMINDER_PREFERENCES };
  }
}

export function saveReminderPreferences(prefs: ReminderPreferences): void {
  try {
    localStorage.setItem(REMINDER_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function resolveTimeOfDaySlot(date: Date = new Date()): {
  slot: TimeOfDaySlot;
  label: string;
} {
  const h = date.getHours();
  if (h >= 5 && h < 12) return { slot: 'morning', label: 'نبضة الصباح' };
  if (h >= 12 && h < 17) return { slot: 'midday', label: 'استراحة المنتصف' };
  if (h >= 17 && h < 22) return { slot: 'evening', label: 'نبضة المساء' };
  return { slot: 'night', label: 'سكينة الليل' };
}

/**
 * Checks whether the current local hour falls inside the user's configured Quiet Hours window.
 * Supports wrap-around overnight spans cleanly (e.g. 22 -> 7).
 */
export function isWithinQuietHours(
  prefs: ReminderPreferences,
  date: Date = new Date()
): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const hour = date.getHours();
  const start = ((prefs.quietStartHour % 24) + 24) % 24;
  const end = ((prefs.quietEndHour % 24) + 24) % 24;
  if (start === end) return false;
  if (start < end) {
    return hour >= start && hour < end;
  }
  return hour >= start || hour < end;
}

export function isPulseSuppressed(
  prefs: ReminderPreferences,
  pulseId?: string,
  now: Date = new Date(),
  forceShowOnDemand: boolean = false
): {
  suppressed: boolean;
  reason?: 'quiet_hours' | 'on_demand' | 'snoozed' | 'muted' | 'skipped_today' | 'dismissed' | 'evening_once_daily';
} {
  if (forceShowOnDemand) {
    return { suppressed: false };
  }

  const nowMs = now.getTime();
  if (prefs.mutedUntil && prefs.mutedUntil > nowMs) {
    return { suppressed: true, reason: 'muted' };
  }
  if (isWithinQuietHours(prefs, now)) {
    return { suppressed: true, reason: 'quiet_hours' };
  }
  if (prefs.frequency === 'on_demand') {
    return { suppressed: true, reason: 'on_demand' };
  }
  const { slot } = resolveTimeOfDaySlot(now);
  if (prefs.frequency === 'once_daily' && (slot === 'evening' || slot === 'night')) {
    return { suppressed: true, reason: 'evening_once_daily' };
  }
  if (prefs.snoozedUntil && prefs.snoozedUntil > nowMs) {
    return { suppressed: true, reason: 'snoozed' };
  }
  if (prefs.skippedTodayDate === formatLocalDateKey(now)) {
    return { suppressed: true, reason: 'skipped_today' };
  }
  if (pulseId && prefs.dismissedPulseIds.includes(pulseId)) {
    return { suppressed: true, reason: 'dismissed' };
  }
  return { suppressed: false };
}

export function computeDaysAwayFromPlan(
  plan: ThirtyDayPlanState | null | undefined,
  prefs: ReminderPreferences,
  nowMs: number = Date.now()
): number {
  if (!plan) return 0;
  let latestCompletedAt = 0;
  for (const d of plan.days || []) {
    if (typeof d.completedAt === 'number' && d.completedAt > latestCompletedAt) {
      latestCompletedAt = d.completedAt;
    }
    for (const g of resolveDayGoals(d)) {
      if (typeof g.completedAt === 'number' && g.completedAt > latestCompletedAt) {
        latestCompletedAt = g.completedAt;
      }
    }
  }
  const referenceTs = Math.max(
    latestCompletedAt,
    prefs.lastPlanActivityAt || 0,
    plan.createdAt || 0
  );
  if (!referenceTs || referenceTs >= nowMs) return 0;
  const elapsedMs = nowMs - referenceTs;
  return Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
}

function summarizeShortTaskTitle(rawText: string, maxWords: number = 9): string {
  const clean = localizeDomainText(rawText).replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
  if (words.length <= maxWords) return clean;
  return `${words.slice(0, maxWords).join(' ')}...`;
}

/**
 * Natural Arabic context reminders for each Eisenhower quadrant.
 */
export function getEisenhowerQuadrantReminderCopy(quadrant: EisenhowerQuadrant): {
  headline: string;
  message: string;
  badge: string;
} {
  switch (quadrant) {
    case 'q1_urgent_important':
      return {
        badge: 'المربع 1 • حسم هادئ',
        headline: 'أولوية واضحة ثم راحة',
        message: 'أنجز ما يلزم الآن بوضوح، ثم أغلق باب الاستعجال لتستعيد هدوءك.',
      };
    case 'q2_important_not_urgent':
      return {
        badge: 'المربع 2 • وقود التوازن',
        headline: 'استثمار هادئ في مستقبلك',
        message: 'هذا هو المربع الذي يبني مستقبلك بهدوء؛ 15 دقيقة هنا تساوي ساعات من تدارك الفوضى لاحقاً.',
      };
    case 'q3_urgent_not_important':
      return {
        badge: 'المربع 3 • حماية وقتك',
        headline: 'هل هذا استعجالك أم استعجال غيرك؟',
        message: 'هل هذا الطلب عاجل عليك فعلاً أم أنه استعجال غيرك؟ فكّر في تفويضه أو اختصاره.',
      };
    case 'q4_not_urgent_not_important':
      return {
        badge: 'المربع 4 • تخفيف الضوضاء',
        headline: 'استرجاع انتباهك الصافي',
        message: 'هذه المهمة تستهلك انتباهك دون عائد حقيقي؛ تخلّص منها أو قلّص وقتها اليوم.',
      };
  }
}

/**
 * Builds the calm Daily Pulse ("نبضة اليوم") for the 30-Day Plan.
 */
export function buildThirtyDayDailyPulse(
  plan: ThirtyDayPlanState | null | undefined,
  prefs: ReminderPreferences,
  now: Date = new Date()
): EmpatheticPulseItem | null {
  if (!plan || !Array.isArray(plan.days) || plan.days.length === 0) return null;

  const { dayNumber } = resolveActivePlanDayAndWeek(plan);
  const activeDay = plan.days.find((d) => d.dayNumber === dayNumber) || plan.days[0];
  const goals = resolveDayGoals(activeDay);
  const pendingGoal = goals.find((g) => resolveDailyGoalStatus(g) === 'pending') || goals[0];
  const shortTask = summarizeShortTaskTitle(pendingGoal?.text || activeDay.selectedTask);
  const { slot, label: timeLabel } = resolveTimeOfDaySlot(now);
  const dateKey = formatLocalDateKey(now);
  const daysAway = computeDaysAwayFromPlan(plan, prefs, now.getTime());
  const allCompleted = plan.days.every((d) => d.isCompleted);

  if (allCompleted) {
    return {
      id: `plan_done_${dateKey}`,
      surface: 'thirty_day_plan',
      kind: 'final_days',
      badge: 'ختام مشرق',
      headline: 'أتممت رحلة الـ 30 يوماً بوعي',
      message: 'اختر عادة واحدة أحببتها من هذه الرحلة لتبقى معك بسلاسة دون ضغط.',
      timeSlot: slot,
      timeLabel,
      targetDayNumber: 30,
      canCompleteDirectly: false,
    };
  }

  // 1. Guilt-Free Return ("العودة بلا لوم") after 1+ day away
  if (daysAway >= 1) {
    return {
      id: `plan_return_${dateKey}_d${dayNumber}`,
      surface: 'thirty_day_plan',
      kind: 'guilt_free_return',
      badge: 'العودة بلا لوم 🌿',
      headline: 'أهلاً بعودتك — خطوة واحدة صغيرة اليوم',
      message: `الاستراحة جزء طبيعي من الرحلة؛ لا حاجة لتعويض أي أيام فائتة. خطوة واحدة صغيرة اليوم تكفي: «${shortTask}».`,
      timeSlot: slot,
      timeLabel,
      daysAway,
      targetDayNumber: dayNumber,
      targetGoalId: pendingGoal?.id,
      targetGoalText: pendingGoal?.text,
      canCompleteDirectly: Boolean(pendingGoal && resolveDailyGoalStatus(pendingGoal) !== 'completed'),
    };
  }

  // 2. Final Two Days (Days 29–30)
  if (dayNumber >= 29) {
    return {
      id: `plan_final_${dateKey}_d${dayNumber}`,
      surface: 'thirty_day_plan',
      kind: 'final_days',
      badge: `الأيام الختامية • يوم ${dayNumber}`,
      headline: 'تثبيت الأثر الجميل',
      message: 'أوشكت على إتمام الثلاثين يوماً؛ اختر عادة واحدة فقط أحببتها لتبقى معك بعد الخطة.',
      timeSlot: slot,
      timeLabel,
      targetDayNumber: dayNumber,
      targetGoalId: pendingGoal?.id,
      targetGoalText: pendingGoal?.text,
      canCompleteDirectly: Boolean(pendingGoal && resolveDailyGoalStatus(pendingGoal) !== 'completed'),
    };
  }

  // 3. End-of-week light reflection (Days 7, 14, 21, 28)
  if (dayNumber % 7 === 0) {
    return {
      id: `plan_week_ref_${dateKey}_d${dayNumber}`,
      surface: 'thirty_day_plan',
      kind: 'weekly_reflection',
      badge: 'وقفة نهاية الأسبوع',
      headline: 'تأمل خفيف بلا محاسبة',
      message: 'مرّ أسبوع من رحلة الـ 30 يوماً — ما أكثر خطوة شعرت أنها ريّحتك فعلاً؟',
      timeSlot: slot,
      timeLabel,
      targetDayNumber: dayNumber,
      targetGoalId: pendingGoal?.id,
      targetGoalText: pendingGoal?.text,
      canCompleteDirectly: Boolean(pendingGoal && resolveDailyGoalStatus(pendingGoal) !== 'completed'),
    };
  }

  // 4. Midday / High-pressure check-in
  if (slot === 'midday') {
    return {
      id: `plan_midday_${dateKey}_d${dayNumber}`,
      surface: 'thirty_day_plan',
      kind: 'presence_checkin',
      badge: 'هدوء المنتصف',
      headline: 'استراحة حضور لـ 5 دقائق',
      message: 'توقف لخمس دقائق قبل أن يزدحم يومك؛ نفس عميق أو خطوة بسيطة تعيد لك حضورك.',
      timeSlot: slot,
      timeLabel,
      targetDayNumber: dayNumber,
      targetGoalId: pendingGoal?.id,
      targetGoalText: pendingGoal?.text,
      canCompleteDirectly: Boolean(pendingGoal && resolveDailyGoalStatus(pendingGoal) !== 'completed'),
    };
  }

  // 5. Morning / Evening gentle daily step
  if (slot === 'evening' || slot === 'night') {
    return {
      id: `plan_evening_${dateKey}_d${dayNumber}`,
      surface: 'thirty_day_plan',
      kind: 'evening_winddown',
      badge: 'همسة المساء',
      headline: `مساحة لطيفة ليوم ${dayNumber}`,
      message: `خطوة واحدة تكفي اليوم: ${shortTask}. خذها بهدوء دون ضغط الكمال، وما يتبقى ينتظرك برفق غداً.`,
      timeSlot: slot,
      timeLabel,
      targetDayNumber: dayNumber,
      targetGoalId: pendingGoal?.id,
      targetGoalText: pendingGoal?.text,
      canCompleteDirectly: Boolean(pendingGoal && resolveDailyGoalStatus(pendingGoal) !== 'completed'),
    };
  }

  return {
    id: `plan_morning_${dateKey}_d${dayNumber}`,
    surface: 'thirty_day_plan',
    kind: 'daily_step',
    badge: `يوم ${dayNumber} • بداية هادئة`,
    headline: 'خطوة واحدة صغيرة تكفي اليوم',
    message: `خطوة واحدة تكفي اليوم: ${shortTask}. خذها بهدوء دون ضغط الكمال.`,
    timeSlot: slot,
    timeLabel,
    targetDayNumber: dayNumber,
    targetGoalId: pendingGoal?.id,
    targetGoalText: pendingGoal?.text,
    canCompleteDirectly: Boolean(pendingGoal && resolveDailyGoalStatus(pendingGoal) !== 'completed'),
  };
}

/**
 * Builds the calm Daily Pulse ("نبضة اليوم") for the Eisenhower Matrix,
 * dynamically adapting to the user's focused/switched quadrant and active goals.
 */
export function buildEisenhowerDailyPulse(
  goals: EisenhowerGoalItem[],
  focusedQuadrant: EisenhowerQuadrant = 'q2_important_not_urgent',
  now: Date = new Date()
): EmpatheticPulseItem {
  const { slot, label: timeLabel } = resolveTimeOfDaySlot(now);
  const dateKey = formatLocalDateKey(now);
  const copy = getEisenhowerQuadrantReminderCopy(focusedQuadrant);
  const activeInFocused = goals.find((g) => g.quadrant === focusedQuadrant && !g.completed);
  const fallbackActive = goals.find((g) => !g.completed);
  const targetGoal = activeInFocused || fallbackActive;

  return {
    id: `matrix_${focusedQuadrant}_${dateKey}`,
    surface: 'eisenhower',
    kind: 'quadrant_focus',
    badge: copy.badge,
    headline: copy.headline,
    message: copy.message,
    timeSlot: slot,
    timeLabel,
    targetQuadrant: focusedQuadrant,
    targetGoalId: targetGoal?.id,
    targetGoalText: targetGoal?.title,
    canCompleteDirectly: Boolean(targetGoal && !targetGoal.completed),
  };
}

/**
 * Generates an instant, non-robotic Completion Reward note highlighting meaningful life-balance impact
 * and concrete progress deltas across the 30-Day Plan and Eisenhower Matrix.
 */
export function buildCompletionRewardNote(context: {
  surface: 'thirty_day_plan' | 'eisenhower';
  quadrant?: EisenhowerQuadrant;
  areaId?: LifeAreaId;
  dayNumber?: number;
  completedWeekNumber?: number;
  isFullDay?: boolean;
  xpDelta?: string;
  progressDeltaPercent?: number;
  overallPercent?: number;
  quadrantCompleted?: number;
  quadrantTotal?: number;
}): CompletionRewardNote {
  const noteId = `reward_${context.surface}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (context.surface === 'eisenhower') {
    const q = context.quadrant || 'q2_important_not_urgent';
    const domainTitle = context.areaId ? getDomainArabicName(context.areaId) : '';
    const domainTag = domainTitle ? ` · ${domainTitle}` : '';
    const qNameMap: Record<EisenhowerQuadrant, string> = {
      q1_urgent_important: 'المربع الأول',
      q2_important_not_urgent: 'المربع الثاني',
      q3_urgent_not_important: 'المربع الثالث',
      q4_not_urgent_not_important: 'المربع الرابع',
    };
    const progressDeltaLabel =
      typeof context.quadrantCompleted === 'number' &&
      typeof context.quadrantTotal === 'number' &&
      context.quadrantTotal > 0
        ? `تم إنجاز ${context.quadrantCompleted} من ${context.quadrantTotal} في ${qNameMap[q]}`
        : undefined;

    switch (q) {
      case 'q2_important_not_urgent':
        return {
          id: noteId,
          title: `إنجاز في وقود التوازن${domainTag}`,
          message: 'إنجاز نوعي في وقود التوازن — هذه الخطوة تصنع فرقاً حقيقياً في مستقبلك.',
          progressDeltaLabel,
          domainId: context.areaId,
          accent: 'emerald',
        };
      case 'q1_urgent_important':
        return {
          id: noteId,
          title: `حسم هادئ للأولوية${domainTag}`,
          message: 'أحسنت الحسم — أغلقت ضغطاً عاجلاً واستعدت مساحة لهدوئك.',
          progressDeltaLabel,
          domainId: context.areaId,
          accent: 'teal',
        };
      case 'q3_urgent_not_important':
      case 'q4_not_urgent_not_important':
        return {
          id: noteId,
          title: `حماية ذكية لوقتك وطاقتك${domainTag}`,
          message: 'حماية ذكية لوقتك وطاقتك — مساحة أوسع لما يهمك حقاً.',
          progressDeltaLabel,
          domainId: context.areaId,
          accent: 'amber',
        };
    }
  }

  const domainName = context.areaId ? getDomainArabicName(context.areaId) : 'توازنك الشخصي';
  const planDeltaLabel =
    typeof context.progressDeltaPercent === 'number' && context.progressDeltaPercent > 0
      ? `+${context.progressDeltaPercent}% في تقدم الخطة`
      : typeof context.overallPercent === 'number'
        ? `تقدّم الخطة: ${context.overallPercent}%`
        : undefined;

  if (context.completedWeekNumber && context.completedWeekNumber >= 1 && context.completedWeekNumber <= 4) {
    return {
      id: noteId,
      title: `اكتمال الأسبوع ${context.completedWeekNumber} بهدوء`,
      message: 'أتممت أسبوعاً كاملاً من الوعي والالتزام الهادئ — فخورون باستمرارك.',
      xpDelta: context.xpDelta,
      progressDeltaLabel: planDeltaLabel,
      domainId: context.areaId,
      accent: 'emerald',
    };
  }

  if (context.dayNumber && context.dayNumber >= 29) {
    return {
      id: noteId,
      title: 'مكافأة محطة الختام',
      message: 'وقفتك للمراجعة والتأمل تثبّت أجمل ما بنيته طوال الثلاثين يوماً.',
      xpDelta: context.xpDelta,
      progressDeltaLabel: planDeltaLabel,
      domainId: context.areaId,
      accent: 'emerald',
    };
  }

  if (context.isFullDay) {
    return {
      id: noteId,
      title: 'إغلاق يوم هادئ ومثمر',
      message: `خطوة هادئة وموفقة — أتممت مهام اليوم وأضفت لبنة راسخة لتوازنك في ${domainName}.`,
      xpDelta: context.xpDelta,
      progressDeltaLabel: planDeltaLabel,
      domainId: context.areaId,
      accent: 'emerald',
    };
  }

  return {
    id: noteId,
    title: 'خطوة هادئة وموفقة',
    message: `خطوة هادئة وموفقة — أضفت اليوم لبنة جديدة لتوازنك في ${domainName}.`,
    xpDelta: context.xpDelta,
    progressDeltaLabel: planDeltaLabel,
    domainId: context.areaId,
    accent: 'teal',
  };
}

/**
 * Fires a soft native browser notification only when explicitly enabled by the user,
 * permitted by the browser, unmuted, and outside Quiet Hours.
 */
export function maybeSendSoftBrowserNotification(
  title: string,
  body: string,
  prefs: ReminderPreferences,
  now: Date = new Date()
): boolean {
  if (!prefs.browserAlertsEnabled) return false;
  if (prefs.mutedUntil && prefs.mutedUntil > now.getTime()) return false;
  if (isWithinQuietHours(prefs, now)) return false;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(title, { body, tag: 'wazan_calm_pulse' });
    return true;
  } catch {
    return false;
  }
}
