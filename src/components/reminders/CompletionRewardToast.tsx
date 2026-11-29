import React from 'react';
import { BellOff, CheckCircle2, Sparkles, TrendingUp, X } from 'lucide-react';
import { CompletionRewardNote } from '../../utils/empatheticReminders';
import { LifeAreaId } from '../../types/lifeBalance';
import { isolateNumbersInText } from '../FormattedChatMessage';

interface CompletionRewardToastProps {
  reward: CompletionRewardNote | null;
  onDismiss: () => void;
  onMuteToasts?: () => void;
}

const DOMAIN_GLOW_MAP: Record<
  LifeAreaId,
  { border: string; glow: string; iconBg: string; iconText: string }
> = {
  spiritual: {
    border: 'border-teal-400/45',
    glow: 'shadow-[0_12px_36px_-10px_rgba(20,184,166,0.35)]',
    iconBg: 'bg-teal-500/15',
    iconText: 'text-teal-300',
  },
  financial: {
    border: 'border-amber-400/45',
    glow: 'shadow-[0_12px_36px_-10px_rgba(245,158,11,0.32)]',
    iconBg: 'bg-amber-500/15',
    iconText: 'text-amber-300',
  },
  career: {
    border: 'border-sky-400/45',
    glow: 'shadow-[0_12px_36px_-10px_rgba(56,189,248,0.32)]',
    iconBg: 'bg-sky-500/15',
    iconText: 'text-sky-300',
  },
  personal: {
    border: 'border-purple-400/45',
    glow: 'shadow-[0_12px_36px_-10px_rgba(192,132,252,0.32)]',
    iconBg: 'bg-purple-500/15',
    iconText: 'text-purple-300',
  },
  learning: {
    border: 'border-indigo-400/45',
    glow: 'shadow-[0_12px_36px_-10px_rgba(129,140,248,0.32)]',
    iconBg: 'bg-indigo-500/15',
    iconText: 'text-indigo-300',
  },
  family: {
    border: 'border-rose-400/45',
    glow: 'shadow-[0_12px_36px_-10px_rgba(251,113,133,0.32)]',
    iconBg: 'bg-rose-500/15',
    iconText: 'text-rose-300',
  },
  social: {
    border: 'border-cyan-400/45',
    glow: 'shadow-[0_12px_36px_-10px_rgba(34,211,238,0.32)]',
    iconBg: 'bg-cyan-500/15',
    iconText: 'text-cyan-300',
  },
  health: {
    border: 'border-emerald-400/45',
    glow: 'shadow-[0_12px_36px_-10px_rgba(52,211,153,0.35)]',
    iconBg: 'bg-emerald-500/15',
    iconText: 'text-emerald-300',
  },
};

export const CompletionRewardToast: React.FC<CompletionRewardToastProps> = ({
  reward,
  onDismiss,
  onMuteToasts,
}) => {
  if (!reward) return null;

  const fallbackPalette = {
    emerald: {
      border: 'border-emerald-400/45',
      glow: 'shadow-[0_12px_36px_-10px_rgba(52,211,153,0.32)]',
      iconBg: 'bg-emerald-500/15',
      iconText: 'text-emerald-300',
    },
    teal: {
      border: 'border-cyan-400/45',
      glow: 'shadow-[0_12px_36px_-10px_rgba(34,211,238,0.3)]',
      iconBg: 'bg-cyan-500/15',
      iconText: 'text-cyan-300',
    },
    amber: {
      border: 'border-amber-400/45',
      glow: 'shadow-[0_12px_36px_-10px_rgba(251,191,36,0.28)]',
      iconBg: 'bg-amber-500/15',
      iconText: 'text-amber-300',
    },
  }[reward.accent];

  const domainStyle = reward.domainId
    ? DOMAIN_GLOW_MAP[reward.domainId] || fallbackPalette
    : fallbackPalette;

  return (
    <div
      key={reward.id || reward.title}
      role="status"
      aria-live="polite"
      dir="rtl"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92vw] animate-in fade-in slide-in-from-bottom-3 duration-300"
    >
      <div
        className={`rounded-2xl border bg-[#09181F]/88 backdrop-blur-xl p-3.5 sm:p-4 flex items-start justify-between gap-3 transition-all ${domainStyle.border} ${domainStyle.glow}`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1 text-right">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 border border-white/10 ${domainStyle.iconBg} ${domainStyle.iconText}`}
          >
            {reward.accent === 'emerald' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-white">{reward.title}</span>
              {reward.xpDelta && (
                <span
                  dir="ltr"
                  style={{ unicodeBidi: 'isolate' }}
                  className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-amber-200 font-mono text-[10px] font-black"
                >
                  {reward.xpDelta}
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-200/95 leading-relaxed">
              {reward.message}
            </p>
            {reward.progressDeltaLabel && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-white/8 border border-white/10 text-[10px] font-bold text-emerald-200 mt-0.5">
                <TrendingUp className="w-3 h-3 text-emerald-300 flex-shrink-0" />
                <span>{isolateNumbersInText(reward.progressDeltaLabel)}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {onMuteToasts && (
            <button
              type="button"
              onClick={onMuteToasts}
              title="كتم تنبيهات الإنجاز مؤقتاً"
              aria-label="كتم تنبيهات الإنجاز مؤقتاً"
              className="p-1.5 rounded-lg text-slate-300/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <BellOff className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            title="إغلاق"
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-slate-300/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
