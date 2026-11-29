import { ADVISORS_LIST } from '../data/advisorsData';
import {
  localizeDomainText,
  getDomainArabicName,
  reconcileDirectorReportWithScores,
} from './arabicDomainLabels';
import {
  DirectorSummaryReport,
  EisenhowerGoalItem,
  EisenhowerQuadrant,
  GoalTimeframe,
  LifeAreaId,
  UserProfile,
} from '../types/lifeBalance';

export interface QuadrantProgressStats {
  total: number;
  completed: number;
  active: number;
  percent: number;
}

export interface EisenhowerProgressStats extends QuadrantProgressStats {
  focusCount: number;
  byQuadrant: Record<EisenhowerQuadrant, QuadrantProgressStats>;
}

const ALL_QUADRANTS: EisenhowerQuadrant[] = [
  'q1_urgent_important',
  'q2_important_not_urgent',
  'q3_urgent_not_important',
  'q4_not_urgent_not_important',
];

function summarizeGoalList(items: EisenhowerGoalItem[]): QuadrantProgressStats {
  const total = items.length;
  const completed = items.filter((g) => Boolean(g.completed)).length;
  const active = Math.max(0, total - completed);
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, active, percent };
}

/**
 * Single source of truth for Eisenhower Matrix completion counts and percentages
 * across the top header and all 4 quadrants.
 */
export function computeEisenhowerProgressStats(
  goals: EisenhowerGoalItem[],
  timeframe?: GoalTimeframe
): EisenhowerProgressStats {
  const scoped = timeframe ? goals.filter((g) => g.timeframe === timeframe) : goals;
  const overall = summarizeGoalList(scoped);
  const focusCount = scoped.filter((g) => Boolean(g.isFocus) && !g.completed).length;

  const byQuadrant = ALL_QUADRANTS.reduce((acc, qId) => {
    acc[qId] = summarizeGoalList(scoped.filter((g) => g.quadrant === qId));
    return acc;
  }, {} as Record<EisenhowerQuadrant, QuadrantProgressStats>);

  return {
    ...overall,
    focusCount,
    byQuadrant,
  };
}

/**
 * Returns the lowest positively scored domain from the user's wheel assessment, or 'personal'.
 */
export function getLowestEvaluatedDomain(
  scores?: Record<string, number | null | undefined>
): { areaId: LifeAreaId; score: number } | null {
  if (!scores) return null;
  const validEntries = (Object.entries(scores) as [LifeAreaId, number | null | undefined][])
    .filter(([, val]) => typeof val === 'number' && Number.isFinite(val) && val > 0)
    .sort((a, b) => Number(a[1]) - Number(b[1]));

  if (validEntries.length === 0) return null;
  return {
    areaId: validEntries[0][0],
    score: Number(validEntries[0][1]),
  };
}

const WARM_DOMAIN_STARTER_GOALS: Record<
  LifeAreaId,
  { q2Weekly: string; q2Daily: string; q1Urgent: string; warmNote: string }
> = {
  health: {
    q2Weekly: 'تخصيص 3 أوقات ثابتة للمشي الهادئ أو الحركة التي تريح جسدك هذا الأسبوع',
    q2Daily: 'تثبيت ساعة نوم مريحة وإغلاق الشاشات قبل النوم بـ 30 دقيقة',
    q1Urgent: 'التخفيف الفوري من الإجهاد اليومي بتخصيص 20 دقيقة راحة حقيقية اليوم',
    warmNote: 'استعادة طاقتك الجسدية تنعكس على هدوء بقية جوانب يومك',
  },
  financial: {
    q2Weekly: 'جلسة أسبوعية هادئة (15 دقيقة) لمراجعة مصروفاتك وتخصيص مبلغ ادخار بسيط',
    q2Daily: 'تدوين مصروفات اليوم بوعي دون لوم ذاتي لرؤية أين تذهب طاقتك المالية',
    q1Urgent: 'حصر أهم الالتزامات العاجلة هذا الشهر وترتيبها في قائمة واضحة ومطمئنة',
    warmNote: 'الوضوح المالي التدريجي يحرّرك من القلق غير المرئي',
  },
  career: {
    q2Weekly: 'حماية جلستي عمل عميق هادئتين هذا الأسبوع بعيداً عن المشتتات',
    q2Daily: 'اختيار أولوية مهنية واحدة ذات أثر حقيقي قبل بدء مهام التواصل',
    q1Urgent: 'إغلاق ملف العمل المعلّق الذي يسبّب لك ثقلاً ذهنياً منذ أيام',
    warmNote: 'التركيز الهادئ يصنع إنجازاً أعمق من الانشغال المستمر',
  },
  spiritual: {
    q2Weekly: 'تخصيص وقت أسبوعي ثابت للخلوة الروحية والتأمل بعيداً عن ضجيج الهاتف',
    q2Daily: '10 دقائق سكينة وذكر متأنٍ صباحاً أو مساءً بقلب حاضر',
    q1Urgent: 'استعادة طمأنينة اليوم بإيقاف المشتتات لربع ساعة ومناجاة هادئة',
    warmNote: 'السكينة الداخلية هي المرساة التي تثبّت توازن بقية المجالات',
  },
  personal: {
    q2Weekly: 'تخصيص ساعة لنفسك هذا الأسبوع لممارسة هواية أو قراءة تمنحك صفاءً',
    q2Daily: 'تدوين شعورك وأولوية واحدة لطيفة تجاه نفسك في نهاية اليوم',
    q1Urgent: 'تخفيف العبء النفسي بوضع حد واضح لمطلب مرهق يستهلك طاقتك اليوم',
    warmNote: 'الرفق بنفسك هو البداية الحقيقية لأي تغيير مستدام',
  },
  learning: {
    q2Weekly: 'تخصيص ساعتين متفرقتين هذا الأسبوع لتعلّم مهارة أو كتاب يوسّع أفقك',
    q2Daily: 'قراءة 15 دقيقة يومياً بتركيز مع حفظ فكرة واحدة قابلة للتطبيق',
    q1Urgent: 'تنظيم مسار تعلّمك الحالي واختيار مصدر واحد فقط لإكماله دون تشتت',
    warmNote: 'التطوّر المعرفي المستمر يجدد شغفك ويفتح فرصاً هادئة',
  },
  family: {
    q2Weekly: 'التخطيط لنشاط عائلي دافئ هذا الأسبوع خالٍ تماماً من الشاشات',
    q2Daily: 'جلسة حديث واستماع حقيقي لمدة 20 دقيقة مع أحد أفراد أسرتك',
    q1Urgent: 'مبادرة طيبة أو تواصل سريع لإصلاح فتور أو تلبية حاجة عائلية مؤجلة',
    warmNote: 'الدفء الأسري هو السند الأهم عند ضغوط الحياة',
  },
  social: {
    q2Weekly: 'لقاء أو اتصال صادق بصديق يمنحك طاقة إيجابية ودعماً حقيقياً',
    q2Daily: 'رسالة اطمئنان دافئة لشخص عزيز بعيداً عن مجاملات المجموعات',
    q1Urgent: 'تقليص التفاعل مع نقاش أو التزام اجتماعي يستنزف وقتك هذه الأيام',
    warmNote: 'علاقاتك النوعية القليلة أثمن من كثرة التواصل السطحي',
  },
};

/**
 * Derives authentic starter Eisenhower goals directly from the user's real assessment session
 * (Wheel scores + AI Director diagnosis), returning [] when no session has been evaluated yet.
 */
export function buildSessionGroundedInitialGoals(
  directorReport?: DirectorSummaryReport | null,
  scores?: Record<string, number | null | undefined>,
  userProfile?: UserProfile | null
): EisenhowerGoalItem[] {
  const effectiveReport =
    directorReport && scores
      ? reconcileDirectorReportWithScores(directorReport, scores as Record<LifeAreaId, number>)
      : directorReport;

  const evaluatedScored = scores
    ? (Object.entries(scores) as [LifeAreaId, number | null | undefined][])
        .filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v > 0)
        .sort((a, b) => Number(a[1]) - Number(b[1]))
    : [];

  if (evaluatedScored.length === 0 && !effectiveReport) {
    return [];
  }

  const seeded: EisenhowerGoalItem[] = [];
  const seenNormalized = new Set<string>();
  const pushUniqueGoal = (goal: EisenhowerGoalItem) => {
    const norm = normalizeGoalText(goal.title);
    if (!norm || seenNormalized.has(norm)) return;
    seenNormalized.add(norm);
    seeded.push(goal);
  };

  const firstNamePrefix = userProfile?.name ? `مرتبط بجلستك يا ${userProfile.name}` : 'مستخلص من جلستك';

  if (effectiveReport?.criticalBottleneck) {
    const b = effectiveReport.criticalBottleneck;
    const areaId = mapDomainNameToAreaId(b.domain || b.title);
    const areaTitle = getDomainArabicName(areaId);
    const matchingScore = scores?.[areaId];
    const scoreHint =
      typeof matchingScore === 'number' && matchingScore > 0 ? ` (${matchingScore.toFixed(1)}/10)` : '';
    pushUniqueGoal({
      id: `session_bottleneck_${areaId}`,
      title: localizeDomainText(b.recommendation || WARM_DOMAIN_STARTER_GOALS[areaId].q2Weekly),
      quadrant: 'q2_important_not_urgent',
      timeframe: 'weekly',
      areaId,
      completed: false,
      source: 'advisor',
      advisorName: 'م. معتز التكاملي',
      note: `عنق الزجاجة في ${areaTitle}${scoreHint} — خطوة هادئة تحدث فرقاً في بقية الجوانب`,
      isFocus: true,
      createdAt: new Date().toISOString(),
    });
  }

  if (Array.isArray(effectiveReport?.keystoneHabits)) {
    effectiveReport.keystoneHabits.slice(0, 2).forEach((habit, idx) => {
      const areaId = mapDomainNameToAreaId(habit.targetDomains?.[0] || 'health');
      const areaTitle = getDomainArabicName(areaId);
      pushUniqueGoal({
        id: `session_habit_${idx}_${areaId}`,
        title: localizeDomainText(habit.name),
        quadrant: 'q2_important_not_urgent',
        timeframe: idx === 0 ? 'daily' : 'weekly',
        areaId,
        completed: false,
        source: 'advisor',
        advisorName: 'د. هاني الموجه',
        note: habit.triggerTime
          ? `عادة تآزرية لـ ${areaTitle} • التوقيت: ${localizeDomainText(habit.triggerTime)}`
          : `عادة محورية من تشخيصك لـ ${areaTitle}`,
        createdAt: new Date().toISOString(),
      });
    });
  }

  evaluatedScored.slice(0, 3).forEach(([areaId, rawScore], idx) => {
    const scoreNum = Number(rawScore);
    const areaTitle = getDomainArabicName(areaId);
    const adv = ADVISORS_LIST.find((a) => a.id === areaId);
    const starter = WARM_DOMAIN_STARTER_GOALS[areaId];
    if (!starter) return;

    if (idx === 0 && scoreNum <= 4.5) {
      pushUniqueGoal({
        id: `session_score_q1_${areaId}`,
        title: starter.q1Urgent,
        quadrant: 'q1_urgent_important',
        timeframe: 'weekly',
        areaId,
        completed: false,
        source: 'advisor',
        advisorName: adv?.name,
        note: `${firstNamePrefix}: ${areaTitle} (${scoreNum.toFixed(1)}/10) يحتاج تخفيف ضغط عاجل`,
        createdAt: new Date().toISOString(),
      });
    }

    pushUniqueGoal({
      id: `session_score_q2_${areaId}`,
      title: idx === 1 ? starter.q2Daily : starter.q2Weekly,
      quadrant: 'q2_important_not_urgent',
      timeframe: idx === 1 ? 'daily' : 'weekly',
      areaId,
      completed: false,
      source: 'advisor',
      advisorName: adv?.name,
      note: `${starter.warmNote} (${areaTitle} • ${scoreNum.toFixed(1)}/10)`,
      isFocus: idx === 0 && seeded.every((s) => !s.isFocus),
      createdAt: new Date().toISOString(),
    });
  });

  return seeded.slice(0, 5);
}

export interface EisenhowerSuggestionItem {
  id: string;
  title: string;
  quadrant: EisenhowerQuadrant;
  quadrantLabel: string;
  timeframe: GoalTimeframe;
  areaId: LifeAreaId;
  domainName: string;
  sourceAgent: 'agent_9_aggregator' | 'agent_10_advisor' | 'agent_11_suggester';
  sourceAgentName: string;
  sourceTypeLabel: string;
  rationale: string;
}

/**
 * Maps domain name (Arabic or English) to LifeAreaId
 */
export function mapDomainNameToAreaId(domainStr?: string): LifeAreaId {
  if (!domainStr) return 'personal';
  const str = domainStr.toLowerCase().trim();

  if (str.includes('صحي') || str.includes('صح') || str.includes('health')) return 'health';
  if (str.includes('مال') || str.includes('نفق') || str.includes('financial')) return 'financial';
  if (str.includes('مهن') || str.includes('عمل') || str.includes('وظي') || str.includes('career')) return 'career';
  if (str.includes('روح') || str.includes('إيمان') || str.includes('سكين') || str.includes('spiritual')) return 'spiritual';
  if (str.includes('شخص') || str.includes('ذات') || str.includes('وعي') || str.includes('personal')) return 'personal';
  if (str.includes('تعل') || str.includes('معرف') || str.includes('فكر') || str.includes('learning')) return 'learning';
  if (str.includes('أسر') || str.includes('عائل') || str.includes('family')) return 'family';
  if (str.includes('اجتماع') || str.includes('علاق') || str.includes('صداق') || str.includes('social')) return 'social';

  return 'personal';
}

/**
 * Normalizes title string for duplicate checking
 */
function normalizeGoalText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\u0621-\u064Aa-z0-9]/g, '')
    .trim();
}

/**
 * Generates intelligent suggestions for Eisenhower Matrix powered by Agent 11,
 * extracting deep strategic inputs from Agent 9 (Aggregator) and Agent 10 (Advisor Lead).
 */
export function generateAgent11Suggestions(
  directorReport?: DirectorSummaryReport | null,
  scores?: Record<LifeAreaId, number>,
  existingGoals: EisenhowerGoalItem[] = []
): EisenhowerSuggestionItem[] {
  const suggestions: EisenhowerSuggestionItem[] = [];
  const existingNormalized = new Set(existingGoals.map((g) => normalizeGoalText(g.title)));
  const effectiveReport =
    directorReport && scores
      ? reconcileDirectorReportWithScores(directorReport, scores)
      : directorReport;

  const sortedEvaluatedScores = scores
    ? (Object.entries(scores) as [LifeAreaId, number][])
        .filter(([, val]) => typeof val === 'number' && Number.isFinite(val) && val > 0)
        .sort((a, b) => a[1] - b[1])
    : [];

  // Gate AI suggestions strictly when no stations have been evaluated and no coordinator report exists
  if (!effectiveReport && sortedEvaluatedScores.length === 0) {
    return [];
  }

  // 1. استخراج توصية علاج "عنق الزجاجة الحياتي" من وكيل 9 (م. معتز التكاملي)
  if (effectiveReport?.criticalBottleneck) {
    const b = effectiveReport.criticalBottleneck;
    const areaId = mapDomainNameToAreaId(b.domain || b.title);
    const domainObj = ADVISORS_LIST.find((a) => a.id === areaId);
    const title = b.recommendation || `معالجة ${b.title} كأولوية قصوى`;

    if (!existingNormalized.has(normalizeGoalText(title))) {
      suggestions.push({
        id: `sug_bottleneck_${Date.now()}_1`,
        title,
        quadrant: 'q2_important_not_urgent',
        quadrantLabel: 'المربع 2 (جدول له - وقود التوازن)',
        timeframe: 'weekly',
        areaId,
        domainName: domainObj?.title || 'الجانب الصحي',
        sourceAgent: 'agent_9_aggregator',
        sourceAgentName: 'م. معتز التكاملي (وكيل 9)',
        sourceTypeLabel: 'علاج عنق الزجاجة الحياتي',
        rationale: `رصد م. معتز التكاملي أن ${b.title} يمثل نقطة الاختناق الأساسية؛ معالجته تحدث الرافعة الكبرى وتمنع استنزاف باقي الجوانب.`,
      });
    }
  }

  // 2. استخراج "العادات المحورية التآزرية" من وكيل 9 (م. معتز التكاملي)
  if (effectiveReport?.keystoneHabits && effectiveReport.keystoneHabits.length > 0) {
    effectiveReport.keystoneHabits.slice(0, 2).forEach((habit, idx) => {
      const primaryDomainStr = habit.targetDomains?.[0] || 'health';
      const areaId = mapDomainNameToAreaId(primaryDomainStr);
      const domainObj = ADVISORS_LIST.find((a) => a.id === areaId);
      const title = habit.name;

      if (!existingNormalized.has(normalizeGoalText(title))) {
        suggestions.push({
          id: `sug_keystone_${Date.now()}_${idx + 2}`,
          title,
          quadrant: 'q2_important_not_urgent',
          quadrantLabel: 'المربع 2 (جدول له - وقود التوازن)',
          timeframe: 'daily',
          areaId,
          domainName: domainObj?.title || 'الجانب الصحي',
          sourceAgent: 'agent_9_aggregator',
          sourceAgentName: 'م. معتز التكاملي (وكيل 9)',
          sourceTypeLabel: 'عادة محورية تآزرية',
          rationale: `عادة تآزرية صممها م. معتز تؤثر إيجاباً في (${habit.targetDomains?.join('، ') || 'عدة جوانب'}) في آن واحد. التوقيت المقترح: ${habit.triggerTime}.`,
        });
      }
    });
  }

  // 3. استخراج إجراءات الأسبوع الأول من خارطة طريق الـ 30 يوماً من وكيل 9
  if (effectiveReport?.thirtyDayRoadmap && effectiveReport.thirtyDayRoadmap.length > 0) {
    const week1 = effectiveReport.thirtyDayRoadmap[0];
    if (week1.actions && week1.actions.length > 0) {
      const firstAction = week1.actions[0];
      if (!existingNormalized.has(normalizeGoalText(firstAction))) {
        suggestions.push({
          id: `sug_roadmap_${Date.now()}_4`,
          title: firstAction,
          quadrant: 'q1_urgent_important',
          quadrantLabel: 'المربع 1 (نفّذ الآن - أثر فوري)',
          timeframe: 'weekly',
          areaId: 'personal',
          domainName: 'الجانب الشخصي والوعي بالذات',
          sourceAgent: 'agent_9_aggregator',
          sourceAgentName: 'م. معتز التكاملي (وكيل 9)',
          sourceTypeLabel: 'خارطة طريق الـ 30 يوماً (الأسبوع 1)',
          rationale: `خطوة إجرائية مباشرة ضمن خطة "${week1.weekTitle}" لإيقاف الهدر وضبط التسرب الطاقوي فوراً.`,
        });
      }
    }
  }

  // 4. استخراج توجيه تنفيذي لحماية المربع الثاني من وكيل 10 (د. هاني الموجه)
  let lowestAreaId: LifeAreaId = 'health';
  if (sortedEvaluatedScores.length > 0) {
    lowestAreaId = sortedEvaluatedScores[0][0];
  }

  const lowestDomainObj = ADVISORS_LIST.find((a) => a.id === lowestAreaId);
  const drHaniSuggestions: Record<LifeAreaId, { title: string; rationale: string }> = {
    health: {
      title: 'تثبيت موعد النوم في الحادية عشرة مساءً وقطع الشاشات قبلها بـ 45 دقيقة',
      rationale: 'يوصي د. هاني الموجه بحماية طاقة الجسد أولاً؛ لا يمكن إدارة الأولويات بهدوء بدون نوم عميق متصل.',
    },
    financial: {
      title: 'جلسة أسبوعية هادئة (20 دقيقة) لمراجعة مصروفاتك وحماية أولوياتك المالية',
      rationale: 'يوصي د. هاني بوقف القلق المالي بجلسة أسبوعية في المربع الثاني تمنع تحول التزاماتك لأزمات مفاجئة.',
    },
    career: {
      title: 'حجز فترتي عمل عميق (90 دقيقة لكل فترة) أسبوعياً خالية من المقاطعات',
      rationale: 'يوجه د. هاني لحماية إنجازك النوعي من طغيان الطلبات العاجلة غير المنتجة.',
    },
    spiritual: {
      title: 'خلوة الصباح الباكر (15 دقيقة) للتأمل والسكينة واستحضار النية',
      rationale: 'يؤكد د. هاني أن السكينة الروحية في الصباح تضبط بوصلة اليوم وتمنحك مناعة ضد التوتر.',
    },
    personal: {
      title: 'طقس الإغلاق الرقمي اليومي ومراجعة إنجازاتك بلطف في 10 دقائق',
      rationale: 'توصية من د. هاني لحماية السلام الداخلي والحد من التشتت الذهني قبل النوم.',
    },
    learning: {
      title: 'قراءة 15 صفحة يومياً في كتاب تحبه مع تدوين فائدة عملية واحدة',
      rationale: 'يوصي د. هاني بالنمو المعرفي التراكمي في المربع الثاني لتجديد طاقتك وتوسيع أفقك.',
    },
    family: {
      title: 'تخصيص جلسة حوار ووجبة عائلية يومية بدون أي هواتف أو شاشات',
      rationale: 'يوجه د. هاني لحماية دفء الروابط الأسرية؛ العلاقات القريبة هي صمام الأمان للاستقرار النفسي.',
    },
    social: {
      title: 'لقاء أو مكالمة تفقدية أسبوعية مع صديق ملهم وصادق لبناء علاقات نوعية',
      rationale: 'يوجه د. هاني باستبدال التواصل السطحي بعلاقات داعمة تعزز النمو والتوازن النفسي.',
    },
  };

  const targetAreasForSuggestions =
    sortedEvaluatedScores.length > 0
      ? sortedEvaluatedScores.slice(0, effectiveReport ? 1 : 3).map(([id, sc]) => ({ id, score: sc }))
      : [{ id: lowestAreaId, score: 0 }];

  targetAreasForSuggestions.forEach(({ id: areaId, score: areaScore }, idx) => {
    const item = drHaniSuggestions[areaId] || drHaniSuggestions.health;
    const domainObj = ADVISORS_LIST.find((a) => a.id === areaId);
    const scoreNote = areaScore > 0 ? ` (تقييمك الحالي: ${areaScore.toFixed(1)}/10)` : '';
    if (!existingNormalized.has(normalizeGoalText(item.title))) {
      suggestions.push({
        id: `sug_drhani_${areaId}_${idx + 5}`,
        title: item.title,
        quadrant: 'q2_important_not_urgent',
        quadrantLabel: 'المربع 2 (جدوله • وقود التوازن)',
        timeframe: idx === 1 ? 'daily' : 'weekly',
        areaId,
        domainName: domainObj?.title || lowestDomainObj?.title || 'الجانب الصحي',
        sourceAgent: idx === 0 ? 'agent_10_advisor' : 'agent_9_aggregator',
        sourceAgentName: idx === 0 ? 'د. هاني الموجه (وكيل 10)' : `${domainObj?.name || 'مستشارك'} • المربع 2`,
        sourceTypeLabel: areaScore > 0 ? `دعم أولوية ${getDomainArabicName(areaId)}` : 'أولوية قيادية للمربع الثاني',
        rationale: `${item.rationale}${scoreNote}`,
      });
    }
  });

  // 5. إذا كانت القائمة فارغة أو لا يوجد تقرير بعد، نزود اقتراحات تأسيسية ذكية
  if (suggestions.length === 0) {
    const fallbackDefaults: EisenhowerSuggestionItem[] = [
      {
        id: `sug_def_1_${Date.now()}`,
        title: 'تثبيت موعد النوم عند 11 مساءً وقطع الشاشات قبلها بـ 45 دقيقة',
        quadrant: 'q2_important_not_urgent',
        quadrantLabel: 'المربع 2 (جدول له)',
        timeframe: 'daily',
        areaId: 'health',
        domainName: 'الجانب الصحي والبدني',
        sourceAgent: 'agent_9_aggregator',
        sourceAgentName: 'م. معتز التكاملي (وكيل 9)',
        sourceTypeLabel: 'عادة محورية تآزرية',
        rationale: 'النوم العميق هو المحرك الأول لتنظيم الطاقة وتخفيف التوتر في العمل والأسرة.',
      },
      {
        id: `sug_def_2_${Date.now()}`,
        title: 'جلسة الأحد الأسبوعية (20 دقيقة) لمراجعة الميزانية وتتبع المصاريف',
        quadrant: 'q2_important_not_urgent',
        quadrantLabel: 'المربع 2 (جدول له)',
        timeframe: 'weekly',
        areaId: 'financial',
        domainName: 'الجانب المالي والاستقلال',
        sourceAgent: 'agent_10_advisor',
        sourceAgentName: 'د. هاني الموجه (وكيل 10)',
        sourceTypeLabel: 'أولوية قيادية للمربع الثاني',
        rationale: 'التخطيط المالي الاستباقي يحميك من حرائق الطوارئ والديون المفاجئة في المربع الأول.',
      },
      {
        id: `sug_def_3_${Date.now()}`,
        title: 'إيقاف إشعارات الهاتف ومواقع التواصل أثناء جلسات العمل العميق',
        quadrant: 'q4_not_urgent_not_important',
        quadrantLabel: 'المربع 4 (احذفه أو قلله)',
        timeframe: 'daily',
        areaId: 'personal',
        domainName: 'الجانب الشخصي والوعي بالذات',
        sourceAgent: 'agent_10_advisor',
        sourceAgentName: 'د. هاني الموجه (وكيل 10)',
        sourceTypeLabel: 'تقليص مشتتات المربع الرابع',
        rationale: 'التخلص من المقاطعات العشوائية يستعيد ما يصل إلى ساعتين من التركيز الصافي يومياً.',
      },
    ];

    return fallbackDefaults.filter((f) => !existingNormalized.has(normalizeGoalText(f.title)));
  }

  // الحد الأقصى 3 إلى 5 اقتراحات وفق قاعدة وكيل 11 مع تعريب كامل وضبط الصياغة
  return suggestions.slice(0, 5).map((item) => ({
    ...item,
    title: localizeDomainText(item.title),
    quadrantLabel: localizeDomainText(item.quadrantLabel),
    domainName: getDomainArabicName(item.domainName),
    sourceTypeLabel: localizeDomainText(item.sourceTypeLabel),
    rationale: localizeDomainText(item.rationale),
  }));
}
