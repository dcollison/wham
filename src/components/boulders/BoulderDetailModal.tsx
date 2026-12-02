import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuthState } from '../../context/AuthContext';
import { useGymActions, useGymData, useGymIndexes } from '../../context/GymContext';
import {
  Attempt,
  Boulder,
  Comment,
  Grade,
  GradeOpinion,
  GymArea,
  Profile,
  ReviewRating
} from '../../types';
import { calcBoulderReviewSummary } from '../../lib/reviews';
import { getBoulderAgeInfo } from '../../lib/resetStatus';
import { ModalShell } from '../ui';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { useModalSwipeNav } from './modals/BoulderNavStepper';
import { BoulderDetailHeader } from './modals/BoulderDetailHeader';
import { BoulderDetailBanners } from './modals/BoulderDetailBanners';
import { BoulderEditForm } from './modals/BoulderEditForm';
import { BoulderPhotoSection } from './modals/BoulderPhotoSection';
import { BoulderCrewSection } from './modals/BoulderCrewSection';
import { BoulderReviewsSection } from './modals/BoulderReviewsSection';
import { BoulderCommentsThread } from './modals/BoulderCommentsThread';

interface BoulderDetailModalProps {
  boulder: Boulder | null;
  isOpen: boolean;
  onClose: () => void;
  attempts: Attempt[];
  comments: Comment[];
  climbers: Profile[];
  currentUserId?: string;
  areaName?: string;
  areas?: GymArea[];
  gymName?: string;
  onQuickLog: (boulder: Boulder, targetUserId?: string) => void;
  onAddComment: (boulderId: string, content: string) => Promise<void>;
  onDeleteComment?: (commentId: string) => Promise<void>;
  onToggleArchive: (boulderId: string, archive: boolean) => Promise<void>;
  onMoveBoulder?: (boulderId: string, targetAreaId: string, unarchive?: boolean) => Promise<void>;
  onUpdateBoulder?: (
    boulderId: string,
    updates: {
      holdColour?: string;
      grade?: Grade;
      notes?: string | null;
      isComp?: boolean;
      compNumber?: number;
    }
  ) => Promise<void>;
  onDeleteBoulder?: (boulderId: string) => Promise<void>;
  filteredBoulders?: Boulder[];
  onNavigateBoulder?: (boulder: Boulder) => void;
}

export const BoulderDetailModal: React.FC<BoulderDetailModalProps> = ({
  boulder,
  isOpen,
  onClose,
  attempts,
  comments,
  climbers,
  currentUserId,
  areaName,
  areas,
  gymName,
  onQuickLog,
  onAddComment,
  onDeleteComment,
  onToggleArchive,
  onMoveBoulder,
  onUpdateBoulder,
  onDeleteBoulder,
  filteredBoulders,
  onNavigateBoulder
}) => {
  const { climbersById } = useAuthState();
  const { areas: contextAreas, gyms: contextGyms } = useGymData();
  const { areasById, reviewsByBoulder } = useGymIndexes();
  const {
    moveBoulder: contextMoveBoulder,
    updateBoulder: contextUpdateBoulder,
    deleteBoulder: contextDeleteBoulder,
    saveReview,
    deleteReview
  } = useGymActions();

  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [moveSuccessMessage, setMoveSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editHoldColour, setEditHoldColour] = useState('');
  const [editGrade, setEditGrade] = useState<Grade>('VB');
  const [editAreaId, setEditAreaId] = useState('');
  const [editRestoreOnMove, setEditRestoreOnMove] = useState(true);
  const [editNotes, setEditNotes] = useState('');
  const [editIsComp, setEditIsComp] = useState(false);
  const [editCompNumber, setEditCompNumber] = useState(1);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isSavingReview, setIsSavingReview] = useState(false);

  const savingEditRef = useRef(false);
  const deletingRef = useRef(false);
  const archivingRef = useRef(false);
  const savingReviewRef = useRef(false);
  const moveBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (moveBannerTimerRef.current) clearTimeout(moveBannerTimerRef.current);
    };
  }, []);

  const allAreas = areas || contextAreas || [];
  const matchedArea = boulder
    ? areasById.get(boulder.area_id) || allAreas.find((a) => a.id === boulder.area_id)
    : undefined;
  const resolvedAreaName = areaName || matchedArea?.name;
  const matchedGym = boulder
    ? contextGyms.find((g) => g.id === boulder.gym_id || g.id === matchedArea?.gym_id)
    : undefined;
  const resolvedGymName = gymName || matchedGym?.name;
  const resetInfo = getBoulderAgeInfo(boulder?.date_added);

  const boulderReviews = boulder ? reviewsByBoulder.get(boulder.id) || [] : [];
  const reviewSummary = useMemo(() => calcBoulderReviewSummary(boulderReviews), [boulderReviews]);
  const userReview = useMemo(
    () => (currentUserId && boulder ? boulderReviews.find((r) => r.user_id === currentUserId) : undefined),
    [boulderReviews, currentUserId, boulder?.id]
  );

  const boulderComments = useMemo(() => {
    if (!boulder) return [];
    const seen = new Map<string, Comment>();
    for (let i = 0; i < comments.length; i++) {
      const c = comments[i];
      if (c.boulder_id === boulder.id) seen.set(c.id, c);
    }
    return Array.from(seen.values()).sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  }, [comments, boulder?.id]);

  const userAttempt = attempts.find(
    (a) => a.user_id === currentUserId && (a.status as string) !== 'untried'
  );
  const currentClimber = currentUserId
    ? climbersById.get(currentUserId) || climbers.find((c) => c.id === currentUserId)
    : undefined;
  const activeColor = currentClimber?.accent_color || '#F59E0B';

  const availableGymAreas = useMemo(() => {
    if (!boulder) return [];
    return allAreas
      .filter((a) => a.gym_id === boulder.gym_id || a.gym_id === matchedArea?.gym_id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [allAreas, boulder?.gym_id, matchedArea?.gym_id]);

  const syncEditFieldsFromBoulder = (target: Boulder) => {
    setEditAreaId(target.area_id);
    setEditRestoreOnMove(target.is_archived);
    setEditHoldColour(target.hold_colour);
    setEditGrade(target.grade);
    setEditNotes(target.notes || '');
    setEditIsComp(Boolean(target.is_comp || matchedArea?.is_comp_wall));
    setEditCompNumber(
      target.comp_number ?? (target.display_order ?? Math.round(target.position_order) ?? 1)
    );
  };

  useEffect(() => {
    if (boulder) syncEditFieldsFromBoulder(boulder);
    setIsEditing(false);
    setIsConfirmingDelete(false);
    setEditError(null);
    setActionError(null);
    setMoveSuccessMessage(null);
    setIsLightboxOpen(false);
  }, [boulder?.id, isOpen]);

  useEffect(() => {
    if (boulder && !isEditing) syncEditFieldsFromBoulder(boulder);
  }, [
    boulder?.area_id,
    boulder?.is_archived,
    boulder?.hold_colour,
    boulder?.grade,
    boulder?.notes,
    boulder?.is_comp,
    boulder?.comp_number,
    isEditing,
    matchedArea?.is_comp_wall
  ]);

  const currentIndex =
    boulder && filteredBoulders ? filteredBoulders.findIndex((b) => b.id === boulder.id) : -1;
  const totalFiltered = filteredBoulders ? filteredBoulders.length : 0;
  const hasFilter = currentIndex !== -1 && totalFiltered > 0;
  const prevBoulder = hasFilter && currentIndex > 0 ? filteredBoulders![currentIndex - 1] : null;
  const nextBoulder =
    hasFilter && currentIndex < totalFiltered - 1 ? filteredBoulders![currentIndex + 1] : null;

  const isBusy = isSavingEdit || isDeleting || isArchiving;
  const swipeHandlers = useModalSwipeNav({
    prevBoulder,
    nextBoulder,
    onNavigate: onNavigateBoulder,
    disabled: isBusy || isEditing
  });

  const handleReviewUpdate = async (
    nextRating: ReviewRating | null | undefined,
    nextGrade: GradeOpinion | null | undefined
  ) => {
    if (!boulder || !currentUserId || savingReviewRef.current) return;
    savingReviewRef.current = true;
    setIsSavingReview(true);
    try {
      if (!nextRating && !nextGrade && !userReview?.comment) {
        await deleteReview(boulder.id, currentUserId);
      } else {
        await saveReview({
          boulderId: boulder.id,
          userId: currentUserId,
          rating: nextRating,
          gradeOpinion: nextGrade,
          comment: userReview?.comment
        });
      }
    } finally {
      savingReviewRef.current = false;
      setIsSavingReview(false);
    }
  };

  const handleToggleArchive = async (archive: boolean) => {
    if (!boulder || archivingRef.current) return;
    archivingRef.current = true;
    setIsArchiving(true);
    setActionError(null);
    try {
      await onToggleArchive(boulder.id, archive);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to update archive status.');
    } finally {
      archivingRef.current = false;
      setIsArchiving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!boulder || savingEditRef.current) return;
    const updateFn = onUpdateBoulder || contextUpdateBoulder;
    const moveFn = onMoveBoulder || contextMoveBoulder;
    if (!updateFn) return;

    savingEditRef.current = true;
    setIsSavingEdit(true);
    setEditError(null);
    try {
      const areaChanged = Boolean(editAreaId && editAreaId !== boulder.area_id);
      if (areaChanged && moveFn) {
        await moveFn(boulder.id, editAreaId, editRestoreOnMove);
        const targetArea = areasById.get(editAreaId) || allAreas.find((a) => a.id === editAreaId);
        setMoveSuccessMessage(
          `Moved to ${targetArea?.name || 'target sector'}${
            editRestoreOnMove && boulder.is_archived ? ' & restored to active wall' : ''
          }!`
        );
        if (moveBannerTimerRef.current) clearTimeout(moveBannerTimerRef.current);
        moveBannerTimerRef.current = setTimeout(() => setMoveSuccessMessage(null), 3500);
      }

      await updateFn(boulder.id, {
        holdColour: editHoldColour,
        grade: editGrade,
        notes: editNotes.trim() || null,
        isComp: editIsComp,
        compNumber: editIsComp ? editCompNumber : undefined
      });
      setIsEditing(false);
    } catch (err: unknown) {
      console.error('Failed to update boulder:', err);
      setEditError(err instanceof Error ? err.message : 'Failed to save changes. Please try again.');
    } finally {
      savingEditRef.current = false;
      setIsSavingEdit(false);
    }
  };

  const handleDeleteBoulder = async () => {
    if (!boulder || deletingRef.current) return;
    const deleteFn = onDeleteBoulder || contextDeleteBoulder;
    if (!deleteFn) return;

    deletingRef.current = true;
    setIsDeleting(true);
    setActionError(null);
    try {
      await deleteFn(boulder.id);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to delete boulder:', err);
      setActionError(err instanceof Error ? err.message : 'Failed to delete climb.');
      setIsDeleting(false);
    } finally {
      deletingRef.current = false;
    }
  };

  if (!isOpen || !boulder) return null;

  const lightboxNode =
    isLightboxOpen && boulder.image_url && typeof document !== 'undefined'
      ? createPortal(
          <div className="fixed inset-0 z-[60] pointer-events-none [&>*]:pointer-events-auto">
            <PhotoLightboxModal
              isOpen={true}
              onClose={() => setIsLightboxOpen(false)}
              imageUrl={boulder.image_url}
              title={`#${boulder.display_order ?? Math.round(boulder.position_order)} • ${boulder.hold_colour} ${boulder.grade}`}
              subtitle={resolvedAreaName}
            />
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        size="lg"
        placement="responsive"
        closeOnEscape={!isLightboxOpen && !isBusy}
        closeOnBackdrop={!isLightboxOpen && !isBusy}
        ariaLabel={`Climb details: ${boulder.hold_colour} ${boulder.grade}`}
        bodyClassName="flex flex-col"
      >
        <BoulderDetailHeader
          boulder={boulder}
          isEditing={isEditing}
          editHoldColour={editHoldColour}
          editGrade={editGrade}
          editIsComp={editIsComp}
          editCompNumber={editCompNumber}
          resolvedAreaName={resolvedAreaName}
          resolvedGymName={resolvedGymName}
          currentIndex={currentIndex}
          totalFiltered={totalFiltered}
          prevBoulder={prevBoulder}
          nextBoulder={nextBoulder}
          isArchiving={isArchiving}
          isBusy={isBusy}
          onNavigateBoulder={onNavigateBoulder}
          onToggleEdit={() => {
            setIsEditing((prev) => !prev);
            setIsConfirmingDelete(false);
          }}
          onToggleArchive={() => handleToggleArchive(!boulder.is_archived)}
          onRequestDelete={() => {
            setIsConfirmingDelete(true);
            setIsEditing(false);
          }}
          onClose={onClose}
          swipeHandlers={swipeHandlers}
        />

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 flex flex-col gap-5">
          <BoulderDetailBanners
            boulder={boulder}
            resolvedAreaName={resolvedAreaName}
            actionError={actionError}
            moveSuccessMessage={moveSuccessMessage}
            isConfirmingDelete={isConfirmingDelete}
            isDeleting={isDeleting}
            isArchiving={isArchiving}
            onCancelDelete={() => setIsConfirmingDelete(false)}
            onConfirmDelete={handleDeleteBoulder}
            onRestoreArchived={() => handleToggleArchive(false)}
            onStartEdit={() => {
              setIsEditing(true);
              setIsConfirmingDelete(false);
            }}
          />

          {isEditing && (
            <BoulderEditForm
              boulder={boulder}
              activeColor={activeColor}
              availableGymAreas={availableGymAreas}
              editHoldColour={editHoldColour}
              editGrade={editGrade}
              editAreaId={editAreaId}
              editRestoreOnMove={editRestoreOnMove}
              editNotes={editNotes}
              editIsComp={editIsComp}
              editCompNumber={editCompNumber}
              isSavingEdit={isSavingEdit}
              editError={editError}
              onChangeHoldColour={setEditHoldColour}
              onChangeGrade={setEditGrade}
              onChangeAreaId={setEditAreaId}
              onChangeRestoreOnMove={setEditRestoreOnMove}
              onChangeNotes={setEditNotes}
              onToggleIsComp={() => setEditIsComp((prev) => !prev)}
              onChangeCompNumber={setEditCompNumber}
              onRequestDelete={() => {
                setIsEditing(false);
                setIsConfirmingDelete(true);
              }}
              onCancel={() => {
                setIsEditing(false);
                syncEditFieldsFromBoulder(boulder);
              }}
              onSave={handleSaveEdit}
            />
          )}

          <BoulderPhotoSection boulder={boulder} onOpenLightbox={() => setIsLightboxOpen(true)} />

          <BoulderCrewSection
            boulder={boulder}
            attempts={attempts}
            climbers={climbers}
            currentUserId={currentUserId}
            userAttempt={userAttempt}
            activeColor={activeColor}
            resolvedGymName={resolvedGymName}
            resetInfo={resetInfo}
            isEditing={isEditing}
            nextBoulder={nextBoulder}
            onStartEdit={() => {
              setIsEditing(true);
              setIsConfirmingDelete(false);
            }}
            onNavigateBoulder={onNavigateBoulder}
            onQuickLogForUser={(targetUserId) => {
              onClose();
              onQuickLog(boulder, targetUserId);
            }}
          />

          <BoulderReviewsSection
            boulderReviews={boulderReviews}
            reviewSummary={reviewSummary}
            userReview={userReview}
            currentUserId={currentUserId}
            climbersById={climbersById}
            climbers={climbers}
            isSavingReview={isSavingReview}
            onRatingChange={(r) => handleReviewUpdate(r, userReview?.grade_opinion)}
            onGradeOpinionChange={(g) => handleReviewUpdate(userReview?.rating, g)}
            onClearReview={() => handleReviewUpdate(null, null)}
          />

          <BoulderCommentsThread
            boulderId={boulder.id}
            comments={boulderComments}
            climbersById={climbersById}
            climbers={climbers}
            currentUserId={currentUserId}
            activeColor={activeColor}
            onAddComment={onAddComment}
            onDeleteComment={onDeleteComment}
          />
        </div>
      </ModalShell>

      {lightboxNode}
    </>
  );
};
