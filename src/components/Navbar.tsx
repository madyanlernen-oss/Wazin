import React, { useEffect, useState } from 'react';
import {
  RotateCcw,
  LogOut,
  LogIn,
  Sparkles,
  Menu,
  X,
} from 'lucide-react';
import { Screen, UserProfile } from '../types/lifeBalance';
import { WazanLogo } from './WazanLogo';
import { ConfirmDialog } from './ConfirmDialog';
import { ThemeToggle } from './ThemeToggle';
import { NAV_ITEMS } from '../config/navItems';

interface NavbarProps {
  currentScreen: Screen;
  onNavigate: (screen: Screen) => void;
  onNavigateToAuth?: (mode: 'login' | 'signup') => void;
  userProfile: UserProfile | null;
  onSignOut: () => void;
  onReset: () => void;
  completedCount?: number;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

const LANDING_NAV_SECTIONS = [
  { id: 'hero', label: 'الرئيسية' },
  { id: 'video', label: 'الفيديو' },
  { id: 'model', label: 'النموذج' },
  { id: 'wheel', label: 'العجلة' },
  { id: 'scale', label: 'المقياس' },
  { id: 'advisors', label: 'المستشارون' },
  { id: 'features', label: 'المميزات' },
] as const;

interface HeaderShellProps {
  children: React.ReactNode;
}

const HeaderShell: React.FC<HeaderShellProps> = ({ children }) => (
  <header
    dir="rtl"
    className="sticky top-0 z-40 bg-white/92 dark:bg-[#07111c]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-2xs transition-colors"
  >
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-3">
      {children}
    </div>
  </header>
);

export const Navbar: React.FC<NavbarProps> = ({
  currentScreen,
  onNavigate,
  onNavigateToAuth,
  userProfile,
  onSignOut,
  onReset,
  completedCount,
  theme = 'light',
  onToggleTheme,
}) => {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [activeLandingSection, setActiveLandingSection] = useState<string>('hero');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLandingView = currentScreen === 'landing';

  const scrollToLandingSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (!el) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  // Scroll-spy for the unified landing navigation links
  useEffect(() => {
    if (!isLandingView) {
      setMobileMenuOpen(false);
      return;
    }

    const sectionIds = LANDING_NAV_SECTIONS.map((s) => s.id);

    const handleWindowScroll = () => {
      if (window.scrollY < 160) {
        setActiveLandingSection('hero');
        return;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80) {
        setActiveLandingSection('features');
      }
    };

    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    handleWindowScroll();

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 160) {
          setActiveLandingSection('hero');
          return;
        }

        let bestSection = '';
        let minDistance = Infinity;

        sectionIds.forEach((id) => {
          const el = document.getElementById(id);
          if (!el) return;
          const rect = el.getBoundingClientRect();
          if (rect.top <= 220 && rect.bottom >= 90) {
            const dist = Math.abs(rect.top - 88);
            if (dist < minDistance) {
              minDistance = dist;
              bestSection = id;
            }
          }
        });

        if (bestSection) {
          setActiveLandingSection(bestSection);
        } else {
          const intersecting = entries.find((e) => e.isIntersecting);
          if (intersecting?.target?.id) {
            setActiveLandingSection(intersecting.target.id);
          }
        }
      },
      {
        rootMargin: '-84px 0px -55% 0px',
        threshold: [0, 0.2, 0.5, 0.8],
      },
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleWindowScroll);
    };
  }, [isLandingView]);

  // 1. Dedicated login page state: logo button + theme toggle
  if (currentScreen === 'login') {
    return (
      <HeaderShell>
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          aria-label="وزان، الصفحة الرئيسية"
          className="cursor-pointer transition-transform motion-safe:hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 rounded-xl"
        >
          <WazanLogo size="md" />
        </button>

        <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
      </HeaderShell>
    );
  }

  // 2. Unified Single-Row Landing / Guest Header
  if (isLandingView || !userProfile) {
    return (
      <header
        dir="rtl"
        className="sticky top-0 z-40 bg-white/90 dark:bg-[#07111c]/92 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/90 shadow-2xs transition-colors"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-3">
          {/* Right (start in RTL): Wazan Logo */}
          <button
            type="button"
            onClick={() => (isLandingView ? scrollToLandingSection('hero') : onNavigate('landing'))}
            aria-label="وزان، الصفحة الرئيسية"
            className="cursor-pointer transition-transform motion-safe:hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 rounded-xl flex-shrink-0"
          >
            <WazanLogo size="md" />
          </button>

          {/* Center: Clean Section Navigation Links */}
          {isLandingView && (
            <nav
              aria-label="أقسام الصفحة الرئيسية"
              className="hidden lg:flex items-center justify-center gap-1"
            >
              {LANDING_NAV_SECTIONS.map((section) => {
                const isActive = activeLandingSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => scrollToLandingSection(section.id)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`relative px-3 py-2 min-h-[40px] rounded-xl text-sm transition-all duration-200 cursor-pointer select-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E6E] dark:focus-visible:ring-cyan-400 ${
                      isActive
                        ? 'text-[#0F6E6E] dark:text-[#22D3EE] font-black bg-[#0F6E6E]/8 dark:bg-cyan-500/10'
                        : 'text-[#475569] dark:text-slate-300 font-bold hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span>{section.label}</span>
                    {isActive && (
                      <span
                        className="absolute bottom-1 left-1/2 -translate-x-1/2 w-5 h-[2px] rounded-full bg-[#0F6E6E] dark:bg-[#22D3EE]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Left (end in RTL): Theme Toggle, Outline Login, Primary Teal Start CTA */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />

            {/* Subtle Outline CTA: تسجيل الدخول */}
            <button
              type="button"
              onClick={() => {
                if (onNavigateToAuth) onNavigateToAuth('login');
                else onNavigate('login');
              }}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 min-h-[42px] rounded-xl bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60 text-[#0F172A] dark:text-slate-200 border border-slate-300/90 dark:border-slate-700 hover:border-[#0F6E6E] dark:hover:border-cyan-400 text-xs sm:text-sm font-bold transition-all motion-safe:hover:scale-[1.02] active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400"
            >
              <LogIn className="w-4 h-4 text-[#0F6E6E] dark:text-cyan-400" aria-hidden="true" />
              <span className="hidden sm:inline">تسجيل الدخول</span>
              <span className="sm:hidden">دخول</span>
            </button>

            {/* Primary Filled Teal CTA: ابدأ الآن */}
            <button
              type="button"
              onClick={() => {
                if (onNavigateToAuth) onNavigateToAuth('signup');
                else onNavigate('login');
              }}
              className="flex items-center gap-1.5 px-4 sm:px-5 py-2 min-h-[42px] rounded-xl bg-[#0F6E6E] hover:bg-[#0B5454] dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-xs sm:text-sm font-black transition-all motion-safe:hover:scale-[1.03] active:scale-95 cursor-pointer shadow-md shadow-teal-900/15 hover:shadow-lg hover:shadow-teal-900/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E6E] dark:focus-visible:ring-cyan-400"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-200" aria-hidden="true" />
              <span>ابدأ الآن</span>
            </button>

            {/* Compact Mobile Menu Toggle for section links (< lg) */}
            {isLandingView && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? 'إغلاق قائمة الأقسام' : 'فتح قائمة الأقسام'}
                className="lg:hidden min-w-[42px] min-h-[42px] w-[42px] h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors hover:border-[#0F6E6E] dark:hover:border-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Section Drawer (only opens on click on < lg screens) */}
        {isLandingView && mobileMenuOpen && (
          <nav
            aria-label="أقسام الصفحة الرئيسية للجوال"
            className="lg:hidden border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-[#07111c]/95 backdrop-blur-md px-4 py-3 animate-fadeIn"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {LANDING_NAV_SECTIONS.map((section) => {
                const isActive = activeLandingSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => scrollToLandingSection(section.id)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0F6E6E] dark:bg-cyan-600 text-white font-black'
                        : 'bg-slate-100/80 dark:bg-slate-800/70 text-[#334155] dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                  >
                    {section.label}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>
    );
  }

  // 3. Authenticated inside app state
  return (
    <HeaderShell>
      {/* 1. Brand Logo Button */}
      <button
        type="button"
        onClick={() => onNavigate('dashboard')}
        aria-label="وزان، الصفحة الرئيسية"
        className="cursor-pointer transition-transform motion-safe:hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 rounded-xl flex-shrink-0"
      >
        <WazanLogo size="sm" />
      </button>

      {/* 7 & 9. Navigation Tabs with aria-label, aria-current, and responsive icon-collapse */}
      <nav aria-label="التنقل الرئيسي" className="flex items-center gap-1 sm:gap-1.5 md:gap-2">
        {NAV_ITEMS.filter((item) => item.inTopBar).map((item) => {
          const isActive =
            currentScreen === item.screen ||
            (item.screen === 'dashboard' && currentScreen === 'comparison') ||
            (item.screen === 'thirty_day_plan' && currentScreen === 'goals_matrix') ||
            (item.screen === 'onboarding' && currentScreen === 'advisor_chat');
          const isAssessmentTab = item.screen === 'onboarding';
          const hasBadge = isAssessmentTab && completedCount !== undefined && completedCount < 8;

          return (
            <button
              key={item.screen}
              type="button"
              onClick={() => onNavigate(item.screen)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.label}
              className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[44px] min-w-[44px] sm:min-w-0 rounded-xl text-xs font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400 ${
                isActive
                  ? 'bg-[#0B6E72] dark:bg-[#0891B2] text-white shadow-xs font-black'
                  : 'text-[#334155] dark:text-slate-300 hover:text-[#0B6E72] dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only sm:inline md:hidden">{item.shortLabel}</span>
              <span className="sr-only md:not-sr-only md:inline">{item.label}</span>

              {hasBadge && (
                <span
                  dir="ltr"
                  className="[unicode-bidi:isolate] text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 leading-none"
                  aria-label={`${completedCount} من 8 مكتمل`}
                >
                  {completedCount}/8
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Top Actions: Theme toggle, User badge, Reset & Sign out */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
        <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />

        <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 min-h-[44px] rounded-xl shadow-xs">
          <div className="w-6 h-6 rounded-lg bg-[#0B6E72]/15 dark:bg-cyan-500/20 border border-[#0B6E72]/20 dark:border-cyan-500/30 flex items-center justify-center text-xs text-[#0B6E72] dark:text-cyan-300 font-black">
            {Array.from(userProfile.name.trim())[0] ?? '؟'}
          </div>
          <span className="hidden sm:inline text-xs font-bold text-[#0F172A] dark:text-white leading-none">
            {userProfile.name}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowResetConfirm(true)}
          title="إعادة ضبط التقييم والبيانات"
          aria-label="إعادة ضبط التقييم والبيانات"
          className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E72] dark:focus-visible:ring-cyan-400"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onSignOut}
          title="تسجيل الخروج من الحساب"
          aria-label="تسجيل الخروج"
          className="flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-xl bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#475569] dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 hover:border-rose-200 dark:hover:border-rose-800/50 text-xs font-bold transition-all shadow-xs group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          <LogOut className="w-3.5 h-3.5 text-rose-500 motion-safe:group-hover:-translate-x-0.5 transition-transform" aria-hidden="true" />
          <span className="hidden sm:inline">تسجيل الخروج</span>
        </button>
      </div>

      <ConfirmDialog
        open={showResetConfirm}
        title="تأكيد إعادة تعيين التقييم"
        description="هل أنت متأكد من رغبتك في مسح كافة التقييمات والأهداف والبدء بحساب نظيف؟ لا يمكن التراجع عن هذا الإجراء بعد تنفيذه."
        confirmLabel="نعم، إعادة الضبط"
        cancelLabel="إلغاء والاحتفاظ بالبيانات"
        variant="danger"
        onConfirm={() => {
          setShowResetConfirm(false);
          onReset();
        }}
        onCancel={() => setShowResetConfirm(false)}
      />
    </HeaderShell>
  );
};
