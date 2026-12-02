import {
  BulkAddBoulderItem,
  Grade,
  GRADES,
  HOLD_COLORS,
  LEGACY_HOLD_COLOR_MAP
} from '../../../types';

export interface DraftBoulder extends BulkAddBoulderItem {
  id: string;
  previewObjectUrl?: string;
}

export interface BulkParseResult {
  items: DraftBoulder[];
  warnings: string[];
}

export function createDraftId(suffix = ''): string {
  const rand = Math.random().toString(36).substring(2, 6);
  return `draft-${Date.now()}${suffix ? `-${suffix}` : ''}-${rand}`;
}

/**
 * Parse newline-delimited setter notes into DraftBoulder entries.
 * Supports legacy hold colors (Mint -> Green, Wood -> Orange), V-grades (V10 -> V10+),
 * and comp problem numbers (#1, 1, #12).
 */
export function parseSetterNotes(rawText: string, isCompClimbs: boolean): BulkParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const validColors = Object.keys(HOLD_COLORS);
  const items: DraftBoulder[] = [];
  const warnings: string[] = [];

  lines.forEach((line, idx) => {
    const tokens = line.split(/[,\s]+/).filter(Boolean);
    if (tokens.length === 0) return;

    let foundColor: string | null = null;
    let foundGrade: Grade | null = null;
    let foundCompNum: number | null = null;
    const remainingTokens: string[] = [];

    for (const token of tokens) {
      const cleanToken = token.trim();

      if (!foundColor) {
        const lowerToken = cleanToken.toLowerCase();
        const legacyMapped = LEGACY_HOLD_COLOR_MAP[lowerToken];
        const matchedColor =
          legacyMapped || validColors.find((c) => c.toLowerCase() === lowerToken);
        if (matchedColor) {
          foundColor = matchedColor;
          continue;
        }
      }

      if (!foundGrade) {
        const upper = cleanToken.toUpperCase();
        const normalized = upper === 'V10' ? 'V10+' : upper;
        const matchedGrade = GRADES.find((g) => g.toUpperCase() === normalized);
        if (matchedGrade) {
          foundGrade = matchedGrade;
          continue;
        }
      }

      if (foundCompNum === null) {
        const match = cleanToken.match(/^#?(\d+)$/);
        if (match) {
          foundCompNum = parseInt(match[1], 10);
          continue;
        }
      }

      remainingTokens.push(cleanToken);
    }

    if (isCompClimbs && foundColor && (foundCompNum !== null || foundGrade)) {
      const compNum = foundCompNum !== null ? foundCompNum : items.length + 1;
      items.push({
        id: createDraftId(String(idx)),
        holdColour: foundColor,
        grade: 'VB',
        isComp: true,
        compNumber: compNum,
        notes: remainingTokens.join(' ').trim() || undefined
      });
    } else if (!isCompClimbs && foundColor && foundGrade) {
      items.push({
        id: createDraftId(String(idx)),
        holdColour: foundColor,
        grade: foundGrade,
        notes: remainingTokens.join(' ').trim() || undefined
      });
    } else {
      const missingParts: string[] = [];
      if (!foundColor) missingParts.push('Missing colour');
      if (!foundGrade && foundCompNum === null) {
        missingParts.push(isCompClimbs ? 'Missing problem number' : 'Missing grade');
      }
      warnings.push(`Line ${idx + 1}: "${line}" - ${missingParts.join(' ')}`);
    }
  });

  return { items, warnings };
}

export function buildCompBatchDrafts(
  count: number,
  startNumber: number,
  holdColour: string
): DraftBoulder[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: createDraftId(`comp-${idx}`),
    holdColour,
    grade: 'VB',
    isComp: true,
    compNumber: startNumber + idx
  }));
}

export function buildGradeLadderDrafts(
  grades: Grade[],
  holdColour: string
): DraftBoulder[] {
  return grades.map((grade, idx) => ({
    id: createDraftId(`tpl-${idx}`),
    holdColour,
    grade,
    isComp: false
  }));
}
