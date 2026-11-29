import React from 'react';
import { Plus, CheckCircle2, Sparkles } from 'lucide-react';
import { EisenhowerGoalItem, EisenhowerQuadrant, LifeAreaId } from '../../types/lifeBalance';
import { QuadrantProgressStats } from '../../utils/eisenhowerAgent';
import { EisenhowerGoalCard } from './EisenhowerGoalCard';

interface EisenhowerQuadrantCardProps {
  quadrant: EisenhowerQuadrant;
  title: string;
  subtitle: string;
  badge: React.ReactNode;
  themeColor: 'rose' | 'emerald' | 'amber' | 'slate';
  goals: EisenhowerGoalItem[];
  quadrantStats?: QuadrantProgressStats;
  scores?: Record<LifeAreaId, number>;
  isHighlightedCore?: boolean;
  highlightNote?: string;
  inlineInputValue: string;
  placeholderText: string;
  emptyText: string;
  isDropTarget?: boolean;
  isAnyDragging?: boolean;
  draggedGoalId?: string | null;
  onChangeInlineInput: (val: string) => void;
  onSubmitInlineInput: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onDrop: (e: React.DragEvent, quadrant: EisenhowerQuadrant) => void;
  onToggleGoal: (id: string) => void;
  onToggleFocus: (id: string) => void;
  onMoveQuadrant: (id: string, q: EisenhowerQuadrant) => void;
  onStartEditGoal: (g: EisenhowerGoalItem) => void;
  onRequestDeleteGoal: (g: EisenhowerGoalItem) => void;
  onDragStart: (e: React.DragEvent, id: string) => void;
}

export const EisenhowerQuadrantCard: React.FC<EisenhowerQuadrantCardProps> = ({
  quadrant,
  title,
  subtitle,
  badge,
  themeColor,
  goals,
  quadrantStats,
  scores,
  isHighlightedCore = false,
  highlightNote,
  inlineInputValue,
  placeholderText,
  emptyText,
  isDropTarget = false,
  isAnyDragging = false,
  draggedGoalId = null,
  onChangeInlineInput,
  onSubmitInlineInput,
  onDragOver,
  onDragLeave,
  onDragEnd,
  onDrop,
  onToggleGoal,
  onToggleFocus,
  onMoveQuadrant,
  onStartEditGoal,
  onRequestDeleteGoal,
  onDragStart,
}) => {
  const totalInQuadrant = quadrantStats ? quadrantStats.total : goals.length;
  const completedInQuadrant = quadrantStats
    ? quadrantStats.completed
    : goals.filter((g) => g.completed).length;
  const quadrantCompletionPct = quadrantStats
    ? quadrantStats.percent
    : totalInQuadrant > 0
      ? Math.round((completedInQuadrant / totalInQuadrant) * 100)
      : 0;

  // Sort active goals above completed ones, keeping focus items highlighted first
  const orderedGoals = [...goals].sort((a, b) => {
    if (Boolean(a.completed) !== Boolean(b.completed)) {
      return a.completed ? 1 : -1;
    }
    if (Boolean(a.isFocus) !== Boolean(b.isFocus)) {
      return a.isFocus ? -1 : 1;
    }
    return 0;
  });

  const containerClasses = isHighlightedCore
    ? 'bg-gradient-to-br from-emerald-50/60 via-white to-teal-50/40 dark:from-[#0C2425] dark:via-[#112028] dark:to-[#0C1F22] border-emerald-300/90 dark:border-emerald-500/50 ring-1 ring-emerald-400/30 shadow-md shadow-emerald-950/10'
    : {
        rose: 'bg-white dark:bg-[#112028] border-rose-200/80 dark:border-rose-900/55 hover:border-rose-300 dark:hover:border-rose-700/70 shadow-xs',
        emerald:
          'bg-white dark:bg-[#112028] border-emerald-200/80 dark:border-emerald-900/55 hover:border-emerald-300 dark:hover:border-emerald-700/70 shadow-xs',
        amber:
          'bg-white dark:bg-[#112028] border-amber-200/80 dark:border-amber-900/55 hover:border-amber-300 dark:hover:border-amber-700/70 shadow-xs',
        slate:
          'bg-white dark:bg-[#112028] border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs',
      }[themeColor];

  const headerBorder = {
    rose: 'border-rose-100 dark:border-rose-900/40',
    emerald: 'border-emerald-200/70 dark:border-emerald-800/50',
    amber: 'border-amber-100 dark:border-amber-900/40',
    slate: 'border-slate-100 dark:border-slate-800',
  }[themeColor];

  const titleColor = {
    rose: 'text-rose-900 dark:text-rose-200',
    emerald: 'text-emerald-900 dark:text-emerald-200',
    amber: 'text-amber-900 dark:text-amber-200',
    slate: 'text-slate-900 dark:text-slate-200',
  }[themeColor];

  const countBadge = {
    rose: 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
    emerald:
      'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700/70',
    amber:
      'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-[#FBBF24] border-amber-200 dark:border-amber-800/60',
    slate: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  }[themeColor];

  const inlineInputWrap = {
    rose: 'border-rose-200/80 dark:border-rose-900/50 focus-within:border-rose-400 dark:focus-within:border-rose-600 focus-within:ring-rose-400',
    emerald:
      'border-emerald-300/70 dark:border-emerald-800/60 focus-within:border-emerald-500 dark:focus-within:border-emerald-400 focus-within:ring-emerald-400',
    amber:
      'border-amber-200/80 dark:border-amber-900/50 focus-within:border-amber-400 dark:focus-within:border-amber-600 focus-within:ring-amber-400',
    slate:
      'border-slate-200/80 dark:border-slate-700/60 focus-within:border-slate-400 dark:focus-within:border-slate-500 focus-within:ring-slate-400',
  }[themeColor];

  const inlineSubmitBtn = {
    rose: 'bg-rose-600 hover:bg-rose-700',
    emerald: 'bg-emerald-600 hover:bg-emerald-700',
    amber: 'bg-amber-600 hover:bg-amber-700',
    slate: 'bg-slate-700 hover:bg-slate-800',
  }[themeColor];

  const emptyPlaceholder = {
    rose: 'text-rose-600/75 dark:text-rose-300/75 border-rose-200/80 dark:border-rose-900/40 bg-rose-50/20 dark:bg-rose-950/10',
    emerald:
      'text-emerald-700/85 dark:text-emerald-300/85 border-emerald-200/80 dark:border-emerald-800/50 bg-emerald-50/25 dark:bg-emerald-950/15',
    amber:
      'text-amber-700/80 dark:text-amber-300/80 border-amber-200/80 dark:border-amber-900/40 bg-amber-50/20 dark:bg-amber-950/10',
    slate: 'text-slate-500 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-900/10',
  }[themeColor];

  const barFill = {
    rose: 'bg-rose-500',
    emerald:
      completedInQuadrant > 0
        ? 'bg-gradient-to-l from-emerald-400 to-teal-400 shadow-[0_0_12px_rgba(52,211,153,0.55)]'
        : 'bg-emerald-500',
    amber: 'bg-amber-500',
    slate: 'bg-slate-500',
  }[themeColor];

  const q2ActiveGlow =
    isHighlightedCore && completedInQuadrant > 0
      ? 'ring-2 ring-emerald-400/50 dark:ring-emerald-400/45 shadow-lg shadow-emerald-950/20'
      : '';

  const dropHighlightClasses = {
    rose: 'bg-white dark:bg-[#112028] ring-4 ring-rose-400/35 border-rose-500 dark:border-rose-400 scale-[1.01]',
    emerald:
      'bg-white dark:bg-[#112028] ring-4 ring-emerald-400/40 border-emerald-500 dark:border-emerald-400 scale-[1.01]',
    amber:
      'bg-white dark:bg-[#112028] ring-4 ring-amber-400/35 border-amber-500 dark:border-amber-400 scale-[1.01]',
    slate:
      'bg-white dark:bg-[#112028] ring-4 ring-cyan-400/30 border-[#0B6E72] dark:border-cyan-400 scale-[1.01]',
  }[themeColor];

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, quadrant)}
      className={`relative overflow-hidden border rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 transition-all duration-300 ${
        isDropTarget
          ? dropHighlightClasses
          : isAnyDragging
            ? `${containerClasses} border-dashed`
            : `${containerClasses} ${q2ActiveGlow}`
      }`}
    >
      {/* Warm luminous top strip highlighting Q2 ("Fuel of Balance") */}
      {isHighlightedCore && (
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-emerald-400 via-teal-400 to-amber-300" />
      )}

      <div className={`space-y-2.5 pb-3.5 border-b ${headerBorder}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            {badge}
            <h2 className={`text-lg font-black ${titleColor}`}>{title}</h2>
            <p className="text-xs text-[#64748B] dark:text-slate-300 mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            <span
              className={`px-2.5 py-1 rounded-xl font-black text-xs flex items-center justify-center gap-1 tabular-nums border ${countBadge}`}
              dir="ltr"
              style={{ unicodeBidi: 'isolate' }}
              aria-label={`المكتمل ${completedInQuadrant} من ${totalInQuadrant}`}
              title={`تم إنجاز ${completedInQuadrant} من إجمالي ${totalInQuadrant} في هذا المربع`}
            >
              {completedInQuadrant} / {totalInQuadrant}
            </span>
            <span
              dir="ltr"
              style={{ unicodeBidi: 'isolate' }}
              className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular-nums"
            >
              {quadrantCompletionPct}% مكتمل
            </span>
          </div>
        </div>

        {/* Mini Quadrant Completion Bar */}
        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#0B161C] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${barFill}`}
            style={{ width: `${quadrantCompletionPct}%` }}
          />
        </div>

        {isHighlightedCore && highlightNote && (
          <div className="flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-xl bg-emerald-500/10 dark:bg-emerald-950/50 border border-emerald-400/30 dark:border-emerald-700/50 text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
            <span className="inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 flex-shrink-0" />
              <span>{highlightNote}</span>
            </span>
            {completedInQuadrant > 0 && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-200">
                {quadrantCompletionPct === 100
                  ? 'اكتمل وقود التوازن ✨'
                  : `${completedInQuadrant} من ${totalInQuadrant} منجز`}
              </span>
            )}
          </div>
        )}
      </div>

      {isDropTarget && (
        <div className="rounded-xl border border-dashed border-[#0B6E72]/50 dark:border-cyan-400/50 bg-[#0B6E72]/5 dark:bg-cyan-950/40 px-3 py-1.5 text-center text-[11px] font-black text-[#0B6E72] dark:text-cyan-300 animate-pulse">
          أفلت المهمة هنا لنقلها إلى {title}
        </div>
      )}

      {/* Inline Quick Add */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmitInlineInput();
        }}
        className={`flex items-center gap-1.5 bg-slate-50 dark:bg-[#0B161C] border rounded-2xl p-1.5 transition-colors focus-within:ring-1 ${inlineInputWrap}`}
      >
        <input
          type="text"
          value={inlineInputValue}
          onChange={(e) => onChangeInlineInput(e.target.value)}
          placeholder={placeholderText}
          aria-label={`إضافة مهمة سريعة في ${title}`}
          className="w-full bg-transparent border-0 px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-white placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none"
          dir="rtl"
        />
        <button
          type="submit"
          disabled={!inlineInputValue.trim()}
          className={`px-3 py-1.5 min-h-[34px] rounded-xl text-white text-[11px] font-black flex items-center gap-1 cursor-pointer transition-colors flex-shrink-0 disabled:opacity-30 disabled:cursor-not-allowed ${inlineSubmitBtn}`}
          title="إضافة سريعة (Enter)"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>إضافة</span>
        </button>
      </form>

      {/* Goal List */}
      <div className="space-y-2.5 min-h-[160px] flex-1">
        {orderedGoals.length === 0 ? (
          <div
            className={`h-full flex flex-col items-center justify-center text-center p-6 border border-dashed rounded-2xl ${emptyPlaceholder}`}
          >
            {isHighlightedCore ? (
              <Sparkles className="w-7 h-7 text-emerald-400 dark:text-emerald-500 mb-1.5" />
            ) : (
              <CheckCircle2 className="w-7 h-7 opacity-40 mb-1.5" />
            )}
            <span className="text-xs font-semibold leading-relaxed">{emptyText}</span>
          </div>
        ) : (
          orderedGoals.map((g) => (
            <EisenhowerGoalCard
              key={g.id}
              goal={g}
              quadrantColor={themeColor}
              domainScore={scores?.[g.areaId]}
              isDragging={draggedGoalId === g.id}
              onToggleGoal={onToggleGoal}
              onToggleFocus={onToggleFocus}
              onMoveQuadrant={onMoveQuadrant}
              onStartEditGoal={onStartEditGoal}
              onRequestDeleteGoal={onRequestDeleteGoal}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          ))
        )}
      </div>
    </div>
  );
};
