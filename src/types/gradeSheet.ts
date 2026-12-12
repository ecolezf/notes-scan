export interface GradeColumn {
  id: string;
  label: string;
  maxScore: number;
  coefficient: number;
}

export interface CellEntry {
  value: number | null;
  rawText: string;
  uncertain: boolean;
}

export interface StudentNameCheck {
  status: 'verified' | 'auto_corrected' | 'suggestion' | 'unmatched';
  originalNom: string;
  originalPrenom: string;
  suggestedNom: string;
  suggestedPrenom: string;
  similarity: number;
  matchedByMatricule?: boolean;
}

export interface StudentRow {
  id: string;
  numero: number;
  matricule: string;
  nom: string;
  prenom: string;
  scores: Record<string, CellEntry>;
  observation: string;
  confidence: 'haute' | 'moyenne' | 'basse';
  nameCheck?: StudentNameCheck;
}

export interface SheetMetadata {
  titre: string;
  etablissement: string;
  classe: string;
  matiere: string;
  periode: string;
  date: string;
  professeur: string;
  baremeParDefaut: number;
  observationSourceColId?: string | null;
}

export interface GradeSheetData {
  metadata: SheetMetadata;
  columns: GradeColumn[];
  students: StudentRow[];
  notesExtraction?: string;
}

export interface PageImage {
  id: string;
  dataUrl: string;
  label: string;
}

export interface ExcelColumnInfo {
  colIndex: number;
  colLetter: string;
  headerLabel: string;
  sampleValues: string[];
  hasFormulas: boolean;
  isEmpty: boolean;
}

export interface ExcelExistingRow {
  rowIndex: number;
  cells: Record<number, string>;
}

export interface ExcelWorksheetSummary {
  name: string;
  rowCount: number;
  colCount: number;
  headerRowIndex: number;
  startDataRowIndex: number;
  columns: ExcelColumnInfo[];
  existingRows: ExcelExistingRow[];
}

export interface LoadedExcelTemplate {
  fileName: string;
  buffer: ArrayBuffer;
  sheets: ExcelWorksheetSummary[];
}

export type ExcelWriteMode = 'match_existing' | 'fill_sequential';

export interface CrossSheetColumnTarget {
  sheetName: string;
  colIndex: number;
}

export interface SheetObservationMapping {
  colTarget: CrossSheetColumnTarget | null;
  sourceColId?: string | null;
}

export interface ExcelTemplateMapping {
  sheetName: string;
  headerRowIndex: number;
  startDataRowIndex: number;
  writeMode: ExcelWriteMode;
  appendUnmatched: boolean;
  onlyFillEmptyCells: boolean;
  pasteOnlyGrades: boolean;
  numeroCol: number | null;
  matriculeCol: number | null;
  nomCol: number | null;
  prenomCol: number | null;
  fullNameCol: number | null;
  observationCol: number | null;
  observationLang?: 'ar' | 'fr';
  autoFillObservations?: boolean;
  observationSourceColId?: string | null;
  gradeMappings: Record<string, number | null>;
  crossSheetGradeMappings?: Record<string, CrossSheetColumnTarget | null>;
  crossSheetObservationMappings?: Record<string, SheetObservationMapping>;
}

export function resolveGradeTarget(
  mapping: ExcelTemplateMapping,
  colId: string
): CrossSheetColumnTarget | null {
  if (
    mapping.crossSheetGradeMappings &&
    Object.prototype.hasOwnProperty.call(mapping.crossSheetGradeMappings, colId)
  ) {
    return mapping.crossSheetGradeMappings[colId] ?? null;
  }
  const colIdx = mapping.gradeMappings[colId];
  if (typeof colIdx === 'number' && colIdx > 0) {
    return { sheetName: mapping.sheetName, colIndex: colIdx };
  }
  return null;
}

export function getTargetedSheetNames(
  mapping: ExcelTemplateMapping,
  columns: GradeColumn[]
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const col of columns) {
    const target = resolveGradeTarget(mapping, col.id);
    if (target && !seen.has(target.sheetName)) {
      seen.add(target.sheetName);
      ordered.push(target.sheetName);
    }
  }
  if (ordered.length === 0 && mapping.sheetName) {
    ordered.push(mapping.sheetName);
  }
  return ordered;
}

export interface ScanHistoryRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  sheetData: GradeSheetData;
  thumbnailDataUrl?: string;
  pageCount: number;
  templateFileName?: string;
}

export interface MultiSheetInjectionJob {
  sheetName: string;
  mapping: ExcelTemplateMapping;
  gradeData: GradeSheetData;
  matches: Record<string, { matchedExcelRowIndex: number | null }>;
  manualOverrides: Record<string, number | null>;
  writtenCount: number;
}

export function computeStudentAverage(
  student: StudentRow,
  columns: GradeColumn[],
  targetScale: number
): number | null {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const col of columns) {
    const cell = student.scores[col.id];
    if (cell && cell.value !== null && !Number.isNaN(cell.value)) {
      const colMax = col.maxScore > 0 ? col.maxScore : targetScale;
      const normalized = (cell.value / colMax) * targetScale;
      const weight = col.coefficient > 0 ? col.coefficient : 1;
      weightedSum += normalized * weight;
      totalWeight += weight;
    }
  }

  if (totalWeight === 0) {
    return null;
  }

  return Math.round((weightedSum / totalWeight) * 100) / 100;
}

function normalizeColHint(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectDefaultObservationSourceColId(
  columns: GradeColumn[],
  mappedExcelHeaders?: Record<string, string>
): string | null {
  if (columns.length === 0) return null;
  if (columns.length === 1) return columns[0].id;

  const examKeywords = [
    'علامه الاختبار',
    'نقطه الاختبار',
    'الاختبار',
    'اختبار',
    'الامتحان',
    'امتحان',
    'الفرض الاخير',
    'examen',
    'compo',
    'composition',
    'epreuve finale',
    'eval finale',
  ];

  // Search from right-most/last columns first (exam column is usually the last grade column before Observation)
  for (let i = columns.length - 1; i >= 0; i--) {
    const col = columns[i];
    const combined = normalizeColHint(
      `${col.label} ${mappedExcelHeaders?.[col.id] || ''}`
    );
    if (examKeywords.some((kw) => combined.includes(kw))) {
      return col.id;
    }
  }

  return null;
}

export function computeObservationBasis(
  student: StudentRow,
  columns: GradeColumn[],
  defaultScale: number,
  sourceColId?: string | null
): { value: number | null; scale: number } {
  const safeDefaultScale = defaultScale > 0 ? defaultScale : 10;

  if (sourceColId) {
    const targetCol = columns.find((c) => c.id === sourceColId);
    if (targetCol) {
      const colScale = targetCol.maxScore > 0 ? targetCol.maxScore : safeDefaultScale;
      const entry = student.scores[targetCol.id];
      const val =
        entry && entry.value !== null && !Number.isNaN(entry.value) ? entry.value : null;
      return { value: val, scale: colScale };
    }
  }

  return {
    value: computeStudentAverage(student, columns, safeDefaultScale),
    scale: safeDefaultScale,
  };
}

export interface ObservationTier {
  id: string;
  min: number; // min on scale of 10
  max: number; // max on scale of 10
  labelAr: string;
  labelFr: string;
  badgeClass: string;
}

export const OBSERVATION_TIERS: ObservationTier[] = [
  {
    id: 'excellent',
    min: 9.75,
    max: 10,
    labelAr: 'ممتاز',
    labelFr: 'Excellent',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  {
    id: 'very_good',
    min: 9.0,
    max: 9.74,
    labelAr: 'جيد جدا',
    labelFr: 'Très bien',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-300 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800',
  },
  {
    id: 'good',
    min: 8.0,
    max: 8.99,
    labelAr: 'جيد',
    labelFr: 'Bien',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  },
  {
    id: 'fair',
    min: 7.0,
    max: 7.99,
    labelAr: 'حسن',
    labelFr: 'Assez bien',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
  },
  {
    id: 'above_avg',
    min: 6.0,
    max: 6.99,
    labelAr: 'فوق المتوسط',
    labelFr: 'Au-dessus de la moyenne',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  },
  {
    id: 'average',
    min: 5.0,
    max: 5.99,
    labelAr: 'متوسط',
    labelFr: 'Moyen',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800',
  },
  {
    id: 'needs_support',
    min: 0,
    max: 4.99,
    labelAr: 'تحتاج الى دعم',
    labelFr: 'Besoin de soutien',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  },
];

export function computeMention(
  average: number | null,
  scale: number,
  lang: 'fr' | 'ar' | 'en' = 'fr'
): string {
  if (average === null || scale <= 0) {
    return lang === 'ar' ? 'غائب' : 'Absent';
  }
  // Convert average to base 10 scale
  const gradeOn10 = (average / scale) * 10;
  const rounded = Math.round(gradeOn10 * 100) / 100;

  if (lang === 'ar') {
    if (rounded >= 9.75) return 'ممتاز';
    if (rounded >= 9.0) return 'جيد جدا';
    if (rounded >= 8.0) return 'جيد';
    if (rounded >= 7.0) return 'حسن';
    if (rounded >= 6.0) return 'فوق المتوسط';
    if (rounded >= 5.0) return 'متوسط';
    return 'تحتاج الى دعم';
  }

  if (rounded >= 9.75) return 'Excellent';
  if (rounded >= 9.0) return 'Très bien';
  if (rounded >= 8.0) return 'Bien';
  if (rounded >= 7.0) return 'Assez bien';
  if (rounded >= 6.0) return 'Au-dessus de la moyenne';
  if (rounded >= 5.0) return 'Moyen';
  return 'Besoin de soutien';
}

export function computeRanks(
  students: StudentRow[],
  columns: GradeColumn[],
  targetScale: number
): Record<string, number | null> {
  const averages = students.map((s) => ({
    id: s.id,
    avg: computeStudentAverage(s, columns, targetScale),
  }));

  const validSorted = averages
    .filter((item): item is { id: string; avg: number } => item.avg !== null)
    .sort((a, b) => b.avg - a.avg);

  const ranks: Record<string, number | null> = {};
  for (const item of averages) {
    if (item.avg === null) {
      ranks[item.id] = null;
    } else {
      const index = validSorted.findIndex((v) => v.avg === item.avg);
      ranks[item.id] = index >= 0 ? index + 1 : null;
    }
  }
  return ranks;
}

const AUTO_OBSERVATION_LABELS = new Set<string>([
  'غائب',
  'Absent',
  ...OBSERVATION_TIERS.flatMap((tier) => [tier.labelAr, tier.labelFr]),
]);

export function isAutoObservationLabel(obs: string): boolean {
  const trimmed = obs.trim();
  return trimmed === '' || AUTO_OBSERVATION_LABELS.has(trimmed);
}

export function detectPreferredObservationLang(
  sheetData: GradeSheetData,
  fallbackLang: 'fr' | 'ar' | 'en' = 'fr',
  headerHint?: string
): 'ar' | 'fr' {
  const arabicRegex = /[\u0600-\u06FF]/;
  if (headerHint && arabicRegex.test(headerHint)) return 'ar';

  const existingAutoObs = sheetData.students.find((s) => s.observation.trim() !== '')?.observation;
  if (existingAutoObs) {
    if (OBSERVATION_TIERS.some((t) => t.labelAr === existingAutoObs.trim())) return 'ar';
    if (OBSERVATION_TIERS.some((t) => t.labelFr === existingAutoObs.trim())) return 'fr';
    if (arabicRegex.test(existingAutoObs)) return 'ar';
  }

  if (
    arabicRegex.test(sheetData.metadata.titre) ||
    arabicRegex.test(sheetData.metadata.matiere) ||
    arabicRegex.test(sheetData.metadata.classe) ||
    sheetData.columns.some((c) => arabicRegex.test(c.label)) ||
    sheetData.students.some((s) => arabicRegex.test(s.nom) || arabicRegex.test(s.prenom))
  ) {
    return 'ar';
  }

  return fallbackLang === 'ar' ? 'ar' : 'fr';
}

export function populateAutoObservations(
  sheetData: GradeSheetData,
  obsLang: 'ar' | 'fr',
  overwriteExisting = false,
  sourceColId?: string | null
): GradeSheetData {
  const defaultScale = sheetData.metadata.baremeParDefaut > 0 ? sheetData.metadata.baremeParDefaut : 10;
  const resolvedSourceColId =
    sourceColId !== undefined
      ? sourceColId
      : sheetData.metadata.observationSourceColId !== undefined
      ? sheetData.metadata.observationSourceColId
      : detectDefaultObservationSourceColId(sheetData.columns);

  let changed = false;

  const updatedStudents = sheetData.students.map((student) => {
    const basis = computeObservationBasis(
      student,
      sheetData.columns,
      defaultScale,
      resolvedSourceColId
    );
    if (basis.value === null) return student;

    const currentObs = student.observation.trim();
    if (!overwriteExisting && currentObs !== '' && !isAutoObservationLabel(currentObs)) {
      return student;
    }
    if (!overwriteExisting && currentObs !== '') {
      return student;
    }

    const nextObs = computeMention(basis.value, basis.scale, obsLang);
    if (nextObs !== student.observation) {
      changed = true;
      return { ...student, observation: nextObs };
    }
    return student;
  });

  if (!changed && sheetData.metadata.observationSourceColId === resolvedSourceColId) {
    return sheetData;
  }

  return {
    ...sheetData,
    metadata: {
      ...sheetData.metadata,
      observationSourceColId: resolvedSourceColId,
    },
    students: updatedStudents,
  };
}

