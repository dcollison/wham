import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, FileText, Grid, Layers, Loader2 } from 'lucide-react';
import { useAuthState } from '../../context/AuthContext';
import { useGymIndexes } from '../../context/GymContext';
import { Boulder, BulkAddBouldersParams, Grade, GymArea } from '../../types';
import { ModalShell } from '../ui';
import { useBulkDraftQueue } from './modals/useBulkDraftQueue';
import { BulkWallConfigBar } from './modals/BulkWallConfigBar';
import { BulkBuilderControls } from './modals/BulkBuilderControls';
import { BulkPastePanel } from './modals/BulkPastePanel';
import { BulkQueueList } from './modals/BulkQueueList';

interface BulkAddBouldersModalProps {
  isOpen: boolean;
  onClose: () => void;
  gymId: string;
  areaId: string | null;
  areaName: string;
  areas?: GymArea[];
  existingBoulders: Boulder[];
  onBulkAdd: (params: BulkAddBouldersParams) => Promise<void>;
  onSwitchToSingle?: () => void;
}

export const BulkAddBouldersModal: React.FC<BulkAddBouldersModalProps> = ({
  isOpen,
  onClose,
  gymId,
  areaId,
  areaName,
  areas = [],
  existingBoulders = [],
  onBulkAdd,
  onSwitchToSingle
}) => {
  const { currentUser } = useAuthState();
  const { areasByGym, bouldersByArea } = useGymIndexes();
  const activeColor = currentUser?.accent_color || '#F59E0B';

  const gymAreas = useMemo(() => {
    const indexed = areasByGym.get(gymId);
    if (indexed && indexed.length > 0 && areas.length === 0) return indexed;
    return areas
      .filter((a) => a.gym_id === gymId)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [areas, areasByGym, gymId]);

  const [selectedAreaId, setSelectedAreaId] = useState<string>(() => {
    if (areaId && gymAreas.some((a) => a.id === areaId)) return areaId;
    return gymAreas[0]?.id || '';
  });
  const [archiveExisting, setArchiveExisting] = useState(false);
  const [dateAdded, setDateAdded] = useState(() => new Date().toISOString().split('T')[0]);
  const [activeTab, setActiveTab] = useState<'visual' | 'paste'>('visual');
  const [isCompClimbs, setIsCompClimbs] = useState(false);
  const [curCompNumber, setCurCompNumber] = useState(1);

  const [curHoldColour, setCurHoldColour] = useState('Yellow');
  const [curGrade, setCurGrade] = useState<Grade>('V2');
  const [curNotes, setCurNotes] = useState('');
  const [autoAddOnGrade, setAutoAddOnGrade] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const prevIsOpenRef = useRef(false);
  const submittingRef = useRef(false);

  const resetCurNotes = useCallback(() => setCurNotes(''), []);
  const switchToVisual = useCallback(() => setActiveTab('visual'), []);

  const queue = useBulkDraftQueue({
    isCompClimbs,
    curHoldColour,
    curGrade,
    curNotes,
    curCompNumber,
    autoAddOnGrade,
    onResetNotes: resetCurNotes,
    onSetCompNumber: setCurCompNumber,
    onSetCurGrade: setCurGrade,
    onError: setErrorMessage,
    onSwitchToVisual: switchToVisual
  });

  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      queue.resetAll();
      const activeId =
        areaId && gymAreas.some((a) => a.id === areaId) ? areaId : gymAreas[0]?.id || '';
      setSelectedAreaId(activeId);
      const activeArea = gymAreas.find((a) => a.id === activeId);
      setIsCompClimbs(Boolean(activeArea?.is_comp_wall));
      setCurCompNumber(1);
      setCurNotes('');
      setErrorMessage(null);
      setDateAdded(new Date().toISOString().split('T')[0]);
    } else if (!isOpen && prevIsOpenRef.current) {
      queue.revokeAllUrls();
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen]);

  const effectiveAreaId =
    selectedAreaId && gymAreas.some((a) => a.id === selectedAreaId)
      ? selectedAreaId
      : areaId && gymAreas.some((a) => a.id === areaId)
      ? areaId
      : gymAreas[0]?.id || '';

  const currentArea = gymAreas.find((a) => a.id === effectiveAreaId);
  const displayAreaName = currentArea?.name || areaName;

  const existingActiveCount = useMemo(() => {
    const fromProps = existingBoulders.filter(
      (b) => b.gym_id === gymId && b.area_id === effectiveAreaId && !b.is_archived
    );
    if (fromProps.length > 0) return fromProps.length;
    return (bouldersByArea.get(effectiveAreaId) || []).filter((b) => !b.is_archived).length;
  }, [existingBoulders, bouldersByArea, gymId, effectiveAreaId]);

  const startNum = archiveExisting ? 1 : existingActiveCount + 1;

  const handleSaveAll = async () => {
    if (queue.draftQueue.length === 0 || submittingRef.current) return;
    if (!effectiveAreaId) {
      setErrorMessage('Please select a wall sector/area before saving.');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onBulkAdd({
        gymId,
        areaId: effectiveAreaId,
        boulders: queue.draftQueue.map(
          ({ holdColour, grade, notes, imageFile, imageDataUrl, isComp: itemIsComp, compNumber }, idx) => ({
            holdColour,
            grade: grade || 'VB',
            isComp: isCompClimbs || itemIsComp,
            compNumber: isCompClimbs || itemIsComp ? (compNumber ?? startNum + idx) : undefined,
            notes,
            imageFile,
            imageDataUrl
          })
        ),
        isCompWall: isCompClimbs,
        archiveExistingAreaBoulders: archiveExisting,
        dateAdded
      });
      queue.revokeAllUrls();
      onClose();
    } catch (err: unknown) {
      console.error('Failed to bulk add boulders:', err);
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to bulk add climbs to database. Please check your connection.';
      setErrorMessage(msg);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const headerActions = onSwitchToSingle ? (
    <button
      type="button"
      disabled={isSubmitting}
      onClick={onSwitchToSingle}
      className="min-h-[40px] hidden sm:inline-flex items-center text-xs font-semibold text-slate-300 hover:text-white px-3 py-1.5 rounded-full hover:bg-surface-high transition-colors disabled:opacity-40"
    >
      Single Add
    </button>
  ) : undefined;

  const footer = (
    <div className="flex items-center justify-between gap-2.5">
      <button
        type="button"
        onClick={onClose}
        disabled={isSubmitting}
        className="min-h-[48px] py-3 px-5 rounded-full text-xs sm:text-sm font-semibold bg-surface-elevated hover:bg-surface-high text-slate-200 border border-white/[0.08] active-press transition-colors disabled:opacity-40"
      >
        Cancel
      </button>

      <button
        type="button"
        onClick={handleSaveAll}
        disabled={isSubmitting || queue.draftQueue.length === 0 || Boolean(queue.compressingDraftId)}
        style={{ backgroundColor: activeColor, color: '#000000' }}
        className="flex-1 sm:flex-initial min-h-[50px] py-3 px-6 rounded-full text-xs sm:text-sm font-black flex items-center justify-center gap-2 active-press transition-all shadow-xl disabled:opacity-40 tabular-nums"
      >
        {isSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
        )}
        <span>
          {isSubmitting
            ? 'Saving Wall Set...'
            : `Save All (${queue.draftQueue.length} ${queue.draftQueue.length === 1 ? 'Climb' : 'Climbs'})`}
        </span>
      </button>
    </div>
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      placement="responsive"
      title="Bulk Log Wall Set"
      subtitle={displayAreaName}
      headerIcon={
        <div
          className="p-2 rounded-lg"
          style={{
            backgroundColor: `${activeColor}15`,
            border: `1px solid ${activeColor}30`,
            color: activeColor
          }}
        >
          <Layers className="w-5 h-5" />
        </div>
      }
      headerActions={headerActions}
      footer={footer}
      closeOnEscape={!isSubmitting}
      closeOnBackdrop={!isSubmitting}
      hideCloseButton={isSubmitting}
      bodyClassName="p-4 sm:p-5 flex flex-col gap-4"
    >
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5 animate-fadeIn">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <span className="font-bold text-white">Action Required</span>
            <span className="leading-relaxed text-xs text-rose-200">{errorMessage}</span>
          </div>
        </div>
      )}

      <BulkWallConfigBar
        gymAreas={gymAreas}
        effectiveAreaId={effectiveAreaId}
        displayAreaName={displayAreaName}
        existingActiveCount={existingActiveCount}
        dateAdded={dateAdded}
        archiveExisting={archiveExisting}
        isCompClimbs={isCompClimbs}
        activeColor={activeColor}
        disabled={isSubmitting}
        onChangeArea={(nextId) => {
          setSelectedAreaId(nextId);
          const nextArea = gymAreas.find((a) => a.id === nextId);
          setIsCompClimbs(Boolean(nextArea?.is_comp_wall));
        }}
        onChangeDate={setDateAdded}
        onChangeArchiveExisting={setArchiveExisting}
        onToggleCompClimbs={() => setIsCompClimbs((prev) => !prev)}
      />

      {/* Entry Mode Switcher */}
      <div className="flex items-center gap-1 p-1 bg-carbon rounded-full border border-white/[0.08] w-fit">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setActiveTab('visual')}
          style={activeTab === 'visual' ? { backgroundColor: activeColor, color: '#000000' } : undefined}
          className={`min-h-[40px] flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all active-press ${
            activeTab === 'visual' ? 'shadow-sm' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          <span>Wall Builder</span>
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setActiveTab('paste')}
          style={activeTab === 'paste' ? { backgroundColor: activeColor, color: '#000000' } : undefined}
          className={`min-h-[40px] flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all active-press ${
            activeTab === 'paste' ? 'shadow-sm' : 'text-slate-300 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Batch Paste</span>
        </button>
      </div>

      {activeTab === 'visual' ? (
        <BulkBuilderControls
          curHoldColour={curHoldColour}
          curGrade={curGrade}
          curNotes={curNotes}
          curCompNumber={curCompNumber}
          draftCount={queue.draftQueue.length}
          isCompClimbs={isCompClimbs}
          autoAddOnGrade={autoAddOnGrade}
          activeColor={activeColor}
          disabled={isSubmitting}
          onChangeHoldColour={setCurHoldColour}
          onSelectGrade={queue.handleSelectGrade}
          onChangeNotes={setCurNotes}
          onChangeCompNumber={setCurCompNumber}
          onQuickSelectCompNumber={queue.handleQuickSelectCompNumber}
          onToggleAutoAdd={setAutoAddOnGrade}
          onAddDraft={() => queue.handleAddDraft()}
          onAddTemplate={queue.handleAddTemplate}
        />
      ) : (
        <BulkPastePanel
          pasteText={queue.pasteText}
          pasteFeedback={queue.pasteFeedback}
          activeColor={activeColor}
          disabled={isSubmitting}
          onChangePasteText={queue.setPasteText}
          onParse={queue.handleParseText}
        />
      )}

      <BulkQueueList
        draftQueue={queue.draftQueue}
        gradeBreakdown={queue.gradeBreakdown}
        isCompClimbs={isCompClimbs}
        startNum={startNum}
        compressingDraftId={queue.compressingDraftId}
        disabled={isSubmitting}
        onUpdateCompNumber={queue.handleUpdateCompNumber}
        onUpdateNotes={queue.handleUpdateNotes}
        onPhotoUpload={queue.handlePhotoUpload}
        onRemovePhoto={queue.handleRemovePhoto}
        onMove={queue.handleMove}
        onDuplicate={queue.handleDuplicate}
        onRemove={queue.handleRemove}
        onClearAll={queue.resetAll}
      />
    </ModalShell>
  );
};
