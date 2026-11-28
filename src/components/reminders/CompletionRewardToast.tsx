import React from 'react';
import { BellOff, CheckCircle2, Sparkles, X } from 'lucide-react';
import { CompletionRewardNote } from '../../utils/empatheticReminders';

interface CompletionRewardToastProps {
  reward: CompletionRewardNote | null;
  onDismiss: () => void;
  onMuteToasts?: () => void;
}

export const CompletionRewardToast: React.FC<CompletionRewardToastProps> = ({
  reward,
  onDismiss,
  onMuteToasts,
}) => {
  if (!reward) return null;

  const palette = {
    emerald:
      'bg-[#0D2722]/95 text-emerald-50 border-emerald-500/40 shadow-emerald-950/40',
    teal: 'bg-[#0B232B]/95 text-cyan-50 border-cyan-500/40 shadow-cyan-950/40',
    amber: 'bg-[#261E0E]/95 text-amber-50 border-amber-500/40 shadow-amber-950/40',
  }[reward.accent];

  return (
    <div
      role="status"
      aria-live="polite"
      dir="rtl"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92vw] animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      <div
        className={`rounded-2xl border backdrop-blur-md p-3.5 sm:p-4 shadow-2xl flex items-start justify-between gap-3 ${palette}`}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1 text-right">
          <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0 mt-0.5">
            {reward.accent === 'emerald' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            ) : (
              <Sparkles className="w-4 h-4 text-amber-300" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-white">{reward.title}</span>
              {reward.xpDelta && (
                <span
                  dir="ltr"
                  style={{ unicodeBidi: 'isolate' }}
                  className="px-2 py-0.5 rounded-full bg-white/15 text-amber-200 font-mono text-[10px] font-black"
                >
                  {reward.xpDelta}
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-200 leading-relaxed">
              {reward.message}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {onMuteToasts && (
            <button
              type="button"
              onClick={onMuteToasts}
              title="كتم مكافآت التنبيه بنقرة واحدة"
              aria-label="كتم مكافآت التنبيه بنقرة واحدة"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <BellOff className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            title="إغلاق"
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
