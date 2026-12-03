import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { useAuthState } from '../../context/AuthContext';
import { useGymActions, useGymIndexes } from '../../context/GymContext';
import {
  Attempt,
  AttemptStatus,
  Boulder,
  determineAttemptStatus,
  GradeOpinion,
  GymArea,
  Profile,
  ReviewRating
} from '../../types';
import { normalizeGradeOpinion, normalizeRating } from '../../lib/reviews';
import { isWinterSeriesBoulder } from '../../lib/winterSeries';
import { ModalShell } from '../ui';
import { BoulderReviewPicker } from './BoulderReviewPicker';
import { HoldBadge } from './HoldBadge';
import { BoulderNavStepper, useModalSwipeNav } from './modals/BoulderNavStepper';
import { QuickLogClimberStrip } from './modals/QuickLogClimberStrip';
import { QuickLogStatusStepper } from './modals/QuickLogStatusStepper';
import { getLocalDateFromIso, getTodayIsoDate, QuickLogDateRow } from './modals/QuickLogDateRow';
import { QuickLogUtilityRow } from './modals/QuickLogUtilityRow';
import { QuickLogFooter } from './modals/QuickLogFooter';

interface QuickLogModalProps {
  boulder: Boulder | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (params: {
    boulderId: string;
    status: AttemptStatus;
    attemptCount: number;
    loggedAt?: string;
    userId?: string;
  }) => Promise<void>;
  onDelete?: (boulderId: string, userId?: string) => Promise<void>;
  onOpenDetails?: (boulder: Boulder) => void;
  climbers: Profile[];
  currentUserId?: string;
  initialTargetUserId?: string;
  attempts: Attempt[];
  filteredBoulders?: Boulder[];
  onNavigateBoulder?: (boulder: Boulder) => void;
  areaName?: string;
  areas?: GymArea[];
}

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  boulder,
  isOpen,
  onClose,
  onSave,
  onDelete,
  onOpenDetails,
  climbers,
  currentUserId,
  initialTargetUserId,
  attempts,
  filteredBoulders,
  onNavigateBoulder,
  areaName,
  areas
}) => {
  const { climbersById } = useAuthState();
  const { areasById, attemptsByBoulderUser, commentsByBoulder, reviewsByBoulder } = useGymIndexes();
  const { saveReview, deleteReview } = useGymActions();

  const [selectedUserId, setSelectedUserId] = useState<string>(
    () => initialTargetUserId || currentUserId || climbers[0]?.id || ''
  );
  const [isSent, setIsSent] = useState<boolean>(true);
  const [attemptCount, setAttemptCount] = useState<number>(1);
  const [logDate, setLogDate] = useState<string>(getTodayIsoDate);
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [confirmingClear, setConfirmingClear] = useState<boolean>(false);
  const [justSavedName, setJustSavedName] = useState<string | null>(null);
  const [selectedRating, setSelectedRating] = useState<ReviewRating | null>(null);
  const [selectedGradeOpinion, setSelectedGradeOpinion] = useState<GradeOpinion | null>(null);

  const submittingRef = useRef(false);
  const savedToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedFormKeyRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
    };
  }, []);

  // Only reset selectedUserId when opening the modal or when an explicit target user changes
  // (never reset on realtime `climbers` updates while logging for a crewmate)
  useEffect(() => {
    if (isOpen) {
      setSelectedUserId(initialTargetUserId || currentUserId || climbers[0]?.id || '');
      setJustSavedName(null);
      setConfirmingClear(false);
    } else {
      initializedFormKeyRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTargetUserId, currentUserId]);

  const selectedClimber =
    climbersById.get(selectedUserId) || climbers.find((c) => c.id === selectedUserId) || climbers[0];
  const selectedClimberColor = selectedClimber?.accent_color || '#F59E0B';
  const isLoggingForOther = Boolean(
    currentUserId && selectedClimber && selectedClimber.id !== currentUserId
  );

  const fallbackAttemptMap = useMemo(() => {
    if (!boulder || attemptsByBoulderUser.size > 0) return null;
    const map = new Map<string, Attempt>();
    for (let i = 0; i < attempts.length; i++) {
      const a = attempts[i];
      if (a.boulder_id === boulder.id && (a.status as string) !== 'untried') {
        map.set(a.user_id, a);
      }
    }
    return map;
  }, [boulder?.id, attempts, attemptsByBoulderUser.size]);

  const getAttemptForUser = useCallback(
    (userId: string): Attempt | undefined => {
      if (!boulder) return undefined;
      const indexed = attemptsByBoulderUser.get(`${boulder.id}:${userId}`);
      if (indexed && (indexed.status as string) !== 'untried') return indexed;
      if (fallbackAttemptMap) return fallbackAttemptMap.get(userId);
      return attempts.find(
        (a) => a.boulder_id === boulder.id && a.user_id === userId && (a.status as string) !== 'untried'
      );
    },
    [boulder, attemptsByBoulderUser, fallbackAttemptMap, attempts]
  );

  const selectedAttempt = selectedClimber ? getAttemptForUser(selectedClimber.id) : undefined;
  const boulderReviews = boulder ? reviewsByBoulder.get(boulder.id) || [] : [];
  const selectedReview = selectedClimber
    ? boulderReviews.find((r) => r.user_id === selectedClimber.id)
    : undefined;

  // Initialize form inputs only when switching boulder/climber or reopening modal
  // so background polls/realtime sync never overwrite in-progress attempt edits
  useEffect(() => {
    if (!isOpen || !boulder) return;
    const formKey = `${boulder.id}:${selectedUserId}`;
    if (initializedFormKeyRef.current === formKey) return;
    initializedFormKeyRef.current = formKey;

    if (selectedAttempt) {
      const sent = selectedAttempt.status === 'flashed' || selectedAttempt.status === 'sent';
      setIsSent(sent);
      setAttemptCount(Math.max(1, selectedAttempt.attempt_count || 1));
      setLogDate(sent ? getLocalDateFromIso(selectedAttempt.logged_at) : getTodayIsoDate());
    } else {
      setIsSent(true);
      setAttemptCount(1);
      setLogDate(getTodayIsoDate());
    }
    setShowDatePicker(false);
    setConfirmingClear(false);
  }, [selectedUserId, selectedAttempt, boulder?.id, isOpen]);

  useEffect(() => {
    if (selectedReview) {
      setSelectedRating(normalizeRating(selectedReview.rating));
      setSelectedGradeOpinion(normalizeGradeOpinion(selectedReview.grade_opinion));
    } else {
      setSelectedRating(null);
      setSelectedGradeOpinion(null);
    }
  }, [selectedUserId, selectedReview, boulder?.id, isOpen]);

  const currentIndex =
    boulder && filteredBoulders ? filteredBoulders.findIndex((b) => b.id === boulder.id) : -1;
  const totalFiltered = filteredBoulders ? filteredBoulders.length : 0;
  const hasFilter = currentIndex !== -1 && totalFiltered > 0;
  const prevBoulder =
    hasFilter && totalFiltered > 1
      ? filteredBoulders![currentIndex > 0 ? currentIndex - 1 : totalFiltered - 1]
      : null;
  const nextBoulder =
    hasFilter && totalFiltered > 1
      ? filteredBoulders![currentIndex < totalFiltered - 1 ? currentIndex + 1 : 0]
      : null;

  const isBusy = saving || deleting;
  const swipeHandlers = useModalSwipeNav({
    prevBoulder,
    nextBoulder,
    onNavigate: onNavigateBoulder,
    disabled: isBusy
  });

  if (!isOpen || !boulder) return null;

  const isWinterSeries = isWinterSeriesBoulder(boulder);
  const resolvedAreaName =
    areaName ||
    areasById.get(boulder.area_id)?.name ||
    areas?.find((a) => a.id === boulder.area_id)?.name ||
    'Wall Sector';
  const boulderCommentsCount = commentsByBoulder.get(boulder.id)?.length || 0;
  const computedStatus: AttemptStatus = determineAttemptStatus(isSent, attemptCount);

  const computeLoggedAt = (): string => {
    const todayStr = getTodayIsoDate();
    if (logDate === todayStr) return new Date().toISOString();
    if (selectedAttempt?.logged_at && getLocalDateFromIso(selectedAttempt.logged_at) === logDate) {
      return selectedAttempt.logged_at;
    }
    const [y, m, d] = logDate.split('-').map(Number);
    const targetDate = new Date(y, (m || 1) - 1, d || 1, 19, 0, 0);
    return isNaN(targetDate.getTime()) ? new Date().toISOString() : targetDate.toISOString();
  };

  const persistAttemptAndReview = async () => {
    if (!selectedClimber) return;
    await onSave({
      boulderId: boulder.id,
      status: computedStatus,
      attemptCount,
      loggedAt: computeLoggedAt(),
      userId: selectedClimber.id
    });

    if (selectedRating !== null || selectedGradeOpinion !== null) {
      await saveReview({
        boulderId: boulder.id,
        userId: selectedClimber.id,
        rating: selectedRating,
        gradeOpinion: selectedGradeOpinion
      });
    } else if (selectedReview) {
      await deleteReview(boulder.id, selectedClimber.id);
    }
  };

  const handleSave = async (mode: 'close' | 'keep' | 'next') => {
    if (!selectedClimber || submittingRef.current) return;
    if (mode === 'next' && !nextBoulder) return;
    const targetNext = nextBoulder;

    submittingRef.current = true;
    setSaving(true);
    try {
      await Promise.race([
        persistAttemptAndReview(),
        new Promise((resolve) => setTimeout(resolve, 2500))
      ]);
      if (mode === 'close') {
        onClose();
      } else if (mode === 'next' && targetNext) {
        onNavigateBoulder?.(targetNext);
      } else {
        setJustSavedName(selectedClimber.display_name);
        if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
        savedToastTimerRef.current = setTimeout(() => setJustSavedName(null), 3000);
      }
    } catch (err) {
      console.warn('QuickLog save handled with fallback:', err);
      if (mode === 'close') onClose();
      else if (mode === 'next' && targetNext) onNavigateBoulder?.(targetNext);
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const handleConfirmClear = async () => {
    if (!selectedClimber || !onDelete || submittingRef.current) return;
    submittingRef.current = true;
    setDeleting(true);
    try {
      await Promise.race([
        (async () => {
          await onDelete(boulder.id, selectedClimber.id);
          if (selectedReview) await deleteReview(boulder.id, selectedClimber.id);
        })(),
        new Promise((resolve) => setTimeout(resolve, 2500))
      ]);
      onClose();
    } catch (err) {
      console.warn('QuickLog delete handled with fallback:', err);
      onClose();
    } finally {
      submittingRef.current = false;
      setDeleting(false);
      setConfirmingClear(false);
    }
  };

  const footer = (
    <QuickLogFooter
      boulder={boulder}
      nextBoulder={nextBoulder}
      computedStatus={computedStatus}
      selectedClimberColor={selectedClimberColor}
      targetClimberLabel={isLoggingForOther ? selectedClimber?.display_name : undefined}
      saving={saving}
      deleting={deleting}
      justSavedName={justSavedName}
      onSaveAndNext={() => handleSave('next')}
      onSaveKeepOpen={() => handleSave('keep')}
      onSaveAndClose={() => handleSave('close')}
    />
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      placement="responsive"
      closeOnEscape={!isBusy}
      closeOnBackdrop={!isBusy}
      footer={footer}
      ariaLabel={`Quick log ${boulder.hold_colour} ${boulder.grade}`}
      bodyClassName="flex flex-col"
    >
      {/* Header */}
      <div
        className="shrink-0 px-4 sm:px-5 pt-3 pb-3 border-b border-white/[0.08] bg-slate-900/95 sticky top-0 z-10"
        {...swipeHandlers}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <HoldBadge
              color={boulder.hold_colour}
              grade={boulder.grade}
              isComp={boulder.is_comp}
              compNumber={boulder.comp_number}
              size="md"
            />
            {!(boulder.is_comp && boulder.comp_number != null) && (
              <span className="font-mono text-xs font-bold shrink-0 tabular-nums px-2.5 py-0.5 rounded-full text-slate-200 bg-surface-elevated border border-white/[0.08]">
                #{boulder.display_order ?? Math.round(boulder.position_order)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {hasFilter && totalFiltered > 1 && (
              <BoulderNavStepper
                currentIndex={currentIndex}
                total={totalFiltered}
                prevBoulder={prevBoulder}
                nextBoulder={nextBoulder}
                onNavigate={onNavigateBoulder}
                disabled={isBusy}
              />
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              aria-label="Close Quick Log"
              className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-surface-high transition-colors active-press disabled:opacity-40"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-slate-300 font-medium text-xs pt-2">
          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">{resolvedAreaName}</span>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="px-4 sm:px-5 py-4 flex flex-col gap-4">
        <QuickLogClimberStrip
          boulder={boulder}
          climbers={climbers}
          selectedUserId={selectedUserId}
          currentUserId={currentUserId}
          selectedClimber={selectedClimber}
          selectedClimberColor={selectedClimberColor}
          selectedAttempt={selectedAttempt}
          isWinterSeries={isWinterSeries}
          justSavedName={justSavedName}
          getAttemptForUser={getAttemptForUser}
          onSelectUser={(uid) => {
            setSelectedUserId(uid);
            setJustSavedName(null);
          }}
          disabled={isBusy}
        />

        <QuickLogStatusStepper
          boulder={boulder}
          isWinterSeries={isWinterSeries}
          isSent={isSent}
          attemptCount={attemptCount}
          computedStatus={computedStatus}
          selectedClimberColor={selectedClimberColor}
          onSelectFlash={() => {
            setIsSent(true);
            setAttemptCount(1);
          }}
          onSelectSent={() => {
            setIsSent(true);
            setAttemptCount((prev) => Math.max(2, prev));
          }}
          onSelectProject={() => {
            setIsSent(false);
            setAttemptCount((prev) => Math.max(1, prev));
          }}
          onAttemptCountChange={setAttemptCount}
          disabled={isBusy}
        />

        <div className="bg-surface-elevated border border-white/[0.07] rounded-xl p-3.5 sm:p-4">
          <BoulderReviewPicker
            rating={selectedRating}
            gradeOpinion={selectedGradeOpinion}
            onRatingChange={setSelectedRating}
            onGradeOpinionChange={setSelectedGradeOpinion}
            onClear={() => {
              setSelectedRating(null);
              setSelectedGradeOpinion(null);
            }}
            title="Climb Review"
            showIcon={true}
            clearLabel="Clear"
            size="sm"
            disabled={isBusy}
          />
        </div>

        <QuickLogDateRow
          logDate={logDate}
          showDatePicker={showDatePicker}
          accentColor={selectedClimberColor}
          onChangeDate={setLogDate}
          onToggleDatePicker={setShowDatePicker}
          disabled={isBusy}
        />

        <QuickLogUtilityRow
          boulder={boulder}
          nextBoulder={nextBoulder}
          boulderCommentsCount={boulderCommentsCount}
          selectedAttempt={selectedAttempt}
          selectedClimber={selectedClimber}
          isBusy={isBusy}
          deleting={deleting}
          confirmingClear={confirmingClear}
          onOpenDetails={onOpenDetails}
          onNavigateBoulder={onNavigateBoulder}
          onClose={onClose}
          onRequestClear={() => setConfirmingClear(true)}
          onCancelClear={() => setConfirmingClear(false)}
          onConfirmClear={handleConfirmClear}
          canDelete={Boolean(onDelete)}
        />
      </div>
    </ModalShell>
  );
};
