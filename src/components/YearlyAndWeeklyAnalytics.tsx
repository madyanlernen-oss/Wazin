import React, { useState, useEffect, useRef } from 'react';
import {
  Calendar,
  BarChart3,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  CalendarDays,
  Zap,
} from 'lucide-react';
import { ADVISORS_LIST } from '../data/advisorsData';
import { LIFE_DOMAINS } from '../data/lifeDomains';
import { isolateNumbersInText } from './FormattedChatMessage';
import { DataOriginBadge, DataStateBanner } from './DataOriginBadge';
import { ONE_YEAR_MONTHLY_HISTORY, RECENT_WEEKS_ANALYSIS } from '../data/demoAnalytics';
import { LifeAreaId, MonthData, WeekData } from '../types/lifeBalance';
import { localizeDomainText } from '../utils/arabicDomainLabels';
import {
  computeCanonicalBalanceSummary,
  computeWindowTrendSummary,
  UnifiedAnalyticsDataset,
} from '../utils/lifeBalanceMetrics';

export interface YearlyAndWeeklyAnalyticsProps {
  monthlyHistory?: MonthData[];
  weeklyReports?: WeekData[];
  unifiedDataset?: UnifiedAnalyticsDataset;
  isDemoMode?: boolean;
  explicitDemoPreview?: boolean;
  onToggleDemoPreview?: () => void;
}

interface ComputedMonthItem {
  raw: MonthData;
  formattedMonthYear: string;
  formattedMonthOnly: string;
  isCurrent: boolean;
  computedAverageScore: number;
  topArea: string;
  bottleneckArea: string;
}

/**
 * Format week range from ISO start date (YYYY-MM-DD) or fallback string
 */
function formatWeekRange(startDateStr?: string, fallbackRange?: string): string {
  if (!startDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(startDateStr)) {
    return (fallbackRange || '').replace(/\s*\(الأسبوع الحالي\)\s*/g, '');
  }
  try {
    const start = new Date(`${startDateStr}T00:00:00Z`);
    const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
    const dayFmt = new Intl.DateTimeFormat('ar-u-ca-gregory', { day: 'numeric' });
    const monthFmt = new Intl.DateTimeFormat('ar-u-ca-gregory', { month: 'long' });
    const yearFmt = new Intl.DateTimeFormat('ar-u-ca-gregory', { year: 'numeric' });

    const startDay = dayFmt.format(start);
    const endDay = dayFmt.format(end);
    const startMonth = monthFmt.format(start);
    const endMonth = monthFmt.format(end);
    const year = yearFmt.format(end);

    if (startMonth === endMonth) {
      return `${startDay} - ${endDay} ${startMonth} ${year}`;
    }
    return `${startDay} ${startMonth} - ${endDay} ${endMonth} ${year}`;
  } catch {
    return (fallbackRange || '').replace(/\s*\(الأسبوع الحالي\)\s*/g, '');
  }
}

/**
 * Dynamically computes month metrics from raw scores rather than trusting stored fields
 */
function computeMonthMetrics(month: MonthData, isCurrent: boolean): ComputedMonthItem {
  const scoresObj = month.scores || ({} as Record<LifeAreaId, number>);
  const entries = Object.entries(scoresObj) as [LifeAreaId, number][];

  let avg = month.averageScore || 0;
  let topName = month.topArea || '—';
  let botName = month.bottleneckArea || '—';

  if (entries.length > 0) {
    const sum = entries.reduce((acc, [, val]) => acc + val, 0);
    avg = Number((sum / entries.length).toFixed(1));

    let maxVal = -Infinity;
    let minVal = Infinity;
    let topId: LifeAreaId = entries[0][0];
    let botId: LifeAreaId = entries[0][0];

    for (const [id, val] of entries) {
      if (val > maxVal) {
        maxVal = val;
        topId = id;
      }
      if (val < minVal) {
        minVal = val;
        botId = id;
      }
    }

    topName = LIFE_DOMAINS.find((d) => d.id === topId)?.name || month.topArea;
    botName = LIFE_DOMAINS.find((d) => d.id === botId)?.name || month.bottleneckArea;
  }

  let formattedMonthYear = month.monthName || month.month;
  let formattedMonthOnly = month.monthName?.split(' ')[0] || month.month;

  if (/^\d{4}-\d{2}/.test(month.month)) {
    try {
      const d = new Date(`${month.month.slice(0, 7)}-01T00:00:00Z`);
      formattedMonthYear = new Intl.DateTimeFormat('ar-u-ca-gregory', {
        month: 'long',
        year: 'numeric',
      }).format(d);
      formattedMonthOnly = new Intl.DateTimeFormat('ar-u-ca-gregory', {
        month: 'long',
      }).format(d);
    } catch {
      // Keep fallbacks
    }
  }

  return {
    raw: month,
    formattedMonthYear,
    formattedMonthOnly,
    isCurrent,
    computedAverageScore: avg,
    topArea: topName,
    bottleneckArea: botName,
  };
}

/**
 * Compute annual stability label from standard deviation of monthly scores
 */
function computeStabilityLabel(monthlyScores: number[]): string {
  if (monthlyScores.length < 2) return 'ممتاز';
  const mean = monthlyScores.reduce((a, b) => a + b, 0) / monthlyScores.length;
  const variance = monthlyScores.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / monthlyScores.length;
  const stdDev = Math.sqrt(variance);

  if (stdDev < 1.0) return 'ممتاز';
  if (stdDev < 1.6) return 'جيد جداً';
  if (stdDev < 2.2) return 'متوسط';
  return 'متفاوت';
}

export const YearlyAndWeeklyAnalytics: React.FC<YearlyAndWeeklyAnalyticsProps> = ({
  monthlyHistory,
  weeklyReports,
  unifiedDataset,
  isDemoMode = false,
  explicitDemoPreview = false,
  onToggleDemoPreview,
}) => {
  const [selectedView, setSelectedView] = useState<'yearly' | 'weekly'>('yearly');
  const tabListRef = useRef<HTMLDivElement>(null);

  // Strictly isolate mock history behind explicit demo mode or explicit user preview toggle
  const showDemoData = Boolean(
    unifiedDataset ? unifiedDataset.isDemoData : isDemoMode || explicitDemoPreview
  );
  const isDemo = showDemoData;

  const rawMonthlyData =
    monthlyHistory && monthlyHistory.length > 0
      ? monthlyHistory
      : unifiedDataset
        ? unifiedDataset.monthlySeries
        : showDemoData
          ? ONE_YEAR_MONTHLY_HISTORY
          : [];
  const rawWeeklyData =
    weeklyReports && weeklyReports.length > 0
      ? weeklyReports
      : unifiedDataset
        ? unifiedDataset.weeklySeries
        : showDemoData
          ? RECENT_WEEKS_ANALYSIS
          : [];

  // Derive month items with calculated metrics from Single Source of Truth
  const computedMonths: ComputedMonthItem[] = rawMonthlyData.map((m, idx) => {
    const computed = computeMonthMetrics(m, idx === rawMonthlyData.length - 1);
    const canonicalMonth = computeCanonicalBalanceSummary(m.scores);
    return {
      ...computed,
      computedAverageScore:
        canonicalMonth.evaluatedCount > 0
          ? canonicalMonth.averageScore
          : computed.computedAverageScore,
      topArea: canonicalMonth.strongest?.title || computed.topArea,
      bottleneckArea: canonicalMonth.bottleneck?.title || computed.bottleneckArea,
    };
  });

  const [activeMonthIdx, setActiveMonthIdx] = useState<number>(Math.max(0, computedMonths.length - 1));
  useEffect(() => {
    if (computedMonths.length > 0) {
      setActiveMonthIdx(computedMonths.length - 1);
    } else {
      setActiveMonthIdx(0);
    }
  }, [computedMonths.length, showDemoData]);
  const safeActiveIdx = computedMonths.length > 0 ? Math.max(0, Math.min(activeMonthIdx, computedMonths.length - 1)) : 0;
  const activeMonth = computedMonths[safeActiveIdx];

  // Derived Summary Numbers via canonical window trend helper (skips unassessed slots cleanly)
  const monthlyWindowTrend = computeWindowTrendSummary(
    computedMonths.map((item) => ({
      key: item.raw.month,
      label: item.formattedMonthOnly,
      fullLabel: item.formattedMonthYear,
      averageScore: item.computedAverageScore > 0 ? item.computedAverageScore : null,
      isAssessed: item.computedAverageScore > 0,
      isCurrent: item.isCurrent,
      topArea: item.topArea,
      bottleneckArea: item.bottleneckArea,
    })),
    computedMonths.length > 0
  );
  const initialMonth = computedMonths[0];
  const currentMonth = computedMonths[computedMonths.length - 1];
  const initialScore = monthlyWindowTrend.baselinePoint?.averageScore ?? initialMonth?.computedAverageScore ?? 0;
  const currentScore = monthlyWindowTrend.latestPoint?.averageScore ?? currentMonth?.computedAverageScore ?? 0;

  const hasMultiPeriodGrowth = monthlyWindowTrend.hasMultiPeriodTrend;
  const growthVal = monthlyWindowTrend.growthPercent;
  const growthFormatted = monthlyWindowTrend.growthFormatted;
  const trendCaption = monthlyWindowTrend.formulaCaption;

  const totalTasks =
    unifiedDataset && !monthlyHistory?.length
      ? unifiedDataset.totalCompletedTasks
      : rawMonthlyData.reduce((sum, m) => sum + (m.completedTasks || 0), 0);

  const stabilityLabel =
    computedMonths.length < 2
      ? 'دورة تأسيسية'
      : computeStabilityLabel(computedMonths.map((m) => m.computedAverageScore));

  // Handle accessible keyboard arrow navigation for tablist
  const handleTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedView((prev) => {
        const next = prev === 'yearly' ? 'weekly' : 'yearly';
        setTimeout(() => {
          const nextBtnId = next === 'yearly' ? 'tab-yearly' : 'tab-weekly';
          document.getElementById(nextBtnId)?.focus();
        }, 0);
        return next;
      });
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelectedView('yearly');
      setTimeout(() => {
        document.getElementById('tab-yearly')?.focus();
      }, 0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSelectedView('weekly');
      setTimeout(() => {
        document.getElementById('tab-weekly')?.focus();
      }, 0);
    }
  };

  return (
    <div className="bg-white dark:bg-[#112028] border border-slate-200/90 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6 transition-colors">
      {/* Header and Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800/80">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B6E72]/10 dark:bg-cyan-500/10 text-[#0B6E72] dark:text-cyan-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
              {isDemo ? 'سجل التحليلات التراكمية (مثال تجريبي)' : 'سجل التحليلات التراكمية الفعلية'}
            </div>

            <DataOriginBadge
              variant={
                isDemo
                  ? 'demo'
                  : computedMonths.length === 0
                    ? 'empty'
                    : !hasMultiPeriodGrowth && totalTasks === 0
                      ? 'live_new'
                      : 'live_earned'
              }
            />
            {!isDemoMode && onToggleDemoPreview && (
              <button
                type="button"
                onClick={onToggleDemoPreview}
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                  explicitDemoPreview
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                    : 'bg-slate-50 dark:bg-[#0B161C] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0B6E72] dark:hover:border-cyan-400'
                }`}
              >
                {explicitDemoPreview ? 'العودة لبياناتي الحقيقية' : 'معاينة مثال تجريبي (12 شهراً)'}
              </button>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white transition-colors">
            {isDemo ? 'تحليلات التوازن الأسبوعية والشهرية (تجريبي)' : 'تحليلات التوازن الأسبوعية والشهرية'}
          </h2>
          <p className="text-xs text-[#475569] dark:text-slate-300 mt-1 font-medium leading-relaxed transition-colors">
            {isDemo
              ? 'عرض استرشادي لتطور المؤشرات عبر 12 شهراً وآخر الأسابيع في وضع المحاكاة.'
              : 'مشتقة مباشرة من تقييماتك الفعلية المعتمدة ومهام خطتك دون أي بيانات وهمية.'}
          </p>
        </div>

        {/* Tab Toggle */}
        <div
          ref={tabListRef}
          role="tablist"
          aria-label="نوع التحليلات"
          onKeyDown={handleTabKeyDown}
          className="inline-flex p-1 bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 rounded-2xl self-start sm:self-center"
        >
          <button
            id="tab-yearly"
            role="tab"
            type="button"
            aria-selected={selectedView === 'yearly'}
            aria-controls="panel-yearly"
            tabIndex={selectedView === 'yearly' ? 0 : -1}
            onClick={() => setSelectedView('yearly')}
            className={`px-4 py-2 rounded-xl text-xs font-bold motion-safe:transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 ${
              selectedView === 'yearly'
                ? 'bg-[#0B6E72] dark:bg-[#0E7490] text-white shadow-xs'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isDemo ? 'السجل السنوي (12 شهراً - تجريبي)' : 'سجل دوراتك التراكمي'}</span>
          </button>
          <button
            id="tab-weekly"
            role="tab"
            type="button"
            aria-selected={selectedView === 'weekly'}
            aria-controls="panel-weekly"
            tabIndex={selectedView === 'weekly' ? 0 : -1}
            onClick={() => setSelectedView('weekly')}
            className={`px-4 py-2 rounded-xl text-xs font-bold motion-safe:transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 ${
              selectedView === 'weekly'
                ? 'bg-[#0B6E72] dark:bg-[#0E7490] text-white shadow-xs'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            <span>التقارير الأسبوعية</span>
          </button>
        </div>
      </div>

      {(isDemo || computedMonths.length === 0 || (computedMonths.length <= 1 && totalTasks === 0)) && (
        <DataStateBanner
          mode={isDemo ? 'demo' : computedMonths.length === 0 ? 'empty' : 'minimal_live'}
          completedDomainsCount={unifiedDataset?.canonical.evaluatedCount ?? 0}
          assessedPeriodsCount={computedMonths.length}
          totalCompletedTasks={totalTasks}
          isDemoMode={isDemoMode}
          explicitDemoPreview={explicitDemoPreview}
          onToggleDemoPreview={onToggleDemoPreview}
        />
      )}

      {/* VIEW 1: LONGITUDINAL / CURRENT TIMELINE */}
      {selectedView === 'yearly' && (
        <div
          id="panel-yearly"
          role="tabpanel"
          aria-labelledby="tab-yearly"
          tabIndex={0}
          className="space-y-6 motion-safe:animate-fadeIn focus-visible:outline-none"
        >
          {computedMonths.length === 0 ? (
            <div className="p-8 rounded-3xl bg-slate-50 dark:bg-[#0B161C] border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
              <p className="text-sm font-black text-[#0F172A] dark:text-white">
                لا توجد بيانات تقييم مسجلة بعد لعرض المخطط الزمني
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-md mx-auto">
                ستظهر هنا مؤشراتك ومقارناتك التراكمية تلقائياً فور تقييم أول محطة في عجلة حياتك.
              </p>
              {!isDemoMode && onToggleDemoPreview && (
                <button
                  type="button"
                  onClick={onToggleDemoPreview}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-[#112028] border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0B6E72] dark:text-cyan-300 hover:border-[#0B6E72] cursor-pointer"
                >
                  معاينة مثال تجريبي (12 شهراً)
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Quick Metrics Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 dark:bg-[#0B161C] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                  <span className="text-xs font-semibold text-[#475569] dark:text-slate-300 block">
                    {hasMultiPeriodGrowth ? `نقطة البداية (${initialMonth?.formattedMonthYear || '—'})` : 'الدورة الحالية'}
                  </span>
                  <span className="text-2xl font-black text-[#334155] dark:text-slate-200 tabular-nums block">
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                      {initialScore.toFixed(1)} / 10
                    </span>
                  </span>
                </div>
                <div className="bg-slate-50 dark:bg-[#0B161C] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                  <span className="text-xs font-semibold text-[#475569] dark:text-slate-300 block">
                    النتيجة الحالية ({currentMonth?.formattedMonthYear || '—'})
                  </span>
                  <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums block">
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                      {currentScore.toFixed(1)} / 10
                    </span>
                  </span>
                </div>
                <div className="bg-slate-50 dark:bg-[#0B161C] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                  <span className="text-xs font-semibold text-[#475569] dark:text-slate-300 block">معدل النمو الزمني</span>
                  {hasMultiPeriodGrowth && growthVal !== null ? (
                    <span
                      className={`text-2xl font-black flex items-center gap-1 tabular-nums ${
                        growthVal >= 0
                          ? 'text-[#0B6E72] dark:text-cyan-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                      dir="ltr"
                    >
                      <ArrowUpRight
                        className={`w-6 h-6 ${
                          growthVal >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400 rotate-90'
                        }`}
                        aria-hidden="true"
                      />
                      <span dir="ltr" className="[unicode-bidi:isolate]">{growthFormatted}</span>
                    </span>
                  ) : (
                    <span className="text-sm font-black text-[#0B6E72] dark:text-cyan-300 block pt-1">
                      {growthFormatted}
                    </span>
                  )}
                  <span className="text-[11px] text-[#475569] dark:text-slate-300 font-medium block leading-relaxed">
                    {isolateNumbersInText(trendCaption)}
                  </span>
                </div>
            <div className="bg-slate-50 dark:bg-[#0B161C] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <span className="text-xs font-semibold text-[#475569] dark:text-slate-300 block">
                {isDemo ? 'المهام المنجزة (نموذج تجريبي)' : 'مهام خطتك المنجزة فعلياً'}
              </span>
              <span className="text-2xl font-black text-amber-600 dark:text-[#FBBF24] block">
                <span dir="ltr" className="[unicode-bidi:isolate]">{totalTasks}</span> مهمة
              </span>
              {!isDemo && totalTasks === 0 && (
                <span className="text-[11px] text-[#475569] dark:text-slate-300 font-medium block leading-relaxed">
                  يُحتسب فقط من إنجازك المسجل في خطة 30 يوماً
                </span>
              )}
            </div>
          </div>

          {/* Monthly Progression Chart (SVG / HTML Bars) */}
          <div className="bg-slate-50 dark:bg-[#0B161C] p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#0F172A] dark:text-white">
              <span className="flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#0B6E72] dark:text-cyan-400" aria-hidden="true" />
                مخطط نمو معدل التوازن عبر شهور السنة (اختر شهراً للتفاصيل):
              </span>
              <span className="text-xs font-semibold text-[#475569] dark:text-slate-300">
                معدل الاستقرار السنوي: {stabilityLabel}
              </span>
            </div>

            <div
              role="group"
              aria-label="مخطط نمو معدل التوازن الشهري"
              className="flex sm:grid sm:grid-cols-12 gap-2 pt-4 items-end h-44 overflow-x-auto sm:overflow-x-visible pb-2 sm:pb-0 scrollbar-none"
            >
              {computedMonths.map((item, idx) => {
                const isSelected = idx === safeActiveIdx;
                // Full 0-10 scale clamping
                const heightPercent = Math.max(0, Math.min(100, (item.computedAverageScore / 10) * 100));

                return (
                  <button
                    key={item.raw.month || idx}
                    type="button"
                    onClick={() => setActiveMonthIdx(idx)}
                    aria-pressed={isSelected}
                    aria-label={`${item.formattedMonthYear}، المعدل ${item.computedAverageScore.toFixed(1)} من 10`}
                    className="flex flex-col items-center gap-1.5 h-full justify-end group motion-safe:transition-all cursor-pointer flex-shrink-0 min-w-[44px] sm:min-w-0 sm:w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B161C] rounded-xl p-0.5"
                  >
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        isSelected
                          ? 'text-[#0B6E72] dark:text-cyan-400'
                          : 'text-[#475569] dark:text-slate-300 group-hover:text-[#0F172A] dark:group-hover:text-white'
                      }`}
                    >
                      <span dir="ltr" className="[unicode-bidi:isolate]">{item.computedAverageScore.toFixed(1)}</span>
                    </span>
                    <div className="w-full bg-slate-200/70 dark:bg-slate-800/80 rounded-t-xl overflow-hidden h-28 flex items-end">
                      <div
                        className={`w-full rounded-t-xl motion-safe:transition-all duration-300 ${
                          isSelected
                            ? 'bg-[#0B6E72] dark:bg-cyan-500 shadow-md shadow-[#0B6E72]/30 dark:shadow-cyan-500/30'
                            : 'bg-amber-500/50 dark:bg-amber-500/40 group-hover:bg-amber-500'
                        }`}
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                    <span
                      className={`text-xs font-semibold truncate w-full text-center ${
                        isSelected
                          ? 'text-[#0B6E72] dark:text-cyan-400 font-black'
                          : 'text-[#475569] dark:text-slate-300'
                      }`}
                    >
                      {item.formattedMonthOnly}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Month Deep-Dive Card */}
          {activeMonth && (
            <div className="bg-white dark:bg-[#112028] border-2 border-[#0B6E72]/30 dark:border-cyan-500/30 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#0B6E72] dark:bg-[#0E7490] text-white font-black text-lg flex items-center justify-center shadow-xs tabular-nums">
                    <span dir="ltr" className="[unicode-bidi:isolate]">{activeMonth.computedAverageScore.toFixed(1)}</span>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-[#0F172A] dark:text-white">
                      {activeMonth.formattedMonthYear} {activeMonth.isCurrent ? '(الشهر الحالي)' : ''}
                    </h3>
                    <p className="text-xs text-[#475569] dark:text-slate-300 font-medium leading-relaxed mt-0.5">{activeMonth.raw.highlight}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/50">
                    الأعلى: {activeMonth.topArea}
                  </span>
                  <span className="text-amber-800 dark:text-[#FBBF24] bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800/50">
                    عنق الزجاجة: {localizeDomainText(activeMonth.bottleneckArea)}
                  </span>
                </div>
              </div>

              {/* 8 Areas Scores in Selected Month */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                {ADVISORS_LIST.map((advisor) => {
                  const sc = activeMonth.raw.scores?.[advisor.id] || 0;
                  const domainMeta = LIFE_DOMAINS.find((d) => d.id === advisor.id);
                  const domainShortName = domainMeta?.name || advisor.title;
                  const strongColor = domainMeta?.strongColor || '#0B6E72';

                  return (
                    <div
                      key={advisor.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-base" aria-hidden="true">{advisor.avatarSvg}</span>
                        <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                          {domainShortName}
                        </span>
                      </div>
                      <span
                        className="text-xs font-black tabular-nums"
                        dir="ltr"
                        style={
                          {
                            color: strongColor,
                            unicodeBidi: 'isolate',
                            '--dark-domain-theme': advisor.themeColor,
                          } as React.CSSProperties
                        }
                      >
                        <span dir="ltr" className="dark:text-[var(--dark-domain-theme)] inline-block [unicode-bidi:isolate]">
                          {sc.toFixed(1)} / 10
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
            </>
          )}
        </div>
      )}

      {/* VIEW 2: DETAILED WEEKLY REPORTS */}
      {selectedView === 'weekly' && (
        <div
          id="panel-weekly"
          role="tabpanel"
          aria-labelledby="tab-weekly"
          tabIndex={0}
          className="space-y-4 motion-safe:animate-fadeIn focus-visible:outline-none"
        >
          {rawWeeklyData.length === 0 ? (
            <div className="p-8 rounded-3xl bg-slate-50 dark:bg-[#0B161C] border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
              <p className="text-sm font-black text-[#0F172A] dark:text-white">
                لا توجد تقارير أسبوعية مسجلة بعد
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                أكمل تقييم محطاتك أو فعّل خطة الـ 30 يوماً لمتابعة تقاريرك الأسبوعية الحقيقية هنا.
              </p>
            </div>
          ) : rawWeeklyData.map((wk, idx) => {
            const isCurrentWeek = idx === rawWeeklyData.length - 1;
            const formattedRange = formatWeekRange(wk.startDate, wk.dateRange);

            return (
              <div
                key={wk.weekNumber}
                className="bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#0B6E72] dark:bg-[#0E7490] text-white flex items-center justify-center font-black text-xs tabular-nums">
                      <span dir="ltr" className="[unicode-bidi:isolate]">{wk.weekNumber}</span>
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-[#0F172A] dark:text-white flex items-center gap-2 flex-wrap">
                        <span>
                          الأسبوع <span dir="ltr" className="[unicode-bidi:isolate]">{wk.weekNumber}</span>{' '}
                          ({isolateNumbersInText(formattedRange)}) {isCurrentWeek ? '(الأسبوع الحالي)' : ''}
                        </span>
                        <DataOriginBadge
                          variant={isDemo ? 'demo' : wk.hasEarnedAdherence ? 'live_earned' : 'live_new'}
                          label={isDemo ? 'نموذج تجريبي' : wk.hasEarnedAdherence ? 'إنجاز فعلي' : 'تقييم حالي بدون مهام مسجلة'}
                        />
                      </h4>
                      <blockquote className="text-xs text-[#475569] dark:text-slate-300 italic mt-1 leading-relaxed">
                        «{isolateNumbersInText(wk.reflection)}»
                      </blockquote>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-start">
                      <span className="text-xs font-semibold text-[#475569] dark:text-slate-300 block">معدل التوازن</span>
                      <span className="text-base font-black text-[#0B6E72] dark:text-cyan-400 tabular-nums inline-block [unicode-bidi:isolate]" dir="ltr">
                        {wk.balanceScore.toFixed(1)} / 10
                      </span>
                    </div>
                    <div className="text-start ps-3 border-s border-slate-200/80 dark:border-slate-800">
                      <span className="text-xs font-semibold text-[#475569] dark:text-slate-300 block">
                        {isDemo ? 'انضباط العادات (نموذج)' : 'انضباط العادات المكتسب'}
                      </span>
                      {isDemo || wk.hasEarnedAdherence ? (
                        <span className="text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums inline-block [unicode-bidi:isolate]" dir="ltr">
                          {wk.weeklyHabitCompletion}%
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-[#475569] dark:text-slate-300 block pt-0.5">
                          لم تُسجَّل مهام بعد
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Wins and Challenges */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="bg-white dark:bg-[#112028] p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <span className="font-bold text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      انتصارات الأسبوع الصغيرة:
                    </span>
                    <ul className="space-y-1.5 text-[#334155] dark:text-slate-300">
                      {(wk.wins || []).map((win, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" aria-hidden="true" />
                          <span className="leading-relaxed">{win}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white dark:bg-[#112028] p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <span className="font-bold text-amber-800 dark:text-[#FBBF24] flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-600 dark:text-[#FBBF24]" aria-hidden="true" />
                      تحديات وتوصية التعديل:
                    </span>
                    <ul className="space-y-1.5 text-[#334155] dark:text-slate-300">
                      {(wk.challenges || []).map((ch, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 mt-1.5 flex-shrink-0" aria-hidden="true" />
                          <span className="leading-relaxed">{ch}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
