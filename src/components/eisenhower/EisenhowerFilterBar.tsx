import React from 'react';
import { Filter, RotateCcw, Sparkles, Star, User } from 'lucide-react';
import { ADVISORS_LIST } from '../../data/advisorsData';
import { EisenhowerGoalItem, LifeAreaId } from '../../types/lifeBalance';

export type EisenhowerStatusFilter = 'all' | 'active' | 'completed' | 'focus';
export type EisenhowerSourceFilter = 'all' | 'advisor' | 'user' | `advisor:${string}`;

interface EisenhowerFilterBarProps {
  goalsInTimeframe: EisenhowerGoalItem[];
  statusFilter: EisenhowerStatusFilter;
  sourceFilter: EisenhowerSourceFilter;
  domainFilter: LifeAreaId | 'all';
  onChangeStatus: (s: EisenhowerStatusFilter) => void;
  onChangeSource: (src: EisenhowerSourceFilter) => void;
  onChangeDomain: (area: LifeAreaId | 'all') => void;
  onClearFilters: () => void;
}

export const EisenhowerFilterBar: React.FC<EisenhowerFilterBarProps> = ({
  goalsInTimeframe,
  statusFilter,
  sourceFilter,
  domainFilter,
  onChangeStatus,
  onChangeSource,
  onChangeDomain,
  onClearFilters,
}) => {
  if (goalsInTimeframe.length === 0) return null;

  const presentDomains = Array.from(new Set(goalsInTimeframe.map((g) => g.areaId)));
  const presentAdvisors = Array.from(
    new Set(
      goalsInTimeframe
        .map((g) => g.advisorName?.trim())
        .filter((name): name is string => Boolean(name))
    )
  );

  const hasActiveFilter =
    statusFilter !== 'all' || sourceFilter !== 'all' || domainFilter !== 'all';

  const pillClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
      active
        ? 'bg-[#0B6E72] dark:bg-[#0E7490] text-white border-transparent shadow-2xs'
        : 'bg-slate-50/90 dark:bg-[#0B161C] text-[#475569] dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:border-[#0B6E72]/40 dark:hover:border-cyan-500/40 hover:text-[#0F172A] dark:hover:text-white'
    }`;

  return (
    <section
      aria-label="تصفية سريعة للأهداف"
      className="bg-white dark:bg-[#112028] border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-3.5 sm:p-4 shadow-2xs space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#475569] dark:text-slate-300 ms-1">
            <Filter className="w-3.5 h-3.5 text-[#0B6E72] dark:text-cyan-400" />
            <span>تصفية سريعة:</span>
          </span>

          {/* Completion & Focus Status Pills */}
          <button
            type="button"
            onClick={() => onChangeStatus('all')}
            className={pillClass(statusFilter === 'all')}
          >
            الكل
          </button>
          <button
            type="button"
            onClick={() => onChangeStatus('active')}
            className={pillClass(statusFilter === 'active')}
          >
            النشطة فقط
          </button>
          <button
            type="button"
            onClick={() => onChangeStatus('completed')}
            className={pillClass(statusFilter === 'completed')}
          >
            المكتملة
          </button>
          <button
            type="button"
            onClick={() => onChangeStatus('focus')}
            className={pillClass(statusFilter === 'focus')}
          >
            <Star className="w-3 h-3 fill-current" />
            <span>بؤرة التركيز</span>
          </button>

          <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:inline-block" />

          {/* Source & Advisor Pills */}
          <button
            type="button"
            onClick={() => onChangeSource(sourceFilter === 'advisor' ? 'all' : 'advisor')}
            className={pillClass(sourceFilter === 'advisor')}
          >
            <Sparkles className="w-3 h-3" />
            <span>توصيات المستشارين</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSource(sourceFilter === 'user' ? 'all' : 'user')}
            className={pillClass(sourceFilter === 'user')}
          >
            <User className="w-3 h-3" />
            <span>أهدافي الشخصية</span>
          </button>

          {presentAdvisors.length > 1 &&
            presentAdvisors.slice(0, 4).map((advName) => {
              const filterKey: EisenhowerSourceFilter = `advisor:${advName}`;
              return (
                <button
                  key={advName}
                  type="button"
                  onClick={() =>
                    onChangeSource(sourceFilter === filterKey ? 'all' : filterKey)
                  }
                  className={pillClass(sourceFilter === filterKey)}
                >
                  {advName}
                </button>
              );
            })}
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>إظهار الكل</span>
          </button>
        )}
      </div>

      {/* Domain Filter Pills */}
      {presentDomains.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/70">
          <button
            type="button"
            onClick={() => onChangeDomain('all')}
            className={pillClass(domainFilter === 'all')}
          >
            كل المجالات
          </button>
          {presentDomains.map((areaId) => {
            const adv = ADVISORS_LIST.find((a) => a.id === areaId);
            if (!adv) return null;
            const count = goalsInTimeframe.filter((g) => g.areaId === areaId).length;
            return (
              <button
                key={areaId}
                type="button"
                onClick={() => onChangeDomain(domainFilter === areaId ? 'all' : areaId)}
                className={pillClass(domainFilter === areaId)}
              >
                <span>{adv.avatarSvg}</span>
                <span>{adv.title}</span>
                <span
                  dir="ltr"
                  style={{ unicodeBidi: 'isolate' }}
                  className="text-[10px] font-mono opacity-80"
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
