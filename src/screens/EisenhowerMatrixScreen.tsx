import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  Compass,
  Plus,
} from 'lucide-react';
import { ADVISORS_LIST } from '../data/advisorsData';
import {
  DirectorSummaryReport,
  EisenhowerGoalItem,
  EisenhowerQuadrant,
  GoalTimeframe,
  LifeAreaId,
  UserProfile,
} from '../types/lifeBalance';
import {
  buildSessionGroundedInitialGoals,
  computeEisenhowerProgressStats,
  generateAgent11Suggestions,
  getLowestEvaluatedDomain,
  EisenhowerSuggestionItem,
  mapDomainNameToAreaId,
} from '../utils/eisenhowerAgent';
import { localizeDomainText } from '../utils/arabicDomainLabels';
import {
  INITIAL_EISENHOWER_GOALS,
  EisenhowerHeader,
  EisenhowerQuickFocusBar,
  EisenhowerSuggestionsSection,
  EisenhowerQuadrantCard,
  EisenhowerTaskModal,
  EisenhowerFilterBar,
  EisenhowerStatusFilter,
  EisenhowerSourceFilter,
} from '../components/eisenhower';
import { DailyPulseCard, CompletionRewardToast } from '../components/reminders';
import {
  buildCompletionRewardNote,
  buildEisenhowerDailyPulse,
  CompletionRewardNote,
  isWithinQuietHours,
  loadReminderPreferences,
  maybeSendSoftBrowserNotification,
  ReminderPreferences,
  saveReminderPreferences,
} from '../utils/empatheticReminders';

// Re-export INITIAL_EISENHOWER_GOALS for external backwards compatibility
export { INITIAL_EISENHOWER_GOALS };

interface EisenhowerMatrixScreenProps {
  goals?: EisenhowerGoalItem[];
  onUpdateGoals?: (goals: EisenhowerGoalItem[]) => void;
  directorReport?: DirectorSummaryReport | null;
  scores?: Record<LifeAreaId, number>;
  completedStations?: number;
  userProfile?: UserProfile | null;
  onNavigateToAssessment?: () => void;
  onNavigateToDirector?: () => void;
  theme?: 'light' | 'dark';
}

export const EisenhowerMatrixScreen: React.FC<EisenhowerMatrixScreenProps> = ({
  goals: propGoals,
  onUpdateGoals,
  directorReport,
  scores,
  completedStations,
  userProfile,
  onNavigateToAssessment,
  onNavigateToDirector: _onNavigateToDirector,
  theme: _theme = 'light',
}) => {
  const hasEvaluatedAssessment =
    completedStations !== undefined
      ? completedStations > 0
      : Boolean(directorReport || getLowestEvaluatedDomain(scores));

  const [goals, setGoals] = useState<EisenhowerGoalItem[]>(() => {
    if (propGoals && propGoals.length > 0) return propGoals;
    try {
      const stored = localStorage.getItem('wazan_eisenhower_goals');
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return hasEvaluatedAssessment
      ? buildSessionGroundedInitialGoals(directorReport, scores, userProfile)
      : [];
  });

  const [statusFilter, setStatusFilter] = useState<EisenhowerStatusFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<EisenhowerSourceFilter>('all');
  const [domainFilter, setDomainFilter] = useState<LifeAreaId | 'all'>('all');

  const [activeTimeframe, setActiveTimeframe] = useState<GoalTimeframe>(() => {
    try {
      const stored = localStorage.getItem('wazan_eisenhower_timeframe');
      if (stored === 'daily' || stored === 'weekly' || stored === 'monthly' || stored === 'yearly') {
        return stored;
      }
    } catch (e) {
      // ignore
    }
    return 'weekly';
  });

  // Sync activeTimeframe to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('wazan_eisenhower_timeframe', activeTimeframe);
    } catch (e) {
      // ignore
    }
  }, [activeTimeframe]);

  // Sync propGoals when updated externally or cleared on full reset
  React.useEffect(() => {
    if (Array.isArray(propGoals)) {
      if (propGoals.length > 0) {
        setGoals(propGoals);
        try {
          localStorage.setItem('wazan_eisenhower_goals', JSON.stringify(propGoals));
        } catch {
          // ignore
        }
      } else {
        try {
          const stored = localStorage.getItem('wazan_eisenhower_goals');
          if (!stored || stored === '[]') {
            setGoals([]);
          }
        } catch {
          setGoals([]);
        }
      }
    }
  }, [propGoals]);

  // Drag and drop state
  const [draggedGoalId, setDraggedGoalId] = useState<string | null>(null);
  const [dragOverQuadrant, setDragOverQuadrant] = useState<EisenhowerQuadrant | null>(null);

  // New goal form modal / state
  const lowestInitialDomain = getLowestEvaluatedDomain(scores)?.areaId || 'personal';
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newQuadrant, setNewQuadrant] = useState<EisenhowerQuadrant>('q2_important_not_urgent');
  const [newAreaId, setNewAreaId] = useState<LifeAreaId>(lowestInitialDomain);

  // Quick Manual Focus & Priorities states
  const [quickManualTitle, setQuickManualTitle] = useState('');
  const [quickManualQuadrant, setQuickManualQuadrant] = useState<EisenhowerQuadrant>('q2_important_not_urgent');
  const [quickManualAreaId, setQuickManualAreaId] = useState<LifeAreaId>(lowestInitialDomain);
  const [quickManualIsFocus, setQuickManualIsFocus] = useState(false);

  // Inline Quick Add inputs for each of the 4 quadrants
  const [inlineInputs, setInlineInputs] = useState<Record<EisenhowerQuadrant, string>>({
    q1_urgent_important: '',
    q2_important_not_urgent: '',
    q3_urgent_not_important: '',
    q4_not_urgent_not_important: '',
  });

  // Agent 11 Suggestions state (derived from Agent 9 & Agent 10)
  const [suggestions, setSuggestions] = useState<EisenhowerSuggestionItem[]>([]);
  const [isSuggestionsCollapsed, setIsSuggestionsCollapsed] = useState(false);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [editingSuggestion, setEditingSuggestion] = useState<EisenhowerSuggestionItem | null>(null);
  const [editingGoal, setEditingGoal] = useState<EisenhowerGoalItem | null>(null);
  const [dismissedSuggestionIds, setDismissedSuggestionIds] = useState<Set<string>>(new Set());
  const [notificationToast, setNotificationToast] = useState<{ message: string; type: 'success' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' = 'success') => {
    setNotificationToast({ message, type });
    setTimeout(() => {
      setNotificationToast(null);
    }, 3500);
  };

  // Generate initial suggestions only after at least one station is completed
  useEffect(() => {
    if (!hasEvaluatedAssessment) {
      setSuggestions([]);
      return;
    }
    const generated = generateAgent11Suggestions(directorReport, scores, goals);
    setSuggestions(generated.filter((s) => !dismissedSuggestionIds.has(s.id)));
  }, [directorReport, scores, hasEvaluatedAssessment]);

  // Direct addition of a suggestion to the matrix
  const handleAddSuggestionDirectly = (sug: EisenhowerSuggestionItem) => {
    const newGoal: EisenhowerGoalItem = {
      id: `goal_sug_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: sug.title,
      quadrant: sug.quadrant,
      timeframe: sug.timeframe,
      areaId: sug.areaId,
      completed: false,
      source: 'advisor',
      advisorName: sug.sourceAgentName,
      note: sug.rationale,
      createdAt: new Date().toISOString(),
    };

    const updated = [newGoal, ...goals];
    updateAllGoals(updated);
    setSuggestions((prev) => prev.filter((item) => item.id !== sug.id));
    showToast(`تمت إضافة الهدف إلى ${localizeDomainText(sug.quadrantLabel)} بنجاح!`, 'success');
  };

  // Manual customization of a suggestion before adding
  const handleCustomizeSuggestion = (sug: EisenhowerSuggestionItem) => {
    setNewTitle(sug.title);
    setNewNote(sug.rationale || '');
    setNewQuadrant(sug.quadrant);
    setNewAreaId(sug.areaId);
    setActiveTimeframe(sug.timeframe);
    setEditingSuggestion(sug);
    setShowAddModal(true);
  };

  // Dismiss a suggestion
  const handleDismissSuggestion = (id: string) => {
    setSuggestions((prev) => prev.filter((s) => s.id !== id));
    setDismissedSuggestionIds((prev) => new Set([...prev, id]));
    showToast('تم استبعاد الاقتراح من القائمة', 'info');
  };

  // Refresh suggestions (tries server endpoint then fallback to local generator)
  const handleRefreshSuggestions = async () => {
    setIsLoadingSuggestions(true);
    try {
      const res = await fetch('/api/gemini/eisenhower-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directorReport,
          scores,
          userProfile,
          currentGoals: goals,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.suggestions && Array.isArray(data.suggestions) && data.suggestions.length > 0) {
          const mapped: EisenhowerSuggestionItem[] = data.suggestions.map((item: any, idx: number) => {
            const areaId = (item.domain ? mapDomainNameToAreaId(item.domain) : 'personal') as LifeAreaId;
            const domainObj = ADVISORS_LIST.find((a) => a.id === areaId);
            return {
              id: item.id || `sug_remote_${Date.now()}_${idx}`,
              title: localizeDomainText(item.title || ''),
              quadrant: (item.quadrant || 'q2_important_not_urgent') as EisenhowerQuadrant,
              quadrantLabel: localizeDomainText(item.quadrant_label || 'المربع 2 (جدوله)'),
              timeframe: (item.timeframe || 'weekly') as GoalTimeframe,
              areaId,
              domainName: domainObj?.title || localizeDomainText(item.domain || '') || 'الجانب الشخصي والوعي بالذات',
              sourceAgent: item.sourceAgent || 'agent_9_aggregator',
              sourceAgentName: item.sourceAgentName || 'م. معتز التكاملي (وكيل 9)',
              sourceTypeLabel: localizeDomainText(item.sourceTypeLabel || 'اقتراح ذكي'),
              rationale: localizeDomainText(item.rationale || 'مستخلص من التحليل التكاملي لمجالات الحياة.'),
            };
          });
          setSuggestions(mapped);
          showToast('تم تحديث الاقتراحات بنجاح من وكيل أهدافي 11', 'success');
          setIsLoadingSuggestions(false);
          return;
        }
      }
    } catch (e) {
      // ignore
    }

    const fresh = generateAgent11Suggestions(directorReport, scores, goals);
    setSuggestions(fresh);
    showToast('تم جلب اقتراحات جديدة من تحليلات م. معتز ود. هاني', 'success');
    setIsLoadingSuggestions(false);
  };

  // Open clean manual modal
  const handleOpenAddModalManual = () => {
    setEditingGoal(null);
    setEditingSuggestion(null);
    setNewTitle('');
    setNewNote('');
    setNewQuadrant('q2_important_not_urgent');
    setNewAreaId(getLowestEvaluatedDomain(scores)?.areaId || 'personal');
    setShowAddModal(true);
  };

  // Start editing existing goal
  const handleStartEditGoal = (g: EisenhowerGoalItem) => {
    setEditingSuggestion(null);
    setEditingGoal(g);
    setNewTitle(g.title);
    setNewNote(g.note || '');
    setNewQuadrant(g.quadrant);
    setNewAreaId(g.areaId);
    setActiveTimeframe(g.timeframe);
    setShowAddModal(true);
  };

  // Confirmation state for deleting a single goal
  const [goalToDelete, setGoalToDelete] = useState<EisenhowerGoalItem | null>(null);

  // Confirmation state for loading optional sample tasks
  const [showSampleConfirmModal, setShowSampleConfirmModal] = useState(false);

  // Empathetic Daily Pulse & Calm Instant Completion Reward
  const [focusedQuadrant, setFocusedQuadrant] = useState<EisenhowerQuadrant>('q2_important_not_urgent');
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPreferences>(() =>
    loadReminderPreferences()
  );
  const [rewardToast, setRewardToast] = useState<CompletionRewardNote | null>(null);
  const rewardTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (rewardTimerRef.current) clearTimeout(rewardTimerRef.current);
    };
  }, []);

  const triggerCalmCompletionReward = (
    quadrant: EisenhowerQuadrant,
    areaId: LifeAreaId,
    updatedGoalsList: EisenhowerGoalItem[]
  ) => {
    const updatedPrefs: ReminderPreferences = {
      ...reminderPrefs,
      lastMatrixActivityAt: Date.now(),
    };
    saveReminderPreferences(updatedPrefs);
    setReminderPrefs(updatedPrefs);

    const canToast =
      updatedPrefs.toastsEnabled &&
      (!updatedPrefs.mutedUntil || updatedPrefs.mutedUntil <= Date.now()) &&
      !isWithinQuietHours(updatedPrefs);

    if (!canToast) return;

    const scopedStats = computeEisenhowerProgressStats(updatedGoalsList, activeTimeframe);
    const qStats = scopedStats.byQuadrant[quadrant];
    const note = buildCompletionRewardNote({
      surface: 'eisenhower',
      quadrant,
      areaId,
      quadrantCompleted: qStats.completed,
      quadrantTotal: qStats.total,
    });
    // Coalesce/replace cleanly so rapid consecutive toggles never stack or spam
    setRewardToast(note);
    maybeSendSoftBrowserNotification(note.title, note.message, updatedPrefs);
    if (rewardTimerRef.current) clearTimeout(rewardTimerRef.current);
    rewardTimerRef.current = setTimeout(() => setRewardToast(null), 4500);
  };

  const updateAllGoals = (updated: EisenhowerGoalItem[]) => {
    setGoals(updated);
    try {
      localStorage.setItem('wazan_eisenhower_goals', JSON.stringify(updated));
    } catch (e) {
      // ignore
    }
    if (onUpdateGoals) onUpdateGoals(updated);
  };

  // Toggle goal completion
  const handleToggleGoal = (id: string) => {
    const target = goals.find((g) => g.id === id);
    const updated = goals.map((g) => (g.id === id ? { ...g, completed: !g.completed } : g));
    updateAllGoals(updated);
    if (target) {
      setFocusedQuadrant(target.quadrant);
      if (!target.completed) {
        triggerCalmCompletionReward(target.quadrant, target.areaId, updated);
      }
    }
  };

  // Toggle priority focus on a goal
  const handleToggleFocusGoal = (id: string) => {
    const updated = goals.map((g) => (g.id === id ? { ...g, isFocus: !g.isFocus } : g));
    updateAllGoals(updated);
    const target = updated.find((g) => g.id === id);
    if (target?.isFocus) {
      showToast('تم تمييز الهدف كبؤرة تركيز رئيسية! ⭐', 'success');
    } else {
      showToast('تم إزالة تمييز بؤرة التركيز', 'info');
    }
  };

  // Add goal from top Quick Focus bar
  const handleQuickAddManualGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickManualTitle.trim();
    if (!trimmed) return;

    const newGoal: EisenhowerGoalItem = {
      id: `goal_manual_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: trimmed,
      quadrant: quickManualQuadrant,
      timeframe: activeTimeframe,
      areaId: quickManualAreaId,
      completed: false,
      source: 'user',
      isFocus: quickManualIsFocus,
      createdAt: new Date().toISOString(),
    };

    updateAllGoals([newGoal, ...goals]);
    setQuickManualTitle('');
    setQuickManualIsFocus(false);
    const quadrantLabel = {
      q1_urgent_important: 'المربع 1 (نفّذ الآن)',
      q2_important_not_urgent: 'المربع 2 (جدوله)',
      q3_urgent_not_important: 'المربع 3 (فوّضه)',
      q4_not_urgent_not_important: 'المربع 4 (احذفه)',
    }[quickManualQuadrant];
    showToast(`تمت إضافة مهمة التركيز إلى ${quadrantLabel} بنجاح! 🎯`, 'success');
  };

  // Add goal inline from inside a specific quadrant
  const handleInlineAddGoal = (quadrant: EisenhowerQuadrant) => {
    const text = inlineInputs[quadrant]?.trim();
    if (!text) return;

    const lowestDomain = getLowestEvaluatedDomain(scores);
    const defaultAreaId: LifeAreaId =
      domainFilter !== 'all' ? domainFilter : lowestDomain?.areaId || 'personal';
    const matchingScore = scores?.[defaultAreaId];

    const newGoal: EisenhowerGoalItem = {
      id: `goal_inline_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: text,
      quadrant,
      timeframe: activeTimeframe,
      areaId: defaultAreaId,
      completed: false,
      source: 'user',
      note:
        typeof matchingScore === 'number' && matchingScore > 0
          ? `أولوية شخصية لدعم تقييمك (${matchingScore.toFixed(1)}/10)`
          : undefined,
      createdAt: new Date().toISOString(),
    };

    updateAllGoals([newGoal, ...goals]);
    setInlineInputs((prev) => ({ ...prev, [quadrant]: '' }));
    showToast('تمت إضافة الهدف إلى هذا المربع بنجاح!', 'success');
  };

  // Confirm delete goal
  const handleConfirmDeleteGoal = () => {
    if (!goalToDelete) return;
    const updated = goals.filter((g) => g.id !== goalToDelete.id);
    updateAllGoals(updated);
    setGoalToDelete(null);
  };

  // Explicitly load optional sample tasks (never overwrites user's existing goals)
  const handleLoadSampleTasksNow = () => {
    const existingTitles = new Set(goals.map((g) => g.title.trim()));
    const samplesToAppend = INITIAL_EISENHOWER_GOALS.filter(
      (sample) => !existingTitles.has(sample.title.trim())
    );
    if (samplesToAppend.length === 0) {
      showToast('الأمثلة الاسترشادية مضافة بالفعل في قائمتك', 'info');
      setShowSampleConfirmModal(false);
      return;
    }
    updateAllGoals([...goals, ...samplesToAppend]);
    setShowSampleConfirmModal(false);
    showToast(`تمت إضافة ${samplesToAppend.length} أمثلة استرشادية للمصفوفة`, 'success');
  };

  // Sync starter goals from real user session scores & director diagnosis
  const handleSyncSessionGoals = () => {
    const sessionGoals = buildSessionGroundedInitialGoals(directorReport, scores, userProfile);
    if (sessionGoals.length === 0) {
      showToast('أكمل تقييم جانب واحد على الأقل لتوليد أهداف من جلستك', 'info');
      return;
    }
    const existingTitles = new Set(goals.map((g) => g.title.trim()));
    const fresh = sessionGoals.filter((g) => !existingTitles.has(g.title.trim()));
    if (fresh.length === 0) {
      showToast('أهداف جلستك الحالية موجودة بالفعل في المصفوفة ✓', 'info');
      return;
    }
    updateAllGoals([...fresh, ...goals]);
    showToast(`تمت مزامنة ${fresh.length} أهداف من جلستك الفعلية بنجاح!`, 'success');
  };

  const QUADRANT_TOAST_LABELS: Record<EisenhowerQuadrant, string> = {
    q1_urgent_important: 'المربع 1: نفّذ الآن',
    q2_important_not_urgent: 'المربع 2: جدوله',
    q3_urgent_not_important: 'المربع 3: فوّضه',
    q4_not_urgent_not_important: 'المربع 4: احذفه',
  };

  // Move goal to another quadrant
  const handleMoveQuadrant = (id: string, targetQuadrant: EisenhowerQuadrant) => {
    const existing = goals.find((g) => g.id === id);
    if (!existing || existing.quadrant === targetQuadrant) return;
    const updated = goals.map((g) => (g.id === id ? { ...g, quadrant: targetQuadrant } : g));
    updateAllGoals(updated);
    showToast(`تم نقل المهمة إلى ${QUADRANT_TOAST_LABELS[targetQuadrant]} بنجاح!`, 'success');
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedGoalId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDragEnd = () => {
    setDraggedGoalId(null);
    setDragOverQuadrant(null);
  };

  const handleDragOverQuadrant = (e: React.DragEvent, quadrant: EisenhowerQuadrant) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverQuadrant !== quadrant) {
      setDragOverQuadrant(quadrant);
    }
  };

  const handleDragLeaveQuadrant = (e: React.DragEvent, quadrant: EisenhowerQuadrant) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragOverQuadrant((prev) => (prev === quadrant ? null : prev));
    }
  };

  const handleDrop = (e: React.DragEvent, quadrant: EisenhowerQuadrant) => {
    e.preventDefault();
    const id = draggedGoalId || e.dataTransfer.getData('text/plain');
    setDragOverQuadrant(null);
    setDraggedGoalId(null);
    if (id) {
      handleMoveQuadrant(id, quadrant);
    }
  };

  // Add new goal manually (or save customized suggestion / edited goal)
  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    if (editingGoal) {
      const updated = goals.map((g) =>
        g.id === editingGoal.id
          ? {
            ...g,
            title: newTitle.trim(),
            note: newNote.trim() || undefined,
            quadrant: newQuadrant,
            timeframe: activeTimeframe,
            areaId: newAreaId,
          }
          : g
      );
      updateAllGoals(updated);
      setEditingGoal(null);
      showToast('تم تعديل وحفظ الهدف بنجاح!', 'success');
      setNewTitle('');
      setNewNote('');
      setShowAddModal(false);
      return;
    }

    const newGoal: EisenhowerGoalItem = {
      id: `goal_${Date.now()}`,
      title: newTitle.trim(),
      note: newNote.trim() || undefined,
      quadrant: newQuadrant,
      timeframe: activeTimeframe,
      areaId: newAreaId,
      completed: false,
      source: editingSuggestion ? 'advisor' : 'user',
      advisorName: editingSuggestion ? editingSuggestion.sourceAgentName : undefined,
      createdAt: new Date().toISOString(),
    };

    updateAllGoals([newGoal, ...goals]);
    if (editingSuggestion) {
      setSuggestions((prev) => prev.filter((item) => item.id !== editingSuggestion.id));
      setEditingSuggestion(null);
      showToast('تم تخصيص وحفظ الهدف بنجاح في مصفوفتك!', 'success');
    } else {
      showToast('تمت إضافة الهدف يدوياً بنجاح!', 'success');
    }
    setNewTitle('');
    setNewNote('');
    setShowAddModal(false);
  };

  // Print / Export
  const handlePrint = () => {
    window.print();
  };

  // Unified scope, filtering, and synchronized progress statistics
  // (statusFilter filters displayed cards without distorting completed / total percentages)
  const currentTimeframeGoals = goals.filter((g) => g.timeframe === activeTimeframe);
  const statsScopedGoals = currentTimeframeGoals.filter((g) => {
    if (sourceFilter === 'advisor' && g.source !== 'advisor') return false;
    if (sourceFilter === 'user' && g.source !== 'user') return false;
    if (sourceFilter.startsWith('advisor:')) {
      const targetAdvisor = sourceFilter.slice('advisor:'.length);
      if ((g.advisorName || '').trim() !== targetAdvisor) return false;
    }
    if (domainFilter !== 'all' && g.areaId !== domainFilter) return false;
    return true;
  });
  const filteredGoals = statsScopedGoals.filter((g) => {
    if (statusFilter === 'active' && g.completed) return false;
    if (statusFilter === 'completed' && !g.completed) return false;
    if (statusFilter === 'focus' && (!g.isFocus || g.completed)) return false;
    return true;
  });

  const matrixStats = computeEisenhowerProgressStats(statsScopedGoals);
  const q1Goals = filteredGoals.filter((g) => g.quadrant === 'q1_urgent_important');
  const q2Goals = filteredGoals.filter((g) => g.quadrant === 'q2_important_not_urgent');
  const q3Goals = filteredGoals.filter((g) => g.quadrant === 'q3_urgent_not_important');
  const q4Goals = filteredGoals.filter((g) => g.quadrant === 'q4_not_urgent_not_important');

  const hasSessionData = Boolean(directorReport || getLowestEvaluatedDomain(scores));

  return (
    <div className="space-y-5 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 font-cairo">
      {/* Header & Controls */}
      <EisenhowerHeader
        activeTimeframe={activeTimeframe}
        completionPercent={matrixStats.percent}
        completedCount={matrixStats.completed}
        activeCount={matrixStats.active}
        totalCount={matrixStats.total}
        focusCount={matrixStats.focusCount}
        hasSessionData={hasSessionData}
        onSelectTimeframe={setActiveTimeframe}
        onPrint={handlePrint}
        onLoadSampleGoals={() =>
          goals.length === 0 ? handleLoadSampleTasksNow() : setShowSampleConfirmModal(true)
        }
        onSyncSessionGoals={handleSyncSessionGoals}
        onOpenAddModal={handleOpenAddModalManual}
      />

      {/* Context-Aware Empathetic Daily Pulse (adapts dynamically to active/switched quadrant) */}
      <DailyPulseCard
        pulse={buildEisenhowerDailyPulse(currentTimeframeGoals, focusedQuadrant)}
        preferences={reminderPrefs}
        onChangePreferences={setReminderPrefs}
        onCompletePulseTask={(pulse) => {
          if (pulse.targetGoalId) {
            handleToggleGoal(pulse.targetGoalId);
          }
        }}
      />

      {/* Manual Focus & Priorities Bar */}
      <EisenhowerQuickFocusBar
        activeTimeframe={activeTimeframe}
        activeFocusCount={matrixStats.focusCount}
        title={quickManualTitle}
        quadrant={quickManualQuadrant}
        areaId={quickManualAreaId}
        isFocus={quickManualIsFocus}
        onChangeTitle={setQuickManualTitle}
        onChangeQuadrant={setQuickManualQuadrant}
        onChangeAreaId={setQuickManualAreaId}
        onToggleFocus={() => setQuickManualIsFocus(!quickManualIsFocus)}
        onSubmit={handleQuickAddManualGoal}
      />

      {/* Session-Grounded Suggestions Section (Gated until assessment has completed stations) */}
      <EisenhowerSuggestionsSection
        suggestions={suggestions}
        isLocked={!hasEvaluatedAssessment}
        onNavigateToAssessment={onNavigateToAssessment}
        isCollapsed={isSuggestionsCollapsed}
        isLoading={isLoadingSuggestions}
        onToggleCollapse={() => setIsSuggestionsCollapsed(!isSuggestionsCollapsed)}
        onRefreshSuggestions={handleRefreshSuggestions}
        onAddSuggestionDirectly={handleAddSuggestionDirectly}
        onCustomizeSuggestion={handleCustomizeSuggestion}
        onDismissSuggestion={handleDismissSuggestion}
      />

      {/* Warm Empty Live State Banner when user has 0 goals across matrix */}
      {goals.length === 0 && (
        <div className="bg-white dark:bg-[#112028] border border-teal-200/80 dark:border-cyan-800/50 rounded-3xl p-6 sm:p-7 text-center space-y-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-cyan-950/60 text-[#0B6E72] dark:text-cyan-300 border border-teal-200/80 dark:border-cyan-800/50 mx-auto flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-amber-500" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <h3 className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white">
              مساحتك الهادئة للأولويات جاهزة لك
            </h3>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              لا نملأ مصفوفتك بمهام مكتبية جاهزة ما لم تطلبها؛ أضف هدفاً من واقع يومك، أو ابدأ تقييم الجوانب لنقترح لك أولويات مخصصة، أو جرّب بأمثلة استرشادية.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleOpenAddModalManual}
              className="px-4 py-2.5 rounded-2xl bg-[#0B6E72] hover:bg-[#09575A] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>أضف هدفك الأول</span>
            </button>
            {onNavigateToAssessment && (
              <button
                type="button"
                onClick={onNavigateToAssessment}
                className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-[#0B161C] border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:border-[#0B6E72]/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#0B6E72] dark:text-cyan-400" />
                <span>الذهاب لتقييم الجوانب</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLoadSampleTasksNow}
              className="px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>تحميل أمثلة استرشادية</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick Filter Pills (Domain, Advisor/Source & Status) */}
      <EisenhowerFilterBar
        goalsInTimeframe={currentTimeframeGoals}
        statusFilter={statusFilter}
        sourceFilter={sourceFilter}
        domainFilter={domainFilter}
        onChangeStatus={setStatusFilter}
        onChangeSource={setSourceFilter}
        onChangeDomain={setDomainFilter}
        onClearFilters={() => {
          setStatusFilter('all');
          setSourceFilter('all');
          setDomainFilter('all');
        }}
      />

      {/* The 4 Eisenhower Quadrants Grid (Strict 2x2 Natural Arabic RTL Flow) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5" dir="rtl">
        {/* Quadrant 1: مهم وعاجل (أعلى اليمين • نفّذ الآن) */}
        <EisenhowerQuadrantCard
          quadrant="q1_urgent_important"
          title="مهم وعاجل"
          subtitle="أمور حيوية أو مواعيد قريبة تحتاج معالجة مباشرة لإغلاق الضغط العاجل."
          badge={
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-black mb-1 border border-rose-200 dark:border-rose-800/60">
              <span>المربع 1</span>
              <span>•</span>
              <span>نفّذ الآن</span>
            </div>
          }
          themeColor="rose"
          goals={q1Goals}
          quadrantStats={matrixStats.byQuadrant.q1_urgent_important}
          scores={scores}
          inlineInputValue={inlineInputs.q1_urgent_important}
          placeholderText="+ أضف أولوية عاجلة تحتاج حسمها الآن..."
          emptyText="لا توجد مهام عاجلة حالياً — مساحة هادئة ومستقرة"
          onChangeInlineInput={(val) => setInlineInputs((prev) => ({ ...prev, q1_urgent_important: val }))}
          onSubmitInlineInput={() => handleInlineAddGoal('q1_urgent_important')}
          isDropTarget={dragOverQuadrant === 'q1_urgent_important'}
          isAnyDragging={Boolean(draggedGoalId)}
          draggedGoalId={draggedGoalId}
          onDragOver={(e) => handleDragOverQuadrant(e, 'q1_urgent_important')}
          onDragLeave={(e) => handleDragLeaveQuadrant(e, 'q1_urgent_important')}
          onDragEnd={handleDragEnd}
          onDrop={handleDrop}
          onToggleGoal={handleToggleGoal}
          onToggleFocus={handleToggleFocusGoal}
          onMoveQuadrant={handleMoveQuadrant}
          onStartEditGoal={handleStartEditGoal}
          onRequestDeleteGoal={(g) => setGoalToDelete(g)}
          onDragStart={handleDragStart}
        />
        <div onClickCapture={() => setFocusedQuadrant('q1_urgent_important')}>
          <EisenhowerQuadrantCard
            quadrant="q1_urgent_important"
            title="مهم وعاجل"
            subtitle="أمور حيوية أو مواعيد قريبة تحتاج معالجة مباشرة لإغلاق الضغط العاجل."
            badge={
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-black mb-1 border border-rose-200 dark:border-rose-800/60">
                <span>المربع 1</span>
                <span>•</span>
                <span>نفّذ الآن</span>
              </div>
            }
            themeColor="rose"
            goals={q1Goals}
            quadrantStats={matrixStats.byQuadrant.q1_urgent_important}
            scores={scores}
            inlineInputValue={inlineInputs.q1_urgent_important}
            placeholderText="+ أضف أولوية عاجلة تحتاج حسمها الآن..."
            emptyText="لا توجد مهام عاجلة حالياً — مساحة هادئة ومستقرة"
            onChangeInlineInput={(val) => setInlineInputs((prev) => ({ ...prev, q1_urgent_important: val }))}
            onSubmitInlineInput={() => handleInlineAddGoal('q1_urgent_important')}
            isDropTarget={dragOverQuadrant === 'q1_urgent_important'}
            isAnyDragging={Boolean(draggedGoalId)}
            draggedGoalId={draggedGoalId}
            onDragOver={(e) => handleDragOverQuadrant(e, 'q1_urgent_important')}
            onDragLeave={(e) => handleDragLeaveQuadrant(e, 'q1_urgent_important')}
            onDragEnd={handleDragEnd}
            onDrop={handleDrop}
            onToggleGoal={handleToggleGoal}
            onToggleFocus={handleToggleFocusGoal}
            onMoveQuadrant={(id, targetQ) => {
              setFocusedQuadrant(targetQ);
              handleMoveQuadrant(id, targetQ);
            }}
            onStartEditGoal={handleStartEditGoal}
            onRequestDeleteGoal={(g) => setGoalToDelete(g)}
            onDragStart={handleDragStart}
          />
        </div>

        {/* Quadrant 2: مهم وغير عاجل (أعلى اليسار • وقود التوازن) */}
        <EisenhowerQuadrantCard
          quadrant="q2_important_not_urgent"
          title="مهم وغير عاجل"
          subtitle="العادات الوقائية، تطوير ذاتك، صحتك، ودفء علاقاتك دون استعجال مضغوط."
          isHighlightedCore
          highlightNote="وقود التوازن — خطوات هادئة ومقصودة تصنع فارقاً حقيقياً وتمنع أزمات الغد."
          badge={
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 dark:bg-emerald-950/75 text-emerald-800 dark:text-emerald-200 text-[11px] font-black mb-1 border border-emerald-400/50 dark:border-emerald-700/70">
              <Sparkles className="w-3 h-3 text-amber-500 dark:text-amber-400" />
              <span>المربع 2</span>
              <span>•</span>
              <span>وقود التوازن</span>
            </div>
          }
          themeColor="emerald"
          goals={q2Goals}
          quadrantStats={matrixStats.byQuadrant.q2_important_not_urgent}
          scores={scores}
          inlineInputValue={inlineInputs.q2_important_not_urgent}
          placeholderText="+ أضف عادة أو خطوة هادئة لوقود التوازن..."
          emptyText="أضف هنا العادات والأهداف التي تبني توازنك بهدوء واستمرارية"
          onChangeInlineInput={(val) => setInlineInputs((prev) => ({ ...prev, q2_important_not_urgent: val }))}
          onSubmitInlineInput={() => handleInlineAddGoal('q2_important_not_urgent')}
          isDropTarget={dragOverQuadrant === 'q2_important_not_urgent'}
          isAnyDragging={Boolean(draggedGoalId)}
          draggedGoalId={draggedGoalId}
          onDragOver={(e) => handleDragOverQuadrant(e, 'q2_important_not_urgent')}
          onDragLeave={(e) => handleDragLeaveQuadrant(e, 'q2_important_not_urgent')}
          onDragEnd={handleDragEnd}
          onDrop={handleDrop}
          onToggleGoal={handleToggleGoal}
          onToggleFocus={handleToggleFocusGoal}
          onMoveQuadrant={handleMoveQuadrant}
          onStartEditGoal={handleStartEditGoal}
          onRequestDeleteGoal={(g) => setGoalToDelete(g)}
          onDragStart={handleDragStart}
        />
        <div onClickCapture={() => setFocusedQuadrant('q2_important_not_urgent')}>
          <EisenhowerQuadrantCard
            quadrant="q2_important_not_urgent"
            title="مهم وغير عاجل"
            subtitle="العادات الوقائية، تطوير ذاتك، صحتك، ودفء علاقاتك دون استعجال مضغوط."
            isHighlightedCore
            highlightNote="وقود التوازن — خطوات هادئة ومقصودة تصنع فارقاً حقيقياً وتمنع أزمات الغد."
            badge={
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 dark:bg-emerald-950/75 text-emerald-800 dark:text-emerald-200 text-[11px] font-black mb-1 border border-emerald-400/50 dark:border-emerald-700/70">
                <Sparkles className="w-3 h-3 text-amber-500 dark:text-amber-400" />
                <span>المربع 2</span>
                <span>•</span>
                <span>وقود التوازن</span>
              </div>
            }
            themeColor="emerald"
            goals={q2Goals}
            quadrantStats={matrixStats.byQuadrant.q2_important_not_urgent}
            scores={scores}
            inlineInputValue={inlineInputs.q2_important_not_urgent}
            placeholderText="+ أضف عادة أو خطوة هادئة لوقود التوازن..."
            emptyText="أضف هنا العادات والأهداف التي تبني توازنك بهدوء واستمرارية"
            onChangeInlineInput={(val) => setInlineInputs((prev) => ({ ...prev, q2_important_not_urgent: val }))}
            onSubmitInlineInput={() => handleInlineAddGoal('q2_important_not_urgent')}
            isDropTarget={dragOverQuadrant === 'q2_important_not_urgent'}
            isAnyDragging={Boolean(draggedGoalId)}
            draggedGoalId={draggedGoalId}
            onDragOver={(e) => handleDragOverQuadrant(e, 'q2_important_not_urgent')}
            onDragLeave={(e) => handleDragLeaveQuadrant(e, 'q2_important_not_urgent')}
            onDragEnd={handleDragEnd}
            onDrop={handleDrop}
            onToggleGoal={handleToggleGoal}
            onToggleFocus={handleToggleFocusGoal}
            onMoveQuadrant={(id, targetQ) => {
              setFocusedQuadrant(targetQ);
              handleMoveQuadrant(id, targetQ);
            }}
            onStartEditGoal={handleStartEditGoal}
            onRequestDeleteGoal={(g) => setGoalToDelete(g)}
            onDragStart={handleDragStart}
          />
        </div>

        {/* Quadrant 3: غير مهم وعاجل (أسفل اليمين • فوّضه أو قلّله) */}
        <EisenhowerQuadrantCard
          quadrant="q3_urgent_not_important"
          title="غير مهم وعاجل"
          subtitle="مقاطعات يومية وطلبات سريعة يمكن تفويضها أو تحديد وقت مختصر لها."
          badge={
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-black mb-1 border border-amber-200 dark:border-amber-800/60">
              <span>المربع 3</span>
              <span>•</span>
              <span>فوّضه أو نظّمه</span>
            </div>
          }
          themeColor="amber"
          goals={q3Goals}
          quadrantStats={matrixStats.byQuadrant.q3_urgent_not_important}
          scores={scores}
          inlineInputValue={inlineInputs.q3_urgent_not_important}
          placeholderText="+ أضف مقاطعة أو التزاماً يمكن تفويضه..."
          emptyText="ضَع هنا المقاطعات التي تسرق وقتك دون أن تخدم أهدافك الجوهرية"
          onChangeInlineInput={(val) => setInlineInputs((prev) => ({ ...prev, q3_urgent_not_important: val }))}
          onSubmitInlineInput={() => handleInlineAddGoal('q3_urgent_not_important')}
          isDropTarget={dragOverQuadrant === 'q3_urgent_not_important'}
          isAnyDragging={Boolean(draggedGoalId)}
          draggedGoalId={draggedGoalId}
          onDragOver={(e) => handleDragOverQuadrant(e, 'q3_urgent_not_important')}
          onDragLeave={(e) => handleDragLeaveQuadrant(e, 'q3_urgent_not_important')}
          onDragEnd={handleDragEnd}
          onDrop={handleDrop}
          onToggleGoal={handleToggleGoal}
          onToggleFocus={handleToggleFocusGoal}
          onMoveQuadrant={handleMoveQuadrant}
          onStartEditGoal={handleStartEditGoal}
          onRequestDeleteGoal={(g) => setGoalToDelete(g)}
          onDragStart={handleDragStart}
        />
        <div onClickCapture={() => setFocusedQuadrant('q3_urgent_not_important')}>
          <EisenhowerQuadrantCard
            quadrant="q3_urgent_not_important"
            title="غير مهم وعاجل"
            subtitle="مقاطعات يومية وطلبات سريعة يمكن تفويضها أو تحديد وقت مختصر لها."
            badge={
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-black mb-1 border border-amber-200 dark:border-amber-800/60">
                <span>المربع 3</span>
                <span>•</span>
                <span>فوّضه أو نظّمه</span>
              </div>
            }
            themeColor="amber"
            goals={q3Goals}
            quadrantStats={matrixStats.byQuadrant.q3_urgent_not_important}
            scores={scores}
            inlineInputValue={inlineInputs.q3_urgent_not_important}
            placeholderText="+ أضف مقاطعة أو التزاماً يمكن تفويضه..."
            emptyText="ضَع هنا المقاطعات التي تسرق وقتك دون أن تخدم أهدافك الجوهرية"
            onChangeInlineInput={(val) => setInlineInputs((prev) => ({ ...prev, q3_urgent_not_important: val }))}
            onSubmitInlineInput={() => handleInlineAddGoal('q3_urgent_not_important')}
            isDropTarget={dragOverQuadrant === 'q3_urgent_not_important'}
            isAnyDragging={Boolean(draggedGoalId)}
            draggedGoalId={draggedGoalId}
            onDragOver={(e) => handleDragOverQuadrant(e, 'q3_urgent_not_important')}
            onDragLeave={(e) => handleDragLeaveQuadrant(e, 'q3_urgent_not_important')}
            onDragEnd={handleDragEnd}
            onDrop={handleDrop}
            onToggleGoal={handleToggleGoal}
            onToggleFocus={handleToggleFocusGoal}
            onMoveQuadrant={(id, targetQ) => {
              setFocusedQuadrant(targetQ);
              handleMoveQuadrant(id, targetQ);
            }}
            onStartEditGoal={handleStartEditGoal}
            onRequestDeleteGoal={(g) => setGoalToDelete(g)}
            onDragStart={handleDragStart}
          />
        </div>

        {/* Quadrant 4: غير مهم وغير عاجل (أسفل اليسار • قلّله أو اتركه) */}
        <EisenhowerQuadrantCard
          quadrant="q4_not_urgent_not_important"
          title="غير مهم وغير عاجل"
          subtitle="مشتتات وعادات تستنزف طاقتك الذهنية ويمكن تقليصها برفق ووعي."
          badge={
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 text-[11px] font-black mb-1 border border-slate-200 dark:border-slate-800">
              <span>المربع 4</span>
              <span>•</span>
              <span>قلّله أو اتركه</span>
            </div>
          }
          themeColor="slate"
          goals={q4Goals}
          quadrantStats={matrixStats.byQuadrant.q4_not_urgent_not_important}
          scores={scores}
          inlineInputValue={inlineInputs.q4_not_urgent_not_important}
          placeholderText="+ أضف مشتتاً ترغب بتقليصه من يومك..."
          emptyText="ضَع هنا أي مشتت رقمي أو عادة مستنزفة تنوي التخلص منها تدريجياً"
          onChangeInlineInput={(val) => setInlineInputs((prev) => ({ ...prev, q4_not_urgent_not_important: val }))}
          onSubmitInlineInput={() => handleInlineAddGoal('q4_not_urgent_not_important')}
          isDropTarget={dragOverQuadrant === 'q4_not_urgent_not_important'}
          isAnyDragging={Boolean(draggedGoalId)}
          draggedGoalId={draggedGoalId}
          onDragOver={(e) => handleDragOverQuadrant(e, 'q4_not_urgent_not_important')}
          onDragLeave={(e) => handleDragLeaveQuadrant(e, 'q4_not_urgent_not_important')}
          onDragEnd={handleDragEnd}
          onDrop={handleDrop}
          onToggleGoal={handleToggleGoal}
          onToggleFocus={handleToggleFocusGoal}
          onMoveQuadrant={handleMoveQuadrant}
          onStartEditGoal={handleStartEditGoal}
          onRequestDeleteGoal={(g) => setGoalToDelete(g)}
          onDragStart={handleDragStart}
        />
        <div onClickCapture={() => setFocusedQuadrant('q4_not_urgent_not_important')}>
          <EisenhowerQuadrantCard
            quadrant="q4_not_urgent_not_important"
            title="غير مهم وغير عاجل"
            subtitle="مشتتات وعادات تستنزف طاقتك الذهنية ويمكن تقليصها برفق ووعي."
            badge={
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 text-[11px] font-black mb-1 border border-slate-200 dark:border-slate-800">
                <span>المربع 4</span>
                <span>•</span>
                <span>قلّله أو اتركه</span>
              </div>
            }
            themeColor="slate"
            goals={q4Goals}
            quadrantStats={matrixStats.byQuadrant.q4_not_urgent_not_important}
            scores={scores}
            inlineInputValue={inlineInputs.q4_not_urgent_not_important}
            placeholderText="+ أضف مشتتاً ترغب بتقليصه من يومك..."
            emptyText="ضَع هنا أي مشتت رقمي أو عادة مستنزفة تنوي التخلص منها تدريجياً"
            onChangeInlineInput={(val) => setInlineInputs((prev) => ({ ...prev, q4_not_urgent_not_important: val }))}
            onSubmitInlineInput={() => handleInlineAddGoal('q4_not_urgent_not_important')}
            isDropTarget={dragOverQuadrant === 'q4_not_urgent_not_important'}
            isAnyDragging={Boolean(draggedGoalId)}
            draggedGoalId={draggedGoalId}
            onDragOver={(e) => handleDragOverQuadrant(e, 'q4_not_urgent_not_important')}
            onDragLeave={(e) => handleDragLeaveQuadrant(e, 'q4_not_urgent_not_important')}
            onDragEnd={handleDragEnd}
            onDrop={handleDrop}
            onToggleGoal={handleToggleGoal}
            onToggleFocus={handleToggleFocusGoal}
            onMoveQuadrant={(id, targetQ) => {
              setFocusedQuadrant(targetQ);
              handleMoveQuadrant(id, targetQ);
            }}
            onStartEditGoal={handleStartEditGoal}
            onRequestDeleteGoal={(g) => setGoalToDelete(g)}
            onDragStart={handleDragStart}
          />
        </div>
      </div>

      {/* Modals & Dialogs */}
      <EisenhowerTaskModal
        showAddModal={showAddModal}
        onCloseAddModal={() => {
          setShowAddModal(false);
          setEditingGoal(null);
          setEditingSuggestion(null);
        }}
        onSubmitGoal={handleAddGoal}
        editingGoal={editingGoal}
        editingSuggestion={editingSuggestion}
        newTitle={newTitle}
        onChangeNewTitle={setNewTitle}
        newNote={newNote}
        onChangeNewNote={setNewNote}
        newQuadrant={newQuadrant}
        onChangeNewQuadrant={setNewQuadrant}
        activeTimeframe={activeTimeframe}
        onChangeActiveTimeframe={setActiveTimeframe}
        newAreaId={newAreaId}
        onChangeNewAreaId={setNewAreaId}
        goalToDelete={goalToDelete}
        onCancelDelete={() => setGoalToDelete(null)}
        onConfirmDelete={handleConfirmDeleteGoal}
        showSampleConfirmModal={showSampleConfirmModal}
        onCancelSampleLoad={() => setShowSampleConfirmModal(false)}
        onConfirmSampleLoad={handleLoadSampleTasksNow}
        notificationToast={notificationToast}
      />

      {/* Calm Instant Completion Reward Toast */}
      <CompletionRewardToast
        reward={rewardToast}
        onDismiss={() => setRewardToast(null)}
        onMuteToasts={() => {
          const muted: ReminderPreferences = {
            ...reminderPrefs,
            toastsEnabled: false,
            mutedUntil: Date.now() + 24 * 60 * 60 * 1000,
          };
          saveReminderPreferences(muted);
          setReminderPrefs(muted);
          setRewardToast(null);
        }}
      />
    </div>
  );
};
export default EisenhowerMatrixScreen;
