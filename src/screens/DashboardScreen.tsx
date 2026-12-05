import React, { useState, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Target,
  MessageSquare,
  ClipboardEdit,
  ArrowLeft,
  Plus,
  Compass,
  CheckCircle,
  Play,
  HelpCircle,
  Check,
  Zap,
  AlertOctagon,
  Layers,
  RotateCcw,
  Lock,
  LayoutDashboard,
  BarChart3,
  ArrowUpRight,
  Flame,
  Trophy,
  Award,
  Gauge,
} from 'lucide-react';
import { ADVISORS_LIST } from '../data/advisorsData';
import {
  buildUnifiedAnalyticsDataset,
  computeCanonicalBalanceSummary,
} from '../utils/lifeBalanceMetrics';
import { RadarChart } from '../components/RadarChart';
import { DataOriginBadge, DataStateBanner } from '../components/DataOriginBadge';
import { DailyPulseCard } from '../components/reminders';
import {
  buildThirtyDayDailyPulse,
  loadReminderPreferences,
  ReminderPreferences,
} from '../utils/empatheticReminders';
import {
  localizeDomainText,
  prefixLamArabic,
  reconcileDirectorReportWithScores,
} from '../utils/arabicDomainLabels';
import {
  DirectorSummaryReport,
  EisenhowerQuadrant,
  LifeAreaId,
  ThirtyDayPlanState,
  UserProfile,
} from '../types/lifeBalance';
import {
  extractInsightsFromAnswers,
  getStoredDashboardTab,
  saveStoredDashboardTab,
  setCoordinatorUnlockedInStorage,
} from '../utils/storage';
import {
  extractUserDialogueTextsForArea,
  generateRealisticAreaGoals,
} from '../utils/realisticGoalsGenerator';
import { isolateNumbersInText } from '../components/FormattedChatMessage';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DirectorSummaryScreen } from './DirectorSummaryScreen';

export type DashboardTab = 'dashboard' | 'coordinator';

interface AnimatedCounterProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
}

const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
}) => {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const previousValueRef = useRef<number>(0);

  React.useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      previousValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startVal = previousValueRef.current;
    const targetVal = Number.isFinite(value) ? value : 0;
    const durationMs = 650;
    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (targetVal - startVal) * eased;
      setDisplayValue(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        previousValueRef.current = targetVal;
        setDisplayValue(targetVal);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const formatted = decimals > 0 ? displayValue.toFixed(decimals) : Math.round(displayValue).toString();
  return (
    <>
      {prefix}
      {formatted}
      {suffix}
    </>
  );
};

interface DashboardScreenProps {
  initialTab?: DashboardTab;
  activeTab?: DashboardTab;
  onSelectTab?: (tab: DashboardTab) => void;
  userProfile: UserProfile | null;
  scores: Record<LifeAreaId, number>;
  answers: Record<string, any>;
  goals: Record<LifeAreaId, string[]>;
  completedAdvisors?: LifeAreaId[];
  directorReport?: DirectorSummaryReport | null;
  onSaveDirectorReport?: (report: DirectorSummaryReport) => void;
  onSelectAdvisorChat: (advisorId: LifeAreaId) => void;
  onEditAdvisorEvaluation: (advisorId: LifeAreaId) => void;
  onNavigateToDirectorSummary?: () => void;
  onNavigateToThirtyDayPlan?: () => void;
  onOpenProfileAnalytics?: () => void;
  onAddGoal: (advisorId: LifeAreaId, goal: string) => void;
  onAddEisenhowerGoal?: (
    title: string,
    advisorName: string,
    areaId: LifeAreaId,
    quadrant?: EisenhowerQuadrant
  ) => void;
  onAddThirtyDayPlanGoal?: (title: string, areaId: LifeAreaId) => any;
  onStartEvaluation?: () => void;
  onStartNewWeeklyAssessment?: () => void;
  lockedDirectorNoticeSeq?: number;
  isDemoMode?: boolean;
  thirtyDayPlan?: ThirtyDayPlanState | null;
  theme?: 'light' | 'dark';
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  initialTab = 'dashboard',
  activeTab,
  onSelectTab,
  userProfile,
  scores,
  answers,
  goals,
  completedAdvisors = [],
  directorReport,
  onSaveDirectorReport,
  onSelectAdvisorChat,
  onEditAdvisorEvaluation,
  onNavigateToDirectorSummary,
  onNavigateToThirtyDayPlan,
  onOpenProfileAnalytics,
  onAddGoal,
  onAddEisenhowerGoal,
  onAddThirtyDayPlanGoal,
  onStartEvaluation,
  onStartNewWeeklyAssessment,
  lockedDirectorNoticeSeq = 0,
  isDemoMode = false,
  thirtyDayPlan = null,
  theme = 'light',
}) => {
  const canonicalSummary = computeCanonicalBalanceSummary(scores, completedAdvisors);
  const completedCount = canonicalSummary.evaluatedCount;
  const isAssessmentComplete = completedCount >= 8;
  const isBrandNewUser = completedCount === 0;
  const analyticsDataset = buildUnifiedAnalyticsDataset({
    scores,
    completedAdvisors,
    thirtyDayPlan,
    isDemoMode,
    explicitDemoPreview: false,
  });

  // Keep storage synchronized strictly with actual 8/8 completion state
  React.useEffect(() => {
    setCoordinatorUnlockedInStorage(isAssessmentComplete);
    if (!isAssessmentComplete && getStoredDashboardTab() === 'coordinator') {
      saveStoredDashboardTab('dashboard');
    }
  }, [isAssessmentComplete]);

  const [internalTab, setInternalTab] = useState<DashboardTab>(() => {
    const saved = getStoredDashboardTab();
    if (saved === 'coordinator' && completedAdvisors.length >= 8) return 'coordinator';
    if (initialTab === 'coordinator' && completedAdvisors.length >= 8) return 'coordinator';
    return 'dashboard';
  });
  const rawTab = activeTab !== undefined ? activeTab : internalTab;
  const currentTab: DashboardTab =
    rawTab === 'coordinator' && isAssessmentComplete ? 'coordinator' : 'dashboard';

  const [selectedAreaId, setSelectedAreaId] = useState<LifeAreaId | null>('spiritual');
  const [newGoalInput, setNewGoalInput] = useState<{ [key: string]: string }>({});
  const [showAddGoalFor, setShowAddGoalFor] = useState<LifeAreaId | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [addedHaniGoals, setAddedHaniGoals] = useState<Record<string, boolean>>({});
  const [completedHaniGoals, setCompletedHaniGoals] = useState<Record<string, boolean>>({});
  const [showWeeklyResetConfirm, setShowWeeklyResetConfirm] = useState(false);
  const [selectedTrendKey, setSelectedTrendKey] = useState<string | null>(null);
  const [hoveredTrendKey, setHoveredTrendKey] = useState<string | null>(null);
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPreferences>(() =>
    loadReminderPreferences()
  );
  const toastTimeoutRef = useRef<any>(null);

  React.useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const showLockedCoordinatorToast = () => {
    const remaining = Math.max(0, 8 - completedCount);
    const remainingText =
      remaining === 1 ? 'محطة واحدة متبقية' : remaining === 2 ? 'محطتان متبقيتان' : `${remaining} محطات متبقية`;
    setToastMessage(
      `🔒 رؤية المنسق العام مُغلقة حالياً: يُفتح بعد إكمال التقييم (${completedCount} / 8 — ${remainingText}).`
    );
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setToastMessage(null), 4500);
  };

  // Surface locked hint toast when user clicks locked Coordinator link from Sidebar or another screen
  const prevLockSeqRef = useRef(lockedDirectorNoticeSeq);
  React.useEffect(() => {
    if (lockedDirectorNoticeSeq > prevLockSeqRef.current) {
      prevLockSeqRef.current = lockedDirectorNoticeSeq;
      if (!isAssessmentComplete) {
        showLockedCoordinatorToast();
      }
    }
  }, [lockedDirectorNoticeSeq, isAssessmentComplete]);

  const handleTabChange = (tab: DashboardTab) => {
    if (tab === 'coordinator' && !isAssessmentComplete) {
      showLockedCoordinatorToast();
      return;
    }

    saveStoredDashboardTab(tab);
    if (onSelectTab) {
      onSelectTab(tab);
    } else {
      setInternalTab(tab);
    }
  };

  const handleNavigateToCoordinatorView = () => {
    if (!isAssessmentComplete) {
      showLockedCoordinatorToast();
      return;
    }

    saveStoredDashboardTab('coordinator');
    handleTabChange('coordinator');
    if (onNavigateToDirectorSummary) {
      onNavigateToDirectorSummary();
    }
  };

  // Derived strictly from Canonical Single Source of Truth
  const averageBalanceScore = canonicalSummary.averageScoreFormatted;
  const balancePercentage = canonicalSummary.completionPercent;

  // Diagnosis label
  const getDiagnosisLabel = () => canonicalSummary.diagnosisLabel;

  const handleAddGoalSubmit = (areaId: LifeAreaId) => {
    const text = (newGoalInput[areaId] || '').trim();
    if (!text) return;
    onAddGoal(areaId, text);
    setNewGoalInput((prev) => ({ ...prev, [areaId]: '' }));
    setShowAddGoalFor(null);
  };

  // Canonical evaluated domains ordered ascending (bottleneck = first, strongest = last)
  const sortedCompletedAreas = canonicalSummary.sortedAsc.map(
    (metric) => ADVISORS_LIST.find((a) => a.id === metric.id) || ADVISORS_LIST[0]
  );

  const bottleneckAdvisor =
    (canonicalSummary.bottleneck && ADVISORS_LIST.find((a) => a.id === canonicalSummary.bottleneck!.id)) ||
    ADVISORS_LIST.find((a) => a.id === 'health') ||
    ADVISORS_LIST[0];
  const bottleneckScore = canonicalSummary.bottleneck ? canonicalSummary.bottleneck.score : 0;
  const strongestAdvisor =
    (canonicalSummary.strongest && ADVISORS_LIST.find((a) => a.id === canonicalSummary.strongest!.id)) ||
    ADVISORS_LIST.find((a) => a.id === 'spiritual') ||
    ADVISORS_LIST[0];

  // Dr. Hani's immediate 24-hour executive recommendation
  const isStudent =
    userProfile?.workStatus?.includes('طالب') ||
    userProfile?.employmentStatus?.includes('طالب');

  const getDrHaniImmediateAction = () => {
    if (isBrandNewUser) {
      return {
        title: 'الانطلاق نحو المحطة الاستكشافية الأولى',
        text: 'مرحباً بك في منصة وزان! خطوتك الأولى الحكيمة خلال الـ 24 ساعة القادمة هي بدء المحطة الاستكشافية الأولى لتقييم أبعاد حياتك، لتكوين رادار توازنك الخاص بدقة وهدوء دون أي ضغط.',
        areaId: 'spiritual' as LifeAreaId,
        areaTitle: 'الجانب الروحي والسكينة',
        actionLabel: 'بدء التقييم التأسيسي الآن (0 / 8)',
      };
    }

    switch (bottleneckAdvisor.id) {
      case 'health':
        return {
          title: `حماية طاقة الجسد وضبط النوم (${bottleneckAdvisor.title})`,
          text: 'يوصي د. هاني بالبدء فوراً بضبط مثلث الطاقة: حدد موعداً ثابتاً لإغلاق الشاشات الليلة قبل النوم بساعة وشرب لترين من الماء لرفع مناعتك واستعادة نشاطك.',
          areaId: 'health' as LifeAreaId,
          areaTitle: bottleneckAdvisor.title,
          actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
        };
      case 'financial':
        if (isStudent) {
          return {
            title: `تأسيس حصالة أمان جامعي (${bottleneckAdvisor.title})`,
            text: 'يوصي د. هاني باقتطاع رمزي (30 - 50 ريالاً) فوراً كصمام أمان جامعي لحماية مكافأتك ومصروفك حتى نهاية الشهر دون التورط في أي ديون أو التزامات مرهقة.',
            areaId: 'financial' as LifeAreaId,
            areaTitle: bottleneckAdvisor.title,
            actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
          };
        }
        return {
          title: `وقف النزيف الاستهلاكي (${bottleneckAdvisor.title})`,
          text: 'يوصي د. هاني بتجميد أي شراء استهلاكي غير ضروري وتخصيص 15 دقيقة الليلة لتدوين الالتزامات المالية وترتيبها كأولوية في المربع الثاني.',
          areaId: 'financial' as LifeAreaId,
          areaTitle: bottleneckAdvisor.title,
          actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
        };
      case 'spiritual':
        return {
          title: `حماية خلوة السكينة الصباحية (${bottleneckAdvisor.title})`,
          text: 'يوجه د. هاني بحماية 10 دقائق صمت ودعاء وورد قرآني في الصباح لضبط بوصلة اليوم وبناء حصانة ضد التوتر وزحام المهام.',
          areaId: 'spiritual' as LifeAreaId,
          areaTitle: bottleneckAdvisor.title,
          actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
        };
      case 'personal':
        return {
          title: `تحقيق انتصار يومي صغير (${bottleneckAdvisor.title})`,
          text: 'يوجه د. هاني بإيقاف جلد الذات والمقارنات فوراً، وإنجاز مهمة واحدة مؤجلة لا تتجاوز 15 دقيقة اليوم لاستعادة الشعور بالثقة والإنجاز.',
          areaId: 'personal' as LifeAreaId,
          areaTitle: bottleneckAdvisor.title,
          actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
        };
      case 'career':
        return {
          title: `حجز ساعة العمل العميق (${bottleneckAdvisor.title})`,
          text: 'يوجه د. هاني بحجز ساعة عمل عميق واحدة اليوم لحماية أولوياتك الإستراتيجية بعيداً عن صخب البريد والمهام العاجلة غير المنتجة.',
          areaId: 'career' as LifeAreaId,
          areaTitle: bottleneckAdvisor.title,
          actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
        };
      case 'family':
        return {
          title: `جلسة دفء عائلي بدون شاشات (${bottleneckAdvisor.title})`,
          text: 'يوصي د. هاني بحجز 20 دقيقة الليلة لجلسة حوار هادئة ومودة مع الأسرة أو الوالدين خالية تماماً من الهواتف والشاشات.',
          areaId: 'family' as LifeAreaId,
          areaTitle: bottleneckAdvisor.title,
          actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
        };
      case 'social':
        return {
          title: `تواصل إيجابي مع صديق داعم (${bottleneckAdvisor.title})`,
          text: 'يوجه د. هاني بالمبادرة اليوم بالتواصل مع صديق واحد مخلص يشاركك قيمك، ووضع حدود صحية تمنع استنزاف العلاقات السطحية.',
          areaId: 'social' as LifeAreaId,
          areaTitle: bottleneckAdvisor.title,
          actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
        };
      case 'learning':
      default:
        return {
          title: `قراءة نوعية مركزة (${bottleneckAdvisor.title})`,
          text: 'يوجه د. هاني بتخصيص 15 دقيقة اليوم لقراءة صفحات من كتاب ذي قيمة عالية يفتح لك أفقاً جديداً في تخصصك أو وعيك.',
          areaId: bottleneckAdvisor.id,
          areaTitle: bottleneckAdvisor.title,
          actionLabel: 'إضافة للمربع الثاني (مهم وغير عاجل)',
        };
    }
  };

  const drHaniAction = getDrHaniImmediateAction();

  const handleAddHaniGoal = () => {
    if (isBrandNewUser) {
      if (onStartEvaluation) onStartEvaluation();
      return;
    }
    if (onAddEisenhowerGoal) {
      onAddEisenhowerGoal(drHaniAction.title, 'د. هاني الموجه', drHaniAction.areaId);
    }
    onAddGoal(drHaniAction.areaId, drHaniAction.title);
    setAddedHaniGoals((prev) => ({ ...prev, [drHaniAction.title]: true }));
    setToastMessage(`تمت إضافة توجيه د. هاني إلى المربع الثاني (مهم وغير عاجل) بمصفوفتك بنجاح 🎯`);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setToastMessage(null), 4000);
  };

  const handleCompleteHaniActionToday = () => {
    setCompletedHaniGoals((prev) => ({ ...prev, [drHaniAction.title]: true }));
    try {
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch {
      // ignore
    }
    setToastMessage(`مبارك! أنجزت خطوتك اليومية الفورية بنجاح 🌟 استمر على هذه الوتيرة الهادئة والمستدامة.`);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setToastMessage(null), 4000);
  };

  // Moataz Panoramic Holistic Report Data (strictly bound to canonical Single Source of Truth)
  const canonicalRadarScores = React.useMemo(() => {
    const map = {} as Record<LifeAreaId, number>;
    const completedSet = new Set(completedAdvisors);
    ADVISORS_LIST.forEach((adv) => {
      const raw = Number(scores?.[adv.id] || 0);
      map[adv.id] = completedSet.has(adv.id) && raw > 0 ? Number(raw.toFixed(1)) : 0;
    });
    return map;
  }, [scores, completedAdvisors]);

  const reconciledReport = directorReport
    ? reconcileDirectorReportWithScores(directorReport, scores, completedAdvisors)
    : null;
  const strongestScore = canonicalSummary.strongest ? canonicalSummary.strongest.score : 0;
  const coordinatorStageLabel = reconciledReport?.balanceIndexLabel || canonicalSummary.coordinatorStageLabel;
  const moatazOverallDiagnosis = localizeDomainText(
    reconciledReport?.overallDiagnosis || (
      completedCount === 1
        ? `تم تقييم ${strongestAdvisor.title} بدرجة (${strongestScore.toFixed(1)} / 10) ضمن «${coordinatorStageLabel}»؛ أكمل تقييم بقية الأبعاد الثمانية لتحديد أقوى مرتكزاتك وعنق الزجاجة بدقة.`
        : completedCount > 1
          ? `بناءً على قراءة عجلة حياتك بمعدل عام (${averageBalanceScore} / 10) ضمن «${coordinatorStageLabel}»، ${strongestScore >= 7.8
            ? `يتبين وجود ركيزة قوية في ${strongestAdvisor.title} (${strongestScore.toFixed(1)} / 10) تمنحك استقراراً وطاقة إيجابية`
            : `يمثل ${strongestAdvisor.title} أعلى جوانبك الحالية نسبياً (${strongestScore.toFixed(1)} / 10) ويمكن البناء عليه بهدوء`
          }. في المقابل، يمثل ${bottleneckAdvisor.title} (${bottleneckScore.toFixed(1)} / 10) عنق الزجاجة الأبرز الذي يستوجب حماية المربع 2 بمصفوفة أيزنهاور لتفادي تسرب الطاقة.`
          : ''
    )
  );

  const rawBottleneck = reconciledReport?.criticalBottleneck || {
    title:
      completedCount <= 1
        ? `أولوية التوازن القادمة بعد ${bottleneckAdvisor.title}`
        : `فجوة ${bottleneckAdvisor.title} وأثرها التراكمي`,
    impact:
      completedCount <= 1
        ? `بقي أمامك ${Math.max(0, 8 - completedCount)} محطات لإظهار عنق الزجاجة الحقيقي عبر عجلة الحياة.`
        : `تراجع هذا الجانب إلى (${bottleneckScore.toFixed(1)} / 10) مقارنة بمتوسطك (${averageBalanceScore} / 10) يمثل ضغطاً يؤثر على صفاء ذهنك وطاقتك اليومية.`,
    recommendation: `ابدأ بعادة صغرى واحدة مخصصة ${prefixLamArabic(bottleneckAdvisor.title)} وضعها في المربع 2 بمصفوفة أيزنهاور.`,
    domain: bottleneckAdvisor.title,
  };
  const moatazBottleneck = {
    ...rawBottleneck,
    title: localizeDomainText(rawBottleneck.title),
    impact: localizeDomainText(rawBottleneck.impact),
    recommendation: localizeDomainText(rawBottleneck.recommendation),
    domain: localizeDomainText(rawBottleneck.domain),
  };

  const rawKeystoneHabit = reconciledReport?.keystoneHabits?.[0] || {
    name: `طقس التوازن الصباحي لحماية ${bottleneckAdvisor.title}`,
    triggerTime: 'يومياً لمدة 15 دقيقة في المربع 2',
    targetDomains: [bottleneckAdvisor.title, 'الجانب الصحي والبدني', 'الجانب الشخصي والوعي بالذات'],
    expectedImpact: 'شحن الطاقة الذهنية والبدنية وتفادي ضغوط اللحظة الأخيرة.',
  };
  const moatazKeystoneHabit = {
    ...rawKeystoneHabit,
    name: localizeDomainText(rawKeystoneHabit.name),
    triggerTime: localizeDomainText(rawKeystoneHabit.triggerTime),
    targetDomains: (rawKeystoneHabit.targetDomains || []).map(localizeDomainText),
    expectedImpact: localizeDomainText(rawKeystoneHabit.expectedImpact),
  };

  return (
    <div
      dir="rtl"
      className="min-h-[calc(100vh-4.5rem)] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 space-y-6 sm:space-y-8 bg-[#F4F8F7] dark:bg-[#071318] text-[#0F172A] dark:text-slate-100 transition-colors duration-300"
    >
      {/* Prominent RTL Segmented Tab Switcher */}
      <div className="print:hidden">
        <div
          role="tablist"
          aria-label="أقسام لوحة التحكم وعجلة الحياة"
          className="flex flex-wrap sm:inline-flex w-full sm:w-auto items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0B161C] border border-slate-200/90 dark:border-slate-800 shadow-xs transition-colors"
        >
          {/* Tab 1: عجلة الحياة والملخص (Default active) */}
          <button
            type="button"
            role="tab"
            id="dashboard-tab-overview"
            aria-selected={currentTab === 'dashboard'}
            onClick={() => handleTabChange('dashboard')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E6E] dark:focus-visible:ring-cyan-400 ${
              currentTab === 'dashboard'
                ? 'bg-[#0F6E6E] dark:bg-[#0891B2] text-white font-black shadow-xs'
                : 'text-[#334155] dark:text-slate-300 hover:text-[#0F6E6E] dark:hover:text-cyan-300 hover:bg-slate-100/80 dark:hover:bg-[#112028] font-bold'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span className="truncate">عجلة الحياة والملخص</span>
          </button>

          {/* Tab 2: رؤية المنسق العام (Locked when incomplete, Unlocked when complete) */}
          <button
            type="button"
            role="tab"
            id="dashboard-tab-coordinator"
            aria-selected={currentTab === 'coordinator'}
            aria-disabled={!isAssessmentComplete}
            onClick={() => handleTabChange('coordinator')}
            title={
              !isAssessmentComplete
                ? `يُفتح بعد إكمال التقييم (${completedCount} / 8)`
                : 'رؤية المنسق العام والتحليل التكاملي الشامل'
            }
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E6E] dark:focus-visible:ring-cyan-400 ${
              !isAssessmentComplete
                ? 'opacity-65 cursor-not-allowed bg-slate-50 dark:bg-[#0E1D24] text-slate-500 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 hover:opacity-85'
                : currentTab === 'coordinator'
                ? 'bg-[#0F6E6E] dark:bg-[#0891B2] text-white font-black shadow-xs cursor-pointer'
                : 'text-[#334155] dark:text-slate-300 hover:text-[#0F6E6E] dark:hover:text-cyan-300 hover:bg-slate-100/80 dark:hover:bg-[#112028] font-bold cursor-pointer'
            }`}
          >
            {!isAssessmentComplete ? (
              <Lock className="w-3.5 h-3.5 flex-shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            ) : (
              <Compass className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">رؤية المنسق العام</span>
            {!isAssessmentComplete && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800/80 whitespace-nowrap">
                يُفتح بعد إكمال التقييم
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tab 1 Content: لوحة التحكم وعجلة الحياة */}
      {currentTab === 'dashboard' && (
        <div
          role="tabpanel"
          aria-labelledby="dashboard-tab-overview"
          className="space-y-8 animate-in fade-in duration-200"
        >
          {/* Welcome & Overall Balance Banner */}
          <div className="relative overflow-hidden bg-white dark:bg-[#112028] border border-slate-200/90 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-xs transition-colors">
            <div className="absolute top-0 left-0 w-80 h-80 bg-[#0B6E72]/5 dark:bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-80 h-80 bg-purple-500/5 dark:bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-[#0B6E72] dark:text-cyan-400">
                    <span>{isBrandNewUser ? 'حساب جديد' : 'لوحة التحكم'}</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0B6E72] dark:bg-cyan-400"></span>
                    <span className="text-[#0B6E72] dark:text-cyan-300 font-extrabold">{getDiagnosisLabel()}</span>
                  </div>
                  <DataOriginBadge
                    variant={
                      isDemoMode
                        ? 'live_earned'
                        : isBrandNewUser
                          ? 'empty'
                          : analyticsDataset.assessedPeriodCount <= 1 && analyticsDataset.totalCompletedTasks === 0
                            ? 'live_new'
                            : 'live_earned'
                    }
                    label={
                      isDemoMode
                        ? 'بيانات التقييم المعتمدة'
                        : isBrandNewUser
                          ? 'جلسة فعلية جديدة • 0 / 8'
                          : analyticsDataset.assessedPeriodCount <= 1 && analyticsDataset.totalCompletedTasks === 0
                            ? completedCount >= 8
                              ? 'جلسة حية مكتملة حديثاً (8 / 8)'
                              : `جلسة حية جديدة (${completedCount} / 8)`
                            : 'بيانات جلستك الفعلية'
                    }
                  />
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-white transition-colors">
                  مرحباً بك، {userProfile?.name?.trim() || 'عزيزي'} 👋
                </h1>

                <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-300 max-w-2xl leading-relaxed transition-colors">
                  {isBrandNewUser
                    ? 'أنت في بداية رحلتك مع وزان. لم تقم بأي تقييم حتى الآن. انقر على الزر لبدء جولة التقييم مع المستشارين ورسم عجلة حياتك الخاصة.'
                    : 'هنا تجتمع أبعاد حياتك الثمانية بنظام وزان. انقر على أي مجال في عجلة الحياة لاستعراض بطاقته أو المتابعة في التقييم.'}
                </p>
              </div>

              {/* Action Trigger Box */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-4 shadow-xs">
                  <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#112028] border border-[#0B6E72]/20 dark:border-cyan-500/30 flex items-center justify-center shadow-xs">
                    <span className="text-2xl font-black text-[#0B6E72] dark:text-cyan-300 tabular-nums" dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                      {isBrandNewUser ? '0 / 8' : averageBalanceScore}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-[#475569] dark:text-slate-300 block font-semibold">
                      {isBrandNewUser ? 'إنجاز التقييم' : 'مؤشر التوازن العام'}
                    </span>
                    <span className="text-xs font-bold text-[#0B6E72] dark:text-cyan-400">
                      {isBrandNewUser ? (
                        'بانتظار البدء'
                      ) : (
                        <span>
                          <span dir="ltr" className="inline-block font-sans font-bold tabular-nums" style={{ unicodeBidi: 'isolate' }}>{balancePercentage}%</span> اكتمال المنظومة
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {isBrandNewUser ? (
                  <button
                    type="button"
                    onClick={onStartEvaluation}
                    className="flex items-center gap-2 px-6 py-4 rounded-2xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white font-black text-xs sm:text-sm shadow-md shadow-[#0B6E72]/20 dark:shadow-cyan-950/50 hover:shadow-lg transition-all hover:scale-[1.02] cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>
                      ابدأ رحلة تقييم مجالات حياتك (<span dir="ltr" style={{ unicodeBidi: 'isolate' }}>0/8</span>)
                    </span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleNavigateToCoordinatorView}
                      aria-disabled={!isAssessmentComplete}
                      title={!isAssessmentComplete ? `يُفتح بعد إكمال التقييم (${completedCount} / 8)` : undefined}
                      className={`flex items-center gap-2 px-5 py-4 rounded-2xl font-extrabold text-xs sm:text-sm transition-all ${
                        !isAssessmentComplete
                          ? 'bg-slate-100 dark:bg-[#0E1D24] border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed opacity-80'
                          : 'bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white shadow-md shadow-[#0B6E72]/20 dark:shadow-cyan-950/50 hover:shadow-lg hover:scale-[1.02] group cursor-pointer'
                      }`}
                    >
                      {!isAssessmentComplete ? (
                        <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                      ) : (
                        <Sparkles className="w-4 h-4 text-[#ffd67a] dark:text-amber-300" />
                      )}
                      <span>تقرير المنسق العام التكاملي</span>
                      {!isAssessmentComplete ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800/80 whitespace-nowrap">
                          يُفتح بعد إكمال التقييم
                        </span>
                      ) : (
                        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                      )}
                    </button>
                    {onStartNewWeeklyAssessment && (
                      <button
                        type="button"
                        onClick={() => setShowWeeklyResetConfirm(true)}
                        className="flex items-center gap-1.5 px-4 py-4 rounded-2xl bg-white dark:bg-[#0E1D24] border border-[#CBD5E1] dark:border-[#1E343F] hover:border-[#0B6E72] dark:hover:border-[#22D3EE] text-[#0F172A] dark:text-[#F1F5F9] font-bold text-xs sm:text-sm shadow-xs hover:bg-[#F7F6F2] dark:hover:bg-[#162734] transition-all cursor-pointer"
                        title="بدء دورة تقييم أسبوعي جديدة وإعادة فحص المحطات"
                      >
                        <RotateCcw className="w-4 h-4 text-[#0B6E72] dark:text-[#22D3EE]" />
                        <span>بدء تقييم أسبوعي جديد</span>
                      </button>
                    )}
              </div>
            )}
          </div>
        </div>

        {/* New user step highlight */}
        {isBrandNewUser && (
          <div className="mt-6 pt-5 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-slate-50 dark:bg-[#0B161C] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#0B6E72] dark:bg-[#0E7490] text-white text-xs font-black flex items-center justify-center flex-shrink-0">
                1
              </span>
              <span className="text-[#0F172A] dark:text-white font-bold">
                الخطوة الأولى: قم بزيارة كل مستشار لتقييم جانبه والإجابة عن أسئلته النوعية.
              </span>
            </div>
            <button
              type="button"
              onClick={onStartEvaluation}
              className="text-xs font-bold text-[#0B6E72] dark:text-cyan-400 hover:underline flex items-center gap-1 self-start sm:self-center cursor-pointer"
            >
              <span>انطلق للتقييم الآن</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        )
        }
      </div >

      {/* Calm Daily Pulse on App Entry when 30-Day Plan is active and at least 1 station evaluated */}
      {!isBrandNewUser && !isDemoMode && thirtyDayPlan && (
        <DailyPulseCard
          pulse={buildThirtyDayDailyPulse(thirtyDayPlan, reminderPrefs)}
          preferences={reminderPrefs}
          onChangePreferences={setReminderPrefs}
          onOpenPlanOrTask={onNavigateToThirtyDayPlan}
          openLabel="افتح خطة اليوم"
        />
      )}

      {/* Executive AI Guidance Card (Gated cleanly when 0/8 stations completed) */}
      {isBrandNewUser ? (
        <div
          className="relative overflow-hidden bg-white dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-xs transition-all text-right"
          dir="rtl"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#0B6E72]/10 dark:bg-cyan-950/60 text-[#0B6E72] dark:text-cyan-300 border border-[#0B6E72]/20 dark:border-cyan-800/50 flex items-center justify-center flex-shrink-0">
                <Compass className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                    محطات التقييم (<span dir="ltr" style={{ unicodeBidi: 'isolate' }}>0 / 8</span>)
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white">
                  أكمل محطة التقييم الأولى لتفعيل التوجيهات والخطط الذكية
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 max-w-3xl leading-relaxed">
                  لا نعرض أي توصيات من المستشارين أو خطط مسبقة قبل سماع إجاباتك الحقيقية. فور إتمام أول محطة ستظهر لك التوصيات المخصصة وخطة الـ 30 يوماً.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end md:self-center flex-shrink-0">
              <button
                type="button"
                onClick={onStartEvaluation}
                className="px-5 py-3 rounded-2xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white font-black text-xs sm:text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>بدء التقييم التأسيسي الآن (<span dir="ltr" style={{ unicodeBidi: 'isolate' }}>0 / 8</span>)</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className="relative overflow-hidden bg-gradient-to-r from-teal-500/10 via-emerald-500/5 to-cyan-500/10 dark:from-teal-950/40 dark:via-emerald-950/30 dark:to-cyan-950/40 border-2 border-emerald-300/80 dark:border-emerald-800/80 rounded-3xl p-6 sm:p-7 shadow-xs transition-all text-right"
          dir="rtl"
        >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white flex items-center justify-center flex-shrink-0 shadow-md">
              <Compass className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  د. هاني الموجه 🧭 (المستشار التوجيهي ورئيس الداشبورد)
                </span>
                <span className="text-[11px] text-[#475569] dark:text-slate-300 font-semibold">
                  توجيه الـ 24 ساعة القادمة
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white">
                {drHaniAction.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-300 max-w-3xl leading-relaxed">
                {isolateNumbersInText(drHaniAction.text)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end md:self-center flex-shrink-0">
            {isBrandNewUser ? (
              <button
                type="button"
                onClick={onStartEvaluation}
                className="px-5 py-3 rounded-2xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white font-black text-xs sm:text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72]"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{isolateNumbersInText(drHaniAction.actionLabel)}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCompleteHaniActionToday}
                  disabled={completedHaniGoals[drHaniAction.title]}
                  className={`px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm shadow-xs transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${completedHaniGoals[drHaniAction.title]
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60'
                    }`}
                  title="تسجيل إنجاز هذه الخطوة اليومية الفورية الآن"
                >
                  <Check className="w-4 h-4" />
                  <span>{completedHaniGoals[drHaniAction.title] ? 'تم إنجازها اليوم بنجاح 🌟' : 'تم إنجازها اليوم ✅'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddHaniGoal}
                  className={`px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm shadow-md transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] ${addedHaniGoals[drHaniAction.title]
                    ? 'bg-teal-800 text-white'
                    : 'bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white'
                    }`}
                  title="إدراج الخطوة مباشرة ضمن المربع الثاني بمصفوفة أيزنهاور"
                >
                  {addedHaniGoals[drHaniAction.title] ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>أُضيفت لمصفوفتي بنجاح</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>{drHaniAction.actionLabel}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div >
      )}

      {/* Main Section: Interactive Radar Life Wheel + Inspector */}
      < div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" >
        {/* Radar Chart Centerpiece */}
        < div className="lg:col-span-7 bg-white dark:bg-[#112028] border border-slate-200/90 dark:border-slate-800/80 rounded-3xl p-6 shadow-xs flex flex-col items-center justify-center transition-colors" >
          <div className="w-full flex items-center justify-between mb-2">
            <div>
              <h2 className="text-lg font-black text-[#0F172A] dark:text-white flex items-center gap-2 transition-colors">
                <Compass className="w-5 h-5 text-[#0B6E72] dark:text-cyan-400" />
                <span>عجلة الحياة التفاعلية</span>
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-300 font-medium leading-relaxed mt-0.5 transition-colors">
                {isBrandNewUser
                  ? 'العجلة تبدأ الآن فارغة وستمتلئ تلقائياً مع تقييم كل جانب من الجوانب الثمانية'
                  : 'انقر على أي زاوية لاستعراض تفاصيل الجانب أو الانتقال لاستشارة المستشار'}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <DataOriginBadge
                variant={isDemoMode ? 'live_earned' : isBrandNewUser ? 'empty' : 'live_earned'}
                label={isDemoMode ? 'عجلة جلستك' : isBrandNewUser ? 'بانتظار التقييم' : 'عجلة جلستك'}
              />
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-50 dark:bg-[#0B161C] text-[#0B6E72] dark:text-cyan-400 border border-slate-200/80 dark:border-slate-800">
                <span dir="ltr" className="font-mono" style={{ unicodeBidi: 'isolate' }}>{completedCount} / 8</span> مكتمل
              </span>
            </div>
          </div>

          <RadarChart
            scores={canonicalRadarScores}
            onSelectArea={(areaId) => setSelectedAreaId(areaId)}
            selectedAreaId={selectedAreaId}
            size={440}
            theme={theme}
          />
        </div >

        {/* Selected Area Deep Preview Box */}
        < div className="lg:col-span-5 bg-white dark:bg-[#112028] border border-slate-200/90 dark:border-slate-800/80 rounded-3xl p-6 shadow-xs space-y-5 transition-colors" >
          {(() => {
            const activeArea = ADVISORS_LIST.find((a) => a.id === selectedAreaId) || ADVISORS_LIST[0];
            const isCompleted = completedAdvisors.includes(activeArea.id);
            const areaScore = scores[activeArea.id] || 0;
            const activeUserTexts = extractUserDialogueTextsForArea(activeArea.id, answers);
            const areaInsights = isCompleted
              ? extractInsightsFromAnswers(activeArea, areaScore, answers, activeUserTexts, userProfile, {
                scores,
                completedAdvisors,
              })
              : null;
            const areaGoals = goals[activeArea.id] || [];
            const suggestedAreaGoals = isCompleted
              ? generateRealisticAreaGoals({
                areaId: activeArea.id,
                userTexts: activeUserTexts,
                userProfile,
                score: areaScore,
                challenges: areaInsights?.challenges,
                strengths: areaInsights?.strengths,
              }).filter((g) => !areaGoals.includes(g))
              : [];

            return (
              <div className="space-y-5">
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-xs border border-black/5 dark:border-white/10"
                      style={{ backgroundColor: `${activeArea.themeColor}15` }}
                    >
                      {activeArea.avatarSvg}
                    </div>
                    <div>
                      <h3 className="font-black text-[#0F172A] dark:text-white text-base transition-colors">
                        {activeArea.title}
                      </h3>
                      <p className="text-xs font-semibold" style={{ color: activeArea.themeColor }}>
                        {activeArea.name} ({activeArea.badge})
                      </p>
                    </div>
                  </div>

                  <div className="text-left" dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                    <span
                      className="text-2xl font-black tabular-nums"
                      style={{ color: activeArea.themeColor }}
                    >
                      {isCompleted ? areaScore.toFixed(1) : '--'}
                    </span>
                    <span className="text-xs font-semibold text-[#475569] dark:text-slate-300"> / 10</span>
                  </div>
                </div>

                {/* State: Not yet evaluated */}
                {!isCompleted ? (
                  <div className="bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 text-center space-y-3">
                    <div className="w-10 h-10 rounded-full bg-white dark:bg-[#112028] border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-[#0B6E72] dark:text-cyan-400">
                      <HelpCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-[#0F172A] dark:text-white">لم يتم تقييم هذا الجانب بعد</h4>
                      <p className="text-[11px] text-[#475569] dark:text-slate-300 font-medium leading-relaxed mt-1">
                        أجب عن الأسئلة الخاصة بـ {activeArea.name} لاكتشاف نقاط قوتك وحساب درجتك
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditAdvisorEvaluation(activeArea.id)}
                      className="py-2.5 px-5 rounded-xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white text-xs font-black shadow-xs transition-all flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>بدء تقييم {activeArea.title}</span>
                    </button>
                  </div>
                ) : (
                  /* Strengths & Challenges */
                  <div className="space-y-3.5">
                    <div>
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mb-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        نقاط القوة المستخلصة:
                      </span>
                      <ul className="space-y-1.5 text-xs text-[#334155] dark:text-slate-200">
                        {(areaInsights?.strengths || []).map((str, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" />
                            <span className="leading-relaxed">{isolateNumbersInText(str)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <span className="text-xs font-bold text-amber-700 dark:text-[#FBBF24] flex items-center gap-1.5 mb-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-[#FBBF24]" />
                        التحديات ونقاط التطوير:
                      </span>
                      <ul className="space-y-1.5 text-xs text-[#334155] dark:text-slate-200">
                        {(areaInsights?.challenges || []).map((ch, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 mt-1.5 flex-shrink-0" />
                            <span className="leading-relaxed">{isolateNumbersInText(ch)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Goals */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-[#0B6E72] dark:text-cyan-400" />
                      أهداف هذا الجانب ({areaGoals.length}):
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddGoalFor(showAddGoalFor === activeArea.id ? null : activeArea.id)}
                      className="text-[11px] font-bold text-[#0B6E72] dark:text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>إضافة هدف</span>
                    </button>
                  </div>

                  {showAddGoalFor === activeArea.id && (
                    <div className="flex gap-2 mb-3">
                      <input
                        type="text"
                        value={newGoalInput[activeArea.id] || ''}
                        onChange={(e) =>
                          setNewGoalInput((prev) => ({ ...prev, [activeArea.id]: e.target.value }))
                        }
                        placeholder="اكتب هدفاً عملياً جديداً..."
                        className="flex-1 bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-[#0F172A] dark:text-white placeholder-[#64748B] dark:placeholder-slate-400 focus:outline-none focus:border-[#0B6E72] dark:focus:border-cyan-400"
                        dir="rtl"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddGoalSubmit(activeArea.id)}
                        className="px-3 py-1.5 bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                      >
                        حفظ
                      </button>
                    </div>
                  )}

                  <div className="space-y-2">
                    {areaGoals.length === 0 ? (
                      <p className="text-[11px] text-[#475569] dark:text-slate-300 font-medium leading-relaxed">
                        {isCompleted
                          ? 'لم تعتمد أهدافاً يدوية بعد؛ يمكنك اعتماد التوصيات المستخلصة من حوارك أدناه أو إضافة هدف خاص.'
                          : 'لا توجد أهداف مضافة بعد لهذا الجانب.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {areaGoals.map((goal, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2 bg-slate-50 dark:bg-[#0B161C] p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs text-[#334155] dark:text-slate-300"
                          >
                            <CheckCircle className="w-3.5 h-3.5 text-[#0B6E72] dark:text-cyan-400 mt-0.5 flex-shrink-0" />
                            <span>{isolateNumbersInText(goal)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Realistic dialogue-derived goal suggestions ready for 1-click adoption */}
                    {isCompleted && suggestedAreaGoals.length > 0 && (
                      <div className="pt-1.5 space-y-1.5">
                        <span className="text-[11px] font-bold text-[#0B6E72] dark:text-cyan-400 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>توصيات واقعية مقترحة من حوارك:</span>
                        </span>
                        {suggestedAreaGoals.map((rec, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 bg-teal-50/60 dark:bg-cyan-950/30 p-2 rounded-xl border border-teal-200/70 dark:border-cyan-800/50 text-[11px] text-[#334155] dark:text-slate-300"
                          >
                            <span className="leading-relaxed">{isolateNumbersInText(rec)}</span>
                            <button
                              type="button"
                              onClick={() => onAddGoal(activeArea.id, rec)}
                              className="flex-shrink-0 px-2 py-1 rounded-lg bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] text-white text-[10px] font-bold cursor-pointer transition-colors"
                            >
                              + اعتماد
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectAdvisorChat(activeArea.id)}
                    className="flex-1 py-2.5 px-4 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all hover:opacity-95 active:scale-95 cursor-pointer"
                    style={{ backgroundColor: activeArea.themeColor }}
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>استشارة {activeArea.name}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditAdvisorEvaluation(activeArea.id)}
                    className="py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#0B161C] dark:hover:bg-[#162734] text-[#334155] dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <ClipboardEdit className="w-4 h-4 text-[#0B6E72] dark:text-cyan-400" />
                    <span>{isCompleted ? 'تعديل الإجابات' : 'بدء التقييم'}</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div >
      </div >

      {/* Moataz Panoramic Holistic Report Card (تقرير م. معتز التكاملي وخارطة 30 يوماً) */}
      <div className="bg-white dark:bg-[#112028] border border-slate-200/90 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6 transition-colors text-right" dir="rtl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 dark:bg-amber-400/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-center justify-center text-2xl shadow-xs">
              🧩
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black text-amber-800 dark:text-amber-300">
                  م. معتز التكاملي (المنسق العام للتوازن الشامل)
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200">
                  {completedCount > 0 ? isolateNumbersInText(coordinatorStageLabel) : 'تشخيص استراتيجي'}
                </span>
                <DataOriginBadge
                  variant={isDemoMode ? 'live_earned' : isBrandNewUser ? 'empty' : 'live_earned'}
                  label={isDemoMode ? 'تشخيصك الشامل' : isBrandNewUser ? 'بانتظار التقييم' : 'تشخيصك الفعلي'}
                />
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[#0F172A] dark:text-white">
                التشخيص التكاملي الشامل وخارطة طريق 30 يوماً
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNavigateToCoordinatorView}
            aria-disabled={!isAssessmentComplete}
            title={!isAssessmentComplete ? `يُفتح بعد إكمال التقييم (${completedCount} / 8)` : undefined}
            className={`px-5 py-2.5 rounded-2xl font-extrabold text-xs shadow-xs transition-all flex items-center gap-2 self-start sm:self-center group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] ${
              !isAssessmentComplete
                ? 'bg-slate-50 dark:bg-[#0E1D24] border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed opacity-80'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#0B161C] dark:hover:bg-[#162734] border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 cursor-pointer'
            }`}
          >
            {!isAssessmentComplete ? (
              <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
            )}
            <span>عرض التقرير التفاعلي الكامل</span>
            {!isAssessmentComplete ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800/80 whitespace-nowrap">
                يُفتح بعد إكمال التقييم
              </span>
            ) : (
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
            )}
          </button>
        </div>

        {
          isBrandNewUser ? (
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#112028] border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-amber-600 dark:text-amber-400">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="font-black text-sm text-[#0F172A] dark:text-white">
                بانتظار إتمام محطات عجلة الحياة لرسم التشخيص الشمولي
              </h3>
              <p className="text-xs text-[#475569] dark:text-slate-300 font-medium max-w-xl mx-auto leading-relaxed">
                يقوم م. معتز التكاملي بتحليل تقاطعات أبعادك الثمانية، وكشف عنق الزجاجة الرئيسي، وتحديد العادة المحورية الأكثر تأثيراً، ورسم خارطة 30 يوماً فور إتمام التقييمات.
              </p>
              <button
                type="button"
                onClick={onStartEvaluation}
                className="mt-2 px-6 py-2.5 rounded-xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] text-white text-xs font-black shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72]"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>ابدأ التقييم التأسيسي الآن (<span dir="ltr" style={{ unicodeBidi: 'isolate' }}>0 / 8</span>)</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Diagnosis & Bottleneck & Keystone Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Overall Diagnosis */}
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-[#0B6E72] dark:text-cyan-400 font-bold text-xs">
                    <Compass className="w-4 h-4" />
                    <span>التشخيص العام للمنظومة</span>
                  </div>
                  <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                    {isolateNumbersInText(moatazOverallDiagnosis)}
                  </p>
                </div>

                {/* Critical Bottleneck */}
                <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/60 space-y-2">
                  <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs">
                    <AlertOctagon className="w-4 h-4" />
                    <span>عنق الزجاجة الحياتي</span>
                  </div>
                  <h4 className="text-xs font-black text-rose-900 dark:text-rose-300">
                    {isolateNumbersInText(moatazBottleneck.title)}
                  </h4>
                  <p className="text-[11px] text-[#334155] dark:text-slate-300 leading-relaxed">
                    {isolateNumbersInText(moatazBottleneck.impact)}
                  </p>
                  <div className="pt-1 text-[11px] font-semibold text-rose-800 dark:text-rose-400">
                    💡 {isolateNumbersInText(moatazBottleneck.recommendation)}
                  </div>
                </div>

                {/* Keystone Habit */}
                <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/60 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-xs">
                    <Zap className="w-4 h-4" />
                    <span>العادة المحورية</span>
                  </div>
                  <h4 className="text-xs font-black text-emerald-900 dark:text-emerald-300">
                    {isolateNumbersInText(moatazKeystoneHabit.name)}
                  </h4>
                  <p className="text-[11px] text-[#334155] dark:text-slate-300 leading-relaxed">
                    {isolateNumbersInText(moatazKeystoneHabit.expectedImpact)}
                  </p>
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1">
                      <span>⏰</span> {isolateNumbersInText(moatazKeystoneHabit.triggerTime)}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300 inline-flex items-center gap-1">
                      <span>⏱️</span> <span dir="ltr" className="font-mono" style={{ unicodeBidi: 'isolate' }}>15</span> دقيقة يومياً
                    </span>
                  </div>
                </div>
              </div>

              {/* 30-Day Smart Plan Direct Access */}
              <div className="pt-2">
                <div
                  onClick={onNavigateToThirtyDayPlan || handleNavigateToCoordinatorView}
                  className="p-4 rounded-2xl bg-gradient-to-r from-[#0B6E72]/10 via-teal-500/5 to-transparent dark:from-cyan-950/40 dark:via-teal-950/20 dark:to-transparent border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 cursor-pointer hover:border-[#0B6E72]/40 transition-all shadow-2xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#0B6E72]/15 dark:bg-cyan-500/20 text-[#0B6E72] dark:text-cyan-400 flex items-center justify-center text-xl flex-shrink-0">
                      📅
                    </div>
                    <div>
                      <h5 className="font-black text-xs text-[#0F172A] dark:text-white">
                        خطتك الذكية لـ 30 يوماً
                      </h5>
                      <p className="text-[11px] text-[#475569] dark:text-slate-300 font-medium leading-relaxed mt-0.5">
                        خطة عمل تفاعلية شاملة مقسمة يوماً بيوم ومحطة بمحطة لمرافقتك نحو التوازن الحقيقي
                      </p>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-[#0B6E72] dark:text-cyan-400 flex items-center gap-1.5 flex-shrink-0">
                    <span>فتح خطتي الذكية</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </div>
          )}
      </div>

      {/* Inline Analytics & Insights Preview + Prominent Navigation CTA (Single Source of Truth) */}
      {(() => {
        const trendBars = analyticsDataset.trendChartBars;
        const hasEvaluatedOrDemo = !isBrandNewUser || analyticsDataset.isDemoData;
        const latestBarScore =
          [...trendBars].reverse().find((b) => b.isAssessed && b.averageScore !== null)
            ?.averageScore ?? 0;
        const displayedAvg =
          analyticsDataset.canonical.evaluatedCount > 0
            ? analyticsDataset.canonical.averageScore
            : latestBarScore;
        const avgProgressPct = hasEvaluatedOrDemo
          ? Math.max(4, Math.min(100, Math.round((displayedAvg / 10) * 100)))
          : 0;
        const completedLevel = Math.max(1, Math.floor(analyticsDataset.totalCompletedTasks / 30) + 1);
        const levelMilestonePct =
          analyticsDataset.totalCompletedTasks === 0
            ? 0
            : Math.max(12, Math.min(100, Math.round(((analyticsDataset.totalCompletedTasks % 30) || 30) / 30 * 100)));
        const defaultTrendKey = [...trendBars].reverse().find((b) => b.isAssessed)?.key ?? null;
        const activeTrendKey = hoveredTrendKey ?? selectedTrendKey ?? defaultTrendKey;

        const openDetailedAnalytics = () => {
          if (onOpenProfileAnalytics) {
            onOpenProfileAnalytics();
          }
          if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        };

        return (
          <div className="space-y-4">
            <section
              aria-label="معاينة التحليلات والمؤشرات"
              className="bg-white dark:bg-[#112028] border border-slate-200/90 dark:border-slate-800/80 rounded-3xl p-6 sm:p-7 shadow-xs space-y-5 transition-colors text-right"
              dir="rtl"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800/80">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#0B6E72]/10 dark:bg-cyan-500/10 text-[#0B6E72] dark:text-cyan-300 text-[11px] font-bold">
                      <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>التحليلات والرؤى السريعة</span>
                    </div>
                    <DataOriginBadge
                      variant={
                        analyticsDataset.isDemoData
                          ? 'live_earned'
                          : isBrandNewUser
                            ? 'empty'
                            : analyticsDataset.assessedPeriodCount <= 1 && analyticsDataset.totalCompletedTasks === 0
                              ? 'live_new'
                              : 'live_earned'
                      }
                      label={
                        analyticsDataset.isDemoData
                          ? 'بيانات جلستك المعتمدة'
                          : undefined
                      }
                    />
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white">
                    مؤشر التطور والاتجاهات التراكمية
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-slate-300 font-medium leading-relaxed mt-0.5">
                    {analyticsDataset.hasMultiPeriodTrend
                      ? `مشتقة من دورات تقييمك المسجلة (${trendBars.length} دورات) والأبعاد المقيّمة فعلياً`
                      : 'مشتقة مباشرة من تقييماتك الحالية ومهام خطتك في منظومة وزان'}
                  </p>
                </div>

                {analyticsDataset.latestWeeklyHabitCompletion !== null ? (
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-l from-amber-50/90 via-orange-50/70 to-emerald-50/80 dark:from-amber-950/35 dark:via-orange-950/25 dark:to-emerald-950/35 border border-amber-300/60 dark:border-amber-700/50 text-[11px] font-bold text-[#334155] dark:text-slate-100 self-start sm:self-center shadow-2xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                    <span className="w-6 h-6 rounded-lg bg-orange-500/15 dark:bg-amber-500/20 flex items-center justify-center">
                      <Flame className="w-3.5 h-3.5 text-orange-600 dark:text-amber-400" aria-hidden="true" />
                    </span>
                    <span>التزام الأسبوع:</span>
                    <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-mono font-black text-emerald-700 dark:text-emerald-300 text-xs">
                      <AnimatedCounter value={analyticsDataset.latestWeeklyHabitCompletion} suffix="%" />
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-[#475569] dark:text-slate-300 self-start sm:self-center">
                    <Flame className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>التزام الأسبوع: يبدأ القياس عند تسجيل أول مهمة</span>
                  </div>
                )}
              </div>

              {/* Minimal / Empty Live Session Guidance Banner (never shows demo orange banner) */}
              {(!analyticsDataset.isDemoData &&
                (isBrandNewUser ||
                  (analyticsDataset.assessedPeriodCount <= 1 && analyticsDataset.totalCompletedTasks === 0))) && (
                <DataStateBanner
                  mode={isBrandNewUser ? 'empty' : 'minimal_live'}
                  completedDomainsCount={completedCount}
                  assessedPeriodsCount={analyticsDataset.assessedPeriodCount}
                  totalCompletedTasks={analyticsDataset.totalCompletedTasks}
                />
              )}

              {/* Compact Key Metrics Row (Interactive Gamified Stat Cards) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {/* Stat 1: معدل التوازن */}
                <div className="group p-4 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 hover:-translate-y-[3px] hover:border-[#0B6E72]/55 dark:hover:border-cyan-400/55 hover:shadow-[0_10px_24px_-8px_rgba(11,110,114,0.28)] dark:hover:shadow-[0_10px_24px_-8px_rgba(34,211,238,0.22)] transition-all duration-300 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-300 block">
                      معدل التوازن
                    </span>
                    <span className="w-6 h-6 rounded-lg bg-[#0B6E72]/10 dark:bg-cyan-500/15 text-[#0B6E72] dark:text-cyan-300 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className="text-xl font-black text-[#0B6E72] dark:text-cyan-300 font-mono block">
                    {hasEvaluatedOrDemo ? (
                      <>
                        <AnimatedCounter value={displayedAvg} decimals={1} /> / 10
                      </>
                    ) : (
                      '0.0 / 10'
                    )}
                  </span>
                  <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0B6E72] to-teal-400 dark:from-cyan-500 dark:to-teal-300 transition-all duration-700"
                      style={{ width: `${avgProgressPct}%` }}
                    />
                  </div>
                </div>

                {/* Stat 2: نمو آخر 6 أشهر */}
                <div className="group p-4 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 hover:-translate-y-[3px] hover:border-emerald-500/55 dark:hover:border-emerald-400/55 hover:shadow-[0_10px_24px_-8px_rgba(16,185,129,0.28)] dark:hover:shadow-[0_10px_24px_-8px_rgba(52,211,153,0.22)] transition-all duration-300 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-300 block">
                      نمو آخر 6 أشهر
                    </span>
                    <div className="flex items-center gap-1">
                      {analyticsDataset.previousStepDelta !== null && (
                        <span
                          dir="ltr"
                          style={{ unicodeBidi: 'isolate' }}
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                            analyticsDataset.previousStepDelta >= 0
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                          title="التغير مقارنة بآخر قراءة سابقة"
                        >
                          {analyticsDataset.previousStepDelta >= 0 ? '+' : ''}
                          {analyticsDataset.previousStepDelta.toFixed(1)}
                        </span>
                      )}
                      <span className="w-6 h-6 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                  {analyticsDataset.hasMultiPeriodTrend && analyticsDataset.growthPercent !== null ? (
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className={`text-xl font-black font-mono inline-flex items-center gap-1 ${
                        analyticsDataset.growthPercent >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      <ArrowUpRight
                        className={`w-4 h-4 ${analyticsDataset.growthPercent < 0 ? 'rotate-90' : ''}`}
                        aria-hidden="true"
                      />
                      <AnimatedCounter
                        value={Math.abs(analyticsDataset.growthPercent)}
                        prefix={analyticsDataset.growthPercent >= 0 ? '+' : '-'}
                        suffix="%"
                      />
                    </span>
                  ) : (
                    <span className="text-xs sm:text-sm font-black text-[#0B6E72] dark:text-cyan-300 block pt-0.5">
                      {isBrandNewUser && !analyticsDataset.isDemoData ? 'بانتظار التقييم' : analyticsDataset.growthFormatted}
                    </span>
                  )}
                  <span className="text-[11px] text-[#475569] dark:text-slate-300 font-medium block leading-relaxed">
                    {isolateNumbersInText(analyticsDataset.trendFormulaCaption)}
                  </span>
                </div>

                {/* Stat 3: أقوى بُعد */}
                <div className="group p-4 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 hover:-translate-y-[3px] hover:border-amber-500/55 dark:hover:border-amber-400/55 hover:shadow-[0_10px_24px_-8px_rgba(245,158,11,0.26)] dark:hover:shadow-[0_10px_24px_-8px_rgba(251,191,36,0.2)] transition-all duration-300 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-300 block">
                      أقوى بُعد
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/12 dark:bg-amber-400/15 text-amber-700 dark:text-amber-300 text-[10px] font-black border border-amber-500/25">
                      <Trophy className="w-3 h-3 group-hover:scale-110 transition-transform" aria-hidden="true" />
                      <span>الصدارة</span>
                    </span>
                  </div>
                  <span className="text-xs sm:text-sm font-black text-[#0F172A] dark:text-white block leading-snug break-words">
                    {analyticsDataset.canonical.strongest?.title ||
                      [...trendBars].reverse().find((b) => b.isAssessed)?.topArea ||
                      '—'}
                  </span>
                  {analyticsDataset.canonical.strongest && (
                    <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 block">
                      النتيجة:{' '}
                      <span dir="ltr" className="font-mono" style={{ unicodeBidi: 'isolate' }}>
                        {analyticsDataset.canonical.strongest.score.toFixed(1)} / 10
                      </span>
                    </span>
                  )}
                </div>

                {/* Stat 4: عادات مكتملة */}
                <div className="group p-4 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 hover:-translate-y-[3px] hover:border-violet-500/50 dark:hover:border-violet-400/50 hover:shadow-[0_10px_24px_-8px_rgba(139,92,246,0.25)] dark:hover:shadow-[0_10px_24px_-8px_rgba(167,139,250,0.2)] transition-all duration-300 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-300 block">
                      عادات مكتملة
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/12 dark:bg-violet-400/15 text-violet-700 dark:text-violet-300 text-[10px] font-black border border-violet-500/25">
                      <Award className="w-3 h-3 group-hover:scale-110 transition-transform" aria-hidden="true" />
                      <span>المستوى {completedLevel}</span>
                    </span>
                  </div>
                  <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className="text-xl font-black text-[#0F172A] dark:text-white font-mono block">
                    <AnimatedCounter value={analyticsDataset.totalCompletedTasks} />
                  </span>
                  {analyticsDataset.totalCompletedTasks > 0 ? (
                    <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-400 dark:from-violet-500 dark:to-cyan-400 transition-all duration-700"
                        style={{ width: `${levelMilestonePct}%` }}
                      />
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#475569] dark:text-slate-300 font-medium block leading-relaxed">
                      يبدأ العد من إنجازك الفعلي في الخطة
                    </span>
                  )}
                </div>
              </div>

              {/* Compact Progress Chart + Canonical Dimension Distribution Bars */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* 6-Month Interactive Time-Series Trend Chart */}
                <div className="lg:col-span-7 p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between space-y-3 overflow-visible">
                  <div className="flex items-center justify-between text-xs font-bold gap-2 flex-wrap">
                    <span className="text-[#0F172A] dark:text-white flex items-center gap-2 flex-wrap">
                      <span>منحنى تطور التوازن (آخر 6 أشهر)</span>
                      <DataOriginBadge
                        variant={
                          analyticsDataset.isDemoData
                            ? 'live_earned'
                            : analyticsDataset.assessedPeriodCount === 0
                              ? 'empty'
                              : analyticsDataset.assessedPeriodCount === 1
                                ? 'live_new'
                                : 'live_earned'
                        }
                        label={
                          analyticsDataset.isDemoData
                            ? 'تفاعلي'
                            : analyticsDataset.assessedPeriodCount === 0
                              ? 'فارغ'
                              : analyticsDataset.assessedPeriodCount === 1
                                ? 'دورة واحدة فعلية'
                                : 'بياناتك'
                        }
                      />
                    </span>
                    <span className="text-[11px] text-[#475569] dark:text-slate-300 font-semibold">
                      مقيّم: <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-mono font-bold text-[#0F172A] dark:text-white">{analyticsDataset.assessedPeriodCount} / 6</span> أشهر
                    </span>
                  </div>

                  <div
                    role="group"
                    aria-label="منحنى تطور التوازن التفاعلي"
                    className="grid gap-2 items-end h-36 pt-11 overflow-visible"
                    style={{ gridTemplateColumns: `repeat(${Math.max(1, trendBars.length)}, minmax(0, 1fr))` }}
                  >
                    {trendBars.map((bar, idx) => {
                      const isAssessed = bar.isAssessed && bar.averageScore !== null;
                      const barHeightPercent = isAssessed
                        ? Math.max(18, Math.min(100, Math.round((bar.averageScore! / 10) * 100)))
                        : 0;
                      const isHovered = hoveredTrendKey === bar.key;
                      const isExplicitSelected = selectedTrendKey === bar.key;
                      const isHighlighted = isAssessed && activeTrendKey === bar.key;
                      const showTooltip = isAssessed && (isHovered || isExplicitSelected);

                      let prevScore: number | null = null;
                      for (let p = idx - 1; p >= 0; p--) {
                        const candidate = trendBars[p];
                        if (candidate.isAssessed && candidate.averageScore !== null) {
                          prevScore = candidate.averageScore;
                          break;
                        }
                      }
                      const stepDelta =
                        isAssessed && prevScore !== null
                          ? Number((bar.averageScore! - prevScore).toFixed(1))
                          : null;

                      const tooltipAlignClass =
                        idx === 0
                          ? 'right-0'
                          : idx === trendBars.length - 1
                            ? 'left-0'
                            : 'left-1/2 -translate-x-1/2';

                      return (
                        <button
                          key={bar.key}
                          type="button"
                          disabled={!isAssessed}
                          onClick={() => {
                            if (!isAssessed) return;
                            setSelectedTrendKey((prev) => (prev === bar.key ? null : bar.key));
                          }}
                          onMouseEnter={() => {
                            if (isAssessed) setHoveredTrendKey(bar.key);
                          }}
                          onMouseLeave={() => setHoveredTrendKey(null)}
                          onFocus={() => {
                            if (isAssessed) setHoveredTrendKey(bar.key);
                          }}
                          onBlur={() => setHoveredTrendKey(null)}
                          aria-pressed={isExplicitSelected}
                          aria-label={
                            isAssessed
                              ? `${bar.fullLabel}، المعدل ${bar.averageScore!.toFixed(1)} من 10${
                                  stepDelta !== null
                                    ? `، التغير ${stepDelta >= 0 ? '+' : ''}${stepDelta.toFixed(1)}`
                                    : ''
                                }`
                              : `${bar.fullLabel}: غير مقيّم بعد`
                          }
                          className={`relative flex flex-col items-center gap-1 h-full justify-end rounded-xl p-0.5 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 ${
                            isAssessed ? 'cursor-pointer group' : 'cursor-default'
                          }`}
                        >
                          {/* Floating Dynamic Tooltip */}
                          {showTooltip && (
                            <div
                              role="tooltip"
                              className={`pointer-events-none absolute -top-11 z-30 ${tooltipAlignClass} px-2.5 py-1.5 rounded-xl bg-[#0F172A] dark:bg-[#112028] text-white border border-[#0B6E72]/50 dark:border-cyan-400/50 shadow-lg whitespace-nowrap animate-fadeIn`}
                            >
                              <div className="flex items-center gap-1.5 text-[10px] font-black">
                                <span className="text-slate-200">{bar.fullLabel}</span>
                                <span dir="ltr" className="font-mono text-cyan-300">
                                  {bar.averageScore!.toFixed(1)}/10
                                </span>
                                {stepDelta !== null ? (
                                  <span
                                    dir="ltr"
                                    className={`px-1.5 py-0.2 rounded-md font-mono text-[9px] font-black ${
                                      stepDelta >= 0
                                        ? 'bg-emerald-500/25 text-emerald-300'
                                        : 'bg-rose-500/25 text-rose-300'
                                    }`}
                                  >
                                    {stepDelta >= 0 ? '+' : ''}
                                    {stepDelta.toFixed(1)}
                                  </span>
                                ) : (
                                  <span className="px-1 py-0.2 rounded bg-cyan-500/20 text-cyan-200 text-[9px]">
                                    الأساس
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          <span
                            dir="ltr"
                            style={{ unicodeBidi: 'isolate' }}
                            className={`text-[10px] font-mono font-black transition-all duration-300 ${
                              !isAssessed
                                ? 'text-[#475569] dark:text-slate-400'
                                : isHighlighted
                                  ? 'text-[#0B6E72] dark:text-cyan-300 scale-110'
                                  : 'text-[#475569] dark:text-slate-300 group-hover:text-[#0B6E72] dark:group-hover:text-cyan-300'
                            }`}
                          >
                            {isAssessed ? bar.averageScore!.toFixed(1) : '--'}
                          </span>
                          <div
                            className={`w-full max-w-[44px] h-16 rounded-xl flex items-end overflow-hidden p-0.5 transition-all duration-300 ${
                              isAssessed
                                ? isHighlighted
                                  ? 'bg-teal-500/15 dark:bg-cyan-500/15 ring-2 ring-[#0B6E72]/45 dark:ring-cyan-400/55 shadow-[0_0_16px_rgba(11,110,114,0.32)] dark:shadow-[0_0_16px_rgba(34,211,238,0.32)] -translate-y-0.5'
                                  : 'bg-slate-200/70 dark:bg-slate-800 group-hover:bg-teal-500/10 dark:group-hover:bg-cyan-500/10 group-hover:ring-1 group-hover:ring-[#0B6E72]/35 dark:group-hover:ring-cyan-400/35'
                                : 'bg-slate-100/50 dark:bg-slate-900/40 border border-dashed border-slate-300/80 dark:border-slate-700/80'
                            }`}
                          >
                            {isAssessed ? (
                              <div
                                className={`w-full rounded-lg transition-all duration-300 ease-out ${
                                  isHighlighted
                                    ? 'bg-gradient-to-t from-[#0B6E72] via-teal-500 to-emerald-400 dark:from-[#0891B2] dark:via-cyan-400 dark:to-teal-300'
                                    : bar.isCurrent
                                      ? 'bg-gradient-to-t from-[#0B6E72] to-emerald-500 dark:from-[#0891B2] dark:to-cyan-400'
                                      : 'bg-[#0B6E72]/45 dark:bg-cyan-500/40 group-hover:bg-[#0B6E72]/75 dark:group-hover:bg-cyan-400/75'
                                }`}
                                style={{ height: `${barHeightPercent}%` }}
                              />
                            ) : (
                              <span className="w-full text-center text-[9px] font-bold text-[#475569] dark:text-slate-300 pb-1">
                                فارغ
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] truncate max-w-full transition-colors ${
                              isHighlighted
                                ? 'font-black text-[#0B6E72] dark:text-cyan-300'
                                : 'font-bold text-[#475569] dark:text-slate-300'
                            }`}
                          >
                            {bar.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Canonical Snapshot of Highest, Median & Bottleneck Dimensions */}
                <div className="lg:col-span-5 p-4 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 space-y-2.5 flex flex-col justify-center">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#0F172A] dark:text-white block">
                      {canonicalSummary.evaluatedCount > 0 || analyticsDataset.isDemoData
                        ? 'توزيع أبعادك بين القوة وعنق الزجاجة'
                        : 'بانتظار تقييم الأبعاد الثمانية'}
                    </span>
                    <DataOriginBadge
                      variant={
                        canonicalSummary.evaluatedCount > 0 || analyticsDataset.isDemoData
                          ? 'live_earned'
                          : 'empty'
                      }
                      label={
                        canonicalSummary.evaluatedCount > 0 || analyticsDataset.isDemoData
                          ? 'محدّث'
                          : 'فارغ'
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    {(() => {
                      const list =
                        canonicalSummary.sortedAsc.length >= 3
                          ? [
                              canonicalSummary.sortedAsc[canonicalSummary.sortedAsc.length - 1],
                              canonicalSummary.sortedAsc[Math.floor(canonicalSummary.sortedAsc.length / 2)],
                              canonicalSummary.sortedAsc[0],
                            ]
                          : canonicalSummary.sortedDesc;

                      if (list.length === 0) {
                        return (
                          <p className="text-[11px] text-[#475569] dark:text-slate-300 font-medium leading-relaxed">
                            لم يتم اعتماد درجات بعد — ستظهر أعلى وأدنى مجالاتك هنا فور إتمام أول محطة.
                          </p>
                        );
                      }

                      return list.map((area) => {
                        const pct = Math.max(4, Math.min(100, Math.round((area.score / 10) * 100)));
                        const isTop = area.id === canonicalSummary.strongest?.id;
                        const isBot = canonicalSummary.evaluatedCount >= 2 && area.id === canonicalSummary.bottleneck?.id;
                        return (
                          <div key={area.id} className="space-y-1">
                            <div className="flex items-start justify-between text-[11px] font-bold gap-2">
                              <span className="text-[#334155] dark:text-slate-300 leading-snug flex flex-wrap items-center gap-1">
                                <span>{area.title}</span>
                                {isTop && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                    الأعلى
                                  </span>
                                )}
                                {isBot && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                                    عنق الزجاجة
                                  </span>
                                )}
                              </span>
                              <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-mono text-[#0F172A] dark:text-white flex-shrink-0">
                                {area.score.toFixed(1)} / 10
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{ width: `${pct}%`, backgroundColor: area.themeColor }}
                              />
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            </section>

            {/* Prominent High-Contrast Navigation CTA */}
            <div className="flex justify-center sm:justify-start">
              <button
                type="button"
                onClick={openDetailedAnalytics}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0891B2] dark:hover:bg-cyan-500 text-white font-black text-xs sm:text-sm shadow-md shadow-[#0B6E72]/20 dark:shadow-cyan-950/50 hover:shadow-lg transition-all hover:scale-[1.01] active:scale-95 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400"
              >
                <BarChart3 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                <span>عرض التحليلات التفصيلية</span>
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform flex-shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* 8 Area Cards Grid (Score, Strengths, Challenges, Goals) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-xl font-black text-[#0F172A] dark:text-white transition-colors">
              بطاقات مجالات الحياة الثمانية
            </h2>
            <p className="text-xs text-[#475569] dark:text-slate-300 font-medium leading-relaxed mt-0.5 transition-colors">
              استعراض مفصل لكل مجال مع درجاته ومواطن قوته وتحدياته وأهدافه المعتمدة
            </p>
          </div>
          <DataOriginBadge
            variant={isDemoMode ? 'live_earned' : isBrandNewUser ? 'empty' : 'live_earned'}
            label={isDemoMode ? 'تقييمات الأبعاد الثمانية' : isBrandNewUser ? 'جلسة فارغة' : 'بيانات تقييمك الفعلي'}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {ADVISORS_LIST.map((advisor) => {
            const isCompleted = completedAdvisors.includes(advisor.id);
            const score = scores[advisor.id] || 0;
            const cardUserTexts = extractUserDialogueTextsForArea(advisor.id, answers);
            const areaInsights = isCompleted
              ? extractInsightsFromAnswers(advisor, score, answers, cardUserTexts, userProfile, {
                scores,
                completedAdvisors,
              })
              : null;
            const areaGoals = goals[advisor.id] || [];
            const fallbackCardGoals =
              isCompleted && areaGoals.length === 0
                ? generateRealisticAreaGoals({
                  areaId: advisor.id,
                  userTexts: cardUserTexts,
                  userProfile,
                  score,
                  challenges: areaInsights?.challenges,
                  strengths: areaInsights?.strengths,
                })
                : [];
            const displayedCardGoals = areaGoals.length > 0 ? areaGoals : fallbackCardGoals;

            return (
              <div
                key={advisor.id}
                className="bg-white dark:bg-[#112028] border border-slate-200/90 hover:border-slate-300 dark:border-slate-800/80 dark:hover:border-slate-600/80 rounded-3xl p-5 flex flex-col justify-between space-y-4 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 h-full relative overflow-hidden group"
              >
                {/* Accent Top Line + Subtle Hover Glow */}
                <div
                  className="absolute top-0 right-0 left-0 h-1.5 transition-all duration-300"
                  style={{ backgroundColor: advisor.themeColor }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-3 right-3 left-3 h-7 rounded-full blur-md opacity-0 group-hover:opacity-40 transition-opacity duration-300"
                  style={{ backgroundColor: advisor.themeColor }}
                />

                {/* Card Header */}
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-xs border border-black/5 dark:border-white/10"
                        style={{ backgroundColor: `${advisor.themeColor}15` }}
                      >
                        {advisor.avatarSvg}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-extrabold text-sm text-[#0F172A] dark:text-white transition-colors">
                            {advisor.title}
                          </h3>
                          {isCompleted && completedCount >= 2 && canonicalSummary.strongest?.id === advisor.id && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                              أقوى بُعد
                            </span>
                          )}
                          {isCompleted && completedCount >= 2 && canonicalSummary.bottleneck?.id === advisor.id && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                              عنق الزجاجة
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-semibold" style={{ color: advisor.themeColor }}>
                          {advisor.name}
                        </p>
                      </div>
                    </div>

                    <div className="text-left" dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                      <span className="text-xl font-black tabular-nums" style={{ color: advisor.themeColor }}>
                        {isCompleted ? score.toFixed(1) : '--'}
                      </span>
                      <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-300"> / 10</span>
                    </div>
                  </div>

                  {/* Mini Progress Bar */}
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-[#0B161C] rounded-full mt-3 overflow-hidden border border-slate-200/60 dark:border-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: isCompleted ? `${(score / 10) * 100}%` : '0%',
                        backgroundColor: advisor.themeColor,
                      }}
                    />
                  </div>
                </div>

                {/* Strengths & Challenges OR Not Yet Evaluated Prompt */}
                <div className="space-y-3 text-xs flex-1 flex flex-col justify-between">
                  {!isCompleted ? (
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 text-[#475569] dark:text-slate-300 text-center space-y-1.5">
                      <span className="font-bold text-[#0F172A] dark:text-white block">بانتظار تقييمك</span>
                      <p className="text-[11px] text-[#475569] dark:text-slate-300 font-medium leading-relaxed">لم تجب عن أسئلة هذا البُعد بعد</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 text-[11px]">
                      <div>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400 block mb-1">
                          نقاط القوة:
                        </span>
                        <p className="text-[#334155] dark:text-slate-200 leading-relaxed">
                          {isolateNumbersInText(
                            areaInsights?.strengths?.[0] || `تقييم مسجّل في ${advisor.title} (${score.toFixed(1)}/10)`
                          )}
                        </p>
                      </div>

                      <div>
                        <span className="font-bold text-amber-700 dark:text-[#FBBF24] block mb-1">
                          التحديات:
                        </span>
                        <p className="text-[#334155] dark:text-slate-200 leading-relaxed">
                          {isolateNumbersInText(
                            areaInsights?.challenges?.[0] || `تعزيز الانتظام الأسبوعي في ${advisor.title}`
                          )}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Goals Count Pill */}
                  <div className="pt-1.5">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-300 block mb-1.5">
                      {areaGoals.length > 0 ? `الأهداف المعتمدة (${areaGoals.length}):` : isCompleted ? `توصيات هذا الجانب (${displayedCardGoals.length}):` : 'الأهداف المعتمدة (0):'}
                    </span>
                    {displayedCardGoals.length === 0 ? (
                      <span className="text-[11px] text-[#475569] dark:text-slate-300 font-medium">لا توجد أهداف بعد</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {displayedCardGoals.slice(0, 2).map((g, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0B161C] text-[#334155] dark:text-slate-200 text-[11px] font-medium border border-slate-200/80 dark:border-slate-800 leading-snug block max-w-full break-words"
                            title={g}
                          >
                            {isolateNumbersInText(g)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Action Buttons (Aligned to Bottom Across Cards) */}
                <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectAdvisorChat(advisor.id)}
                    className="flex-1 py-2 px-3 rounded-xl text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all duration-200 shadow-xs hover:opacity-95 hover:shadow-md active:scale-95 cursor-pointer"
                    style={{ backgroundColor: advisor.themeColor }}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>استشارة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditAdvisorEvaluation(advisor.id)}
                    className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#0B161C] dark:hover:bg-[#162734] text-[#334155] dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 text-[11px] font-semibold flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                    title={isCompleted ? 'تعديل الإجابات' : 'بدء التقييم'}
                  >
                    <ClipboardEdit className="w-3.5 h-3.5 text-[#0B6E72] dark:text-cyan-400" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
        </div>
      )}

      {/* Tab 2 Content: رؤية المنسق العام (Unlocked) */}
      {currentTab === 'coordinator' && isAssessmentComplete && (
        <div
          role="tabpanel"
          aria-labelledby="dashboard-tab-coordinator"
          className="animate-in fade-in duration-200"
        >
          <DirectorSummaryScreen
            userProfile={userProfile}
            scores={scores}
            completedAdvisors={completedAdvisors}
            answers={answers}
            goals={goals}
            report={directorReport || null}
            onSaveReport={onSaveDirectorReport || (() => {})}
            onBackToDashboard={() => handleTabChange('dashboard')}
            onNavigateToThirtyDayPlan={onNavigateToThirtyDayPlan}
            onAddEisenhowerGoal={onAddEisenhowerGoal}
            onAddThirtyDayPlanGoal={onAddThirtyDayPlanGoal}
            isDemoMode={isDemoMode}
            theme={theme}
            embedded
          />
        </div>
      )}

      {/* Tab 2 Content: رؤية المنسق العام (Locked Fallback Card) */}
      {currentTab === 'coordinator' && !isAssessmentComplete && (
        <div
          role="tabpanel"
          aria-labelledby="dashboard-tab-coordinator"
          className="p-8 sm:p-12 rounded-3xl bg-white dark:bg-[#112028] border border-dashed border-amber-300 dark:border-amber-800/70 text-center space-y-4 max-w-xl mx-auto shadow-xs animate-in fade-in duration-200"
        >
          <div className="w-16 h-16 rounded-3xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto text-2xl shadow-xs">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-black text-[#0F172A] dark:text-white">
              رؤية المنسق العام مُغلقة حالياً
            </h3>
            <p className="text-xs text-[#475569] dark:text-slate-300 font-medium leading-relaxed max-w-md mx-auto">
              تعتمد الرؤية التكاملية للمنسق العام على تقاطع درجات مجالات الحياة الثمانية معاً.
              أكمل تقييم محطاتك المتبقية لفتح التشخيص الاستراتيجي وخارطة التوازن تلقائياً.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            {onStartEvaluation && (
              <button
                type="button"
                onClick={onStartEvaluation}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0F6E6E] hover:bg-[#0A4B4B] dark:bg-[#0891B2] text-white text-xs font-black shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>متابعة التقييم الآن ({completedCount} / 8)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleTabChange('dashboard')}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0E1D24] border border-slate-200 dark:border-slate-700 text-[#475569] dark:text-slate-300 text-xs font-bold hover:bg-slate-100 transition-all cursor-pointer"
            >
              العودة للوحة التحكم
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {
        toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-6 z-50 p-4 rounded-2xl bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A] shadow-xl text-xs font-bold flex items-center gap-2 border border-slate-700 dark:border-slate-200 animate-in fade-in slide-in-from-bottom-3 duration-200"
            dir="rtl"
          >
            <CheckCircle className="w-4 h-4 text-emerald-400 dark:text-emerald-600 flex-shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )
      }

      {
        onStartNewWeeklyAssessment && (
          <ConfirmDialog
            open={showWeeklyResetConfirm}
            title="بدء تقييم أسبوعي جديد"
            description="سيتم تصفير التقييم الحالي والعودة فوراً إلى المحطة 1 من 8 (الجانب الروحي) ومسح رسائل المحادثات السابقة والدرجات غير المعتمدة. هل تريد المتابعة؟"
            confirmLabel="نعم، بدء تقييم جديد"
            cancelLabel="إلغاء"
            variant="warning"
            onCancel={() => setShowWeeklyResetConfirm(false)}
            onConfirm={() => {
              setShowWeeklyResetConfirm(false);
              onStartNewWeeklyAssessment();
            }}
          />
        )
      }
    </div >
  );
};
