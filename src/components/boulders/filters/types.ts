import { Grade } from '../../../types';

export type StatusFilterType =
  | 'all'
  | 'unsent'
  | 'sent'
  | 'projecting'
  | 'untouched'
  | 'crew-sent'
  | 'last-chance';
export type SortByType = 'position' | 'grade-asc' | 'grade-desc' | 'most-sent' | 'least-sent';

export interface BoulderFiltersState {
  minGrade: Grade | null;
  maxGrade: Grade | null;
  statusFilter: StatusFilterType;
  selectedColour: string | null;
  targetClimberId: string;
  sortBy: SortByType;
}

export interface GradePreset {
  label: string;
  min: Grade | null;
  max: Grade | null;
  subtitle?: string;
}

export const GRADE_PRESETS: readonly GradePreset[] = [
  { label: 'All Grades', min: null, max: null },
  { label: 'VB – V2', min: 'VB', max: 'V2', subtitle: 'Intro / Warmup' },
  { label: 'V3 – V5', min: 'V3', max: 'V5', subtitle: 'Intermediate' },
  { label: 'V6 – V8', min: 'V6', max: 'V8', subtitle: 'Advanced' },
  { label: 'V9+', min: 'V9', max: 'V10+', subtitle: 'Expert' }
];

export const SORT_LABELS: Record<SortByType, string> = {
  position: 'Wall Flow (Clockwise)',
  'grade-asc': 'Grade: Easy First',
  'grade-desc': 'Grade: Hard First',
  'most-sent': 'Most Sent',
  'least-sent': 'Unsent First'
};
