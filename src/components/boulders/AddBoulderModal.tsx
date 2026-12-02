import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Layers, Loader2, Plus, Trophy } from 'lucide-react';
import { useAuthState } from '../../context/AuthContext';
import { useGymIndexes } from '../../context/GymContext';
import { Boulder, Grade, GymArea } from '../../types';
import { CompressionResult } from '../../lib/imageCompressor';
import { isWinterSeriesAreaId } from '../../lib/winterSeries';
import { ModalShell } from '../ui';
import { HoldColorPicker } from './modals/HoldColorPicker';
import { GradePicker } from './modals/GradePicker';
import { PhotoUploadField } from './modals/PhotoUploadField';

interface AddBoulderModalProps {
  isOpen: boolean;
  onClose: () => void;
  gymId: string;
  areaId: string | null;
  areaName: string;
  areas?: GymArea[];
  existingBoulders: Boulder[];
  defaultInsertAfterId?: string | null;
  onSwitchToBulk?: () => void;
  onAdd: (params: {
    gymId: string;
    areaId: string;
    holdColour: string;
    grade: Grade;
    notes?: string;
    imageFile?: File | null;
    imageDataUrl?: string | null;
    insertAfterBoulderId?: string | null;
    isComp?: boolean;
    compNumber?: number;
  }) => Promise<void>;
}

export const AddBoulderModal: React.FC<AddBoulderModalProps> = ({
  isOpen,
  onClose,
  gymId,
  areaId,
  areaName,
  areas = [],
  existingBoulders,
  defaultInsertAfterId,
  onSwitchToBulk,
  onAdd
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
  const [holdColour, setHoldColour] = useState<string>('Yellow');
  const [grade, setGrade] = useState<Grade>('V2');
  const [isComp, setIsComp] = useState<boolean>(false);
  const [compNumber, setCompNumber] = useState<number>(1);
  const [notes, setNotes] = useState<string>('');
  const [insertAfterId, setInsertAfterId] = useState<string>(defaultInsertAfterId || '');
  const [compressionResult, setCompressionResult] = useState<CompressionResult | null>(null);
  const [compressing, setCompressing] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const prevIsOpenRef = useRef(false);
  const submittingRef = useRef(false);

  const getNextCompNumberForArea = (targetAreaId: string) => {
    const fromProps = existingBoulders.filter(
      (b) => b.gym_id === gymId && b.area_id === targetAreaId && !b.is_archived
    );
    const source = fromProps.length > 0 ? fromProps : (bouldersByArea.get(targetAreaId) || []);
    let maxComp = 0;
    for (let i = 0; i < source.length; i++) {
      const b = source[i];
      if (!b.is_archived && (b.comp_number || 0) > maxComp) {
        maxComp = b.comp_number || 0;
      }
    }
    return maxComp + 1;
  };

  // Sync selected area and reset form ONLY when modal transitions closed -> open
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      const activeId =
        areaId && gymAreas.some((a) => a.id === areaId) ? areaId : gymAreas[0]?.id || '';
      setSelectedAreaId(activeId);
      const activeArea = gymAreas.find((a) => a.id === activeId);
      setIsComp(Boolean(activeArea?.is_comp_wall));
      setCompNumber(getNextCompNumberForArea(activeId));
      setInsertAfterId(defaultInsertAfterId || '');
      setNotes('');
      setCompressionResult(null);
      setErrorMessage(null);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen]);

  const effectiveAreaId =
    selectedAreaId && gymAreas.some((a) => a.id === selectedAreaId)
      ? selectedAreaId
      : areaId && gymAreas.some((a) => a.id === areaId)
      ? areaId
      : gymAreas[0]?.id || '';

  const currentSelectedArea = gymAreas.find((a) => a.id === effectiveAreaId);
  const displayAreaName = currentSelectedArea?.name || areaName;

  // Active boulders in this specific gym & area sorted clockwise
  const areaBoulders = useMemo(() => {
    const filtered = existingBoulders.filter(
      (b) => b.gym_id === gymId && b.area_id === effectiveAreaId && !b.is_archived
    );
    if (filtered.length > 0) {
      return filtered.sort((a, b) => a.position_order - b.position_order);
    }
    return (bouldersByArea.get(effectiveAreaId) || []).filter((b) => !b.is_archived);
  }, [existingBoulders, bouldersByArea, gymId, effectiveAreaId]);

  const effectiveInsertAfterId = areaBoulders.some((b) => b.id === insertAfterId)
    ? insertAfterId
    : '';

  const handleSectorChange = (nextAreaId: string) => {
    setSelectedAreaId(nextAreaId);
    setInsertAfterId('');
    const targetArea = gymAreas.find((a) => a.id === nextAreaId);
    setIsComp(Boolean(targetArea?.is_comp_wall));
    setCompNumber(getNextCompNumberForArea(nextAreaId));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submittingRef.current || compressing) return;
    if (!effectiveAreaId) {
      setErrorMessage('Please select a sector before adding a boulder.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await onAdd({
        gymId,
        areaId: effectiveAreaId,
        holdColour,
        grade: grade || 'VB',
        isComp,
        compNumber: isComp ? compNumber : undefined,
        notes: notes.trim() || undefined,
        imageFile: compressionResult?.file || null,
        imageDataUrl: compressionResult?.dataUrl || null,
        insertAfterBoulderId: effectiveInsertAfterId || null
      });
      onClose();
      setNotes('');
      setCompressionResult(null);
      setInsertAfterId('');
    } catch (err: unknown) {
      console.error('Failed to add boulder:', err);
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to save climb to database. Please check your connection.';
      setErrorMessage(msg);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const headerActions = onSwitchToBulk ? (
    <button
      type="button"
      disabled={submitting}
      onClick={() => {
        onClose();
        onSwitchToBulk();
      }}
      className="min-h-[40px] flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-all active-press border disabled:opacity-50"
      style={{
        color: activeColor,
        backgroundColor: `${activeColor}15`,
        borderColor: `${activeColor}30`
      }}
    >
      <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: activeColor }} />
      <span>Bulk Mode</span>
    </button>
  ) : undefined;

  const footer = (
    <button
      type="button"
      onClick={() => handleSubmit()}
      disabled={submitting || compressing}
      style={{ backgroundColor: activeColor, color: '#000000' }}
      className="w-full min-h-[52px] py-3.5 px-5 rounded-full font-black text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-xl active-press disabled:opacity-50"
    >
      {submitting ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : (
        <Plus className="w-5 h-5 stroke-[2.5]" />
      )}
      <span>{submitting ? 'Adding Boulder...' : 'Add Boulder'}</span>
    </button>
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      placement="responsive"
      title="Add Boulder"
      subtitle={displayAreaName}
      headerIcon={<Plus className="w-5 h-5" style={{ color: activeColor }} />}
      headerActions={headerActions}
      footer={footer}
      closeOnEscape={!submitting}
      closeOnBackdrop={!submitting}
      hideCloseButton={submitting}
      bodyClassName="p-4 sm:p-5 flex flex-col gap-4"
    >
      {errorMessage && (
        <div className="p-3.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5 animate-fadeIn">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <span className="font-bold text-white">Database Sync Blocked</span>
            <span className="leading-relaxed text-xs text-rose-200">{errorMessage}</span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Target Sector Selector (Shown when browsing All Areas) */}
        {!areaId && gymAreas.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label className="ds-label" htmlFor="add-boulder-sector">
              Sector
            </label>
            <select
              id="add-boulder-sector"
              value={effectiveAreaId}
              disabled={submitting}
              onChange={(e) => handleSectorChange(e.target.value)}
              className="ds-input min-h-[44px] text-xs rounded-lg p-3"
            >
              {gymAreas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Shared Hold Colour Picker */}
        <HoldColorPicker
          value={holdColour}
          onChange={setHoldColour}
          activeColor={activeColor}
          disabled={submitting}
        />

        {/* Mode Switcher / Comp Wall indicator */}
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-surface-elevated border border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Trophy className={`w-4 h-4 shrink-0 ${isComp ? 'text-amber-400' : 'text-slate-400'}`} />
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-100 block truncate">
                {isComp ? 'Numbered Comp Problem' : 'Standard V-Graded Problem'}
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                {isComp
                  ? isWinterSeriesAreaId(effectiveAreaId)
                    ? '3 / 2 / 1 comp points'
                    : '10 / 7 / 4 festival points'
                  : 'Includes career stats & grade charts'}
              </span>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => setIsComp((prev) => !prev)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-all active-press shrink-0 ${
              isComp
                ? 'bg-amber-400 text-black'
                : 'bg-surface-high text-slate-200 hover:text-white border border-white/[0.1]'
            }`}
          >
            {isComp ? 'Comp #' : 'V-Grade'}
          </button>
        </div>

        {/* Grade Picker OR Comp Problem Number Input */}
        {isComp ? (
          <div className="flex flex-col gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 animate-fadeIn">
            <label
              htmlFor="add-boulder-comp-number"
              className="text-xs font-bold text-amber-300 uppercase tracking-wider"
            >
              Comp Problem Number
            </label>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xl font-bold text-amber-400">#</span>
              <input
                id="add-boulder-comp-number"
                type="number"
                min="1"
                max="200"
                disabled={submitting}
                value={compNumber || ''}
                onChange={(e) => setCompNumber(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-28 min-h-[44px] bg-carbon border border-amber-500/50 text-amber-200 font-mono tabular-nums font-bold text-lg rounded-md py-2 px-3 outline-none focus:border-amber-400"
              />
              <span className="text-xs text-slate-300">Next sequential problem</span>
            </div>
          </div>
        ) : (
          <GradePicker
            value={grade}
            onChange={setGrade}
            activeColor={activeColor}
            layout="strip"
            disabled={submitting}
          />
        )}

        {/* "Insert Boulder Adjacent" Clockwise Order Selector */}
        <div className="flex flex-col gap-2 bg-surface-elevated p-3.5 rounded-lg border border-white/[0.08]">
          <label className="ds-label" htmlFor="add-boulder-position">
            Wall Position
          </label>
          <select
            id="add-boulder-position"
            value={effectiveInsertAfterId}
            disabled={submitting}
            onChange={(e) => setInsertAfterId(e.target.value)}
            className="ds-input min-h-[44px] text-xs rounded-md p-2.5"
          >
            <option value="">
              {areaBoulders.length === 0
                ? 'First climb in this sector (Position #1)'
                : `At the End of Area (Position #${areaBoulders.length + 1})`}
            </option>
            {areaBoulders.map((b, idx) => (
              <option key={b.id} value={b.id}>
                Insert after #{idx + 1}: {b.hold_colour} {b.grade}
                {b.notes ? ` ("${b.notes.slice(0, 20)}...")` : ''}
              </option>
            ))}
          </select>
          {areaBoulders.length > 0 && (
            <p className="text-[11px] text-slate-400">
              Inserts clockwise between climbs without shifting existing numbers.
            </p>
          )}
        </div>

        {/* Shared Photo Upload with Canvas Compression & Blob URL Cleanup */}
        <PhotoUploadField
          value={compressionResult}
          onChange={setCompressionResult}
          onCompressingChange={setCompressing}
          activeColor={activeColor}
          disabled={submitting}
        />

        {/* Beta / Climb Notes */}
        <div className="flex flex-col gap-1.5">
          <label className="ds-label" htmlFor="add-boulder-notes">
            Beta Notes
          </label>
          <textarea
            id="add-boulder-notes"
            rows={2}
            disabled={submitting}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Low crimp start, high left heel, reachy top move..."
            className="ds-input text-xs rounded-lg p-3 resize-none"
          />
        </div>
      </form>
    </ModalShell>
  );
};
