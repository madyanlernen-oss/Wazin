import React from 'react';
import {
  Target,
  Sparkles,
  Clock,
  CalendarDays,
  Calendar,
  Layers,
  Printer,
  BookOpen,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { GoalTimeframe } from '../../types/lifeBalance';

interface EisenhowerHeaderProps {
  activeTimeframe: GoalTimeframe;
  onSelectTimeframe: (tf: GoalTimeframe) => void;
  onPrint: () => void;
  onLoadSampleGoals: () => void;
  onSyncSessionGoals: () => void;
  hasSessionData: boolean;
  onOpenAddModal: () => void;
  completedCount: number;
  activeCount: number;
  totalCount: number;
  completionPercent: number;
  focusCount: number;
}

export const EisenhowerHeader: React.FC<EisenhowerHeaderProps> = ({
  activeTimeframe,
  onSelectTimeframe,
  onPrint,
  onLoadSampleGoals,
  onSyncSessionGoals,
  hasSessionData,
  onOpenAddModal,
  completedCount,
  activeCount,
  totalCount,
  completionPercent,
  focusCount,
}) => {
  return (
    <>
      {/* Header and Timeframe Selector */}
      <div className="bg-white dark:bg-[#112028] border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-7 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5 transition-colors">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B6E72]/10 dark:bg-cyan-950/60 text-[#0B6E72] dark:text-cyan-300 border border-[#0B6E72]/20 dark:border-cyan-800/40 text-xs font-bold">
              <Target className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              <span>مساحة الأولويات المتوازنة</span>
            </span>
            {focusCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-black border border-amber-200 dark:border-amber-800/50">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                <span>
                  <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-mono">
                    {focusCount}
                  </span>{' '}
                  في بؤرة التركيز
                </span>
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-white transition-colors">
            أهدافي (إدارة الأولويات الذكية)
          </h1>
          <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-300 max-w-2xl leading-relaxed transition-colors">
            مساحة هادئة لترتيب خطواتك حسب جلساتك وتقييمك.{' '}
            <strong className="text-emerald-700 dark:text-emerald-300">
              المربع الثاني (مهم وغير عاجل)
            </strong>{' '}
            هو وقود التوازن الذي يحميك من ضغوط الأزمات.
          </p>
        </div>

        {/* Timeframe Toggle Buttons & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex p-1 bg-slate-50 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs"
            role="tablist"
            aria-label="النطاق الزمني للأهداف"
          >
            {[
              { id: 'daily' as GoalTimeframe, label: 'يومية', icon: Clock },
              { id: 'weekly' as GoalTimeframe, label: 'أسبوعية', icon: CalendarDays },
              { id: 'monthly' as GoalTimeframe, label: 'شهرية', icon: Calendar },
              { id: 'yearly' as GoalTimeframe, label: 'سنوية', icon: Layers },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTimeframe === id}
                onClick={() => onSelectTimeframe(id)}
                className={`px-3.5 py-2 min-h-[42px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 ${
                  activeTimeframe === id
                    ? 'bg-[#0B6E72] dark:bg-[#0E7490] text-white shadow-xs'
                    : 'text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {hasSessionData && (
            <button
              type="button"
              onClick={onSyncSessionGoals}
              title="استيراد أهداف جديدة من تقييمك وتشخيص جلستك الحالية"
              className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-[#0B6E72] dark:text-cyan-300 hover:border-[#0B6E72]/40 dark:hover:border-cyan-500/50 text-xs font-bold shadow-2xs cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">مزامنة من جلساتك</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLoadSampleGoals}
            title="إضافة أمثلة استرشادية متوازنة للمصفوفة"
            aria-label="تحميل أمثلة استرشادية"
            className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-300 hover:border-amber-300 dark:hover:border-amber-700/60 text-xs font-bold shadow-2xs cursor-pointer transition-colors flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">تحميل أمثلة استرشادية</span>
          </button>

          <button
            type="button"
            onClick={onPrint}
            title="طباعة وتصدير مصفوفة أيزنهاور"
            aria-label="طباعة وتصدير المصفوفة"
            className="p-2.5 rounded-xl bg-white dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-[#334155] dark:text-slate-300 hover:text-[#0B6E72] dark:hover:text-cyan-400 hover:border-[#0B6E72]/40 dark:hover:border-cyan-500/40 shadow-2xs cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="px-4 py-2.5 rounded-2xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white text-xs font-black shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة هدف</span>
          </button>
        </div>
      </div>

      {/* Accurate Unified Progress Bar for Current Timeframe */}
      <div className="bg-white dark:bg-[#112028] border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3.5">
          <div
            className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 flex items-center justify-center font-black text-sm sm:text-base tabular-nums flex-shrink-0"
            dir="ltr"
            style={{ unicodeBidi: 'isolate' }}
          >
            {completionPercent}%
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white flex flex-wrap items-center gap-1.5">
              <span>تقدّم النطاق الحالي:</span>
              <span
                dir="ltr"
                style={{ unicodeBidi: 'isolate' }}
                className="font-mono font-black text-[#0B6E72] dark:text-cyan-300"
              >
                {completedCount} / {totalCount}
              </span>
              <span className="text-slate-600 dark:text-slate-300 font-semibold">مكتمل</span>
              {totalCount > 0 && (
                <>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    متبقٍ للتركيز:{' '}
                    <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className="font-mono text-[#0F172A] dark:text-white">
                      {activeCount}
                    </span>
                  </span>
                </>
              )}
            </h4>
            <span className="text-[11px] text-[#64748B] dark:text-slate-300 mt-0.5 block">
              اسحب أي بطاقة لنقلها بين المربعات، أو اختر المربع مباشرة من القائمة المدمجة أسفل البطاقة.
            </span>
          </div>
        </div>

        <div className="w-full sm:w-64 h-2.5 bg-slate-100 dark:bg-[#0B161C] rounded-full overflow-hidden border border-slate-200/70 dark:border-slate-800">
          <div
            className="h-full bg-gradient-to-l from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
            style={{ width: `${completionPercent}%` }}
          />
        </div>
      </div>
    </>
  );
};
