import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  User,
  Calendar,
  Briefcase,
  Target,
  Clock,
  History,
  GitCompare,
  Sparkles,
  CheckCircle2,
  ClipboardList,
  Layers,
  Award,
  TrendingUp,
} from 'lucide-react';
import { LifeAreaId, ThirtyDayPlanState, UserProfile } from '../types/lifeBalance';
import { ADVISORS_LIST } from '../data/advisorsData';
import { ComparisonScreen } from './ComparisonScreen';
import { YearlyAndWeeklyAnalytics } from '../components/YearlyAndWeeklyAnalytics';
import {
  buildUnifiedAnalyticsDataset,
  computeCanonicalBalanceSummary,
  loadStoredAssessmentSnapshots,
} from '../utils/lifeBalanceMetrics';
import { localizeDomainText } from '../utils/arabicDomainLabels';
import { DataOriginBadge } from '../components/DataOriginBadge';

export type PersonalAccountSection = 'all' | 'info' | 'history' | 'analytics';

interface PersonalAccountScreenProps {
  userProfile: UserProfile | null;
  scores: Record<LifeAreaId, number>;
  completedAdvisors?: LifeAreaId[];
  thirtyDayPlan?: ThirtyDayPlanState | null;
  isDemoMode?: boolean;
  initialSection?: PersonalAccountSection;
  onNavigateToDashboard: () => void;
  onNavigateToAssessment?: () => void;
  theme?: 'light' | 'dark';
}

function formatArabicDate(isoDate?: string): string {
  if (!isoDate) return 'مسجل محلياً';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  try {
    return new Intl.DateTimeFormat('ar-u-ca-gregory', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 10);
  }
}

export const PersonalAccountScreen: React.FC<PersonalAccountScreenProps> = ({
  userProfile,
  scores,
  completedAdvisors = [],
  thirtyDayPlan = null,
  isDemoMode = false,
  initialSection = 'all',
  onNavigateToDashboard,
  onNavigateToAssessment,
  theme = 'light',
}) => {
  const [activeSection, setActiveSection] = useState<PersonalAccountSection>(initialSection);
  const [explicitDemoPreview, setExplicitDemoPreview] = useState(false);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const canonical = computeCanonicalBalanceSummary(scores, completedAdvisors);
  const completedCount = canonical.evaluatedCount;
  const completionPct = canonical.completionPercent;
  const avatarInitial = Array.from((userProfile?.name || '').trim())[0] ?? 'و';

  const analyticsDataset = buildUnifiedAnalyticsDataset({
    scores,
    completedAdvisors,
    thirtyDayPlan,
    isDemoMode,
    explicitDemoPreview,
  });

  const liveSnapshots = loadStoredAssessmentSnapshots();
  const domainTitleMap = new Map(ADVISORS_LIST.map((a) => [a.id, a.title]));

  // Timeline records: live stored snapshots, or demo history months when in Demo Mode
  const historyRecords = isDemoMode
    ? [...analyticsDataset.comparisonPools.months]
        .reverse()
        .map((m, idx) => ({
          id: `demo_${m.id}`,
          dateLabel: m.subtitle || m.name,
          periodTitle: m.name,
          averageScore: m.averageScore,
          evaluatedCount: 8,
          topDomain: localizeDomainText(m.topArea),
          bottleneckDomain: localizeDomainText(m.bottleneckArea),
          completedTasks: m.completedHabits,
          isLatest: idx === 0,
        }))
    : [...liveSnapshots]
        .reverse()
        .map((snap, idx) => ({
          id: snap.id,
          dateLabel: snap.label || formatArabicDate(snap.recordedAt),
          periodTitle: snap.monthLabel || 'دورة التقييم الحالية',
          averageScore: snap.averageScore,
          evaluatedCount: snap.completedCount,
          topDomain: snap.topAreaTitle || (snap.topAreaId ? domainTitleMap.get(snap.topAreaId) || '—' : '—'),
          bottleneckDomain:
            snap.bottleneckAreaTitle ||
            (snap.bottleneckAreaId ? domainTitleMap.get(snap.bottleneckAreaId) || '—' : '—'),
          completedTasks: snap.completedTasks,
          isLatest: idx === 0,
        }));

  const contextItems = [
    {
      label: 'الفئة العمرية',
      value: userProfile?.ageGroup?.trim() || 'غير محدد بعد',
      icon: Calendar,
    },
    {
      label: 'الحالة المهنية',
      value:
        userProfile?.employmentStatus?.trim() ||
        userProfile?.workStatus?.trim() ||
        'غير محدد بعد',
      icon: Briefcase,
    },
    {
      label: 'المعالون والالتزامات',
      value: userProfile?.hasDependents?.trim() || 'غير محدد بعد',
      icon: User,
    },
    {
      label: 'مصدر واستقرار الدخل',
      value:
        userProfile?.incomeSource?.trim() ||
        userProfile?.incomeStability?.trim() ||
        'غير محدد بعد',
      icon: TrendingUp,
    },
    {
      label: 'التركيز الشخصي الحالي',
      value: userProfile?.currentFocus?.trim() || 'توازن مجالات الحياة الثمانية',
      icon: Target,
    },
  ];

  const sectionTabs: Array<{
    id: PersonalAccountSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'all', label: 'نظرة شاملة', icon: Layers },
    { id: 'info', label: 'معلومات الحساب والسياق الشخصي', icon: User },
    { id: 'history', label: 'سجل التقييمات السابقة', icon: History },
    { id: 'analytics', label: 'المقارنة والتحليلات', icon: GitCompare },
  ];

  const showInfo = activeSection === 'all' || activeSection === 'info';
  const showHistory = activeSection === 'all' || activeSection === 'history';
  const showAnalytics = activeSection === 'all' || activeSection === 'analytics';

  return (
    <div
      dir="rtl"
      className="min-h-[calc(100vh-4.5rem)] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 space-y-6 sm:space-y-8 bg-[#F4F8F7] dark:bg-[#071318] text-[#0F172A] dark:text-slate-100 transition-colors duration-300"
    >
      {/* Top Header & Back Button */}
      <div className="bg-white dark:bg-[#0E1D24] border border-slate-200/90 dark:border-[#1E343F] rounded-3xl p-5 sm:p-7 shadow-xs space-y-5 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onNavigateToDashboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-[#0B161C] hover:bg-slate-200/80 dark:hover:bg-[#162734] border border-slate-200 dark:border-slate-700/80 text-xs font-bold text-[#0F6E6E] dark:text-cyan-300 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span>العودة للوحة التحكم</span>
            </button>

            <div className="flex items-center gap-2.5 flex-wrap pt-1">
              <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white">
                الحساب الشخصي
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300">
              ملفك الشخصي وسياقك المحفوظ، سجل دورات التقييم السابقة، وأداة المقارنة والتحليلات التراكمية في مكان واحد.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            {onNavigateToAssessment && (
              <button
                type="button"
                onClick={onNavigateToAssessment}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#0F6E6E] hover:bg-[#0B5454] dark:bg-[#0891B2] dark:hover:bg-cyan-500 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" aria-hidden="true" />
                <span>{completedCount < 8 ? 'استكمال التقييم' : 'تحديث التقييم'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Internal Section Tabs */}
        <div
          role="tablist"
          aria-label="أقسام الحساب الشخصي"
          className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#F4F8F7] dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800"
        >
          {sectionTabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveSection(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0F6E6E] dark:bg-[#0891B2] text-white font-black shadow-xs'
                    : 'text-[#334155] dark:text-slate-300 hover:text-[#0F6E6E] dark:hover:text-cyan-300 hover:bg-white/80 dark:hover:bg-[#112028]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 1: معلومات الحساب والسياق الشخصي */}
      {showInfo && (
        <section
          aria-labelledby="profile-info-heading"
          className="bg-white dark:bg-[#0E1D24] border border-slate-200/90 dark:border-[#1E343F] rounded-3xl p-6 sm:p-7 shadow-xs space-y-6 transition-colors"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0F6E6E]/15 to-cyan-500/15 dark:from-cyan-500/20 dark:to-teal-500/10 border border-[#0F6E6E]/25 dark:border-cyan-500/30 text-[#0F6E6E] dark:text-cyan-300 font-black text-xl flex items-center justify-center flex-shrink-0 shadow-xs">
                {avatarInitial}
              </div>
              <div className="space-y-1">
                <h2
                  id="profile-info-heading"
                  className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white"
                >
                  معلومات الحساب والسياق الشخصي
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-slate-300">
                  <span className="font-bold text-[#0F172A] dark:text-slate-100">
                    {userProfile?.name || 'مستخدم وزان'}
                  </span>
                  <span>•</span>
                  <span>{userProfile?.email || 'حساب محلي محفوظ على جهازك'}</span>
                  {userProfile?.registeredAt && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span>انضم في {formatArabicDate(userProfile.registeredAt)}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Completion Progress & Overall Balance Summary Badge */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="px-3.5 py-2 rounded-2xl bg-[#F4F8F7] dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 flex items-center gap-2.5">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    completedCount >= 8 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#0F6E6E] dark:text-cyan-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="text-xs">
                  <span className="font-bold text-[#334155] dark:text-slate-300">تقدم التقييم: </span>
                  <span dir="ltr" className="font-mono font-black text-[#0F6E6E] dark:text-cyan-300">
                    {completedCount} / 8
                  </span>
                </div>
                <div className="w-16 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0F6E6E] dark:bg-cyan-400 transition-all duration-300"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
              </div>

              {completedCount > 0 && (
                <div className="px-3.5 py-2 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center gap-2 text-xs">
                  <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span className="font-bold text-emerald-900 dark:text-emerald-200">معدل التوازن:</span>
                  <span dir="ltr" className="font-mono font-black text-emerald-700 dark:text-emerald-300">
                    {canonical.averageScore.toFixed(1)} / 10
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Saved Personal Context Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {contextItems.map((item) => {
              const ItemIcon = item.icon;
              return (
                <div
                  key={item.label}
                  className="p-4 rounded-2xl bg-[#F7F6F2]/75 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#475569] dark:text-slate-400">
                    <ItemIcon className="w-3.5 h-3.5 text-[#0F6E6E] dark:text-cyan-400" aria-hidden="true" />
                    <span>{item.label}</span>
                  </div>
                  <p className="text-sm font-extrabold text-[#0F172A] dark:text-white leading-relaxed">
                    {item.value}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 2: سجل التقييمات السابقة */}
      {showHistory && (
        <section
          aria-labelledby="profile-history-heading"
          className="bg-white dark:bg-[#0E1D24] border border-slate-200/90 dark:border-[#1E343F] rounded-3xl p-6 sm:p-7 shadow-xs space-y-5 transition-colors"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800/80">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="profile-history-heading"
                  className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white flex items-center gap-2"
                >
                  <History className="w-4 h-4 text-[#0F6E6E] dark:text-cyan-400" aria-hidden="true" />
                  <span>سجل التقييمات السابقة</span>
                </h2>
                <DataOriginBadge
                  variant={
                    isDemoMode
                      ? 'live_earned'
                      : historyRecords.length === 0
                        ? 'empty'
                        : historyRecords.length === 1
                          ? 'live_new'
                          : 'live_earned'
                  }
                  label={
                    isDemoMode
                      ? 'سجل التقييمات المعتمدة'
                      : historyRecords.length === 0
                        ? 'بانتظار التقييم'
                        : historyRecords.length === 1
                          ? 'الدورة الأولى'
                          : 'سجل التقييمات الفعلية'
                  }
                />
              </div>
              <p className="text-xs text-[#475569] dark:text-slate-300">
                توثيق زمني لمعدلات توازنك والمحطات المكتملة عبر دورات التقييم المسجلة.
              </p>
            </div>
          </div>

          {historyRecords.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700/80 bg-[#F7F6F2]/60 dark:bg-[#0B161C]/70 p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0F6E6E]/10 dark:bg-cyan-500/15 text-[#0F6E6E] dark:text-cyan-300 mx-auto flex items-center justify-center">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-black text-[#0F172A] dark:text-white">
                {completedCount > 0
                  ? 'هذه هي دورة التقييم الأولى لك حتى الآن'
                  : 'لا توجد دورات تقييم سابقة مسجلة بعد'}
              </h3>
              <p className="text-xs text-[#475569] dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                {completedCount > 0
                  ? 'ستظهر هنا دورات تقييمك السابقة وتطور مؤشر توازنك تلقائياً عند تسجيل دورات جديدة أو أسبوعية.'
                  : 'بمجرد بدء تقييم المحطات الثمانية وحفظ درجاتك، سيتكوّن هنا سجل زمني يعرض تطور توازنك خطوة بخطوة.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {historyRecords.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-[#F7F6F2]/75 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                        item.isLatest
                          ? 'bg-[#0F6E6E]/10 dark:bg-cyan-500/15 border-[#0F6E6E]/30 dark:border-cyan-500/35 text-[#0F6E6E] dark:text-cyan-300'
                          : 'bg-white dark:bg-[#0E1D24] border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-[#0F172A] dark:text-white">
                          {item.periodTitle}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          ({item.dateLabel})
                        </span>
                        {item.isLatest && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                            الأحدث
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569] dark:text-slate-300">
                        <span>
                          الأقوى:{' '}
                          <strong className="text-emerald-700 dark:text-emerald-300">{item.topDomain}</strong>
                        </span>
                        <span>
                          يحتاج دعماً:{' '}
                          <strong className="text-amber-700 dark:text-amber-300">{item.bottleneckDomain}</strong>
                        </span>
                        {item.completedTasks > 0 && (
                          <span>المهام المنجزة: {item.completedTasks}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 self-end sm:self-center">
                    <span className="px-2.5 py-1 rounded-xl bg-white dark:bg-[#0E1D24] border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#334155] dark:text-slate-200">
                      <span dir="ltr" className="font-mono">{item.evaluatedCount}/8</span> محطة
                    </span>
                    <span
                      dir="ltr"
                      className="px-3 py-1 rounded-xl bg-[#0F6E6E] dark:bg-[#0891B2] text-white font-mono text-xs font-black shadow-2xs"
                    >
                      {item.averageScore.toFixed(1)} / 10
                    </span>
                  </div>
                </div>
              ))}

              {!isDemoMode && historyRecords.length === 1 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  ملاحظة: هذه هي دورتك المسجلة الحالية؛ ستُضاف أي دورات أسبوعية أو إعادة تقييم لاحقة إلى هذا السجل تلقائياً.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Section 3: تحليلات التوازن الأسبوعية والشهرية والمقارنة */}
      {showAnalytics && (
        <section aria-labelledby="profile-analytics-heading" className="space-y-6">
          <div className="flex items-center gap-2 px-1">
            <GitCompare className="w-4 h-4 text-[#0F6E6E] dark:text-cyan-400" aria-hidden="true" />
            <h2
              id="profile-analytics-heading"
              className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white"
            >
              المقارنة والتحليلات التفصيلية
            </h2>
          </div>

          <YearlyAndWeeklyAnalytics
            unifiedDataset={analyticsDataset}
            isDemoMode={isDemoMode}
            explicitDemoPreview={explicitDemoPreview}
          />

          <ComparisonScreen
            userProfile={userProfile}
            onNavigateToDashboard={onNavigateToDashboard}
            scores={scores}
            completedAdvisors={completedAdvisors}
            unifiedDataset={analyticsDataset}
            isDemoMode={isDemoMode}
            explicitDemoPreview={explicitDemoPreview}
            onToggleDemoPreview={() => setExplicitDemoPreview((prev) => !prev)}
            theme={theme}
            embedded
          />
        </section>
      )}
    </div>
  );
};
