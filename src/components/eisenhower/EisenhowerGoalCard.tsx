import React from 'react';
import {
  CheckCircle2,
  Circle,
  Star,
  Edit3,
  Trash2,
  GripVertical,
} from 'lucide-react';
import { ADVISORS_LIST } from '../../data/advisorsData';
import { isolateNumbersInText } from '../FormattedChatMessage';
import { localizeDomainText } from '../../utils/arabicDomainLabels';
import {
  EisenhowerGoalItem,
  EisenhowerQuadrant,
} from '../../types/lifeBalance';

const QUADRANT_SELECT_OPTIONS: Array<{
  id: EisenhowerQuadrant;
  label: string;
}> = [
  { id: 'q1_urgent_important', label: '1 • مهم وعاجل (نفّذ الآن)' },
  { id: 'q2_important_not_urgent', label: '2 • وقود التوازن (جدوله)' },
  { id: 'q3_urgent_not_important', label: '3 • غير مهم وعاجل (فوّضه)' },
  { id: 'q4_not_urgent_not_important', label: '4 • مشتتات (قلّله)' },
];

interface EisenhowerGoalCardProps {
  goal: EisenhowerGoalItem;
  quadrantColor: 'rose' | 'emerald' | 'amber' | 'slate';
  domainScore?: number;
  isDragging?: boolean;
  onToggleGoal: (id: string) => void;
  onToggleFocus: (id: string) => void;
  onMoveQuadrant: (id: string, q: EisenhowerQuadrant) => void;
  onStartEditGoal: (g: EisenhowerGoalItem) => void;
  onRequestDeleteGoal: (g: EisenhowerGoalItem) => void;
  onDragStart: (e: React.DragEvent, id: string) => void;
  onDragEnd?: () => void;
}

export const EisenhowerGoalCard: React.FC<EisenhowerGoalCardProps> = ({
  goal: g,
  quadrantColor,
  domainScore,
  isDragging = false,
  onToggleGoal,
  onToggleFocus,
  onMoveQuadrant,
  onStartEditGoal,
  onRequestDeleteGoal,
  onDragStart,
  onDragEnd,
}) => {
  const adv = ADVISORS_LIST.find((a) => a.id === g.areaId);

  const surfaceClasses = g.completed
    ? 'bg-slate-50/50 dark:bg-[#09141A]/65 border-slate-200/60 dark:border-slate-800/60 opacity-65 hover:opacity-90'
    : {
        rose: 'bg-rose-50/35 dark:bg-rose-950/20 border-rose-200/75 dark:border-rose-900/45 hover:border-rose-300 dark:hover:border-rose-700/60',
        emerald:
          'bg-emerald-50/40 dark:bg-emerald-950/25 border-emerald-200/80 dark:border-emerald-800/50 hover:border-emerald-400/70 dark:hover:border-emerald-600/70',
        amber:
          'bg-amber-50/35 dark:bg-amber-950/20 border-amber-200/75 dark:border-amber-900/45 hover:border-amber-300 dark:hover:border-amber-700/60',
        slate:
          'bg-slate-50/70 dark:bg-slate-900/30 border-slate-200/75 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700',
      }[quadrantColor];

  const checkColors = {
    rose: g.completed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-400 dark:text-rose-400 hover:text-rose-600',
    emerald: g.completed ? 'text-emerald-600 dark:text-emerald-400' : 'text-emerald-500 dark:text-emerald-400 hover:text-emerald-600',
    amber: g.completed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500 dark:text-amber-400 hover:text-amber-600',
    slate: g.completed ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-400 hover:text-slate-600',
  }[quadrantColor];

  const conciseNote =
    g.note?.trim() ||
    (adv && typeof domainScore === 'number' && domainScore > 0
      ? `مرتبط بجلستك في ${adv.title} (${domainScore.toFixed(1)}/10)`
      : '');

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, g.id)}
      onDragEnd={onDragEnd}
      className={`p-3.5 sm:p-4 rounded-2xl border transition-all duration-200 flex flex-col gap-2.5 cursor-grab active:cursor-grabbing group min-w-0 select-none ${surfaceClasses} ${
        !g.completed && g.isFocus
          ? 'ring-1 ring-amber-400/80 dark:ring-amber-400/70 border-amber-300/80 dark:border-amber-600/70 shadow-xs'
          : ''
      } ${isDragging ? 'opacity-50 scale-[0.98] ring-2 ring-[#0B6E72]/40' : ''}`}
    >
      {/* Top Row: Drag Handle, Completion Toggle, Title & Concise Session Note */}
      <div className="flex items-start gap-2.5 min-w-0 w-full">
        <span
          className="mt-1 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400 transition-colors flex-shrink-0"
          title="اسحب لنقل المهمة بين المربعات"
          aria-hidden="true"
        >
          <GripVertical className="w-4 h-4" />
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleGoal(g.id);
          }}
          className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 cursor-pointer transition-transform duration-150 hover:scale-110 active:scale-95 ${checkColors}`}
          title={g.completed ? 'إلغاء الإكمال وإعادته للنشطة' : 'تحديد الهدف كمكتمل'}
          aria-label={g.completed ? `إلغاء إكمال الهدف: ${g.title}` : `إكمال الهدف: ${g.title}`}
        >
          {g.completed ? (
            <CheckCircle2 className="w-5 h-5 fill-current text-white dark:text-[#0B161C]" />
          ) : (
            <Circle className="w-5 h-5" />
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-1 text-right">
          <div className="flex items-start gap-1.5">
            {g.isFocus && !g.completed && (
              <span title="بؤرة تركيز رئيسية" className="mt-0.5 flex-shrink-0">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              </span>
            )}
            <p
              className={`text-xs sm:text-[13.5px] font-bold leading-relaxed break-words flex-1 ${
                g.completed
                  ? 'line-through decoration-slate-400/80 dark:decoration-slate-500 text-slate-500 dark:text-slate-400'
                  : 'text-[#0F172A] dark:text-slate-50'
              }`}
            >
              {isolateNumbersInText(localizeDomainText(g.title))}
            </p>
          </div>

          {conciseNote && (
            <p
              className={`text-[11px] leading-snug ${
                g.completed
                  ? 'text-slate-400 dark:text-slate-500'
                  : 'text-slate-600 dark:text-slate-300/90'
              }`}
            >
              {isolateNumbersInText(localizeDomainText(conciseNote))}
            </p>
          )}
        </div>
      </div>

      {/* Decluttered Footer: Subtle Domain/Advisor Context + Compact Quadrant Selector & Subtle Icon Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/50 dark:border-slate-800/70 min-w-0 w-full">
        {/* Clean Context Line */}
        <div className="flex items-center gap-2 min-w-0 text-[11px] text-slate-600 dark:text-slate-300">
          {adv && (
            <span className="inline-flex items-center gap-1 font-bold truncate">
              <span aria-hidden="true">{adv.avatarSvg}</span>
              <span className="truncate">{adv.title}</span>
            </span>
          )}
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
            {g.advisorName ? g.advisorName : g.source === 'user' ? 'تركيز شخصي' : 'توجيه الجلسة'}
          </span>
        </div>

        {/* Compact Quadrant Selector + Subtle Actions */}
        <div className="flex items-center gap-1 flex-shrink-0 ms-auto">
          <select
            aria-label={`نقل "${g.title}" إلى مربع آخر`}
            title="تغيير المربع"
            value={g.quadrant}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onMoveQuadrant(g.id, e.target.value as EisenhowerQuadrant)}
            className="h-7 px-2 rounded-lg text-[10px] font-bold bg-white/80 dark:bg-[#0B161C] border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-[#0B6E72]/50 dark:hover:border-cyan-500/50 focus:outline-none focus:border-[#0B6E72] dark:focus:border-cyan-400 cursor-pointer max-w-[148px]"
          >
            {QUADRANT_SELECT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFocus(g.id);
            }}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              g.isFocus
                ? 'text-amber-500 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50'
                : 'text-slate-400 dark:text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30 opacity-75 group-hover:opacity-100'
            }`}
            title={g.isFocus ? 'إلغاء تمييز بؤرة التركيز' : 'تمييز كبؤرة تركيز'}
            aria-label={g.isFocus ? 'إلغاء تمييز بؤرة التركيز' : 'تمييز كبؤرة تركيز'}
          >
            <Star className={`w-3.5 h-3.5 ${g.isFocus ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStartEditGoal(g);
            }}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 dark:text-slate-400 hover:text-[#0B6E72] dark:hover:text-cyan-300 hover:bg-[#0B6E72]/10 dark:hover:bg-cyan-950/40 opacity-75 group-hover:opacity-100 transition-colors cursor-pointer"
            title="تعديل الهدف"
            aria-label={`تعديل الهدف: ${g.title}`}
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRequestDeleteGoal(g);
            }}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-75 group-hover:opacity-100 transition-colors cursor-pointer"
            title="حذف الهدف"
            aria-label={`حذف الهدف: ${g.title}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
