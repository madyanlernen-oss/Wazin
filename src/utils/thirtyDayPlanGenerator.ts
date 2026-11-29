import { LifeAreaId, DayPlanTask, DailyGoalItem, DailyGoalStatus, ThirtyDayPlanState } from '../types/lifeBalance';
import {
  DOMAIN_ARABIC_NAMES,
  getDomainArabicName,
  localizeDomainText,
} from './arabicDomainLabels';

const PLAN_STORAGE_KEY = 'wazan_30day_plan_v1';
const CUSTOM_FOCUS_STORAGE_KEY = 'wazan_30day_custom_focus_v1';
const PLAN_REFLECTION_STORAGE_KEY = 'wazan_30day_reflection_v1';
export const MAX_DAILY_GOALS = 4;

export interface PlanReflectionNotes {
  biggestWin: string;
  keyLesson: string;
  nextCycleFocus: string;
  updatedAt?: number;
}

export function getStoredPlanReflectionNotes(): PlanReflectionNotes {
  try {
    const raw = localStorage.getItem(PLAN_REFLECTION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        biggestWin: typeof parsed?.biggestWin === 'string' ? parsed.biggestWin : '',
        keyLesson: typeof parsed?.keyLesson === 'string' ? parsed.keyLesson : '',
        nextCycleFocus: typeof parsed?.nextCycleFocus === 'string' ? parsed.nextCycleFocus : '',
        updatedAt: typeof parsed?.updatedAt === 'number' ? parsed.updatedAt : undefined,
      };
    }
  } catch {
    // ignore
  }
  return { biggestWin: '', keyLesson: '', nextCycleFocus: '' };
}

export function savePlanReflectionNotesToStorage(notes: PlanReflectionNotes): void {
  try {
    localStorage.setItem(
      PLAN_REFLECTION_STORAGE_KEY,
      JSON.stringify({ ...notes, updatedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

/**
 * Resolves the canonical 3-state status ('pending' | 'completed' | 'missed') of a daily goal item,
 * maintaining backwards compatibility with legacy boolean-only `isCompleted` entries.
 */
export function resolveDailyGoalStatus(goal?: Partial<DailyGoalItem> | null): DailyGoalStatus {
  if (goal?.status === 'completed' || goal?.status === 'missed' || goal?.status === 'pending') {
    return goal.status;
  }
  return goal?.isCompleted ? 'completed' : 'pending';
}

/**
 * Returns a new DailyGoalItem with explicit 3-state status and synchronized `isCompleted` boolean.
 */
export function toggleDailyGoalStatus(
  goal: DailyGoalItem,
  action: 'completed' | 'missed'
): DailyGoalItem {
  const current = resolveDailyGoalStatus(goal);
  const nextStatus: DailyGoalStatus = current === action ? 'pending' : action;
  return {
    ...goal,
    status: nextStatus,
    isCompleted: nextStatus === 'completed',
    completedAt: nextStatus === 'completed' ? (goal.completedAt || Date.now()) : undefined,
  };
}

export interface TaskCompletionStats {
  completed: number;
  missed: number;
  pending: number;
  total: number;
  percent: number;
}

/**
 * Computes completed/missed/pending task counts and completion percentage for a single day.
 */
export function computeDayTaskCompletionStats(day?: DayPlanTask | null): TaskCompletionStats {
  const goals = resolveDayGoals(day);
  const total = goals.length;
  let completed = 0;
  let missed = 0;
  for (const g of goals) {
    const st = resolveDailyGoalStatus(g);
    if (st === 'completed') completed += 1;
    else if (st === 'missed') missed += 1;
  }
  const pending = Math.max(0, total - completed - missed);
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, missed, pending, total, percent };
}

/**
 * Computes aggregated task-level and day-level completion counts and percentage across a week's days.
 */
export function computeWeekTaskCompletionStats(
  days: DayPlanTask[]
): TaskCompletionStats & { completedDays: number; totalDays: number } {
  let completed = 0;
  let missed = 0;
  let total = 0;
  let completedDays = 0;
  for (const day of days) {
    const dayStats = computeDayTaskCompletionStats(day);
    completed += dayStats.completed;
    missed += dayStats.missed;
    total += dayStats.total;
    const isDayDone =
      Boolean(day.isCompleted) || (dayStats.total > 0 && dayStats.completed === dayStats.total);
    if (isDayDone) completedDays += 1;
  }
  const pending = Math.max(0, total - completed - missed);
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, missed, pending, total, percent, completedDays, totalDays: days.length };
}

export interface PlanGamificationStats {
  xpPoints: number;
  currentStreak: number;
  bestStreak: number;
  completedTasks: number;
  totalTasks: number;
  missedTasks: number;
  completedDays: number;
  overallPercent: number;
}

export const XP_PER_TASK = 15;
export const XP_DAY_BONUS = 25;

/**
 * Computes lightweight motivational gamification metrics (Daily Streak, XP points, and overall completion)
 * directly from persisted plan task states so progress survives reloads without extra storage keys.
 */
export function computePlanGamificationStats(
  plan: ThirtyDayPlanState | null | undefined
): PlanGamificationStats {
  if (!plan || !Array.isArray(plan.days) || plan.days.length === 0) {
    return {
      xpPoints: 0,
      currentStreak: 0,
      bestStreak: 0,
      completedTasks: 0,
      totalTasks: 0,
      missedTasks: 0,
      completedDays: 0,
      overallPercent: 0,
    };
  }

  const orderedDays = [...plan.days].sort((a, b) => a.dayNumber - b.dayNumber);
  let completedTasks = 0;
  let totalTasks = 0;
  let missedTasks = 0;
  let completedDays = 0;
  let xpPoints = 0;
  let runningStreak = 0;
  let bestStreak = 0;
  let latestActiveStreak = 0;

  for (const day of orderedDays) {
    const stats = computeDayTaskCompletionStats(day);
    completedTasks += stats.completed;
    totalTasks += stats.total;
    missedTasks += stats.missed;
    xpPoints += stats.completed * XP_PER_TASK;
    const isDayDone =
      Boolean(day.isCompleted) || (stats.total > 0 && stats.completed === stats.total);
    if (isDayDone) {
      completedDays += 1;
      xpPoints += XP_DAY_BONUS;
    }

    if (stats.completed > 0) {
      runningStreak += 1;
      latestActiveStreak = runningStreak;
      if (runningStreak > bestStreak) {
        bestStreak = runningStreak;
      }
    } else {
      runningStreak = 0;
    }
  }

  const overallPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    xpPoints,
    currentStreak: latestActiveStreak,
    bestStreak,
    completedTasks,
    totalTasks,
    missedTasks,
    completedDays,
    overallPercent,
  };
}

/**
 * Resolve 1 to MAX_DAILY_GOALS (4) active goals/tasks for a plan day,
 * with backwards compatibility for legacy single-selectedTask plans.
 */
export function resolveDayGoals(day?: DayPlanTask | null): DailyGoalItem[] {
  if (!day) return [];
  if (Array.isArray(day.dailyGoals) && day.dailyGoals.length > 0) {
    return day.dailyGoals
      .filter((g) => g && typeof g.text === 'string' && g.text.trim().length > 0)
      .slice(0, MAX_DAILY_GOALS)
      .map((g, idx) => {
        const status = resolveDailyGoalStatus(g);
        return {
          id: g.id || `goal_${day.dayNumber}_${idx + 1}`,
          text: g.text.trim(),
          status,
          isCompleted: status === 'completed',
          isCustom: Boolean(g.isCustom),
          completedAt: status === 'completed' ? g.completedAt : undefined,
        };
      });
  }

  const fallbackText =
    (day.selectedTask && day.selectedTask.trim()) ||
    (Array.isArray(day.defaultSuggestions) && day.defaultSuggestions[0]) ||
    'خطوة يومية متوازنة';
  const fallbackStatus: DailyGoalStatus = day.isCompleted ? 'completed' : 'pending';

  return [
    {
      id: `goal_${day.dayNumber}_1`,
      text: fallbackText.trim(),
      status: fallbackStatus,
      isCompleted: fallbackStatus === 'completed',
      isCustom: Boolean(day.isCustomSelected),
      completedAt: fallbackStatus === 'completed' ? day.completedAt : undefined,
    },
  ];
}

// أسماء وأيقونات المجالات (مرتبطة بالقاموس العربي الموحد لضمان عدم تسرب أي مفتاح إنجليزي)
export const DOMAIN_META: Record<LifeAreaId, { title: string; icon: string; color: string }> = {
  health: { title: DOMAIN_ARABIC_NAMES.health, icon: '🌿', color: 'emerald' },
  financial: { title: DOMAIN_ARABIC_NAMES.financial, icon: '💰', color: 'amber' },
  career: { title: DOMAIN_ARABIC_NAMES.career, icon: '💼', color: 'blue' },
  spiritual: { title: DOMAIN_ARABIC_NAMES.spiritual, icon: '🕊️', color: 'teal' },
  personal: { title: DOMAIN_ARABIC_NAMES.personal, icon: '🧠', color: 'purple' },
  family: { title: DOMAIN_ARABIC_NAMES.family, icon: '🏡', color: 'rose' },
  social: { title: DOMAIN_ARABIC_NAMES.social, icon: '🤝', color: 'cyan' },
  learning: { title: DOMAIN_ARABIC_NAMES.learning, icon: '📚', color: 'indigo' },
};

export const WEEK_INFO: Record<number, { title: string; subtitle: string }> = {
  1: {
    title: 'ابدأ بخطوة صغيرة',
    subtitle: 'الأسبوع الأول: اكتشف وقتاً مناسباً للعادة الجديدة وابدأ دون ضغط.',
  },
  2: {
    title: 'تثبيت الروتين',
    subtitle: 'الأسبوع الثاني: بناء الاتساق اليومي وربط العادة بروتين قائم.',
  },
  3: {
    title: 'تعميق الأثر',
    subtitle: 'الأسبوع الثالث: رفع جودة الممارسة وتذليل العقبات الواقعية.',
  },
  4: {
    title: 'تجاوز التحديات',
    subtitle: 'الأسبوع الرابع: اختبار الاستدامة وحماية وقت الممارسة من الطوارئ.',
  },
  5: {
    title: 'محطة المراجعة والتأمل الختامي',
    subtitle: 'يوما 29 و30: تقييم التحوّل في عنق الزجاجة، استخلاص الدروس، وإطلاق الدورة التالية.',
  },
};

// بنك الاقتراحات الذكية الثلاثة لكل مجال ولكل أسبوع
const DOMAIN_WEEKLY_SUGGESTIONS: Record<LifeAreaId, Record<number, [string, string, string]>> = {
  health: {
    1: [
      'امشِ لمدة 10 دقائق بالوتيرة التي تناسب قدراتك.',
      'اشرب كوبين من الماء فور الاستيقاظ لإنعاش جسدك.',
      'أوقف الشاشات الزرقاء قبل موعد نومك المعتاد بـ 30 دقيقة.',
    ],
    2: [
      'امشِ 15 دقيقة بنشاط في الهواء الطلق صباحاً أو عصراً.',
      'تناول وجبة إفطار متوازنة غنية بالبروتين والخضار وتجنب السكريات السريعة.',
      'مارس تمارين إطالة وتنفس عميق لمدة 7 دقائق بعد ساعات العمل.',
    ],
    3: [
      'أتمم 20 دقيقة نشاط بدني مستمر (مشي سريع أو تمارين مقاومة خفيفة).',
      'استبدل المشروبات الغازية بالماء المنعش طوال اليوم.',
      'ثبّت موعد نومك واستيقاظك بفارق لا يتجاوز 30 دقيقة.',
    ],
    4: [
      'مارس تمريناً بدنياً حيوياً لمدة 25 دقيقة لرفع طاقتك ونشاط دورتك الدموية.',
      'حضّر وجباتك الصحية لليومين القادمين مسبقاً لحمايتها من الوجبات السريعة.',
      'قم بجلسة تأمل وتنفس استرخائي كامل لمدة 10 دقائق في غرفة مظلمة وباردة.',
    ],
    5: [
      'دوّن الفارق في مستوى طاقتك البدنية ونشاطك منذ بداية الشهر.',
      'حدد العادة الصحية الأسهل والأكثر أثراً لتستمر عليها كنمط حياة دائم.',
      'احتفل بالتزامك الصحي بمكافأة طيبة وممتعة تجدد رغبتك في الاستمرار.',
    ],
  },
  financial: {
    1: [
      'دوّن كل ريال تنفقه اليوم دون أي استثناء لرصد نمط الإنفاق الحقيقي.',
      'راجع اشتراكاتك الرقمية وألغِ تطبيقاً أو خدمة واحدة لا تستخدمها.',
      'جمّد بطاقتك الائتمانية ليوم كامل واعتمد فقط على ميزانية كاش محددة.',
    ],
    2: [
      'حوّل مبلغاً رمزياً (حتى لو 50 ريالاً) إلى حساب ادخار طوارئ منفصل.',
      'حدد بنداً واحداً من مصاريفك غير الأساسية واقتطع 20% منه هذا الأسبوع.',
      'طبّق قاعدة الـ 24 ساعة: لا تشترِ أي كمالية ترغب بها إلا بعد مضي يوم كامل.',
    ],
    3: [
      'احصر إجمالي التزاماتك وفواتيرك القادمة ورتبها في ورقة واحدة حسب الأولوية.',
      'ابحث عن خيار بديل أوفر لبند متكرر في مشترياتك الأسبوعية.',
      'استثمر 15 دقيقة في قراءة ملخص مالي أو بودكاست عن بناء الأصول واستثمار الدخل.',
    ],
    4: [
      'ضع ميزانية واضحة ومسبقة لمصاريف الأسبوع القادم والتزم بسقفها تماماً.',
      'أتمت التحويل التلقائي للادخار في اليوم الأول لنزول دخلك القادم.',
      'تخلص من أحد الالتزامات المالية الصغيرة بسداده مبكراً لتحقيق انتصار نفسي.',
    ],
    5: [
      'احسب إجمالي ما وفرته أو نظمت مصارفه خلال الـ 30 يوماً الماضية.',
      'ثبّت قاعدة مالية واحدة دائمة (مثل: ادخر أولاً ثم عش بما تبقى).',
      'ارسم خطتك المالية للربع السنوي القادم بثقة ووضوح.',
    ],
  },
  career: {
    1: [
      'طبّق قاعدة العمل العميق: 45 دقيقة إنجاز لمهامك دون فتح الهاتف أو الإيميل.',
      'حدد أهم مهمة في المربع الثاني (مهمة غير عاجلة) وأنجز نصفها اليوم.',
      'نظّف سطح مكتبك وملفاتك الرقمية لاستعادة الوضوح والتركيز المهني.',
    ],
    2: [
      'اقرأ مقالاً متخصصاً أو فصلاً في مجالك ودون استبصاراً قابلاً للتطبيق العملي.',
      'قل "لا" بلباقة لطلب أو مقاطعة غير مهمة تسرق وقتك الثمين اليوم.',
      'اكتب قائمة أولوياتك المهنية ليوم غد قبل مغادرة مكتبك اليوم بـ 10 دقائق.',
    ],
    3: [
      'تواصل مهنياً مع زميل أو خبير في مجالك لتبادل الخبرات وتوسيع شبكتك.',
      'استخدم تقنية البومودورو (25 دقيقة تركيز + 5 راحة) لإنجاز ملف مؤجل.',
      'طوّر خطوة جديدة في مهارة نوعية ترفع من قيمتك في سوق العمل.',
    ],
    4: [
      'راجع إنتاجيتك في الشهر وركز على المهام التي تصنع 80% من نتائجك الفعلية.',
      'أعد صياغة أولوياتك المهنية للربع القادم بالتنسيق مع أهدافك الشخصية.',
      'قدم مقترح تحسين أو حل مبتكر لتحدٍ يواجهه فريقك أو عملك.',
    ],
    5: [
      'دوّن أكبر 3 إنجازات مهنية حققتها بفضل الانضباط اليومي هذا الشهر.',
      'ثبّت عادة حماية وقت التركيز الصباحي كقاعدة مهنية لا تفاوض فيها.',
      'ارسم هدفك المهني القادم واحتفل بتطورك.',
    ],
  },
  spiritual: {
    1: [
      'صلّ صلاة واحدة اليوم ببطء مضاعف مع إطالة السجود وحضور القلب.',
      'جلسة صمت وخلوة وتأمل لمدة 5 دقائق بعد صلاة الفجر لاستعادة السكينة.',
      'اقرأ صفحتين من القرآن الكريم بتأنٍ وتدبر لأثر الآيات في يومك.',
    ],
    2: [
      'حافظ على أذكار الصباح والمساء بقلب حاضر وغير مستعجل.',
      'خصص 10 دقائق خلوة مساءً للدعاء والفضفضة الصادقة مع الخالق.',
      'قدم صدقة خفية أو تصرفاً إحسانياً بسيطاً يسعد قلباً دون ضجيج.',
    ],
    3: [
      'صلّ ركعتي الضحى أو ركعتين في جوف الليل بسكينة وطمأنينة.',
      'دوّن 5 نعم يومية تستشعر فيها الامتنان العميق لفضل الله عليك.',
      'سامح شخصاً أساء إليك في داخلك لتفرغ صدرك من أي ثقل أو مرارة.',
    ],
    4: [
      'جلسة تدبر وتفكر في الطبيعة أو السماء لمدة 15 دقيقة بعيداً عن صخب الهاتف.',
      'اقرأ سورة أو فصلاً روحياً تحبه بتفكر في معانيه العميقة.',
      'ثبّت خلوة روحية يومية من 10 دقائق كواحة سلام ثابتة في يومك.',
    ],
    5: [
      'تأمل في التغير الذي طرأ على هدوء صدرك وسكينتك مقارنة باليوم الأول.',
      'اختر العمل الروحي الأكثر سكينة لقلبك ليكون وردك الدائم.',
      'استشعر مشاعر الشكر والرضا واختم الشهر بقلب مطمئن.',
    ],
  },
  personal: {
    1: [
      'دوّن 3 أشياء أنت ممتن لوجودها في شخصيتك أو حياتك اليوم.',
      'توقف عن لوم الذات أو المقارنة طوال اليوم وعامل نفسك كصديق تحبه.',
      'تخلّص من فوضى درج أو ركن واحد في غرفتك لتحرير طاقتك الذهنية.',
    ],
    2: [
      'خصص 20 دقيقة لقراءة كتاب في بناء العادات أو الوعي الذاتي.',
      'اكتب مشاعرك وأفكارك بصراحة تامة على ورقة لتفريغ الاحتقان النفسي.',
      'حدد عادة سلبية واحدة ترغب في استبدالها ببديل صحي ميسر.',
    ],
    3: [
      'مارس تمرين الرفق بالذات: اعترف بنقاط ضعفك دون قسوة وضع خطة للنمو.',
      'اقضِ ساعة كاملة في ممارسة هواية شخصية تحبها بعيداً عن الشاشات والعمل.',
      'ضع حدوداً واضحة تحمي راحتك النفسية من الاستنزاف أو الطلبات المرهقة.',
    ],
    4: [
      'راجع إنجازاتك الشخصية ودعواتك التي تحققت لتعزيز ثقتك بنفسك.',
      'تحدّ فكرة سلبية أو خوفاً داخلياً بتجربة خطوة شجاعة صغيرة اليوم.',
      'ثبّت روتين الصباح الهادئ (بدون هاتف لأول نصف ساعة).',
    ],
    5: [
      'اكتب رسالة شكر وتقدير لنفسك على مثابرتك وتطورك خلال الشهر.',
      'حدد القيمة الشخصية الأهم التي سترتكز عليها في المرحلة القادمة.',
      'احتفل بنموك الداخلي واشعر بالسلام مع نفسك.',
    ],
  },
  learning: {
    1: [
      'اقرأ 10 صفحات من كتاب نوعي يضيف لمعرفتك وعقليتك.',
      'استمع إلى حلقة بودكاست ثرية وموثقة أثناء المشي أو التنقل.',
      'دوّن فكرة واحدة ملهمة تعلمتها اليوم ولخصها بأسلوبك الخاص.',
    ],
    2: [
      'خصص 25 دقيقة لتعلم مفهوم جديد أو أداة تقنية تفيدك في مجالك.',
      'اشرح فكرة جديدة تعلمتها لشخص آخر لترسيخ فهمك العميق لها.',
      'نظّم ملاحظاتك وقوائم قراءاتك ورتب أولوياتك المعرفية.',
    ],
    3: [
      'شاهد درساً تدريبياً مكثفاً ودون 3 نقاط إجرائية قابلة للتطبيق.',
      'اقرأ مقالاً فكرياً أو دراسة حالة تناقش زاوية جديدة تختلف عن رأيك المعتاد.',
      'راجع ما قرأته هذا الشهر ودون أهم 3 استبصارات أثرت في قراراتك.',
    ],
    4: [
      'طبق فوراً مفهوماً تعلمته مؤخراً في مشروع أو عادة واقعية.',
      'اقتنِ أو حمّل كتاب الشهر القادم وحدد جدول قراءته الأسبوعي.',
      'ثبّت عادة الـ 20 دقيقة اليومية للتعلم المستمر في جدولك.',
    ],
    5: [
      'راجع بنك المعرفة والملاحظات التي جمعتها طوال الـ 30 يوماً الماضية.',
      'حدد الموضوع المعرفي الأبرز الذي ستركز عليه في الشهر القادم.',
      'احتفل باتساع أفقك المعرفي وحرصك على التعلم الدائم.',
    ],
  },
  family: {
    1: [
      'بادر باتصال أو زيارة دافئة لوالديك مع التفرغ التام للحديث معهم.',
      'جلسة عائلية ممتعة لمدة 20 دقيقة دون أي شاشات أو هواتف ذكية.',
      'عبر عن امتنانك وتقديرك لأحد أفراد أسرتك بكلمة طيبة صادقة.',
    ],
    2: [
      'شارك وجبة طعام واحدة على الأقل مع أسرتك في جو من البهجة والاستماع.',
      'استمع باهتمام لأحد أفراد عائلتك دون مقاطعة أو تقديم نصائح متعجلة.',
      'بادر بالمساعدة في عمل منزلي أو قضاء حاجة عائلية تخفف عنهم.',
    ],
    3: [
      'خطط لنشاط عائلي خفيف وممتع في نهاية هذا الأسبوع.',
      'تحدث مع أطفالك أو إخوتك حول مشاعرهم وما يشغل بالهم بود وحنان.',
      'أصلح أي سوء تفاهم عائلي صغير بكلمة تسامح ومبادرة طيبة.',
    ],
    4: [
      'اصنع لحظة ذكرى مميزة مع أسرتك (جلسة حوار، ألبوم صور، أو نزهة).',
      'خصص وقتاً نوعياً فردياً مع شريك حياتك أو أقرب أفراد أسرتك إليك.',
      'ثبّت جلسة أسبوعية منتظمة للترابط والمودة الأسرية.',
    ],
    5: [
      'تأمل في تحسن دفء وقوة علاقاتك الأسرية بفضل المبادرات البسيطة.',
      'حدد العادة الأسرية الأجمل التي ستستمرون عليها كعائلة.',
      'اشكر أسرتك على وجودهم ودعمهم واحتفل برباطكم المتين.',
    ],
  },
  social: {
    1: [
      'بادر بإرسال رسالة اطمئنان ودية لصديق قديم لم تتحدث معه منذ فترة.',
      'قدم ابتسامة وكلمة شكر وتقدير لشخص يقدم لك خدمة في يومك.',
      'احرص على الحضور الذهني والإصغاء الكامل في أول محادثة تجريها اليوم.',
    ],
    2: [
      'شارك في لقاء أو تواصل هادف مع مجموعة ذات اهتمامات مشتركة.',
      'قدّم خدمة أو مساعدة بسيطة ومخلصة لشخص في محيطك دون انتظار مقابل.',
      'تجنب النميمة والحديث السلبي والمجالس المستنزفة طوال اليوم.',
    ],
    3: [
      'بادر بدعوة صديق مقرب لجلسة قهوة أو حوار عميق ومثمر.',
      'تعرّف على شخص إيجابي جديد في بيئة عملك أو محيطك الاجتماعي.',
      'وسع دائرة الإحسان بمشاركة معلومة نافعة أو دعم معنوي لزميل.',
    ],
    4: [
      'شارك في عمل تطوعي أو مبادرة مجتمعية حتى لو كانت افتراضية أو بسيطة.',
      'راجع دائرة علاقاتك وعزز تواصلك مع الداعمين والملهمين الحقيقيين.',
      'ثبّت عادة التواصل النوعي المنتظم وتفقد الأحبة والأصدقاء.',
    ],
    5: [
      'دوّن الأثر الإيجابي الذي صنعته مبادراتك الاجتماعية في نفسيتك وعلاقاتك.',
      'اختر عادة تواصل واحدة تلتزم بها أسبوعياً لحماية جودة صداقاتك.',
      'احتفل بشبكة علاقاتك الإنسانية الصادقة.',
    ],
  },
};

export const ALL_CANONICAL_DOMAINS: LifeAreaId[] = [
  'spiritual',
  'financial',
  'career',
  'personal',
  'learning',
  'family',
  'social',
  'health',
];

export interface PrioritizedDomainItem {
  id: LifeAreaId;
  score: number;
  title: string;
  icon: string;
}

/**
 * استخراج المجالات الثلاثة الأكثر حاجة للتركيز بناءً على تقييمات عجلة الحياة الفعلية فقط:
 * - استبعاد أي مجال غير مقيّم (null / undefined / NaN / <= 0).
 * - ترتيب المجالات المقيّمة تصاعدياً من الأدنى درجة إلى الأعلى واختيار حتى 3 مجالات.
 * - لا يُدرج أبداً مجال غير مقيّم أو مجال مرتفع الدرجة (مثل 8.5) مع وجود درجات أدنى (مثل 2.5 أو 3.5).
 */
export function extractPriorityDomains(scores: Record<string, number | null | undefined> | null | undefined): LifeAreaId[] {
  if (!scores || typeof scores !== 'object') {
    return [];
  }

  const scored = ALL_CANONICAL_DOMAINS
    .map((id) => {
      const raw = scores[id];
      if (raw === null || raw === undefined) return { id, score: 0 };
      const num = Number(raw);
      return {
        id,
        score: Number.isFinite(num) && num > 0 ? num : 0,
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => a.score - b.score);

  return scored.slice(0, 3).map((s) => s.id);
}

/**
 * إرجاع قائمة موحدة للمجالات المختارة (بحد أقصى 3 من أدنى الدرجات المقيّمة فعلياً) مع تسميتها العربية المعتمدة،
 * لضمان تطابق بطاقة "مجالات التركيز" وخطة الـ 30 يوماً وقسم "لماذا هذه المجالات؟"
 */
export function getPrioritizedScoredDomains(
  scores: Record<string, number | null | undefined> | null | undefined
): PrioritizedDomainItem[] {
  const priorityIds = extractPriorityDomains(scores);
  return priorityIds.map((id) => {
    const rawScore = Number(scores?.[id]);
    const validScore = Number.isFinite(rawScore) && rawScore > 0 ? rawScore : 0;
    const meta = DOMAIN_META[id];
    return {
      id,
      score: validScore,
      title: meta?.title || getDomainArabicName(id),
      icon: meta?.icon || '🎯',
    };
  });
}

function buildMilestoneTasksForClosingDays(
  dayNum: 29 | 30,
  focusDomains: LifeAreaId[],
  scores?: Record<string, number | null | undefined>
): [string, string, string] {
  const primaryId = focusDomains[0] || 'health';
  const primaryTitle = getDomainArabicName(primaryId);
  const rawScore = Number(scores?.[primaryId]);
  const primaryScoreHint =
    Number.isFinite(rawScore) && rawScore > 0 ? ` (${rawScore.toFixed(1)}/10 عند البدء)` : '';
  const allFocusNames = focusDomains.map((id) => getDomainArabicName(id)).join(' و');

  if (dayNum === 29) {
    return [
      `مراجعة عنق الزجاجة في ${primaryTitle}${primaryScoreHint}: قيّم ما تحسّن فعلياً مقارنة باليوم الأول.`,
      `تشخيص العقبات والدروس: دوّن أبرز عائق تكرّر معك في ${allFocusNames} والحل العملي لتجاوزه.`,
      `تثبيت العادة المحورية: اختر ممارسة واحدة عالية الأثر لتبقى ثابتة في جدولك اليومي القادم.`,
    ];
  }

  return [
    `التأمل الختامي الشامل: اكتب 3 مكاسب ملموسة تحققت في توازنك خلال الـ 30 يوماً.`,
    `تحديث تقييم العجلة: أعد تقييم الجوانب الثمانية في لوحة التحكم لرصد التحسّن بالأرقام.`,
    `انطلاقة الدورة الجديدة: حدّد أولوياتك الثلاث القادمة واحتفل بالتزامك حتى اليوم 30.`,
  ];
}

function formatProgressiveMicroAction(
  baseAction: string,
  domainId: LifeAreaId,
  weekNumber: number,
  occurrenceInWeek: number,
  focusIndex: number,
  domainScore?: number
): string {
  const cleanBase = localizeDomainText(baseAction).trim();
  const domainTitle = getDomainArabicName(domainId);
  const isCriticalBottleneck =
    focusIndex === 0 || (typeof domainScore === 'number' && domainScore > 0 && domainScore <= 4.5);

  if (weekNumber === 1) {
    if (occurrenceInWeek === 0 && isCriticalBottleneck) {
      return `خطوة البدء لأولويتك الأهم (${domainTitle}): ${cleanBase}`;
    }
    if (occurrenceInWeek === 1) {
      return `توسيع خطوة ${domainTitle}: ${cleanBase}`;
    }
    if (occurrenceInWeek >= 2) {
      return `تثبيت إيقاع الأسبوع الأول (${domainTitle}): ${cleanBase}`;
    }
  }

  if (weekNumber === 2) {
    if (occurrenceInWeek === 0) {
      return isCriticalBottleneck
        ? `ترقية روتين عنق الزجاجة (${domainTitle}): ${cleanBase}`
        : `بناء اتساق الأسبوع الثاني (${domainTitle}): ${cleanBase}`;
    }
    if (occurrenceInWeek === 1) {
      return `تعميق الممارسة (${domainTitle}): ${cleanBase}`;
    }
    if (occurrenceInWeek >= 2) {
      return `اختبار ثبات الأسبوع الثاني (${domainTitle}): ${cleanBase}`;
    }
  }

  return cleanBase;
}

function buildDaysForFocusDomains(
  focusDomains: LifeAreaId[],
  existingDays?: DayPlanTask[],
  scores?: Record<string, number | null | undefined>
): DayPlanTask[] {
  const activeDomains: LifeAreaId[] =
    Array.isArray(focusDomains) && focusDomains.length > 0
      ? focusDomains
      : ['health', 'financial', 'spiritual'];
  const days: DayPlanTask[] = [];
  const occurrenceCounter: Record<string, number> = {};

  for (let dayNum = 1; dayNum <= 30; dayNum++) {
    let weekNumber = 1;
    if (dayNum <= 7) weekNumber = 1;
    else if (dayNum <= 14) weekNumber = 2;
    else if (dayNum <= 21) weekNumber = 3;
    else if (dayNum <= 28) weekNumber = 4;
    else weekNumber = 5;

    const weekTitle = WEEK_INFO[weekNumber]?.title || 'خطوة جديدة';
    const domainIdx = (dayNum - 1) % activeDomains.length;
    const domainId = activeDomains[domainIdx];
    const occKey = `${weekNumber}:${domainId}`;
    const occurrenceInWeek = occurrenceCounter[occKey] || 0;
    occurrenceCounter[occKey] = occurrenceInWeek + 1;

    const meta = DOMAIN_META[domainId];
    const canonicalTitle =
      dayNum === 29 || dayNum === 30
        ? meta?.title || getDomainArabicName(domainId)
        : meta?.title || getDomainArabicName(domainId);
    const domainIcon = meta?.icon || '🎯';

    const rawScore = Number(scores?.[domainId]);
    const validScore = Number.isFinite(rawScore) && rawScore > 0 ? rawScore : undefined;

    const prevDay = existingDays?.find((d) => d.dayNumber === dayNum);
    const sameDomain = prevDay && prevDay.domainId === domainId;
    const hasCustomSavedTask = Boolean(
      sameDomain && (prevDay.isCustomSelected || prevDay.customTask?.trim())
    );
    const isPrevDayUntouched = Boolean(
      sameDomain && !prevDay.isCompleted && !hasCustomSavedTask
    );

    if (dayNum === 29 || dayNum === 30) {
      const milestoneSteps = buildMilestoneTasksForClosingDays(dayNum, activeDomains, scores);
      const legacyOrListCustomTasks = sameDomain
        ? (Array.isArray(prevDay.customTasks)
            ? prevDay.customTasks
            : prevDay.customTask?.trim()
              ? [prevDay.customTask.trim()]
              : [])
        : [];
      const hasUpgradedMilestone = Boolean(
        sameDomain &&
          Array.isArray(prevDay.dailyGoals) &&
          prevDay.dailyGoals.length >= 3 &&
          (!isPrevDayUntouched || prevDay.dailyGoals[0]?.text === milestoneSteps[0])
      );

      const preservedMilestoneGoals =
        hasUpgradedMilestone && prevDay?.dailyGoals
          ? prevDay.dailyGoals.slice(0, MAX_DAILY_GOALS).map((g, idx) => {
              const gStatus = resolveDailyGoalStatus(g);
              return {
                ...g,
                id: g.id || `goal_${dayNum}_${idx + 1}`,
                text: localizeDomainText(g.text),
                status: gStatus,
                isCompleted: gStatus === 'completed',
                completedAt: gStatus === 'completed' ? g.completedAt : undefined,
              };
            })
          : undefined;

      const defaultMilestoneGoals: DailyGoalItem[] = milestoneSteps.map((stepText, idx) => ({
        id: `goal_${dayNum}_${idx + 1}`,
        text: stepText,
        status: prevDay?.isCompleted && sameDomain ? 'completed' : 'pending',
        isCompleted: Boolean(prevDay?.isCompleted && sameDomain),
        isCustom: false,
        completedAt: prevDay?.isCompleted && sameDomain ? prevDay.completedAt : undefined,
      }));

      const dailyGoals =
        preservedMilestoneGoals ||
        (prevDay?.isCompleted && sameDomain && Array.isArray(prevDay.dailyGoals) && prevDay.dailyGoals.length > 0
          ? prevDay.dailyGoals.slice(0, MAX_DAILY_GOALS)
          : defaultMilestoneGoals);
      const syncedCompleted = dailyGoals.every((g) => resolveDailyGoalStatus(g) === 'completed');

      days.push({
        dayNumber: dayNum,
        domainId,
        domainTitle: canonicalTitle,
        domainIcon,
        weekNumber,
        weekTitle,
        defaultSuggestions: milestoneSteps,
        selectedTask: dailyGoals[0]?.text || milestoneSteps[0],
        customTask: sameDomain ? (prevDay.customTask || '') : '',
        customTasks: legacyOrListCustomTasks,
        isCustomSelected: Boolean(sameDomain && prevDay.isCustomSelected),
        dailyGoals,
        isCompleted: syncedCompleted,
        completedAt: syncedCompleted ? prevDay?.completedAt : undefined,
        estimatedMinutes: 15,
      });
      continue;
    }

    const suggestionsPool = DOMAIN_WEEKLY_SUGGESTIONS[domainId]?.[weekNumber] || [
      'خطوة يومية بسيطة تركز على هذا الجانب.',
      'ممارسة واعية لمدة 10 دقائق لتعزيز التوازن.',
      'تدوين ملاحظة سريعة حول ما يمكن تحسينه اليوم.',
    ];

    const rotatedIdx = occurrenceInWeek % suggestionsPool.length;
    const rotatedSuggestions: [string, string, string] = [
      suggestionsPool[rotatedIdx],
      suggestionsPool[(rotatedIdx + 1) % suggestionsPool.length],
      suggestionsPool[(rotatedIdx + 2) % suggestionsPool.length],
    ];
    const progressiveTask = formatProgressiveMicroAction(
      rotatedSuggestions[0],
      domainId,
      weekNumber,
      occurrenceInWeek,
      domainIdx,
      validScore
    );
    const progressiveSuggestions: [string, string, string] = [
      progressiveTask,
      rotatedSuggestions[1],
      rotatedSuggestions[2],
    ];

    const isLegacyDuplicateInWeek1Or2 = Boolean(
      isPrevDayUntouched &&
        weekNumber <= 2 &&
        localizeDomainText(prevDay?.selectedTask || '') === suggestionsPool[0] &&
        occurrenceInWeek > 0
    );

    const legacyOrListCustomTasks = sameDomain
      ? (Array.isArray(prevDay.customTasks)
          ? prevDay.customTasks
          : prevDay.customTask?.trim()
            ? [prevDay.customTask.trim()]
            : [])
      : [];

    const preservedMultiGoals =
      sameDomain &&
      !isLegacyDuplicateInWeek1Or2 &&
      Array.isArray(prevDay.dailyGoals) &&
      prevDay.dailyGoals.length > 1
        ? prevDay.dailyGoals.slice(0, MAX_DAILY_GOALS).map((g, idx) => {
            const gStatus = resolveDailyGoalStatus(g);
            return {
              ...g,
              id: g.id || `goal_${dayNum}_${idx + 1}`,
              text: localizeDomainText(g.text),
              status: gStatus,
              isCompleted: gStatus === 'completed',
              completedAt: gStatus === 'completed' ? g.completedAt : undefined,
            };
          })
        : undefined;

    const syncedSelectedTask =
      sameDomain && !isLegacyDuplicateInWeek1Or2
        ? localizeDomainText(prevDay.selectedTask)
        : progressiveTask;
    const syncedCustomSelected = sameDomain ? Boolean(prevDay.isCustomSelected) : false;
    const syncedCompleted = preservedMultiGoals
      ? preservedMultiGoals.every((g) => resolveDailyGoalStatus(g) === 'completed')
      : sameDomain
        ? Boolean(prevDay.isCompleted)
        : false;
    const prevSingleStatus = sameDomain ? resolveDailyGoalStatus(prevDay.dailyGoals?.[0]) : 'pending';
    const singleGoalStatus: DailyGoalStatus = syncedCompleted
      ? 'completed'
      : prevSingleStatus === 'missed'
        ? 'missed'
        : 'pending';

    const dailyGoals: DailyGoalItem[] = preservedMultiGoals || [
      {
        id: (sameDomain && !isLegacyDuplicateInWeek1Or2 && prevDay.dailyGoals?.[0]?.id) || `goal_${dayNum}_1`,
        text: syncedSelectedTask,
        status: singleGoalStatus,
        isCompleted: singleGoalStatus === 'completed',
        isCustom: syncedCustomSelected,
        completedAt: sameDomain && singleGoalStatus === 'completed' ? prevDay.completedAt : undefined,
      },
    ];

    days.push({
      dayNumber: dayNum,
      domainId,
      domainTitle: canonicalTitle,
      domainIcon,
      weekNumber,
      weekTitle,
      defaultSuggestions: progressiveSuggestions,
      selectedTask: syncedSelectedTask,
      customTask: sameDomain ? (prevDay.customTask || '') : '',
      customTasks: legacyOrListCustomTasks,
      isCustomSelected: syncedCustomSelected,
      dailyGoals,
      isCompleted: syncedCompleted,
      completedAt: sameDomain ? prevDay.completedAt : undefined,
      estimatedMinutes: 10,
    });
  }

  return days;
}

export function getStoredCustomFocusDomains(): LifeAreaId[] | null {
  try {
    const raw = localStorage.getItem(CUSTOM_FOCUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 3) {
      return parsed.filter((id): id is LifeAreaId => ALL_CANONICAL_DOMAINS.includes(id));
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveCustomFocusDomainsToStorage(domains: LifeAreaId[] | null): void {
  try {
    if (!domains || domains.length === 0) {
      localStorage.removeItem(CUSTOM_FOCUS_STORAGE_KEY);
    } else {
      localStorage.setItem(CUSTOM_FOCUS_STORAGE_KEY, JSON.stringify(domains.slice(0, 3)));
    }
  } catch {
    // ignore
  }
}

/**
 * تطبيق مجالات التركيز المخصصة (أو استعادة أضعف 3 مجالات) على الخطة مع الحفاظ على المهام وحالة الإنجاز
 */
export function applyFocusDomainsToPlan(
  existingPlan: ThirtyDayPlanState,
  selectedDomains: LifeAreaId[],
  isCustomFocus: boolean,
  scores?: Record<string, number | null | undefined>
): ThirtyDayPlanState {
  const normalizedFocus = selectedDomains.slice(0, 3);
  saveCustomFocusDomainsToStorage(isCustomFocus ? normalizedFocus : null);
  const updatedDays = buildDaysForFocusDomains(normalizedFocus, existingPlan.days, scores);
  const activeDay = resolveActivePlanDayAndWeek({ ...existingPlan, days: updatedDays }).dayNumber;
  const nextPlan: ThirtyDayPlanState = {
    ...existingPlan,
    focusDomains: normalizedFocus,
    isCustomFocus,
    days: updatedDays,
    currentDay: activeDay,
  };
  saveThirtyDayPlanToStorage(nextPlan);
  return nextPlan;
}

/**
 * توليد خطة ذكية متكاملة لـ 30 يوماً من أدنى المجالات المقيّمة فعلياً
 */
export function generateThirtyDayPlan(
  scores: Record<string, number | null | undefined>,
  overrideFocusDomains?: LifeAreaId[]
): ThirtyDayPlanState {
  const evaluatedFocus = extractPriorityDomains(scores);
  const hasOverride = Array.isArray(overrideFocusDomains) && overrideFocusDomains.length === 3;
  const focusDomains: LifeAreaId[] = hasOverride
    ? overrideFocusDomains
    : evaluatedFocus.length > 0
      ? evaluatedFocus
      : ['health', 'financial', 'spiritual'];
  const days = buildDaysForFocusDomains(focusDomains, undefined, scores);

  // تاريخ اليوم الميلادي بتنسيق عربي موحّد ومقروء
  const now = new Date();
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
  const startDateStr = new Intl.DateTimeFormat('ar-u-ca-gregory', options).format(now);

  const newPlan: ThirtyDayPlanState = {
    createdAt: Date.now(),
    startDateStr,
    focusDomains,
    isCustomFocus: hasOverride,
    days,
    currentDay: 1,
  };

  if (!hasOverride) {
    saveCustomFocusDomainsToStorage(null);
  }
  saveThirtyDayPlanToStorage(newPlan);
  return newPlan;
}

/**
 * تحديد اليوم النشط الفعلي والأسبوع الموافق له بناءً على حالة الإنجاز:
 * يختار أول يوم غير مكتمل (أو اليوم الأخير عند اكتمال الخطة بالكامل)،
 * لمنع عرض "اليوم 1" كأنه اليوم النشط عندما تكون الأيام أو الأسابيع السابقة منجزة.
 */
export function resolveActivePlanDayAndWeek(
  plan: ThirtyDayPlanState | null | undefined
): { dayNumber: number; weekNumber: number } {
  if (!plan || !Array.isArray(plan.days) || plan.days.length === 0) {
    return { dayNumber: 1, weekNumber: 1 };
  }

  const firstIncomplete = plan.days.find((d) => !d.isCompleted);
  if (firstIncomplete) {
    return {
      dayNumber: firstIncomplete.dayNumber,
      weekNumber: firstIncomplete.weekNumber,
    };
  }

  const lastDay = plan.days[plan.days.length - 1];
  return {
    dayNumber: lastDay.dayNumber,
    weekNumber: lastDay.weekNumber,
  };
}

/**
 * مزامنة خطة الـ 30 يوماً مع أحدث درجات عجلة الحياة لمنع أي بيانات قديمة (Stale State)
 */
export function syncThirtyDayPlanWithScores(
  existingPlan: ThirtyDayPlanState,
  scores: Record<string, number>
): { plan: ThirtyDayPlanState; didUpdate: boolean } {
  const hasAnyEvaluatedScore = ALL_CANONICAL_DOMAINS.some((id) => {
    const num = Number(scores?.[id]);
    return Number.isFinite(num) && num > 0;
  });
  if (!hasAnyEvaluatedScore) {
    return { plan: existingPlan, didUpdate: false };
  }

  const storedCustom = getStoredCustomFocusDomains();
  const isCustomActive =
    Boolean(existingPlan.isCustomFocus) ||
    (Array.isArray(storedCustom) && storedCustom.length === 3);

  const liveFocusDomains = isCustomActive
    ? (Array.isArray(storedCustom) && storedCustom.length === 3
        ? storedCustom
        : existingPlan.focusDomains)
    : extractPriorityDomains(scores);
  const currentFocus = Array.isArray(existingPlan.focusDomains) ? existingPlan.focusDomains : [];

  const isFocusSame =
    currentFocus.length === liveFocusDomains.length &&
    currentFocus.every((id, idx) => id === liveFocusDomains[idx]) &&
    Boolean(existingPlan.isCustomFocus) === isCustomActive;

  const expectedActiveDay = resolveActivePlanDayAndWeek(existingPlan).dayNumber;
  const isCurrentDaySynced = existingPlan.currentDay === expectedActiveDay;

  const hasLegacyWeekDuplicatesOrOldMilestone = (() => {
    const seenWeek12Tasks = new Set<string>();
    for (const d of existingPlan.days) {
      if (d.dayNumber <= 14 && !d.isCompleted && !d.isCustomSelected && !d.customTask?.trim()) {
        const key = `${d.weekNumber}:${d.domainId}:${localizeDomainText(d.selectedTask)}`;
        if (seenWeek12Tasks.has(key)) return true;
        seenWeek12Tasks.add(key);
      }
      if ((d.dayNumber === 29 || d.dayNumber === 30) && !d.isCompleted && !d.isCustomSelected && !d.customTask?.trim()) {
        if (!Array.isArray(d.dailyGoals) || d.dailyGoals.length < 3) {
          return true;
        }
      }
    }
    return false;
  })();

  const areDaysSynced =
    Array.isArray(existingPlan.days) &&
    existingPlan.days.length === 30 &&
    !hasLegacyWeekDuplicatesOrOldMilestone &&
    existingPlan.days.every((d) => {
      const expectedDomain = liveFocusDomains[(d.dayNumber - 1) % liveFocusDomains.length];
      return d.domainId === expectedDomain && d.domainTitle === getDomainArabicName(expectedDomain);
    });

  if (isFocusSame && areDaysSynced && isCurrentDaySynced) {
    return { plan: existingPlan, didUpdate: false };
  }

  const updatedDays = areDaysSynced
    ? existingPlan.days
    : buildDaysForFocusDomains(liveFocusDomains, existingPlan.days, scores);
  const syncedActiveDay = resolveActivePlanDayAndWeek({ ...existingPlan, days: updatedDays }).dayNumber;
  const syncedPlan: ThirtyDayPlanState = {
    ...existingPlan,
    focusDomains: liveFocusDomains,
    isCustomFocus: isCustomActive,
    days: updatedDays,
    currentDay: syncedActiveDay,
  };

  saveThirtyDayPlanToStorage(syncedPlan);
  return { plan: syncedPlan, didUpdate: true };
}

/**
 * مسح الخطة المخزنة من localStorage عند بدء دورة تقييم أسبوعي جديدة
 */
export function clearThirtyDayPlanFromStorage(): void {
  try {
    localStorage.removeItem(PLAN_STORAGE_KEY);
    localStorage.removeItem(CUSTOM_FOCUS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * حفظ الخطة في localStorage
 */
export function saveThirtyDayPlanToStorage(plan: ThirtyDayPlanState): void {
  try {
    localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
  } catch (e) {
    console.error('Failed to save 30-day plan:', e);
  }
}

/**
 * جلب الخطة المخزنة
 */
export function getStoredThirtyDayPlan(): ThirtyDayPlanState | null {
  try {
    const raw = localStorage.getItem(PLAN_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export interface AddThirtyDayPlanGoalResult {
  added: boolean;
  dayNumber?: number;
  alreadyExists?: boolean;
  planFull?: boolean;
  updatedPlan?: ThirtyDayPlanState;
}

/**
 * إضافة مهمة أو عادة مقترحة من الاستشارة الحرة مباشرة إلى خطة الـ 30 يوماً في localStorage
 * مع الالتزام بالحد الأقصى (MAX_DAILY_GOALS = 4) أهداف لكل يوم.
 */
export function addGoalToThirtyDayPlanStorage(
  goalText: string,
  _areaId: LifeAreaId,
  scores: Record<LifeAreaId, number>
): AddThirtyDayPlanGoalResult {
  const trimmed = goalText.trim();
  if (!trimmed) {
    return { added: false };
  }

  let plan = getStoredThirtyDayPlan();
  if (!plan || !Array.isArray(plan.days) || plan.days.length === 0) {
    plan = generateThirtyDayPlan(scores);
  }

  const activeDayNum = resolveActivePlanDayAndWeek(plan).dayNumber;

  // تحقق أولاً إن كانت المهمة موجودة مسبقاً في أي يوم من أيام الخطة كهدف مخصص
  const duplicateDay = plan.days.find((d) =>
    resolveDayGoals(d).some((g) => g.text.trim() === trimmed)
  );
  if (duplicateDay) {
    saveThirtyDayPlanToStorage(plan);
    return {
      added: true,
      alreadyExists: true,
      dayNumber: duplicateDay.dayNumber,
      updatedPlan: plan,
    };
  }

  // ترتيب البحث عن أول يوم متاح بسعة أقل من 4 أهداف: اليوم الحالي أولاً، ثم الأيام التالية، ثم السابقة
  const orderedDays = [
    ...plan.days.filter((d) => d.dayNumber >= activeDayNum),
    ...plan.days.filter((d) => d.dayNumber < activeDayNum),
  ];

  const targetDay = orderedDays.find((d) => resolveDayGoals(d).length < MAX_DAILY_GOALS);
  if (!targetDay) {
    return {
      added: false,
      planFull: true,
      updatedPlan: plan,
    };
  }

  const currentGoals = resolveDayGoals(targetDay);
  const newGoal: DailyGoalItem = {
    id: `consult_${targetDay.dayNumber}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text: trimmed,
    status: 'pending',
    isCompleted: false,
    isCustom: true,
  };

  const nextGoals = [newGoal, ...currentGoals].slice(0, MAX_DAILY_GOALS);
  const customList = nextGoals.filter((g) => g.isCustom).map((g) => g.text);
  const primaryGoal = nextGoals[0];
  const allDone = nextGoals.every((g) => g.isCompleted);

  const nextDaysTemp = plan.days.map((d) => {
    if (d.dayNumber !== targetDay.dayNumber) return d;
    return {
      ...d,
      dailyGoals: nextGoals,
      customTasks: customList,
      customTask: customList[0] || '',
      selectedTask: primaryGoal.text,
      isCustomSelected: Boolean(primaryGoal.isCustom),
      isCompleted: allDone,
      completedAt: allDone ? d.completedAt : undefined,
    };
  });

  const nextActiveDay = resolveActivePlanDayAndWeek({ ...plan, days: nextDaysTemp }).dayNumber;
  const updatedPlan: ThirtyDayPlanState = {
    ...plan,
    days: nextDaysTemp,
    currentDay: nextActiveDay,
  };

  saveThirtyDayPlanToStorage(updatedPlan);
  return {
    added: true,
    dayNumber: targetDay.dayNumber,
    updatedPlan,
  };
}

export interface RescheduleGoalResult {
  rescheduled: boolean;
  targetDayNumber?: number;
  reason?: 'not_found' | 'already_completed' | 'no_slot';
  updatedPlan: ThirtyDayPlanState;
}

/**
 * ترحيل مهمة من يوم محدد إلى أقرب يوم تالٍ متاح (بسعة أقل من 4 أهداف):
 * - إذا كان اليوم المصدر يحتوي على أكثر من هدف: تُنقل المهمة مباشرة دون احتسابها فائتة.
 * - إذا كان يحتوي على هدف واحد فقط: يُسجَّل في يوم المصدر كمتخطى (missed) لضمان بقاء هدف واحد على الأقل، وتُضاف نسخة نشطة في اليوم التالي المتاح.
 */
export function rescheduleDailyGoalToNextDay(
  plan: ThirtyDayPlanState,
  fromDayNum: number,
  goalId: string
): RescheduleGoalResult {
  const fromDay = plan.days.find((d) => d.dayNumber === fromDayNum);
  if (!fromDay) {
    return { rescheduled: false, reason: 'not_found', updatedPlan: plan };
  }

  const fromGoals = resolveDayGoals(fromDay);
  const targetGoal = fromGoals.find((g) => g.id === goalId);
  if (!targetGoal) {
    return { rescheduled: false, reason: 'not_found', updatedPlan: plan };
  }

  if (resolveDailyGoalStatus(targetGoal) === 'completed') {
    return { rescheduled: false, reason: 'already_completed', updatedPlan: plan };
  }

  const trimmedText = targetGoal.text.trim();
  const nextAvailableDay = plan.days.find(
    (d) =>
      d.dayNumber > fromDayNum &&
      d.dayNumber <= 30 &&
      resolveDayGoals(d).length < MAX_DAILY_GOALS &&
      !resolveDayGoals(d).some((g) => g.text.trim() === trimmedText)
  );

  if (!nextAvailableDay) {
    return { rescheduled: false, reason: 'no_slot', updatedPlan: plan };
  }

  const shouldKeepOnSourceAsSkipped = fromGoals.length <= 1;
  const updatedDays = plan.days.map((d) => {
    if (d.dayNumber === fromDayNum) {
      const nextSourceGoals = shouldKeepOnSourceAsSkipped
        ? fromGoals.map((g) =>
            g.id === goalId
              ? { ...g, status: 'missed' as DailyGoalStatus, isCompleted: false, completedAt: undefined }
              : g
          )
        : fromGoals.filter((g) => g.id !== goalId);
      const customList = nextSourceGoals.filter((g) => g.isCustom).map((g) => g.text);
      const primary = nextSourceGoals[0];
      const allDone = nextSourceGoals.every((g) => resolveDailyGoalStatus(g) === 'completed');
      return {
        ...d,
        dailyGoals: nextSourceGoals,
        customTasks: customList,
        customTask: customList[0] || '',
        selectedTask: primary.text,
        isCustomSelected: Boolean(primary.isCustom),
        isCompleted: allDone,
        completedAt: allDone ? (d.completedAt || Date.now()) : undefined,
      };
    }

    if (d.dayNumber === nextAvailableDay.dayNumber) {
      const destGoals = resolveDayGoals(d);
      const movedGoal: DailyGoalItem = {
        id: `resched_${fromDayNum}_to_${d.dayNumber}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        text: trimmedText,
        status: 'pending',
        isCompleted: false,
        isCustom: true,
      };
      const nextDestGoals = [movedGoal, ...destGoals].slice(0, MAX_DAILY_GOALS);
      const customList = nextDestGoals.filter((g) => g.isCustom).map((g) => g.text);
      const primary = nextDestGoals[0];
      const allDone = nextDestGoals.every((g) => resolveDailyGoalStatus(g) === 'completed');
      return {
        ...d,
        dailyGoals: nextDestGoals,
        customTasks: customList,
        customTask: customList[0] || '',
        selectedTask: primary.text,
        isCustomSelected: Boolean(primary.isCustom),
        isCompleted: allDone,
        completedAt: allDone ? d.completedAt : undefined,
      };
    }

    return d;
  });

  const nextActiveDay = resolveActivePlanDayAndWeek({ ...plan, days: updatedDays }).dayNumber;
  const updatedPlan: ThirtyDayPlanState = {
    ...plan,
    days: updatedDays,
    currentDay: nextActiveDay,
  };
  saveThirtyDayPlanToStorage(updatedPlan);
  return {
    rescheduled: true,
    targetDayNumber: nextAvailableDay.dayNumber,
    updatedPlan,
  };
}

/**
 * تصدير الخطة كنص كامل للمشاركة أو النسخ بتسميات عربية موحدة بدون مفاتيح إنجليزية
 */
export function exportPlanAsText(plan: ThirtyDayPlanState): string {
  const completedCount = plan.days.filter((d) => d.isCompleted).length;
  const pct = Math.round((completedCount / 30) * 100);
  let text = `🌟 خطتي الذكية لـ \u206630\u2069 يوماً من منصة وزان\n`;
  text += `📅 موعد البدء: \u2066${plan.startDateStr}\u2069\n`;
  text += `🎯 مجالات التركيز: ${plan.focusDomains.map((id) => getDomainArabicName(id)).join('، ')}\n`;
  text += `📊 نسبة الإنجاز: \u2066${completedCount} / 30\u2069 (\u2066${pct}%\u2069)\n`;
  text += `=====================================\n\n`;

  plan.days.forEach((day) => {
    const status = day.isCompleted ? '✅ منجز' : '⏳ قيد الانتظار';
    const domainArabicTitle = getDomainArabicName(day.domainId || day.domainTitle);
    const goals = resolveDayGoals(day);
    const isolateNums = (str: string) =>
      str.replace(
        /(\d+(?:\.\d+)?\s*[\/–—-]\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?%|\d+(?:\.\d+)?)/g,
        (m) => `\u2066${m}\u2069`
      );
    text += `[اليوم \u2066${day.dayNumber} / 30\u2069] (${domainArabicTitle}) - ${status}\n`;
    if (goals.length <= 1) {
      const singleStatus = resolveDailyGoalStatus(goals[0]);
      const singlePrefix = singleStatus === 'missed' ? '✕ (فائت) ' : '';
      const cleanTask = localizeDomainText(goals[0]?.text || day.selectedTask);
      text += `📌 المهمة: ${singlePrefix}${isolateNums(cleanTask)}\n\n`;
    } else {
      const stats = computeDayTaskCompletionStats(day);
      text += `📌 أهداف اليوم (\u2066${stats.completed} / ${stats.total}\u2069 | \u2066${stats.percent}%\u2069):\n`;
      goals.forEach((g, idx) => {
        const gStatus = resolveDailyGoalStatus(g);
        const gMark = gStatus === 'completed' ? '✅' : gStatus === 'missed' ? '✕' : '⏳';
        text += `   ${idx + 1}. ${gMark} ${isolateNums(localizeDomainText(g.text))}\n`;
      });
      text += `\n`;
    }
  });

  return text;
}
