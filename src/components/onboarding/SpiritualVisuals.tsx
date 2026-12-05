import React, { useEffect, useState } from 'react';
import { Feather, Wallet, Briefcase, Sparkles, BookOpen, Home, Users, Leaf, LucideIcon } from 'lucide-react';
import { AdvisorConfig, LifeAreaId } from '../../types/lifeBalance';

export const SPIRITUAL_PALETTE = {
  primary: '#0f766e',
  highlight: '#0284c7',
  tint: '#f0f9ff',
} as const;

export const FINANCIAL_PALETTE = {
  primary: '#059669',
  highlight: '#d97706',
  tint: '#ecfdf5',
} as const;

export const CAREER_PALETTE = {
  primary: '#1e3a8a',
  highlight: '#4f46e5',
  tint: '#eef2ff',
} as const;

export const PERSONAL_PALETTE = {
  primary: '#7c3aed',
  highlight: '#a78bfa',
  tint: '#f5f3ff',
} as const;

export const LEARNING_PALETTE = {
  primary: '#2563eb',
  highlight: '#06b6d4',
  tint: '#eff6ff',
} as const;

export const FAMILY_PALETTE = {
  primary: '#ea580c',
  highlight: '#fb923c',
  tint: '#fff7ed',
} as const;

export const SOCIAL_PALETTE = {
  primary: '#e11d48',
  highlight: '#f59e0b',
  tint: '#fff1f2',
} as const;

export const HEALTH_PALETTE = {
  primary: '#16a34a',
  highlight: '#34d399',
  tint: '#f0fdf4',
} as const;

export interface DomainVisualTheme {
  icon: LucideIcon;
  glowRgb: string;
  circleSurface: string;
  activeTabCircleSurface: string;
  dotGradient: string;
  activeTabClass: string;
  inactiveTabClass: string;
  progressWrapClass: string;
  progressChipClass: string;
  progressFillClass: string;
  stationBarClass: string;
  stationTitleClass: string;
  progressTrackClass: string;
  badgeClass: string;
  chatSurfaceClass: string;
  typingBoxClass: string;
  typingSpinnerClass: string;
  sidebarActiveClass: string;
  sidebarBorderColor: string;
}

const DOMAIN_VISUAL_THEMES: Partial<Record<LifeAreaId, DomainVisualTheme>> = {
  spiritual: {
    icon: Feather,
    glowRgb: '15, 118, 110',
    circleSurface:
      'bg-gradient-to-br from-[#f0f9ff] via-[#e0f2fe] to-[#ccfbf1] dark:from-[#0f766e]/40 dark:via-[#0284c7]/30 dark:to-[#0d2b38] text-[#0f766e] dark:text-[#7dd3fc] border border-[#0284c7]/25 dark:border-[#38bdf8]/35 ring-2 ring-[#0f766e]/20 dark:ring-[#0284c7]/25',
    activeTabCircleSurface:
      'bg-gradient-to-br from-white/25 to-[#f0f9ff]/20 text-white border border-white/35',
    dotGradient: 'linear-gradient(135deg, #0f766e 0%, #0284c7 100%)',
    activeTabClass:
      'bg-gradient-to-l from-[#0f766e] to-[#0284c7] text-white border-[#0f766e] dark:border-[#38bdf8]/60 shadow-sm ring-2 ring-[#0284c7]/25 dark:ring-[#38bdf8]/30',
    inactiveTabClass:
      'bg-[#f0f9ff]/80 dark:bg-[#0B1C25] text-[#0f766e] dark:text-[#bae6fd] border-[#0284c7]/20 dark:border-[#38bdf8]/20 hover:bg-[#f0f9ff] dark:hover:bg-[#102835]',
    progressWrapClass:
      'bg-[#f0f9ff] dark:bg-[#0B222D] border-[#0284c7]/25 dark:border-[#38bdf8]/25',
    progressChipClass:
      'text-[#0f766e] dark:text-[#7dd3fc] border-[#0284c7]/25 dark:border-[#38bdf8]/25',
    progressFillClass:
      'bg-gradient-to-l from-[#0f766e] to-[#0284c7] dark:from-[#14b8a6] dark:to-[#38bdf8]',
    stationBarClass:
      'bg-[#f0f9ff]/80 dark:bg-[#0A1E28] border-[#0284c7]/20 dark:border-[#38bdf8]/20',
    stationTitleClass: 'text-[#0f766e] dark:text-[#7dd3fc]',
    progressTrackClass: 'bg-[#e0f2fe] dark:bg-slate-800',
    badgeClass:
      'bg-[#f0f9ff] dark:bg-[#0c2734] text-[#0f766e] dark:text-[#7dd3fc] border-[#0284c7]/30 dark:border-[#38bdf8]/35',
    chatSurfaceClass: 'bg-[#f0f9ff]/65 dark:bg-[#07161e]/95',
    typingBoxClass:
      'bg-white/95 dark:bg-[#0c212b] border-[#0284c7]/25 dark:border-[#38bdf8]/30 text-[#0f766e] dark:text-[#bae6fd]',
    typingSpinnerClass: 'text-[#0284c7] dark:text-[#38bdf8]',
    sidebarActiveClass:
      'bg-[#f0f9ff] dark:bg-[#0B222D] border-[#0284c7]/40 dark:border-[#38bdf8]/40 shadow-xs',
    sidebarBorderColor: '#0f766e',
  },
  financial: {
    icon: Wallet,
    glowRgb: '5, 150, 105',
    circleSurface:
      'bg-gradient-to-br from-[#ecfdf5] via-[#d1fae5] to-[#fef3c7] dark:from-[#059669]/40 dark:via-[#10b981]/25 dark:to-[#d97706]/30 text-[#059669] dark:text-[#6ee7b7] border border-[#059669]/25 dark:border-[#fbbf24]/35 ring-2 ring-[#d97706]/20 dark:ring-[#059669]/30',
    activeTabCircleSurface:
      'bg-gradient-to-br from-white/25 to-[#ecfdf5]/20 text-white border border-white/35',
    dotGradient: 'linear-gradient(135deg, #059669 0%, #d97706 100%)',
    activeTabClass:
      'bg-gradient-to-l from-[#059669] to-[#d97706] text-white border-[#059669] dark:border-[#fbbf24]/60 shadow-sm ring-2 ring-[#d97706]/25 dark:ring-[#fbbf24]/30',
    inactiveTabClass:
      'bg-[#ecfdf5]/80 dark:bg-[#0A1F1A] text-[#059669] dark:text-[#a7f3d0] border-[#059669]/20 dark:border-[#10b981]/25 hover:bg-[#ecfdf5] dark:hover:bg-[#0f2c24]',
    progressWrapClass:
      'bg-[#ecfdf5] dark:bg-[#0A221B] border-[#059669]/25 dark:border-[#10b981]/30',
    progressChipClass:
      'text-[#059669] dark:text-[#6ee7b7] border-[#059669]/25 dark:border-[#10b981]/30',
    progressFillClass:
      'bg-gradient-to-l from-[#059669] to-[#d97706] dark:from-[#10b981] dark:to-[#fbbf24]',
    stationBarClass:
      'bg-[#ecfdf5]/80 dark:bg-[#091E18] border-[#059669]/20 dark:border-[#10b981]/25',
    stationTitleClass: 'text-[#059669] dark:text-[#6ee7b7]',
    progressTrackClass: 'bg-[#d1fae5] dark:bg-slate-800',
    badgeClass:
      'bg-[#ecfdf5] dark:bg-[#0c2920] text-[#059669] dark:text-[#fcd34d] border-[#d97706]/30 dark:border-[#fbbf24]/35',
    chatSurfaceClass: 'bg-[#ecfdf5]/65 dark:bg-[#071915]/95',
    typingBoxClass:
      'bg-white/95 dark:bg-[#0c221c] border-[#059669]/25 dark:border-[#fbbf24]/30 text-[#059669] dark:text-[#a7f3d0]',
    typingSpinnerClass: 'text-[#d97706] dark:text-[#fbbf24]',
    sidebarActiveClass:
      'bg-[#ecfdf5] dark:bg-[#0A221B] border-[#059669]/40 dark:border-[#10b981]/40 shadow-xs',
    sidebarBorderColor: '#059669',
  },
  career: {
    icon: Briefcase,
    glowRgb: '79, 70, 229',
    circleSurface:
      'bg-gradient-to-br from-[#eef2ff] via-[#e0e7ff] to-[#dbeafe] dark:from-[#1e3a8a]/50 dark:via-[#4f46e5]/35 dark:to-[#172554]/55 text-[#1e3a8a] dark:text-[#a5b4fc] border border-[#4f46e5]/25 dark:border-[#818cf8]/35 ring-2 ring-[#1e3a8a]/20 dark:ring-[#4f46e5]/30',
    activeTabCircleSurface:
      'bg-gradient-to-br from-white/25 to-[#eef2ff]/20 text-white border border-white/35',
    dotGradient: 'linear-gradient(135deg, #1e3a8a 0%, #4f46e5 100%)',
    activeTabClass:
      'bg-gradient-to-l from-[#1e3a8a] to-[#4f46e5] text-white border-[#1e3a8a] dark:border-[#818cf8]/60 shadow-sm ring-2 ring-[#4f46e5]/25 dark:ring-[#818cf8]/30',
    inactiveTabClass:
      'bg-[#eef2ff]/85 dark:bg-[#0F1730] text-[#1e3a8a] dark:text-[#c7d2fe] border-[#4f46e5]/20 dark:border-[#818cf8]/25 hover:bg-[#eef2ff] dark:hover:bg-[#172245]',
    progressWrapClass:
      'bg-[#eef2ff] dark:bg-[#0F1730] border-[#4f46e5]/25 dark:border-[#818cf8]/30',
    progressChipClass:
      'text-[#1e3a8a] dark:text-[#a5b4fc] border-[#4f46e5]/25 dark:border-[#818cf8]/30',
    progressFillClass:
      'bg-gradient-to-l from-[#1e3a8a] to-[#4f46e5] dark:from-[#6366f1] dark:to-[#818cf8]',
    stationBarClass:
      'bg-[#eef2ff]/80 dark:bg-[#0E152C] border-[#4f46e5]/20 dark:border-[#818cf8]/25',
    stationTitleClass: 'text-[#1e3a8a] dark:text-[#a5b4fc]',
    progressTrackClass: 'bg-[#e0e7ff] dark:bg-slate-800',
    badgeClass:
      'bg-[#eef2ff] dark:bg-[#161F42] text-[#1e3a8a] dark:text-[#c7d2fe] border-[#4f46e5]/30 dark:border-[#818cf8]/35',
    chatSurfaceClass: 'bg-[#eef2ff]/60 dark:bg-[#090F21]/95',
    typingBoxClass:
      'bg-white/95 dark:bg-[#111936] border-[#4f46e5]/25 dark:border-[#818cf8]/30 text-[#1e3a8a] dark:text-[#c7d2fe]',
    typingSpinnerClass: 'text-[#4f46e5] dark:text-[#818cf8]',
    sidebarActiveClass:
      'bg-[#eef2ff] dark:bg-[#0F1730] border-[#4f46e5]/40 dark:border-[#818cf8]/40 shadow-xs',
    sidebarBorderColor: '#1e3a8a',
  },
  personal: {
    icon: Sparkles,
    glowRgb: '124, 58, 237',
    circleSurface:
      'bg-gradient-to-br from-[#f5f3ff] via-[#ede9fe] to-[#ddd6fe] dark:from-[#7c3aed]/45 dark:via-[#a78bfa]/25 dark:to-[#4c1d95]/50 text-[#7c3aed] dark:text-[#ddd6fe] border border-[#a78bfa]/35 dark:border-[#c4b5fd]/35 ring-2 ring-[#7c3aed]/20 dark:ring-[#a78bfa]/25',
    activeTabCircleSurface:
      'bg-gradient-to-br from-white/25 to-[#f5f3ff]/20 text-white border border-white/35',
    dotGradient: 'linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)',
    activeTabClass:
      'bg-gradient-to-l from-[#7c3aed] to-[#a78bfa] text-white border-[#7c3aed] dark:border-[#c4b5fd]/60 shadow-sm ring-2 ring-[#a78bfa]/30 dark:ring-[#c4b5fd]/30',
    inactiveTabClass:
      'bg-[#f5f3ff]/85 dark:bg-[#19112E] text-[#7c3aed] dark:text-[#ddd6fe] border-[#a78bfa]/25 dark:border-[#a78bfa]/25 hover:bg-[#f5f3ff] dark:hover:bg-[#22173E]',
    progressWrapClass:
      'bg-[#f5f3ff] dark:bg-[#19112E] border-[#a78bfa]/30 dark:border-[#c4b5fd]/30',
    progressChipClass:
      'text-[#7c3aed] dark:text-[#ddd6fe] border-[#a78bfa]/30 dark:border-[#c4b5fd]/30',
    progressFillClass:
      'bg-gradient-to-l from-[#7c3aed] to-[#a78bfa] dark:from-[#8b5cf6] dark:to-[#c4b5fd]',
    stationBarClass:
      'bg-[#f5f3ff]/80 dark:bg-[#150F27] border-[#a78bfa]/25 dark:border-[#c4b5fd]/25',
    stationTitleClass: 'text-[#7c3aed] dark:text-[#ddd6fe]',
    progressTrackClass: 'bg-[#ede9fe] dark:bg-slate-800',
    badgeClass:
      'bg-[#f5f3ff] dark:bg-[#221840] text-[#7c3aed] dark:text-[#ddd6fe] border-[#a78bfa]/35 dark:border-[#c4b5fd]/35',
    chatSurfaceClass: 'bg-[#f5f3ff]/65 dark:bg-[#100B1E]/95',
    typingBoxClass:
      'bg-white/95 dark:bg-[#1A1230] border-[#a78bfa]/30 dark:border-[#c4b5fd]/30 text-[#7c3aed] dark:text-[#ddd6fe]',
    typingSpinnerClass: 'text-[#a78bfa] dark:text-[#c4b5fd]',
    sidebarActiveClass:
      'bg-[#f5f3ff] dark:bg-[#19112E] border-[#a78bfa]/45 dark:border-[#c4b5fd]/40 shadow-xs',
    sidebarBorderColor: '#7c3aed',
  },
  learning: {
    icon: BookOpen,
    glowRgb: '37, 99, 235',
    circleSurface:
      'bg-gradient-to-br from-[#eff6ff] via-[#dbeafe] to-[#cffafe] dark:from-[#2563eb]/45 dark:via-[#06b6d4]/25 dark:to-[#1e3a8a]/55 text-[#2563eb] dark:text-[#7dd3fc] border border-[#06b6d4]/30 dark:border-[#38bdf8]/35 ring-2 ring-[#2563eb]/20 dark:ring-[#06b6d4]/25',
    activeTabCircleSurface:
      'bg-gradient-to-br from-white/25 to-[#eff6ff]/20 text-white border border-white/35',
    dotGradient: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)',
    activeTabClass:
      'bg-gradient-to-l from-[#2563eb] to-[#06b6d4] text-white border-[#2563eb] dark:border-[#38bdf8]/60 shadow-sm ring-2 ring-[#06b6d4]/30 dark:ring-[#38bdf8]/30',
    inactiveTabClass:
      'bg-[#eff6ff]/85 dark:bg-[#0D1A2E] text-[#2563eb] dark:text-[#bae6fd] border-[#2563eb]/20 dark:border-[#06b6d4]/25 hover:bg-[#eff6ff] dark:hover:bg-[#132542]',
    progressWrapClass:
      'bg-[#eff6ff] dark:bg-[#0D1B2E] border-[#2563eb]/25 dark:border-[#06b6d4]/30',
    progressChipClass:
      'text-[#2563eb] dark:text-[#7dd3fc] border-[#2563eb]/25 dark:border-[#06b6d4]/30',
    progressFillClass:
      'bg-gradient-to-l from-[#2563eb] to-[#06b6d4] dark:from-[#3b82f6] dark:to-[#22d3ee]',
    stationBarClass:
      'bg-[#eff6ff]/80 dark:bg-[#0C1728] border-[#2563eb]/20 dark:border-[#06b6d4]/25',
    stationTitleClass: 'text-[#2563eb] dark:text-[#7dd3fc]',
    progressTrackClass: 'bg-[#dbeafe] dark:bg-slate-800',
    badgeClass:
      'bg-[#eff6ff] dark:bg-[#11223A] text-[#2563eb] dark:text-[#67e8f9] border-[#06b6d4]/30 dark:border-[#22d3ee]/35',
    chatSurfaceClass: 'bg-[#eff6ff]/65 dark:bg-[#081224]/95',
    typingBoxClass:
      'bg-white/95 dark:bg-[#0E1B31] border-[#2563eb]/25 dark:border-[#06b6d4]/30 text-[#2563eb] dark:text-[#bae6fd]',
    typingSpinnerClass: 'text-[#06b6d4] dark:text-[#22d3ee]',
    sidebarActiveClass:
      'bg-[#eff6ff] dark:bg-[#0D1B2E] border-[#2563eb]/40 dark:border-[#22d3ee]/40 shadow-xs',
    sidebarBorderColor: '#2563eb',
  },
  family: {
    icon: Home,
    glowRgb: '234, 88, 12',
    circleSurface:
      'bg-gradient-to-br from-[#fff7ed] via-[#ffedd5] to-[#fed7aa] dark:from-[#ea580c]/45 dark:via-[#fb923c]/25 dark:to-[#7c2d12]/50 text-[#ea580c] dark:text-[#fdba74] border border-[#fb923c]/35 dark:border-[#fb923c]/35 ring-2 ring-[#ea580c]/20 dark:ring-[#fb923c]/25',
    activeTabCircleSurface:
      'bg-gradient-to-br from-white/25 to-[#fff7ed]/20 text-white border border-white/35',
    dotGradient: 'linear-gradient(135deg, #ea580c 0%, #fb923c 100%)',
    activeTabClass:
      'bg-gradient-to-l from-[#ea580c] to-[#fb923c] text-white border-[#ea580c] dark:border-[#fdba74]/60 shadow-sm ring-2 ring-[#fb923c]/30 dark:ring-[#fb923c]/30',
    inactiveTabClass:
      'bg-[#fff7ed]/85 dark:bg-[#24140B] text-[#ea580c] dark:text-[#fed7aa] border-[#fb923c]/25 dark:border-[#fb923c]/25 hover:bg-[#fff7ed] dark:hover:bg-[#311A0E]',
    progressWrapClass:
      'bg-[#fff7ed] dark:bg-[#24140B] border-[#fb923c]/30 dark:border-[#fb923c]/30',
    progressChipClass:
      'text-[#ea580c] dark:text-[#fdba74] border-[#fb923c]/30 dark:border-[#fb923c]/30',
    progressFillClass:
      'bg-gradient-to-l from-[#ea580c] to-[#fb923c] dark:from-[#f97316] dark:to-[#fdba74]',
    stationBarClass:
      'bg-[#fff7ed]/80 dark:bg-[#1F120A] border-[#fb923c]/25 dark:border-[#fb923c]/25',
    stationTitleClass: 'text-[#ea580c] dark:text-[#fdba74]',
    progressTrackClass: 'bg-[#ffedd5] dark:bg-slate-800',
    badgeClass:
      'bg-[#fff7ed] dark:bg-[#2E190D] text-[#ea580c] dark:text-[#fdba74] border-[#fb923c]/35 dark:border-[#fb923c]/35',
    chatSurfaceClass: 'bg-[#fff7ed]/65 dark:bg-[#180E08]/95',
    typingBoxClass:
      'bg-white/95 dark:bg-[#24150D] border-[#fb923c]/30 dark:border-[#fb923c]/30 text-[#ea580c] dark:text-[#fed7aa]',
    typingSpinnerClass: 'text-[#fb923c] dark:text-[#fdba74]',
    sidebarActiveClass:
      'bg-[#fff7ed] dark:bg-[#24140B] border-[#fb923c]/45 dark:border-[#fdba74]/40 shadow-xs',
    sidebarBorderColor: '#ea580c',
  },
  social: {
    icon: Users,
    glowRgb: '225, 29, 72',
    circleSurface:
      'bg-gradient-to-br from-[#fff1f2] via-[#ffe4e6] to-[#fef3c7] dark:from-[#e11d48]/40 dark:via-[#f59e0b]/25 dark:to-[#881337]/50 text-[#e11d48] dark:text-[#fda4af] border border-[#f59e0b]/30 dark:border-[#fda4af]/35 ring-2 ring-[#e11d48]/20 dark:ring-[#f59e0b]/25',
    activeTabCircleSurface:
      'bg-gradient-to-br from-white/25 to-[#fff1f2]/20 text-white border border-white/35',
    dotGradient: 'linear-gradient(135deg, #e11d48 0%, #f59e0b 100%)',
    activeTabClass:
      'bg-gradient-to-l from-[#e11d48] to-[#f59e0b] text-white border-[#e11d48] dark:border-[#fda4af]/60 shadow-sm ring-2 ring-[#f59e0b]/30 dark:ring-[#fda4af]/30',
    inactiveTabClass:
      'bg-[#fff1f2]/85 dark:bg-[#260D15] text-[#e11d48] dark:text-[#fecdd3] border-[#e11d48]/20 dark:border-[#fda4af]/25 hover:bg-[#fff1f2] dark:hover:bg-[#34121C]',
    progressWrapClass:
      'bg-[#fff1f2] dark:bg-[#260D15] border-[#e11d48]/25 dark:border-[#fda4af]/30',
    progressChipClass:
      'text-[#e11d48] dark:text-[#fda4af] border-[#e11d48]/25 dark:border-[#fda4af]/30',
    progressFillClass:
      'bg-gradient-to-l from-[#e11d48] to-[#f59e0b] dark:from-[#f43f5e] dark:to-[#fbbf24]',
    stationBarClass:
      'bg-[#fff1f2]/80 dark:bg-[#200B12] border-[#e11d48]/20 dark:border-[#fda4af]/25',
    stationTitleClass: 'text-[#e11d48] dark:text-[#fda4af]',
    progressTrackClass: 'bg-[#ffe4e6] dark:bg-slate-800',
    badgeClass:
      'bg-[#fff1f2] dark:bg-[#2F101A] text-[#e11d48] dark:text-[#fcd34d] border-[#f59e0b]/35 dark:border-[#fda4af]/35',
    chatSurfaceClass: 'bg-[#fff1f2]/60 dark:bg-[#19080E]/95',
    typingBoxClass:
      'bg-white/95 dark:bg-[#260D15] border-[#e11d48]/25 dark:border-[#fda4af]/30 text-[#e11d48] dark:text-[#fecdd3]',
    typingSpinnerClass: 'text-[#f59e0b] dark:text-[#fbbf24]',
    sidebarActiveClass:
      'bg-[#fff1f2] dark:bg-[#260D15] border-[#e11d48]/40 dark:border-[#fda4af]/40 shadow-xs',
    sidebarBorderColor: '#e11d48',
  },
  health: {
    icon: Leaf,
    glowRgb: '22, 163, 74',
    circleSurface:
      'bg-gradient-to-br from-[#f0fdf4] via-[#dcfce7] to-[#d1fae5] dark:from-[#16a34a]/40 dark:via-[#34d399]/25 dark:to-[#14532d]/55 text-[#16a34a] dark:text-[#6ee7b7] border border-[#34d399]/35 dark:border-[#6ee7b7]/35 ring-2 ring-[#16a34a]/20 dark:ring-[#34d399]/25',
    activeTabCircleSurface:
      'bg-gradient-to-br from-white/25 to-[#f0fdf4]/20 text-white border border-white/35',
    dotGradient: 'linear-gradient(135deg, #16a34a 0%, #34d399 100%)',
    activeTabClass:
      'bg-gradient-to-l from-[#16a34a] to-[#34d399] text-white border-[#16a34a] dark:border-[#6ee7b7]/60 shadow-sm ring-2 ring-[#34d399]/30 dark:ring-[#6ee7b7]/30',
    inactiveTabClass:
      'bg-[#f0fdf4]/85 dark:bg-[#0B2214] text-[#16a34a] dark:text-[#bbf7d0] border-[#16a34a]/20 dark:border-[#34d399]/25 hover:bg-[#f0fdf4] dark:hover:bg-[#10301D]',
    progressWrapClass:
      'bg-[#f0fdf4] dark:bg-[#0B2214] border-[#16a34a]/25 dark:border-[#34d399]/30',
    progressChipClass:
      'text-[#16a34a] dark:text-[#6ee7b7] border-[#16a34a]/25 dark:border-[#34d399]/30',
    progressFillClass:
      'bg-gradient-to-l from-[#16a34a] to-[#34d399] dark:from-[#22c55e] dark:to-[#6ee7b7]',
    stationBarClass:
      'bg-[#f0fdf4]/80 dark:bg-[#0A1E12] border-[#16a34a]/20 dark:border-[#34d399]/25',
    stationTitleClass: 'text-[#16a34a] dark:text-[#6ee7b7]',
    progressTrackClass: 'bg-[#dcfce7] dark:bg-slate-800',
    badgeClass:
      'bg-[#f0fdf4] dark:bg-[#0E2918] text-[#16a34a] dark:text-[#6ee7b7] border-[#34d399]/35 dark:border-[#6ee7b7]/35',
    chatSurfaceClass: 'bg-[#f0fdf4]/65 dark:bg-[#07180F]/95',
    typingBoxClass:
      'bg-white/95 dark:bg-[#0B2214] border-[#16a34a]/25 dark:border-[#34d399]/30 text-[#16a34a] dark:text-[#bbf7d0]',
    typingSpinnerClass: 'text-[#34d399] dark:text-[#6ee7b7]',
    sidebarActiveClass:
      'bg-[#f0fdf4] dark:bg-[#0B2214] border-[#16a34a]/40 dark:border-[#6ee7b7]/40 shadow-xs',
    sidebarBorderColor: '#16a34a',
  },
};

export function getDomainVisualTheme(areaId?: LifeAreaId): DomainVisualTheme | null {
  if (!areaId) return null;
  return DOMAIN_VISUAL_THEMES[areaId] || null;
}

type AvatarSize = 'tab' | 'sm' | 'md' | 'lg' | 'xl';

interface AdvisorAvatarBadgeProps {
  advisor: Pick<AdvisorConfig, 'id' | 'themeColor' | 'avatarSvg'>;
  size?: AvatarSize;
  isActiveTab?: boolean;
  isBreathing?: boolean;
  showOnlineDot?: boolean;
  dotBorderClassName?: string;
}

const SIZE_CLASSES: Record<
  AvatarSize,
  { box: string; icon: string; emoji: string; roundedDefault: string; dot: string }
> = {
  tab: {
    box: 'w-6 h-6',
    icon: 'w-3.5 h-3.5',
    emoji: 'text-sm',
    roundedDefault: 'rounded-lg',
    dot: 'w-2 h-2',
  },
  sm: {
    box: 'w-8 h-8',
    icon: 'w-4 h-4',
    emoji: 'text-sm',
    roundedDefault: 'rounded-xl',
    dot: 'w-2.5 h-2.5',
  },
  md: {
    box: 'w-10 h-10',
    icon: 'w-5 h-5',
    emoji: 'text-xl',
    roundedDefault: 'rounded-xl',
    dot: 'w-3 h-3',
  },
  lg: {
    box: 'w-11 h-11',
    icon: 'w-5 h-5',
    emoji: 'text-2xl',
    roundedDefault: 'rounded-2xl',
    dot: 'w-3 h-3',
  },
  xl: {
    box: 'w-20 h-20',
    icon: 'w-9 h-9',
    emoji: 'text-4xl',
    roundedDefault: 'rounded-3xl',
    dot: 'w-3.5 h-3.5',
  },
};

/**
 * Renders the advisor's avatar. Domains with custom visual themes (e.g. Spiritual & Financial)
 * render a minimalist SVG icon inside a circular gradient container instead of raw emojis.
 */
export const AdvisorAvatarBadge: React.FC<AdvisorAvatarBadgeProps> = ({
  advisor,
  size = 'lg',
  isActiveTab = false,
  isBreathing = false,
  showOnlineDot = false,
  dotBorderClassName = 'border-white dark:border-[#0E1D24]',
}) => {
  const cfg = SIZE_CLASSES[size];
  const domainTheme = getDomainVisualTheme(advisor.id);

  if (domainTheme) {
    const IconComponent = domainTheme.icon;
    const circleSurface = isActiveTab
      ? domainTheme.activeTabCircleSurface
      : domainTheme.circleSurface;

    return (
      <div
        className={`${cfg.box} rounded-full flex items-center justify-center flex-shrink-0 relative shadow-xs consultant-avatar-glow ${circleSurface} ${
          isBreathing ? 'is-thinking' : ''
        }`}
        style={{ '--consultant-glow-rgb': domainTheme.glowRgb } as React.CSSProperties}
        aria-hidden="true"
      >
        <IconComponent className={cfg.icon} strokeWidth={1.9} />
        {showOnlineDot && (
          <span
            className={`absolute -bottom-0.5 -right-0.5 ${cfg.dot} rounded-full border-2 ${dotBorderClassName}`}
            style={{ background: domainTheme.dotGradient }}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={`${cfg.box} ${cfg.roundedDefault} flex items-center justify-center ${cfg.emoji} flex-shrink-0 shadow-xs border border-black/5 dark:border-white/10 relative`}
      style={{ backgroundColor: `${advisor.themeColor}18` }}
      aria-hidden="true"
    >
      {advisor.avatarSvg}
      {showOnlineDot && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 ${cfg.dot} rounded-full border-2 ${dotBorderClassName}`}
          style={{ backgroundColor: advisor.themeColor }}
        />
      )}
    </div>
  );
};

const WATERMARK_LAYER_STYLE: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  zIndex: 0,
  overflow: 'hidden',
};

/**
 * Corner-anchored thin stroke-based SVG artwork per dimension (0.045 opacity, smooth 0.4s ease fade).
 * Anchored softly to the top-right and bottom-left corners suited for RTL chat containers.
 */
const DOMAIN_WATERMARK_ARTWORK: Record<LifeAreaId, React.ReactNode> = {
  spiritual: (
    <>
      <svg
        className="absolute top-0 right-0 w-72 h-72 sm:w-96 sm:h-96"
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M 320 40 C 240 55, 190 110, 145 170 C 105 225, 60 265, 10 285" stroke="#0f766e" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M 320 82 C 250 95, 210 142, 168 195 C 132 240, 88 278, 35 302" stroke="#0284c7" strokeWidth="1.25" strokeLinecap="round" />
        <path d="M 320 124 C 262 135, 228 175, 192 220 C 160 260, 122 290, 72 312" stroke="#0f766e" strokeWidth="1.1" strokeLinecap="round" strokeDasharray="5 6" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 w-80 h-64 sm:w-[26rem] sm:h-72"
        viewBox="0 0 360 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M -10 115 C 65 85, 130 145, 205 120 C 265 100, 310 135, 350 175" stroke="#0284c7" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M -10 158 C 72 130, 138 188, 212 162 C 272 142, 315 178, 355 215" stroke="#0f766e" strokeWidth="1.25" strokeLinecap="round" />
        <path d="M -10 202 C 80 176, 148 228, 220 204 C 278 186, 318 216, 355 248" stroke="#0284c7" strokeWidth="1.15" strokeLinecap="round" />
      </svg>
    </>
  ),
  financial: (
    <>
      <svg
        className="absolute top-0 right-0 w-72 h-72 sm:w-88 sm:h-88"
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="finCornerGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" stroke="#059669" strokeWidth="0.9" />
          </pattern>
        </defs>
        <rect x="64" y="16" width="240" height="200" fill="url(#finCornerGrid)" />
        <line x1="72" y1="184" x2="296" y2="56" stroke="#d97706" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="72" y1="120" x2="296" y2="120" stroke="#059669" strokeWidth="1.1" strokeDasharray="6 6" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 w-80 h-64 sm:w-[26rem] sm:h-72"
        viewBox="0 0 360 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M 16 226 L 88 184 L 146 196 L 216 128 L 274 140 L 336 68" stroke="#059669" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M 16 244 L 98 210 L 158 218 L 228 164 L 284 172 L 336 112" stroke="#d97706" strokeWidth="1.25" strokeDasharray="5 6" strokeLinecap="round" />
        <line x1="16" y1="154" x2="320" y2="154" stroke="#059669" strokeWidth="1" strokeDasharray="8 8" />
        <circle cx="216" cy="128" r="4.5" stroke="#059669" strokeWidth="1.4" />
        <circle cx="336" cy="68" r="5" stroke="#d97706" strokeWidth="1.4" />
      </svg>
    </>
  ),
  career: (
    <>
      <svg
        className="absolute top-0 right-0 w-72 h-72 sm:w-88 sm:h-88"
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <line x1="90" y1="290" x2="310" y2="20" stroke="#1e3a8a" strokeWidth="1.35" strokeLinecap="round" />
        <line x1="145" y1="305" x2="320" y2="88" stroke="#4f46e5" strokeWidth="1.2" strokeLinecap="round" />
        <line x1="40" y1="265" x2="275" y2="-10" stroke="#4f46e5" strokeWidth="1.1" strokeDasharray="5 6" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 w-80 h-64 sm:w-[26rem] sm:h-72"
        viewBox="0 0 360 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M 16 236 H 82 V 192 H 152 V 148 H 222 V 104 H 292 V 56 H 346" stroke="#1e3a8a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M 38 250 H 104 V 212 H 174 V 172 H 244 V 132 H 314 V 92 H 352" stroke="#4f46e5" strokeWidth="1.2" strokeDasharray="6 6" strokeLinejoin="round" />
        <line x1="16" y1="236" x2="292" y2="56" stroke="#4f46e5" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    </>
  ),
  personal: (
    <>
      <svg
        className="absolute top-0 right-0 w-72 h-72 sm:w-88 sm:h-88"
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="250" cy="68" r="56" stroke="#7c3aed" strokeWidth="1.3" />
        <circle cx="250" cy="68" r="98" stroke="#a78bfa" strokeWidth="1.2" strokeDasharray="5 6" />
        <circle cx="250" cy="68" r="144" stroke="#7c3aed" strokeWidth="1.1" />
        <path d="M 152 68 L 155 75 L 162 78 L 155 81 L 152 88 L 149 81 L 142 78 L 149 75 Z" stroke="#a78bfa" strokeWidth="1.2" />
        <path d="M 218 196 L 220 201 L 225 203 L 220 205 L 218 210 L 216 205 L 211 203 L 216 201 Z" stroke="#7c3aed" strokeWidth="1.1" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 w-80 h-64 sm:w-96 sm:h-72"
        viewBox="0 0 340 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="72" cy="196" r="52" stroke="#a78bfa" strokeWidth="1.25" />
        <circle cx="72" cy="196" r="96" stroke="#7c3aed" strokeWidth="1.2" strokeDasharray="6 6" />
        <circle cx="72" cy="196" r="142" stroke="#a78bfa" strokeWidth="1.1" />
        <ellipse cx="72" cy="196" rx="164" ry="72" transform="rotate(-18 72 196)" stroke="#7c3aed" strokeWidth="1.15" />
        <path d="M 188 122 L 191 129 L 198 132 L 191 135 L 188 142 L 185 135 L 178 132 L 185 129 Z" stroke="#7c3aed" strokeWidth="1.2" />
      </svg>
    </>
  ),
  learning: (
    <>
      <svg
        className="absolute top-0 right-0 w-72 h-72 sm:w-88 sm:h-88"
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Minimalist connected knowledge nodes */}
        <path d="M 96 64 L 174 36 L 246 94 L 292 48 M 174 36 L 154 128 L 246 94 L 268 176" stroke="#2563eb" strokeWidth="1.25" strokeDasharray="5 5" />
        <circle cx="96" cy="64" r="4.5" stroke="#2563eb" strokeWidth="1.35" />
        <circle cx="174" cy="36" r="5" stroke="#06b6d4" strokeWidth="1.35" />
        <circle cx="246" cy="94" r="5.5" stroke="#2563eb" strokeWidth="1.35" />
        <circle cx="292" cy="48" r="4" stroke="#06b6d4" strokeWidth="1.3" />
        <circle cx="154" cy="128" r="4.5" stroke="#06b6d4" strokeWidth="1.3" />
        <circle cx="268" cy="176" r="4.5" stroke="#2563eb" strokeWidth="1.3" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 w-80 h-60 sm:w-96 sm:h-68"
        viewBox="0 0 360 250"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Abstract open-book curves */}
        <path d="M 20 176 C 74 134, 128 134, 180 176 C 232 134, 286 134, 340 176" stroke="#2563eb" strokeWidth="1.45" strokeLinecap="round" />
        <path d="M 32 204 C 82 164, 132 164, 180 204 C 228 164, 278 164, 328 204" stroke="#06b6d4" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M 46 228 C 90 194, 136 194, 180 228 C 224 194, 270 194, 314 228" stroke="#2563eb" strokeWidth="1.15" strokeLinecap="round" />
        <line x1="180" y1="148" x2="180" y2="236" stroke="#06b6d4" strokeWidth="1.2" strokeDasharray="4 5" />
      </svg>
    </>
  ),
  family: (
    <>
      <svg
        className="absolute top-0 right-0 w-72 h-72 sm:w-88 sm:h-88"
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <ellipse cx="238" cy="84" rx="84" ry="52" transform="rotate(-14 238 84)" stroke="#ea580c" strokeWidth="1.3" />
        <ellipse cx="238" cy="84" rx="54" ry="34" transform="rotate(-14 238 84)" stroke="#fb923c" strokeWidth="1.2" strokeDasharray="5 5" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 w-80 h-64 sm:w-[26rem] sm:h-72"
        viewBox="0 0 360 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M 16 258 C 16 112, 186 112, 186 258" stroke="#ea580c" strokeWidth="1.45" strokeLinecap="round" />
        <path d="M 92 258 C 92 84, 276 84, 276 258" stroke="#fb923c" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M 176 258 C 176 126, 344 126, 344 258" stroke="#ea580c" strokeWidth="1.2" strokeDasharray="6 6" />
      </svg>
    </>
  ),
  social: (
    <>
      <svg
        className="absolute top-0 right-0 w-72 h-72 sm:w-88 sm:h-88"
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M 82 78 Q 165 24 236 92 T 306 72" stroke="#e11d48" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M 118 148 Q 192 92 276 164" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="5 6" strokeLinecap="round" />
        <circle cx="82" cy="78" r="4.5" stroke="#e11d48" strokeWidth="1.3" />
        <circle cx="236" cy="92" r="5.5" stroke="#f59e0b" strokeWidth="1.3" />
        <circle cx="192" cy="118" r="4" stroke="#e11d48" strokeWidth="1.2" />
        <circle cx="276" cy="164" r="4.5" stroke="#f59e0b" strokeWidth="1.3" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 w-80 h-64 sm:w-[26rem] sm:h-72"
        viewBox="0 0 360 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M 24 148 Q 110 82 184 146 T 334 134" stroke="#e11d48" strokeWidth="1.35" strokeLinecap="round" />
        <path d="M 46 218 Q 154 148 272 214" stroke="#f59e0b" strokeWidth="1.25" strokeDasharray="6 6" strokeLinecap="round" />
        <path d="M 92 122 L 154 182 L 244 134" stroke="#e11d48" strokeWidth="1.1" strokeDasharray="4 6" />
        <circle cx="24" cy="148" r="4.5" stroke="#e11d48" strokeWidth="1.3" />
        <circle cx="184" cy="146" r="5.5" stroke="#f59e0b" strokeWidth="1.3" />
        <circle cx="334" cy="134" r="4.5" stroke="#e11d48" strokeWidth="1.3" />
        <circle cx="154" cy="182" r="4.5" stroke="#f59e0b" strokeWidth="1.3" />
      </svg>
    </>
  ),
  health: (
    <>
      <svg
        className="absolute top-0 right-0 w-72 h-72 sm:w-88 sm:h-88"
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Minimalist botanical leaf veins */}
        <path d="M 296 24 C 232 68, 174 128, 114 214" stroke="#16a34a" strokeWidth="1.45" strokeLinecap="round" />
        <path d="M 244 64 C 204 54, 170 68, 146 94 M 204 104 C 164 96, 132 114, 110 144 M 164 148 C 128 144, 102 162, 84 192" stroke="#34d399" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M 244 64 C 254 102, 240 136, 214 162 M 204 104 C 212 142, 196 176, 168 202" stroke="#16a34a" strokeWidth="1.15" strokeLinecap="round" strokeDasharray="5 5" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 w-80 h-60 sm:w-[26rem] sm:h-68"
        viewBox="0 0 360 240"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Gentle smooth vitality pulse wave */}
        <path
          d="M 0 156 H 82 C 94 156, 100 120, 112 120 C 124 120, 130 184, 142 184 C 154 184, 162 96, 176 96 C 190 96, 196 176, 210 176 C 222 176, 228 142, 240 142 C 250 142, 256 156, 268 156 H 352"
          stroke="#16a34a"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 0 192 H 126 C 142 192, 152 166, 168 166 C 184 166, 194 206, 212 206 C 228 206, 238 192, 254 192 H 352"
          stroke="#34d399"
          strokeWidth="1.15"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
      </svg>
    </>
  ),
};

const ALL_AREA_IDS: LifeAreaId[] = [
  'spiritual',
  'financial',
  'career',
  'personal',
  'learning',
  'family',
  'social',
  'health',
];

/**
 * Dynamic, ultra-subtle inline SVG chat background watermark (`0.045` opacity, `pointer-events: none`, `z-index: 0`)
 * softly anchored to the top-right and bottom-left RTL corners with a smooth `opacity 0.4s ease` transition.
 */
export const DomainChatWatermark: React.FC<{ advisorId: LifeAreaId }> = ({ advisorId }) => {
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    const frameId = requestAnimationFrame(() => setHasMounted(true));
    return () => cancelAnimationFrame(frameId);
  }, []);

  return (
    <div style={WATERMARK_LAYER_STYLE} aria-hidden="true" className="select-none">
      {ALL_AREA_IDS.map((areaId) => {
        const isActive = hasMounted && advisorId === areaId;
        return (
          <div
            key={areaId}
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              opacity: isActive ? 0.045 : 0,
              transition: 'opacity 0.4s ease',
            }}
          >
            {DOMAIN_WATERMARK_ARTWORK[areaId]}
          </div>
        );
      })}
    </div>
  );
};

export const SpiritualWaveWatermark: React.FC = () => (
  <DomainChatWatermark advisorId="spiritual" />
);
export const FinancialBalanceWatermark: React.FC = () => (
  <DomainChatWatermark advisorId="financial" />
);
export const CareerArchitecturalWatermark: React.FC = () => (
  <DomainChatWatermark advisorId="career" />
);
export const PersonalOrbitWatermark: React.FC = () => (
  <DomainChatWatermark advisorId="personal" />
);
export const LearningBookWatermark: React.FC = () => (
  <DomainChatWatermark advisorId="learning" />
);
export const FamilyWarmArchesWatermark: React.FC = () => (
  <DomainChatWatermark advisorId="family" />
);
export const SocialCommunityWatermark: React.FC = () => (
  <DomainChatWatermark advisorId="social" />
);
export const HealthVitalityWatermark: React.FC = () => (
  <DomainChatWatermark advisorId="health" />
);
