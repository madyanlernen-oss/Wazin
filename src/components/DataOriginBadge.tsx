import React from 'react';
import { CheckCircle2, Clock, Info } from 'lucide-react';
import { isolateNumbersInText } from './FormattedChatMessage';

export type DataOriginVariant = 'demo' | 'live_new' | 'live_earned' | 'empty';

interface DataOriginBadgeProps {
  variant: DataOriginVariant;
  label?: string;
  className?: string;
}

const BADGE_STYLES: Record<
  DataOriginVariant,
  { defaultLabel: string; classes: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  demo: {
    defaultLabel: 'بيانات التقييم المعتمدة',
    classes:
      'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30 dark:border-emerald-500/35',
    Icon: CheckCircle2,
  },
  live_new: {
    defaultLabel: 'جلسة حية جديدة • القراءة الأولى',
    classes:
      'bg-[#0B6E72]/10 dark:bg-cyan-500/15 text-[#0B6E72] dark:text-cyan-300 border-[#0B6E72]/25 dark:border-cyan-500/35',
    Icon: Info,
  },
  live_earned: {
    defaultLabel: 'بيانات جلستك الفعلية',
    classes:
      'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30 dark:border-emerald-500/35',
    Icon: CheckCircle2,
  },
  empty: {
    defaultLabel: 'جلسة فارغة • بانتظار البدء',
    classes:
      'bg-slate-100 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 border-slate-300/80 dark:border-slate-700',
    Icon: Clock,
  },
};

export const DataOriginBadge: React.FC<DataOriginBadgeProps> = ({
  variant,
  label,
  className = '',
}) => {
  const cfg = BADGE_STYLES[variant];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${cfg.classes} ${className}`}
    >
      <Icon className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
      <span>{isolateNumbersInText(label || cfg.defaultLabel)}</span>
    </span>
  );
};

interface DataStateBannerProps {
  mode: 'demo' | 'minimal_live' | 'empty';
  completedDomainsCount?: number;
  assessedPeriodsCount?: number;
  totalCompletedTasks?: number;
  isDemoMode?: boolean;
  explicitDemoPreview?: boolean;
  onToggleDemoPreview?: () => void;
  className?: string;
}

export const DataStateBanner: React.FC<DataStateBannerProps> = ({
  mode,
  completedDomainsCount = 0,
  assessedPeriodsCount = 0,
  totalCompletedTasks = 0,
  className = '',
}) => {
  if (mode === 'demo') {
    return null;
  }

  if (mode === 'minimal_live') {
    const isAllStationsDone = completedDomainsCount >= 8;
    return (
      <div
        role="status"
        dir="rtl"
        className={`p-3.5 sm:p-4 rounded-2xl bg-[#0B6E72]/5 dark:bg-cyan-950/30 border border-[#0B6E72]/20 dark:border-cyan-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-right ${className}`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <DataOriginBadge
              variant="live_new"
              label={
                isAllStationsDone
                  ? 'جلسة حية مكتملة حديثاً (8 / 8 محطات)'
                  : `جلسة حية جديدة (${completedDomainsCount} / 8 محطات)`
              }
            />
            <span className="text-[11px] font-bold text-[#475569] dark:text-slate-300">
              {assessedPeriodsCount <= 1
                ? 'قراءة أولى • بدون سجل تاريخي متراكم بعد'
                : `${assessedPeriodsCount} دورات مسجلة`}
            </span>
          </div>
          <p className="text-xs text-[#334155] dark:text-slate-200 font-medium leading-relaxed">
            {totalCompletedTasks === 0
              ? 'جميع المقاييس أدناه مشتقة حصراً من تقييمك الحالي الفعلي؛ ستظهر نسبة النمو والالتزام التراكمي تلقائياً عند تسجيل دورة تقييم ثانية أو إتمام مهام في خطة 30 يوماً.'
              : 'المقاييس أدناه مشتقة حصراً من تقييمك الحالي ومهامك المنجزة فعلياً؛ وستتوسع المقارنات الزمنية مع دورات التقييم القادمة.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      dir="rtl"
      className={`p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-[#0B161C] border border-dashed border-slate-300 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-right ${className}`}
    >
      <div className="space-y-1">
        <DataOriginBadge variant="empty" label="جلسة فعلية جديدة — لا توجد بيانات مسجلة بعد" />
        <p className="text-xs text-[#475569] dark:text-slate-300 font-medium leading-relaxed">
          لم تبدأ أي تقييمات أو مهام خطة بعد في هذا الحساب. ابدأ بتقييم محطة واحدة على الأقل لتفعيل القراءة الحية.
        </p>
      </div>
    </div>
  );
};
