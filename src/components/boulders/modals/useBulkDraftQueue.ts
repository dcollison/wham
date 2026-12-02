import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Grade } from '../../../types';
import { compressImage } from '../../../lib/imageCompressor';
import {
  buildCompBatchDrafts,
  buildGradeLadderDrafts,
  createDraftId,
  DraftBoulder,
  parseSetterNotes
} from './bulkParse';

export interface UseBulkDraftQueueOptions {
  isCompClimbs: boolean;
  curHoldColour: string;
  curGrade: Grade;
  curNotes: string;
  curCompNumber: number;
  autoAddOnGrade: boolean;
  onResetNotes: () => void;
  onSetCompNumber: (updater: number | ((prev: number) => number)) => void;
  onSetCurGrade: (grade: Grade) => void;
  onError: (message: string | null) => void;
  onSwitchToVisual: () => void;
}

export function useBulkDraftQueue({
  isCompClimbs,
  curHoldColour,
  curGrade,
  curNotes,
  curCompNumber,
  autoAddOnGrade,
  onResetNotes,
  onSetCompNumber,
  onSetCurGrade,
  onError,
  onSwitchToVisual
}: UseBulkDraftQueueOptions) {
  const [draftQueue, setDraftQueue] = useState<DraftBoulder[]>([]);
  const [compressingDraftId, setCompressingDraftId] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState<{ success: number; warnings: string[] } | null>(
    null
  );

  const objectUrlsRef = useRef<Set<string>>(new Set());

  const revokeUrl = useCallback((url?: string) => {
    if (url && objectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  }, []);

  const revokeAllUrls = useCallback(() => {
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => revokeAllUrls();
  }, [revokeAllUrls]);

  const gradeBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < draftQueue.length; i++) {
      const g = draftQueue[i].grade;
      counts[g] = (counts[g] || 0) + 1;
    }
    return counts;
  }, [draftQueue]);

  const resetAll = useCallback(() => {
    revokeAllUrls();
    setDraftQueue([]);
    setPasteText('');
    setPasteFeedback(null);
  }, [revokeAllUrls]);

  const handleAddDraft = useCallback(
    (
      hold: string = curHoldColour,
      gr: Grade = curGrade,
      notes: string = curNotes,
      compNum?: number
    ) => {
      const chosenCompNum = compNum !== undefined ? compNum : curCompNumber;
      const newItem: DraftBoulder = {
        id: createDraftId(),
        holdColour: hold,
        grade: gr || 'VB',
        isComp: isCompClimbs,
        compNumber: isCompClimbs ? chosenCompNum : undefined,
        notes: notes.trim() || undefined
      };
      setDraftQueue((prev) => [...prev, newItem]);
      onResetNotes();
      if (isCompClimbs) {
        onSetCompNumber(chosenCompNum + 1);
      }
    },
    [curHoldColour, curGrade, curNotes, curCompNumber, isCompClimbs, onResetNotes, onSetCompNumber]
  );

  const handleSelectGrade = useCallback(
    (gr: Grade) => {
      onSetCurGrade(gr);
      if (autoAddOnGrade) {
        handleAddDraft(curHoldColour, gr, curNotes);
      }
    },
    [autoAddOnGrade, curHoldColour, curNotes, handleAddDraft, onSetCurGrade]
  );

  const handleQuickSelectCompNumber = useCallback(
    (num: number) => {
      onSetCompNumber(num);
      if (autoAddOnGrade) {
        handleAddDraft(curHoldColour, 'VB', curNotes, num);
      }
    },
    [autoAddOnGrade, curHoldColour, curNotes, handleAddDraft, onSetCompNumber]
  );

  const handleAddTemplate = useCallback(
    (preset: 'comp5' | 'comp10' | 'circuit4') => {
      if (preset === 'comp5' || preset === 'comp10') {
        const count = preset === 'comp5' ? 5 : 10;
        const batch = buildCompBatchDrafts(count, curCompNumber, curHoldColour);
        setDraftQueue((prev) => [...prev, ...batch]);
        onSetCompNumber((prev) => prev + count);
      } else {
        const batch = buildGradeLadderDrafts(['V1', 'V2', 'V3', 'V4'], curHoldColour);
        setDraftQueue((prev) => [...prev, ...batch]);
      }
    },
    [curCompNumber, curHoldColour, onSetCompNumber]
  );

  const handleUpdateCompNumber = useCallback((id: string, num: number) => {
    setDraftQueue((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, compNumber: isNaN(num) ? 1 : Math.max(1, num) } : item
      )
    );
  }, []);

  const handleUpdateNotes = useCallback((id: string, notes: string) => {
    setDraftQueue((prev) => prev.map((item) => (item.id === id ? { ...item, notes } : item)));
  }, []);

  const handleMove = useCallback((index: number, direction: 'up' | 'down') => {
    setDraftQueue((prev) => {
      const targetIdx = direction === 'up' ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const updated = [...prev];
      const [moved] = updated.splice(index, 1);
      updated.splice(targetIdx, 0, moved);
      return updated;
    });
  }, []);

  const handleDuplicate = useCallback((item: DraftBoulder, index: number) => {
    const clone: DraftBoulder = {
      ...item,
      id: createDraftId('dup'),
      imageFile: undefined,
      imageDataUrl: undefined,
      previewObjectUrl: undefined
    };
    setDraftQueue((prev) => {
      const updated = [...prev];
      updated.splice(index + 1, 0, clone);
      return updated;
    });
  }, []);

  const handleRemove = useCallback(
    (id: string) => {
      setDraftQueue((prev) => {
        const target = prev.find((item) => item.id === id);
        revokeUrl(target?.previewObjectUrl);
        return prev.filter((item) => item.id !== id);
      });
    },
    [revokeUrl]
  );

  const handlePhotoUpload = useCallback(
    async (id: string, file: File) => {
      setCompressingDraftId(id);
      onError(null);
      try {
        const compressed = await compressImage(file, 1200, 0.75);
        const previewUrl = URL.createObjectURL(compressed.file);
        objectUrlsRef.current.add(previewUrl);

        setDraftQueue((prev) =>
          prev.map((item) => {
            if (item.id !== id) return item;
            revokeUrl(item.previewObjectUrl);
            return {
              ...item,
              imageFile: compressed.file,
              imageDataUrl: compressed.dataUrl,
              previewObjectUrl: previewUrl
            };
          })
        );
      } catch (err) {
        console.error('Failed to compress image:', err);
        onError('Failed to compress photo. Please try another image.');
      } finally {
        setCompressingDraftId(null);
      }
    },
    [onError, revokeUrl]
  );

  const handleRemovePhoto = useCallback(
    (id: string) => {
      setDraftQueue((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          revokeUrl(item.previewObjectUrl);
          return {
            ...item,
            imageFile: undefined,
            imageDataUrl: undefined,
            previewObjectUrl: undefined
          };
        })
      );
    },
    [revokeUrl]
  );

  const handleParseText = useCallback(() => {
    if (!pasteText.trim()) return;
    const { items, warnings } = parseSetterNotes(pasteText, isCompClimbs);
    if (items.length > 0) {
      setDraftQueue((prev) => [...prev, ...items]);
      if (isCompClimbs) {
        const lastNum = items[items.length - 1].compNumber;
        if (lastNum) onSetCompNumber(lastNum + 1);
      }
      setPasteText('');
      setPasteFeedback({ success: items.length, warnings });
      onSwitchToVisual();
    } else {
      setPasteFeedback({
        success: 0,
        warnings:
          warnings.length > 0
            ? warnings
            : ['No valid climbs detected. Format example: "Yellow V2 dyno" or "Yellow #1 dyno"']
      });
    }
  }, [pasteText, isCompClimbs, onSetCompNumber, onSwitchToVisual]);

  return {
    draftQueue,
    gradeBreakdown,
    compressingDraftId,
    pasteText,
    pasteFeedback,
    setPasteText,
    revokeAllUrls,
    resetAll,
    handleAddDraft,
    handleSelectGrade,
    handleQuickSelectCompNumber,
    handleAddTemplate,
    handleUpdateCompNumber,
    handleUpdateNotes,
    handleMove,
    handleDuplicate,
    handleRemove,
    handlePhotoUpload,
    handleRemovePhoto,
    handleParseText
  };
}
