import { ADVISORS_LIST } from '../data/advisorsData';
import { ONE_YEAR_MONTHLY_HISTORY, RECENT_WEEKS_ANALYSIS } from '../data/demoAnalytics';
import { DayPlanTask, LifeAreaId, MonthData, ThirtyDayPlanState, WeekData } from '../types/lifeBalance';

const THIRTY_DAY_PLAN_STORAGE_KEY = 'wazan_30day_plan_v1';

function readStoredThirtyDayPlanSafe(): ThirtyDayPlanState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(THIRTY_DAY_PLAN_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function countCompletedTasksInPlan(plan: ThirtyDayPlanState | null | undefined): number {
  if (!plan || !Array.isArray(plan.days)) return 0;
  let completedTasks = 0;
  for (const day of plan.days as DayPlanTask[]) {
    const goalsList =
      Array.isArray(day.dailyGoals) && day.dailyGoals.length > 0
        ? day.dailyGoals
        : [{ status: day.isCompleted ? 'completed' : 'pending', isCompleted: day.isCompleted }];
    completedTasks += goalsList.filter(
      (g) => g.status === 'completed' || (!g.status && g.isCompleted)
    ).length;
  }
  return completedTasks;
}

function hasUserLoggedPlanActivity(plan: ThirtyDayPlanState | null | undefined): boolean {
  if (!plan || plan.isDemoPlan || !Array.isArray(plan.days)) return false;
  return plan.days.some((day) => {
    if (day.isCompleted) return true;
    return (
      Array.isArray(day.dailyGoals) &&
      day.dailyGoals.some((g) => g.status === 'completed' || g.status === 'missed' || Boolean(g.isCompleted))
    );
  });
}

export const ASSESSMENT_HISTORY_STORAGE_KEY = 'wazan_assessment_history_v1';

export interface CanonicalDomainMetric {
  id: LifeAreaId;
  title: string;
  advisorName: string;
  avatarSvg: string;
  themeColor: string;
  score: number;
  orderIndex: number;
}

export interface CanonicalBalanceSummary {
  evaluatedCount: number;
  totalCount: number;
  completionPercent: number;
  averageScore: number;
  averageScoreFormatted: string;
  evaluatedDomains: CanonicalDomainMetric[];
  sortedAsc: CanonicalDomainMetric[];
  sortedDesc: CanonicalDomainMetric[];
  strongest: CanonicalDomainMetric | null;
  bottleneck: CanonicalDomainMetric | null;
  secondWeakest: CanonicalDomainMetric | null;
  diagnosisLabel: string;
  coordinatorStageLabel: string;
}

export interface AssessmentHistorySnapshot {
  id: string;
  recordedAt: string;
  dateKey: string;
  monthKey: string;
  monthLabel: string;
  label: string;
  averageScore: number;
  scores: Record<LifeAreaId, number>;
  completedCount: number;
  completedTasks: number;
  topAreaId: LifeAreaId | null;
  topAreaTitle: string;
  bottleneckAreaId: LifeAreaId | null;
  bottleneckAreaTitle: string;
}

export interface UnifiedAnalyticsPeriodItem {
  id: string;
  name: string;
  subtitle: string;
  averageScore: number;
  scores: Record<LifeAreaId, number>;
  completedHabits: number;
  notes: string;
  topArea: string;
  bottleneckArea: string;
  isCurrent?: boolean;
}

export interface TimeSeriesBarPoint {
  key: string;
  label: string;
  fullLabel: string;
  averageScore: number | null;
  isAssessed: boolean;
  isCurrent: boolean;
  topArea: string;
  bottleneckArea: string;
}

export interface WindowTrendSummary {
  assessedCount: number;
  hasMultiPeriodTrend: boolean;
  baselinePoint: TimeSeriesBarPoint | null;
  latestPoint: TimeSeriesBarPoint | null;
  previousAssessedPoint: TimeSeriesBarPoint | null;
  growthPercent: number | null;
  growthFormatted: string;
  previousStepDelta: number | null;
  formulaCaption: string;
}

export interface UnifiedAnalyticsDataset {
  isDemoData: boolean;
  hasExplicitDemoToggle: boolean;
  canonical: CanonicalBalanceSummary;
  hasMultiPeriodTrend: boolean;
  assessedPeriodCount: number;
  growthPercent: number | null;
  growthFormatted: string;
  previousStepDelta: number | null;
  trendFormulaCaption: string;
  monthlySeries: MonthData[];
  weeklySeries: WeekData[];
  trendChartBars: TimeSeriesBarPoint[];
  totalCompletedTasks: number;
  latestWeeklyHabitCompletion: number | null;
  comparisonPools: {
    weeks: UnifiedAnalyticsPeriodItem[];
    months: UnifiedAnalyticsPeriodItem[];
    years: UnifiedAnalyticsPeriodItem[];
  };
}

/**
 * Computes window growth strictly from assessed periods (skipping any missing/unassessed null or <= 0 slots)
 * using the canonical formula: ((latestAssessed - earliestAssessed) / earliestAssessed) * 100.
 */
export function computeWindowTrendSummary(
  points: TimeSeriesBarPoint[],
  hasAnyEvaluatedDomain: boolean = true
): WindowTrendSummary {
  const assessed = points.filter(
    (p) => p.isAssessed && typeof p.averageScore === 'number' && Number.isFinite(p.averageScore) && p.averageScore > 0
  );
  const assessedCount = assessed.length;

  if (assessedCount === 0) {
    return {
      assessedCount: 0,
      hasMultiPeriodTrend: false,
      baselinePoint: null,
      latestPoint: null,
      previousAssessedPoint: null,
      growthPercent: null,
      growthFormatted: hasAnyEvaluatedDomain ? 'الدورة الأولى' : 'بانتظار التقييم',
      previousStepDelta: null,
      formulaCaption: 'تُحسب نسبة النمو تلقائياً عند توفر تقييمين مقيّمين على الأقل.',
    };
  }

  const baselinePoint = assessed[0];
  const latestPoint = assessed[assessedCount - 1];

  if (assessedCount < 2) {
    return {
      assessedCount: 1,
      hasMultiPeriodTrend: false,
      baselinePoint,
      latestPoint,
      previousAssessedPoint: null,
      growthPercent: null,
      growthFormatted: 'التقييم الأول',
      previousStepDelta: null,
      formulaCaption: `قراءة واحدة فقط (${latestPoint.label}: ${latestPoint.averageScore!.toFixed(1)}/10) — يتطلب شهرين مقيّمين لقياس النمو.`,
    };
  }

  const previousAssessedPoint = assessed[assessedCount - 2];
  const baselineVal = baselinePoint.averageScore!;
  const latestVal = latestPoint.averageScore!;
  const prevVal = previousAssessedPoint.averageScore!;

  const growthPercent = Number((((latestVal - baselineVal) / baselineVal) * 100).toFixed(1));
  const growthFormatted = `${growthPercent >= 0 ? '+' : ''}${growthPercent.toFixed(1)}%`;
  const previousStepDelta = Number((latestVal - prevVal).toFixed(1));
  const formulaCaption = `من ${baselineVal.toFixed(1)} (${baselinePoint.label}) إلى ${latestVal.toFixed(1)} (${latestPoint.label})`;

  return {
    assessedCount,
    hasMultiPeriodTrend: true,
    baselinePoint,
    latestPoint,
    previousAssessedPoint,
    growthPercent,
    growthFormatted,
    previousStepDelta,
    formulaCaption,
  };
}

function getRollingCalendarMonths(endDate: Date, count: number): Array<{
  monthKey: string;
  shortLabel: string;
  monthLabel: string;
  isCurrent: boolean;
}> {
  const result: Array<{ monthKey: string; shortLabel: string; monthLabel: string; isCurrent: boolean }> = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(endDate.getFullYear(), endDate.getMonth() - offset, 1);
    const year = d.getFullYear();
    const monthNum = String(d.getMonth() + 1).padStart(2, '0');
    const monthKey = `${year}-${monthNum}`;
    let shortLabel = monthKey;
    let monthLabel = monthKey;
    try {
      shortLabel = new Intl.DateTimeFormat('ar-u-ca-gregory', { month: 'long' }).format(d);
      monthLabel = new Intl.DateTimeFormat('ar-u-ca-gregory', { month: 'long', year: 'numeric' }).format(d);
    } catch {
      // fallback
    }
    result.push({
      monthKey,
      shortLabel,
      monthLabel,
      isCurrent: offset === 0,
    });
  }
  return result;
}

/**
 * Single Source of Truth for calculating overall balance score, strongest dimension,
 * bottleneck dimension, and diagnostic labels strictly from canonical evaluated dimensions.
 */
export function computeCanonicalBalanceSummary(
  scores: Record<string, number | null | undefined> | null | undefined,
  completedAdvisors?: LifeAreaId[] | null
): CanonicalBalanceSummary {
  const hasExplicitCompleted = Array.isArray(completedAdvisors);
  const completedSet = hasExplicitCompleted ? new Set(completedAdvisors) : null;

  const evaluatedDomains: CanonicalDomainMetric[] = [];

  ADVISORS_LIST.forEach((adv, idx) => {
    const raw = Number(scores?.[adv.id]);
    const hasPositiveScore = Number.isFinite(raw) && raw > 0;
    const isIncluded = hasExplicitCompleted
      ? completedSet!.has(adv.id) && hasPositiveScore
      : hasPositiveScore;

    if (isIncluded) {
      evaluatedDomains.push({
        id: adv.id,
        title: adv.title,
        advisorName: adv.name,
        avatarSvg: adv.avatarSvg,
        themeColor: adv.themeColor,
        score: Number(raw.toFixed(1)),
        orderIndex: idx,
      });
    }
  });

  const evaluatedCount = evaluatedDomains.length;
  const totalCount = ADVISORS_LIST.length;
  const completionPercent = Math.round((evaluatedCount / totalCount) * 100);

  const sum = evaluatedDomains.reduce((acc, item) => acc + item.score, 0);
  const averageScore = evaluatedCount > 0 ? Number((sum / evaluatedCount).toFixed(1)) : 0;
  const averageScoreFormatted = averageScore.toFixed(1);

  const sortedAsc = [...evaluatedDomains].sort(
    (a, b) => a.score - b.score || a.orderIndex - b.orderIndex
  );
  const sortedDesc = [...evaluatedDomains].sort(
    (a, b) => b.score - a.score || a.orderIndex - b.orderIndex
  );

  const bottleneck = sortedAsc[0] || null;
  const secondWeakest = sortedAsc[1] || sortedAsc[0] || null;
  const strongest = sortedDesc[0] || null;

  let diagnosisLabel = 'مستخدم جديد - بانتظار بدء التقييم 🌱';
  if (evaluatedCount > 0) {
    if (averageScore >= 8.0) diagnosisLabel = 'توازن استثنائي متقدم 🌟';
    else if (averageScore >= 6.5) diagnosisLabel = 'توازن واعد ومستقر 🚀';
    else if (averageScore >= 5.0) diagnosisLabel = 'توازن في مرحلة التأسيس 💡';
    else diagnosisLabel = 'يحتاج إلى تدخل وإعادة تنظيم ⚠️';
  }

  let coordinatorStageLabel = 'مرحلة التأسيس الأولي';
  if (evaluatedCount > 0) {
    if (averageScore >= 8.0) coordinatorStageLabel = 'مرحلة التناغم والنمو المستدام';
    else if (averageScore >= 6.5) coordinatorStageLabel = 'مرحلة البناء المتوازن وتوسيع نقطة الارتكاز';
    else coordinatorStageLabel = 'مرحلة إعادة التأسيس ومعالجة عنق الزجاجة';
  }

  return {
    evaluatedCount,
    totalCount,
    completionPercent,
    averageScore,
    averageScoreFormatted,
    evaluatedDomains,
    sortedAsc,
    sortedDesc,
    strongest,
    bottleneck,
    secondWeakest,
    diagnosisLabel,
    coordinatorStageLabel,
  };
}

/**
 * Computes a stable canonical fingerprint for the 8 evaluated scores + completion state
 * so cached coordinator reports automatically detect whenever any dimension is added or re-evaluated.
 */
export function computeCanonicalScoreSignature(
  scores: Record<string, number | null | undefined> | null | undefined,
  completedAdvisors?: LifeAreaId[] | null
): string {
  const summary = computeCanonicalBalanceSummary(scores, completedAdvisors);
  const byId = new Map(summary.evaluatedDomains.map((d) => [d.id, d.score.toFixed(1)]));
  return `${summary.evaluatedCount}:${ADVISORS_LIST.map((adv) => byId.get(adv.id) || '0').join(',')}`;
}

function formatArabicMonthYear(date: Date): { monthKey: string; monthLabel: string; shortDateLabel: string } {
  const year = date.getFullYear();
  const monthNum = String(date.getMonth() + 1).padStart(2, '0');
  const monthKey = `${year}-${monthNum}`;
  let monthLabel = monthKey;
  let shortDateLabel = monthKey;
  try {
    monthLabel = new Intl.DateTimeFormat('ar-u-ca-gregory', {
      month: 'long',
      year: 'numeric',
    }).format(date);
    shortDateLabel = new Intl.DateTimeFormat('ar-u-ca-gregory', {
      day: 'numeric',
      month: 'short',
    }).format(date);
  } catch {
    // keep numeric fallback
  }
  return { monthKey, monthLabel, shortDateLabel };
}

/**
 * Loads saved real-user assessment snapshots from localStorage.
 */
export function loadStoredAssessmentSnapshots(): AssessmentHistorySnapshot[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(ASSESSMENT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Saves real-user assessment snapshots to localStorage.
 */
export function saveAssessmentSnapshots(snapshots: AssessmentHistorySnapshot[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ASSESSMENT_HISTORY_STORAGE_KEY, JSON.stringify(snapshots.slice(-24)));
  } catch {
    // ignore
  }
}

/**
 * Clears real-user longitudinal snapshots on full account reset or fresh profile creation.
 */
export function clearStoredAssessmentSnapshots(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(ASSESSMENT_HISTORY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Records or updates the current live evaluation snapshot without ever injecting demo/mock figures.
 */
export function recordLiveAssessmentSnapshot(
  scores: Record<LifeAreaId, number>,
  completedAdvisors?: LifeAreaId[] | null,
  completedTasks: number = 0,
  forceNewCycle: boolean = false
): AssessmentHistorySnapshot[] {
  const summary = computeCanonicalBalanceSummary(scores, completedAdvisors);
  if (summary.evaluatedCount === 0) {
    return loadStoredAssessmentSnapshots();
  }

  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  const { monthKey, monthLabel, shortDateLabel } = formatArabicMonthYear(now);
  const normalizedScores = {} as Record<LifeAreaId, number>;
  ADVISORS_LIST.forEach((adv) => {
    const val = Number(scores?.[adv.id]);
    normalizedScores[adv.id] = Number.isFinite(val) && val > 0 ? Number(val.toFixed(1)) : 0;
  });

  const existing = loadStoredAssessmentSnapshots();
  const snap: AssessmentHistorySnapshot = {
    id: forceNewCycle ? `snap_${Date.now()}` : `snap_${dateKey}`,
    recordedAt: now.toISOString(),
    dateKey,
    monthKey,
    monthLabel,
    label: existing.length === 0 ? `التقييم التأسيسي (${shortDateLabel})` : `تقييم ${shortDateLabel}`,
    averageScore: summary.averageScore,
    scores: normalizedScores,
    completedCount: summary.evaluatedCount,
    completedTasks,
    topAreaId: summary.strongest?.id || null,
    topAreaTitle: summary.strongest?.title || '—',
    bottleneckAreaId: summary.bottleneck?.id || null,
    bottleneckAreaTitle: summary.bottleneck?.title || '—',
  };

  let nextList: AssessmentHistorySnapshot[];
  if (!forceNewCycle && existing.length > 0 && existing[existing.length - 1].dateKey === dateKey) {
    nextList = [...existing.slice(0, -1), { ...snap, id: existing[existing.length - 1].id }];
  } else {
    nextList = [...existing, snap];
  }

  saveAssessmentSnapshots(nextList);
  return nextList;
}

/**
 * Normalizes a MonthData entry from raw dimension scores so its averageScore, topArea,
 * and bottleneckArea never diverge from canonical calculations.
 */
function normalizeMonthItemWithCanonicalMetrics(month: MonthData): MonthData {
  const summary = computeCanonicalBalanceSummary(month.scores);
  return {
    ...month,
    averageScore: summary.evaluatedCount > 0 ? summary.averageScore : month.averageScore,
    topArea: summary.strongest?.title || month.topArea,
    bottleneckArea: summary.bottleneck?.title || month.bottleneckArea,
  };
}

/**
 * Builds the canonical analytics, comparison, and trend dataset for BOTH live user sessions
 * and explicit demo previews — guaranteeing zero cross-contamination and a single source of truth.
 */
export function buildUnifiedAnalyticsDataset(params: {
  scores: Record<string, number | null | undefined>;
  completedAdvisors?: LifeAreaId[] | null;
  thirtyDayPlan?: ThirtyDayPlanState | null;
  isDemoMode?: boolean;
  explicitDemoPreview?: boolean;
}): UnifiedAnalyticsDataset {
  const {
    scores,
    completedAdvisors,
    thirtyDayPlan,
    isDemoMode = false,
    explicitDemoPreview = false,
  } = params;

  const canonical = computeCanonicalBalanceSummary(scores, completedAdvisors);
  const useDemoDataset = Boolean(isDemoMode || explicitDemoPreview);
  const rawStoredPlan = thirtyDayPlan ?? readStoredThirtyDayPlanSafe();
  const liveUserPlan = rawStoredPlan && !rawStoredPlan.isDemoPlan ? rawStoredPlan : null;
  const activePlan = useDemoDataset ? rawStoredPlan : liveUserPlan;
  const userHasEarnedActivity = useDemoDataset ? true : hasUserLoggedPlanActivity(liveUserPlan);
  const completedPlanTasksCount = userHasEarnedActivity ? countCompletedTasksInPlan(activePlan) : 0;

  if (useDemoDataset) {
    const baseDemoMonths = ONE_YEAR_MONTHLY_HISTORY.map(normalizeMonthItemWithCanonicalMetrics);
    // Sync November demo bar ONLY when actually running in Demo Mode (never overwrite Demo Preview with a live user's partial/4.8 score!)
    const syncedDemoMonths =
      Boolean(isDemoMode) && !explicitDemoPreview && canonical.evaluatedCount > 0
        ? baseDemoMonths.map((m, idx) => {
            if (idx !== baseDemoMonths.length - 1) return m;
            return {
              ...m,
              scores: { ...m.scores, ...(scores as Record<LifeAreaId, number>) },
              averageScore: canonical.averageScore,
              topArea: canonical.strongest?.title || m.topArea,
              bottleneckArea: canonical.bottleneck?.title || m.bottleneckArea,
            };
          })
        : baseDemoMonths;

    const recentSix = syncedDemoMonths.slice(-6);
    const demoTrendBars: TimeSeriesBarPoint[] = recentSix.map((m, idx) => {
      const hasScore = Number.isFinite(m.averageScore) && m.averageScore > 0;
      return {
        key: m.month,
        label: (m.monthName || m.month).split(' ')[0],
        fullLabel: m.monthName || m.month,
        averageScore: hasScore ? Number(m.averageScore.toFixed(1)) : null,
        isAssessed: hasScore,
        isCurrent: idx === recentSix.length - 1,
        topArea: m.topArea,
        bottleneckArea: m.bottleneckArea,
      };
    });
    const demoTrend = computeWindowTrendSummary(demoTrendBars, true);

    const latestWeek = RECENT_WEEKS_ANALYSIS[RECENT_WEEKS_ANALYSIS.length - 1];
    const totalTasks = syncedDemoMonths.reduce((sum, m) => sum + (m.completedTasks || 0), 0);

    const monthPeriods: UnifiedAnalyticsPeriodItem[] = syncedDemoMonths.slice(-5).map((m, i, arr) => ({
      id: m.month,
      name: m.monthName,
      subtitle: m.highlight,
      averageScore: m.averageScore,
      scores: m.scores,
      completedHabits: m.completedTasks,
      notes: m.highlight,
      topArea: m.topArea,
      bottleneckArea: m.bottleneckArea,
      isCurrent: i === arr.length - 1,
    }));

    const weekPeriods: UnifiedAnalyticsPeriodItem[] = RECENT_WEEKS_ANALYSIS.map((w, i, arr) => {
      const baseScores = syncedDemoMonths[syncedDemoMonths.length - 1].scores;
      const ratio = w.balanceScore / Math.max(1, syncedDemoMonths[syncedDemoMonths.length - 1].averageScore);
      const scaledScores = {} as Record<LifeAreaId, number>;
      ADVISORS_LIST.forEach((adv) => {
        scaledScores[adv.id] = Number(
          Math.max(1, Math.min(10, (baseScores[adv.id] || w.balanceScore) * ratio)).toFixed(1)
        );
      });
      const wkSum = computeCanonicalBalanceSummary(scaledScores);
      return {
        id: `w${w.weekNumber}`,
        name: `الأسبوع ${w.weekNumber}`,
        subtitle: w.dateRange,
        averageScore: wkSum.averageScore,
        scores: scaledScores,
        completedHabits: Math.round((w.weeklyHabitCompletion / 100) * 32),
        notes: w.reflection,
        topArea: wkSum.strongest?.title || '—',
        bottleneckArea: wkSum.bottleneck?.title || '—',
        isCurrent: i === arr.length - 1,
      };
    });

    const yearPeriods: UnifiedAnalyticsPeriodItem[] = [
      {
        ...normalizeMonthItemWithCanonicalMetrics(ONE_YEAR_MONTHLY_HISTORY[0]),
        id: 'y_start',
        name: 'بداية المسار (ديسمبر 2025)',
        subtitle: 'مرحلة التأسيس الأولى',
        completedHabits: 140,
        notes: ONE_YEAR_MONTHLY_HISTORY[0].highlight,
      },
      {
        ...syncedDemoMonths[Math.floor(syncedDemoMonths.length / 2)],
        id: 'y_mid',
        name: 'منتصف العام (2026)',
        subtitle: 'مرحلة البناء والاستقرار',
        completedHabits: 260,
        notes: syncedDemoMonths[Math.floor(syncedDemoMonths.length / 2)].highlight,
      },
      {
        ...syncedDemoMonths[syncedDemoMonths.length - 1],
        id: 'y_current',
        name: 'الأداء الحالي (2026)',
        subtitle: 'الوضع الحالي في وضع المحكّمين',
        completedHabits: totalTasks,
        notes: syncedDemoMonths[syncedDemoMonths.length - 1].highlight,
        isCurrent: true,
      },
    ];

    return {
      isDemoData: true,
      hasExplicitDemoToggle: true,
      canonical,
      hasMultiPeriodTrend: demoTrend.hasMultiPeriodTrend,
      assessedPeriodCount: demoTrend.assessedCount,
      growthPercent: demoTrend.growthPercent,
      growthFormatted: demoTrend.growthFormatted,
      previousStepDelta: demoTrend.previousStepDelta,
      trendFormulaCaption: demoTrend.formulaCaption,
      monthlySeries: syncedDemoMonths,
      weeklySeries: RECENT_WEEKS_ANALYSIS,
      trendChartBars: demoTrendBars,
      totalCompletedTasks: totalTasks,
      latestWeeklyHabitCompletion: latestWeek?.weeklyHabitCompletion ?? null,
      comparisonPools: {
        weeks: weekPeriods,
        months: monthPeriods,
        years: yearPeriods,
      },
    };
  }

  // LIVE USER SESSION: Zero mock data — strictly derived from live evaluated dimensions & stored snapshots
  const storedSnapshots = loadStoredAssessmentSnapshots();
  const normalizedLiveScores = {} as Record<LifeAreaId, number>;
  ADVISORS_LIST.forEach((adv) => {
    const val = Number(scores?.[adv.id]);
    normalizedLiveScores[adv.id] = Number.isFinite(val) && val > 0 ? Number(val.toFixed(1)) : 0;
  });

  const now = new Date();
  const { monthKey, monthLabel, shortDateLabel } = formatArabicMonthYear(now);
  const currentLiveMonth: MonthData | null =
    canonical.evaluatedCount > 0
      ? {
          month: monthKey,
          monthName: `${monthLabel} (الحالي)`,
          averageScore: canonical.averageScore,
          highlight: `نقطة الارتكاز: ${canonical.strongest?.title || '—'} • أولوية التحسين: ${canonical.bottleneck?.title || '—'}`,
          completedTasks: completedPlanTasksCount,
          topArea: canonical.strongest?.title || '—',
          bottleneckArea: canonical.bottleneck?.title || '—',
          scores: normalizedLiveScores,
        }
      : null;

  // Build authentic monthly timeline strictly from saved snapshots + live evaluation
  const todayDateKey = now.toISOString().slice(0, 10);
  const historicalMonths: MonthData[] = storedSnapshots
    .filter((s) => s.id !== `snap_${todayDateKey}`)
    .map((s) => {
      const snapSummary = computeCanonicalBalanceSummary(s.scores);
      return {
        month: s.monthKey,
        monthName: s.label || s.monthLabel,
        averageScore: snapSummary.evaluatedCount > 0 ? snapSummary.averageScore : s.averageScore,
        highlight: `أعلى مجال: ${snapSummary.strongest?.title || s.topAreaTitle} • عنق الزجاجة: ${snapSummary.bottleneck?.title || s.bottleneckAreaTitle}`,
        completedTasks: s.completedTasks || 0,
        topArea: snapSummary.strongest?.title || s.topAreaTitle,
        bottleneckArea: snapSummary.bottleneck?.title || s.bottleneckAreaTitle,
        scores: s.scores,
      };
    });

  const liveMonthlySeries: MonthData[] = currentLiveMonth
    ? [...historicalMonths, currentLiveMonth]
    : historicalMonths;

  const calendarMonths = getRollingCalendarMonths(now, 6);
  const distinctKeys = new Set(liveMonthlySeries.map((m) => m.month));

  let liveTrendBars: TimeSeriesBarPoint[];
  if (distinctKeys.size <= 1 && liveMonthlySeries.length > 1) {
    // Multiple real evaluation cycles within the current month: show earlier unassessed calendar months + each cycle chronologically
    const recentCycles = liveMonthlySeries.slice(-6);
    const padCount = Math.max(0, 6 - recentCycles.length);
    const padBars: TimeSeriesBarPoint[] = calendarMonths.slice(0, padCount).map((cm) => ({
      key: `unassessed_${cm.monthKey}`,
      label: cm.shortLabel,
      fullLabel: cm.monthLabel,
      averageScore: null,
      isAssessed: false,
      isCurrent: false,
      topArea: '—',
      bottleneckArea: '—',
    }));
    const cycleBars: TimeSeriesBarPoint[] = recentCycles.map((m, idx, arr) => ({
      key: `${m.month}_cycle_${idx}`,
      label: idx === arr.length - 1 ? calendarMonths[calendarMonths.length - 1].shortLabel : `دورة ${idx + 1}`,
      fullLabel: m.monthName,
      averageScore: Number(m.averageScore.toFixed(1)),
      isAssessed: m.averageScore > 0,
      isCurrent: idx === arr.length - 1,
      topArea: m.topArea,
      bottleneckArea: m.bottleneckArea,
    }));
    liveTrendBars = [...padBars, ...cycleBars];
  } else {
    const byMonthKey = new Map<string, MonthData>();
    liveMonthlySeries.forEach((m) => {
      byMonthKey.set(m.month, m);
    });
    liveTrendBars = calendarMonths.map((cm) => {
      const matched = byMonthKey.get(cm.monthKey);
      const hasScore = Boolean(matched && Number.isFinite(matched.averageScore) && matched.averageScore > 0);
      return {
        key: cm.monthKey,
        label: cm.shortLabel,
        fullLabel: matched ? matched.monthName : cm.monthLabel,
        averageScore: hasScore ? Number(matched!.averageScore.toFixed(1)) : null,
        isAssessed: hasScore,
        isCurrent: cm.isCurrent,
        topArea: matched?.topArea || '—',
        bottleneckArea: matched?.bottleneckArea || '—',
      };
    });
  }

  const liveTrend = computeWindowTrendSummary(liveTrendBars, canonical.evaluatedCount > 0);

  // Weekly series derived purely from user's real earned 30-day plan progress (no synthetic 0% adherence unless earned)
  const liveWeeklySeries: WeekData[] = [];
  let earnedLatestWeeklyCompletion: number | null = null;

  if (
    userHasEarnedActivity &&
    liveUserPlan &&
    Array.isArray(liveUserPlan.days) &&
    liveUserPlan.days.length > 0 &&
    canonical.evaluatedCount > 0
  ) {
    [1, 2, 3, 4].forEach((wkNum) => {
      const wkDays = liveUserPlan.days.filter((d) => d.weekNumber === wkNum);
      let wkCompleted = 0;
      let wkLogged = 0;
      let wkTotal = 0;
      wkDays.forEach((d) => {
        const goalsList =
          Array.isArray(d.dailyGoals) && d.dailyGoals.length > 0
            ? d.dailyGoals
            : [{ isCompleted: d.isCompleted, status: d.isCompleted ? 'completed' : 'pending' }];
        wkTotal += goalsList.length;
        wkCompleted += goalsList.filter((g) => g.status === 'completed' || (!g.status && g.isCompleted)).length;
        wkLogged += goalsList.filter(
          (g) => g.status === 'completed' || g.status === 'missed' || (!g.status && g.isCompleted)
        ).length;
      });
      if (wkLogged > 0) {
        const wkPct = wkTotal > 0 ? Math.round((wkCompleted / wkTotal) * 100) : 0;
        earnedLatestWeeklyCompletion = wkPct;
        liveWeeklySeries.push({
          weekNumber: wkNum,
          dateRange: `الأسبوع ${wkNum} من خطة 30 يوماً`,
          balanceScore: canonical.averageScore,
          weeklyHabitCompletion: wkPct,
          hasEarnedAdherence: true,
          reflection: `أتممت فعلياً ${wkCompleted} من أصل ${wkTotal} مهمة في هذا الأسبوع مع تركيز أساسي على ${canonical.bottleneck?.title || 'توازنك'}.`,
          wins:
            canonical.strongest
              ? [`استقرار ${canonical.strongest.title} بدرجة ${canonical.strongest.score.toFixed(1)} / 10`]
              : [],
          challenges:
            canonical.bottleneck
              ? [`معالجة أولوية ${canonical.bottleneck.title} (${canonical.bottleneck.score.toFixed(1)} / 10)`]
              : [],
        });
      }
    });
  } else if (canonical.evaluatedCount > 0) {
    liveWeeklySeries.push({
      weekNumber: 1,
      dateRange: `الدورة الحالية (${shortDateLabel})`,
      balanceScore: canonical.averageScore,
      weeklyHabitCompletion: 0,
      hasEarnedAdherence: false,
      reflection: `التقييم التأسيسي الفعلي بمعدل ${canonical.averageScoreFormatted} / 10 عبر ${canonical.evaluatedCount} محطات.`,
      wins: canonical.strongest
        ? [`أقوى أبعادك حالياً: ${canonical.strongest.title} (${canonical.strongest.score.toFixed(1)} / 10)`]
        : [],
      challenges: canonical.bottleneck
        ? [`أولوية التحسين: ${canonical.bottleneck.title} (${canonical.bottleneck.score.toFixed(1)} / 10)`]
        : [],
    });
  }

  const livePeriods: UnifiedAnalyticsPeriodItem[] = liveMonthlySeries.map((m, idx, arr) => ({
    id: `live_${m.month}_${idx}`,
    name: m.monthName,
    subtitle: idx === arr.length - 1 ? 'تقييمك الفعلي الحالي' : 'دورة تقييم سابقة',
    averageScore: m.averageScore,
    scores: m.scores,
    completedHabits: m.completedTasks,
    notes: m.highlight,
    topArea: m.topArea,
    bottleneckArea: m.bottleneckArea,
    isCurrent: idx === arr.length - 1,
  }));

  const liveWeekPeriods: UnifiedAnalyticsPeriodItem[] = liveWeeklySeries.map((w, idx, arr) => ({
    id: `live_wk_${w.weekNumber}`,
    name: `الأسبوع ${w.weekNumber}`,
    subtitle: w.dateRange,
    averageScore: canonical.averageScore,
    scores: normalizedLiveScores,
    completedHabits: completedPlanTasksCount,
    notes: w.reflection,
    topArea: canonical.strongest?.title || '—',
    bottleneckArea: canonical.bottleneck?.title || '—',
    isCurrent: idx === arr.length - 1,
  }));

  return {
    isDemoData: false,
    hasExplicitDemoToggle: false,
    canonical,
    hasMultiPeriodTrend: liveTrend.hasMultiPeriodTrend,
    assessedPeriodCount: liveTrend.assessedCount,
    growthPercent: liveTrend.growthPercent,
    growthFormatted: liveTrend.growthFormatted,
    previousStepDelta: liveTrend.previousStepDelta,
    trendFormulaCaption: liveTrend.formulaCaption,
    monthlySeries: liveMonthlySeries,
    weeklySeries: liveWeeklySeries,
    trendChartBars: liveTrendBars,
    totalCompletedTasks: completedPlanTasksCount,
    latestWeeklyHabitCompletion: earnedLatestWeeklyCompletion,
    comparisonPools: {
      weeks: liveWeekPeriods,
      months: livePeriods,
      years: livePeriods,
    },
  };
}
