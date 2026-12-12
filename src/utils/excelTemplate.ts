import ExcelJS from 'exceljs';
import {
  computeMention,
  computeObservationBasis,
  detectDefaultObservationSourceColId,
  detectPreferredObservationLang,
  getTargetedSheetNames,
  isAutoObservationLabel,
  resolveGradeTarget,
  type CrossSheetColumnTarget,
  type ExcelColumnInfo,
  type ExcelExistingRow,
  type ExcelTemplateMapping,
  type ExcelWorksheetSummary,
  type GradeColumn,
  type GradeSheetData,
  type LoadedExcelTemplate,
  type SheetObservationMapping,
  type StudentRow,
} from '../types/gradeSheet.ts';
import {
  patchXlsxWorkbookCells,
  type SurgicalCellPatch,
} from './xlsxSurgicalPatcher.ts';

const MAX_XLSX_BYTES = 20 * 1024 * 1024;
const MAX_WORKSHEETS = 50;
const MAX_SCAN_ROWS = 2500;
const MAX_SCAN_COLS = 100;

function neutralizeSpreadsheetFormula(raw: string, stripTsvSeparators = false): string {
  let cleaned = stripTsvSeparators
    ? raw.replace(/[\t\r\n]+/g, ' ').trim()
    : raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  if (/^[\t\r\n ]*[=+\-@]/.test(cleaned)) {
    cleaned = `'${cleaned}`;
  }
  return cleaned;
}

function colNumToLetter(colNum: number): string {
  let letter = '';
  let num = colNum;
  while (num > 0) {
    const mod = (num - 1) % 26;
    letter = String.fromCharCode(65 + mod) + letter;
    num = Math.floor((num - 1) / 26);
  }
  return letter;
}

function readCellText(cell: ExcelJS.Cell): string {
  let val = cell.value;
  if ((val === null || val === undefined) && cell.isMerged && cell.master && cell.master !== cell) {
    val = cell.master.value;
  }
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val).trim();
  }
  if (val instanceof Date) {
    return val.toLocaleDateString('fr-FR');
  }
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return String(val.result).trim();
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text).join('').trim();
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim();
    }
  }
  return '';
}

function isFormulaCell(cell: ExcelJS.Cell): boolean {
  const val = cell.value;
  return Boolean(val && typeof val === 'object' && ('formula' in val || 'sharedFormula' in val));
}

function normalizeForMatch(str: string): string {
  return str
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const HEADER_KEYWORDS = [
  'nom',
  'prenom',
  'eleve',
  'etudiant',
  'stagiaire',
  'matricule',
  'massar',
  'code',
  'note',
  'devoir',
  'examen',
  'interro',
  'controle',
  'moyenne',
  'observation',
  'appreciation',
  'tp',
  'cc',
  'n°',
  'الاسم',
  'النسب',
  'اللقب',
  'التلميذ',
  'المتعلم',
  'الطالب',
  'مسار',
  'الرقم',
  'النقطة',
  'نقطة',
  'الفرض',
  'فرض',
  'مراقبة',
  'امتحان',
  'اختبار',
  'المعدل',
  'ملاحظة',
  'ملاحظات',
  'التقدير',
];

function detectHeaderRowIndex(worksheet: ExcelJS.Worksheet): number {
  const maxScanRow = Math.min(worksheet.rowCount || 20, 30);
  const maxCol = Math.min(worksheet.columnCount || 20, 40);

  let bestRow = 1;
  let bestScore = -1;

  for (let r = 1; r <= maxScanRow; r++) {
    const row = worksheet.getRow(r);
    let nonEmptyTextCount = 0;
    let keywordHits = 0;

    for (let c = 1; c <= maxCol; c++) {
      const txt = readCellText(row.getCell(c));
      if (!txt) continue;
      if (!/^\d+([.,]\d+)?$/.test(txt)) {
        nonEmptyTextCount++;
      }
      const norm = normalizeForMatch(txt);
      if (HEADER_KEYWORDS.some((kw) => norm.includes(normalizeForMatch(kw)))) {
        keywordHits++;
      }
    }

    const score = keywordHits * 4 + nonEmptyTextCount;
    if (score > bestScore && nonEmptyTextCount >= 2) {
      bestScore = score;
      bestRow = r;
    }
  }

  return bestRow;
}

function isPersonalMetadataHeader(headerLabel: string): boolean {
  const norm = normalizeForMatch(headerLabel);
  if (!norm) return false;
  const keywords = [
    'naissance',
    'naiss',
    'ddn',
    'ne le',
    'nee le',
    'birth',
    'dob',
    'date',
    'تاريخ',
    'ازدياد',
    'ميلاد',
    'الازدياد',
    'الميلاد',
    'lieu',
    'مكان',
    'sexe',
    'genre',
    'جنس',
    'النوع',
    'adresse',
    'عنوان',
    'telephone',
    'tel',
    'هاتف',
    'age',
    'السن',
    'عمر',
  ];
  return keywords.some((kw) => norm.includes(normalizeForMatch(kw)));
}

function isCalculatedOrSummaryHeader(headerLabel: string): boolean {
  const norm = normalizeForMatch(headerLabel);
  if (!norm) return false;
  const keywords = ['moyenne', 'rang', 'total', 'المعدل', 'الرتب', 'المجموع'];
  return keywords.some((kw) => norm.includes(normalizeForMatch(kw)));
}

function looksLikeDateColumn(sampleValues: string[]): boolean {
  if (sampleValues.length === 0) return false;
  const datePattern = /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}[/.-]\d{1,2}[/.-]\d{1,2})$/;
  return sampleValues.some((s) => datePattern.test(s.trim()));
}

export function extractWorksheetSummary(
  worksheet: ExcelJS.Worksheet,
  overrideHeaderRow?: number,
  overrideStartDataRow?: number
): ExcelWorksheetSummary {
  const rowCount = Math.min(worksheet.rowCount || 0, MAX_SCAN_ROWS);
  const colCount = Math.min(Math.max(worksheet.columnCount || 0, 1), MAX_SCAN_COLS);
  const headerRowIndex = Math.min(overrideHeaderRow ?? detectHeaderRowIndex(worksheet), Math.max(1, rowCount || 1));
  const startDataRowIndex = Math.max(headerRowIndex + 1, overrideStartDataRow ?? headerRowIndex + 1);

  const headerRow = worksheet.getRow(headerRowIndex);
  const columns: ExcelColumnInfo[] = [];

  for (let c = 1; c <= colCount; c++) {
    const headerText = readCellText(headerRow.getCell(c));
    const sampleValues: string[] = [];
    let hasFormulas = false;
    let nonEmptyDataCount = 0;
    let scannedDataRows = 0;

    for (let r = startDataRowIndex; r <= rowCount; r++) {
      const cell = worksheet.getRow(r).getCell(c);
      if (isFormulaCell(cell)) {
        hasFormulas = true;
      }
      const txt = readCellText(cell);
      if (r <= startDataRowIndex + 25) {
        scannedDataRows++;
      }
      if (txt) {
        nonEmptyDataCount++;
        if (sampleValues.length < 3) {
          sampleValues.push(txt);
        }
      }
    }

    const totalDataRows = Math.max(rowCount - startDataRowIndex + 1, scannedDataRows, 1);
    const isExcludedFromGrades =
      isPersonalMetadataHeader(headerText) ||
      isCalculatedOrSummaryHeader(headerText) ||
      looksLikeDateColumn(sampleValues);
    const isEmpty =
      !hasFormulas &&
      !isExcludedFromGrades &&
      nonEmptyDataCount <= Math.floor(totalDataRows * 0.15);

    if (headerText || sampleValues.length > 0 || hasFormulas) {
      columns.push({
        colIndex: c,
        colLetter: colNumToLetter(c),
        headerLabel: headerText || `Colonne ${colNumToLetter(c)}`,
        sampleValues,
        hasFormulas,
        isEmpty,
      });
    }
  }

  const existingRows: ExcelExistingRow[] = [];
  for (let r = startDataRowIndex; r <= rowCount; r++) {
    const row = worksheet.getRow(r);
    const cells: Record<number, string> = {};
    let hasContent = false;
    for (const col of columns) {
      const txt = readCellText(row.getCell(col.colIndex));
      if (txt) {
        cells[col.colIndex] = txt;
        hasContent = true;
      }
    }
    if (hasContent) {
      existingRows.push({ rowIndex: r, cells });
    }
  }

  return {
    name: worksheet.name,
    rowCount,
    colCount,
    headerRowIndex,
    startDataRowIndex,
    columns,
    existingRows,
  };
}

export async function inspectExcelTemplate(
  buffer: ArrayBuffer,
  fileName: string
): Promise<LoadedExcelTemplate> {
  if (buffer.byteLength <= 0 || buffer.byteLength > MAX_XLSX_BYTES) {
    throw new Error('La taille du fichier Excel dépasse la limite autorisée (20 Mo).');
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  if (!workbook.worksheets || workbook.worksheets.length === 0) {
    throw new Error('Ce fichier Excel ne contient aucune feuille exploitable.');
  }

  const sheets = workbook.worksheets
    .slice(0, MAX_WORKSHEETS)
    .map((ws) => extractWorksheetSummary(ws));

  return {
    fileName,
    buffer,
    sheets,
  };
}

export async function reanalyzeExcelSheetRows(
  buffer: ArrayBuffer,
  sheetName: string,
  headerRowIndex: number,
  startDataRowIndex: number
): Promise<ExcelWorksheetSummary> {
  if (buffer.byteLength <= 0 || buffer.byteLength > MAX_XLSX_BYTES) {
    throw new Error('La taille du fichier Excel dépasse la limite autorisée (20 Mo).');
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const ws = workbook.getWorksheet(sheetName);
  if (!ws) {
    throw new Error(`Feuille « ${sheetName} » introuvable.`);
  }
  return extractWorksheetSummary(ws, headerRowIndex, startDataRowIndex);
}

export function detectSheetObservationCol(sheet: ExcelWorksheetSummary): number | null {
  for (const col of sheet.columns) {
    const norm = normalizeForMatch(col.headerLabel);
    if (!norm || col.hasFormulas) continue;
    if (
      norm.includes('observation') ||
      norm === 'obs' ||
      norm.includes('appreciat') ||
      norm.includes('mention') ||
      norm.includes('remarque') ||
      norm.includes('commentaire') ||
      norm.includes('ملاحظ') ||
      norm.includes('تقدير') ||
      norm.includes('ميز') ||
      norm.includes('قرار')
    ) {
      return col.colIndex;
    }
  }
  return null;
}

function getIdentityColSet(sheet: ExcelWorksheetSummary): {
  numeroCol: number | null;
  matriculeCol: number | null;
  nomCol: number | null;
  prenomCol: number | null;
  fullNameCol: number | null;
  observationCol: number | null;
  usedCols: Set<number>;
} {
  let numeroCol: number | null = null;
  let matriculeCol: number | null = null;
  let nomCol: number | null = null;
  let prenomCol: number | null = null;
  let fullNameCol: number | null = null;
  let observationCol: number | null = null;

  const usedCols = new Set<number>();

  for (const col of sheet.columns) {
    const norm = normalizeForMatch(col.headerLabel);
    if (!norm) continue;

    if (
      numeroCol === null &&
      (norm === 'n' ||
        norm === 'no' ||
        norm === 'num' ||
        norm === 'numero' ||
        col.headerLabel.includes('N°') ||
        norm === 'رت' ||
        norm === 'الرقم' ||
        norm.includes('الرقم الترتيبي') ||
        norm.includes('رقم الترتيب'))
    ) {
      numeroCol = col.colIndex;
      usedCols.add(col.colIndex);
    } else if (
      matriculeCol === null &&
      (norm.includes('matricule') ||
        norm.includes('massar') ||
        norm.includes('cne') ||
        norm.includes('ine') ||
        norm === 'code' ||
        norm === 'id' ||
        norm.includes('مسار') ||
        norm.includes('الوطني') ||
        norm.includes('رمز التلميذ') ||
        norm.includes('رقم التسجيل'))
    ) {
      matriculeCol = col.colIndex;
      usedCols.add(col.colIndex);
    } else if (
      fullNameCol === null &&
      ((norm.includes('nom') && norm.includes('prenom')) ||
        norm.includes('nom complet') ||
        norm === 'eleve' ||
        norm === 'eleves' ||
        norm === 'etudiant' ||
        norm === 'stagiaire' ||
        norm === 'apprenant' ||
        (norm.includes('الاسم') && (norm.includes('النسب') || norm.includes('اللقب') || norm.includes('الكامل'))) ||
        norm === 'التلميذ' ||
        norm === 'التلاميذ' ||
        norm === 'المتعلم' ||
        norm === 'الطالب')
    ) {
      fullNameCol = col.colIndex;
      usedCols.add(col.colIndex);
    } else if (
      nomCol === null &&
      (norm === 'nom' ||
        norm === 'noms' ||
        norm.includes('nom de famille') ||
        norm === 'النسب' ||
        norm === 'اللقب' ||
        norm.includes('الاسم العايلي'))
    ) {
      nomCol = col.colIndex;
      usedCols.add(col.colIndex);
    } else if (
      prenomCol === null &&
      (norm === 'prenom' ||
        norm === 'prenoms' ||
        norm === 'الاسم' ||
        norm.includes('الاسم الشخصي'))
    ) {
      prenomCol = col.colIndex;
      usedCols.add(col.colIndex);
    } else if (
      observationCol === null &&
      !col.hasFormulas &&
      (norm.includes('observation') ||
        norm === 'obs' ||
        norm.includes('appreciat') ||
        norm.includes('mention') ||
        norm.includes('remarque') ||
        norm.includes('commentaire') ||
        norm.includes('ملاحظ') ||
        norm.includes('تقدير') ||
        norm.includes('ميز') ||
        norm.includes('قرار'))
    ) {
      observationCol = col.colIndex;
      usedCols.add(col.colIndex);
    }
  }

  return {
    numeroCol,
    matriculeCol,
    nomCol,
    prenomCol,
    fullNameCol,
    observationCol,
    usedCols,
  };
}

function getAvailableGradeColsForSheet(
  sheet: ExcelWorksheetSummary,
  usedCols: Set<number>
): ExcelColumnInfo[] {
  return sheet.columns.filter(
    (c) =>
      !usedCols.has(c.colIndex) &&
      !c.hasFormulas &&
      !isPersonalMetadataHeader(c.headerLabel) &&
      !isCalculatedOrSummaryHeader(c.headerLabel) &&
      !looksLikeDateColumn(c.sampleValues)
  );
}

export function autoSuggestMapping(
  sheet: ExcelWorksheetSummary,
  gradeData: GradeSheetData
): ExcelTemplateMapping {
  const {
    numeroCol,
    matriculeCol,
    usedCols,
    observationCol,
  } = getIdentityColSet(sheet);
  let { nomCol, prenomCol, fullNameCol } = getIdentityColSet(sheet);

  // If a column was simply labeled "Nom" and there's no "Prénom" column, check if existing rows look like full names ("ALAMI Sara" or "سارة العلمي")
  if (nomCol !== null && prenomCol === null && fullNameCol === null) {
    const sample = sheet.existingRows
      .slice(0, 5)
      .map((r) => r.cells[nomCol!] || '')
      .filter(Boolean);
    const looksLikeFullNames = sample.some((s) => s.trim().includes(' '));
    if (looksLikeFullNames || gradeData.students.some((s) => s.prenom.trim().length > 0)) {
      fullNameCol = nomCol;
      nomCol = null;
    }
  }

  // Match extracted grade columns to Excel columns (skip formula, date/personal metadata, and summary columns, prioritize EMPTY columns!)
  const gradeMappings: Record<string, number | null> = {};
  const availableGradeCols = getAvailableGradeColsForSheet(sheet, usedCols);

  // Sort empty columns first so scanned notes target empty columns by priority
  const sortedCandidates = [...availableGradeCols].sort(
    (a, b) => Number(b.isEmpty) - Number(a.isEmpty)
  );

  const assignedGradeCols = new Set<number>();

  // Pass 1: exact / fuzzy label match (preferring empty columns)
  for (const gCol of gradeData.columns) {
    if (isPersonalMetadataHeader(gCol.label)) {
      gradeMappings[gCol.id] = null;
      continue;
    }
    const gNorm = normalizeForMatch(gCol.label);
    const match = sortedCandidates.find((ec) => {
      if (assignedGradeCols.has(ec.colIndex)) return false;
      const eNorm = normalizeForMatch(ec.headerLabel);
      return eNorm === gNorm || eNorm.includes(gNorm) || gNorm.includes(eNorm);
    });
    if (match) {
      gradeMappings[gCol.id] = match.colIndex;
      assignedGradeCols.add(match.colIndex);
    }
  }

  // Pass 2: fallback sequentially to remaining EMPTY columns first, then keyword note columns
  for (const gCol of gradeData.columns) {
    if (isPersonalMetadataHeader(gCol.label)) {
      gradeMappings[gCol.id] = null;
      continue;
    }
    if (gradeMappings[gCol.id]) continue;
    const emptyFallback = sortedCandidates.find(
      (ec) => !assignedGradeCols.has(ec.colIndex) && ec.isEmpty
    );
    if (emptyFallback) {
      gradeMappings[gCol.id] = emptyFallback.colIndex;
      assignedGradeCols.add(emptyFallback.colIndex);
      continue;
    }

    const fallback = sortedCandidates.find((ec) => {
      if (assignedGradeCols.has(ec.colIndex)) return false;
      const eNorm = normalizeForMatch(ec.headerLabel);
      return (
        eNorm.includes('note') ||
        eNorm.includes('devoir') ||
        eNorm.includes('interro') ||
        eNorm.includes('exam') ||
        eNorm.includes('cc') ||
        eNorm.includes('tp') ||
        eNorm.includes('eval') ||
        eNorm.includes('controle') ||
        eNorm.includes('نقط') ||
        eNorm.includes('فرض') ||
        eNorm.includes('مراقب') ||
        eNorm.includes('امتحان') ||
        eNorm.includes('اختبار') ||
        gradeData.columns.length === 1
      );
    });
    if (fallback) {
      gradeMappings[gCol.id] = fallback.colIndex;
      assignedGradeCols.add(fallback.colIndex);
    } else {
      gradeMappings[gCol.id] = null;
    }
  }

  // Determine whether template already has student names in the mapped name/matricule columns
  const nameCheckCol = fullNameCol ?? nomCol ?? matriculeCol;
  const hasExistingNames =
    nameCheckCol !== null &&
    sheet.existingRows.some((r) => (r.cells[nameCheckCol] || '').trim().length > 1);

  const obsHeaderLabel =
    observationCol !== null
      ? sheet.columns.find((c) => c.colIndex === observationCol)?.headerLabel
      : undefined;
  const preferredObsLang = detectPreferredObservationLang(gradeData, 'fr', obsHeaderLabel);

  const mappedExcelHeaders: Record<string, string> = {};
  for (const [gColId, exColIdx] of Object.entries(gradeMappings)) {
    if (exColIdx !== null) {
      const header = sheet.columns.find((c) => c.colIndex === exColIdx)?.headerLabel;
      if (header) mappedExcelHeaders[gColId] = header;
    }
  }
  const observationSourceColId =
    gradeData.metadata.observationSourceColId !== undefined
      ? gradeData.metadata.observationSourceColId
      : detectDefaultObservationSourceColId(gradeData.columns, mappedExcelHeaders);

  return {
    sheetName: sheet.name,
    headerRowIndex: sheet.headerRowIndex,
    startDataRowIndex: sheet.startDataRowIndex,
    writeMode: hasExistingNames ? 'match_existing' : 'fill_sequential',
    appendUnmatched: false,
    onlyFillEmptyCells: true,
    pasteOnlyGrades: true,
    numeroCol,
    matriculeCol,
    nomCol,
    prenomCol,
    fullNameCol,
    observationCol,
    observationLang: preferredObsLang,
    autoFillObservations: true,
    observationSourceColId,
    gradeMappings,
  };
}

const GENERIC_SUBJECT_STOPWORDS = new Set([
  'note',
  'notes',
  'eval',
  'evaluation',
  'devoir',
  'examen',
  'compo',
  'composition',
  'controle',
  'interro',
  'moyenne',
  'coefficient',
  'coeff',
  'cc',
  'tp',
  'td',
  'نقطه',
  'نقط',
  'علامه',
  'معدل',
  'تقويم',
  'مستمر',
  'اختبار',
  'امتحان',
  'فرض',
  'مراقبه',
  'ماده',
  'لغه',
  '10',
  '20',
  '1',
  '2',
  '3',
  '4',
  '5',
]);

const NON_DISTINCTIVE_SUBJECT_WORDS = new Set([
  'تربيه',
  'education',
  'sciences',
  'science',
  'علوم',
]);

function stripArabicDefinite(token: string): string {
  return token.length > 3 && token.startsWith('ال') ? token.slice(2) : token;
}

function extractSubjectTokens(text: string): string[] {
  const norm = normalizeForMatch(text);
  if (!norm) return [];
  return norm
    .split(' ')
    .map(stripArabicDefinite)
    .filter((t) => t.length >= 2 && !GENERIC_SUBJECT_STOPWORDS.has(t));
}

function scoreCrossSheetNameMatch(
  gColLabel: string,
  sheetName: string
): { score: number; matchedTokens: string[] } {
  const gTokens = extractSubjectTokens(gColLabel);
  const sTokens = extractSubjectTokens(sheetName);
  if (gTokens.length === 0 || sTokens.length === 0) {
    return { score: 0, matchedTokens: [] };
  }

  const matchedTokens: string[] = [];
  for (const st of sTokens) {
    const isMatched = gTokens.some(
      (gt) =>
        gt === st ||
        (gt.length >= 4 && st.startsWith(gt)) ||
        (st.length >= 4 && gt.startsWith(st))
    );
    if (isMatched) {
      matchedTokens.push(st);
    }
  }

  if (matchedTokens.length === 0) {
    return { score: 0, matchedTokens: [] };
  }

  const hasDistinctive = matchedTokens.some((t) => !NON_DISTINCTIVE_SUBJECT_WORDS.has(t));
  if (matchedTokens.length === sTokens.length) {
    return { score: 130, matchedTokens };
  }
  if (hasDistinctive && matchedTokens.length / sTokens.length >= 0.5) {
    return { score: 100, matchedTokens };
  }
  return { score: 0, matchedTokens: [] };
}

function scoreColumnHeaderForCrossSheet(
  gColLabel: string,
  col: ExcelColumnInfo,
  matchedSheetTokens: string[]
): number {
  const colNorm = normalizeForMatch(col.headerLabel);
  const gWords = normalizeForMatch(gColLabel)
    .split(' ')
    .filter((w) => w && !matchedSheetTokens.includes(stripArabicDefinite(w)));
  const remainderNorm = gWords.join(' ').trim();
  const gNorm = normalizeForMatch(gColLabel);

  let score = 0;
  if (remainderNorm && colNorm) {
    const remStripped = remainderNorm.split(' ').map(stripArabicDefinite).join(' ');
    const colStripped = colNorm.split(' ').map(stripArabicDefinite).join(' ');
    if (colNorm === remainderNorm || colStripped === remStripped) {
      score = 95;
    } else if (
      (remStripped.length >= 3 && colStripped.includes(remStripped)) ||
      (colStripped.length >= 3 && remStripped.includes(colStripped))
    ) {
      score = 75;
    } else {
      const rTokens = remStripped.split(' ').filter((t) => t.length >= 2);
      const cTokens = colStripped.split(' ').filter((t) => t.length >= 2);
      const hits = rTokens.filter((rt) =>
        cTokens.some((ct) => ct === rt || (rt.length >= 4 && ct.startsWith(rt)) || (ct.length >= 4 && rt.startsWith(ct)))
      ).length;
      if (rTokens.length > 0 && hits / rTokens.length >= 0.5) {
        score = 60;
      }
    }
  } else if (gNorm && colNorm && (colNorm === gNorm || colNorm.includes(gNorm) || gNorm.includes(colNorm))) {
    score = 75;
  }

  if (col.isEmpty) score += 20;
  if (
    colNorm.includes('note') ||
    colNorm.includes('devoir') ||
    colNorm.includes('exam') ||
    colNorm.includes('eval') ||
    colNorm.includes('نقط') ||
    colNorm.includes('تقويم') ||
    colNorm.includes('اختبار') ||
    colNorm.includes('فرض')
  ) {
    score += 12;
  }
  return score;
}

export function autoSuggestCrossSheetMappings(
  sheets: ExcelWorksheetSummary[],
  primaryMapping: ExcelTemplateMapping,
  gradeData: GradeSheetData
): ExcelTemplateMapping {
  if (sheets.length === 0) return primaryMapping;

  const crossSheetGradeMappings: Record<string, CrossSheetColumnTarget | null> = {};
  const usedTargets = new Set<string>();

  if (sheets.length === 1) {
    for (const gCol of gradeData.columns) {
      const idx = primaryMapping.gradeMappings[gCol.id] ?? null;
      crossSheetGradeMappings[gCol.id] =
        idx !== null ? { sheetName: primaryMapping.sheetName, colIndex: idx } : null;
    }
  } else {
    const sheetCandidates = sheets.map((sheet) => {
      const { usedCols } = getIdentityColSet(sheet);
      const avail = getAvailableGradeColsForSheet(sheet, usedCols).sort(
        (a, b) => Number(b.isEmpty) - Number(a.isEmpty)
      );
      return { sheet, avail };
    });

    // Pass 1: Match columns across ALL sheets by subject/sheet name + column header
    for (const gCol of gradeData.columns) {
      if (isPersonalMetadataHeader(gCol.label)) {
        crossSheetGradeMappings[gCol.id] = null;
        continue;
      }

      let bestTarget: CrossSheetColumnTarget | null = null;
      let bestScore = 0;

      for (const { sheet, avail } of sheetCandidates) {
        const sheetMatch = scoreCrossSheetNameMatch(gCol.label, sheet.name);
        for (const col of avail) {
          const targetKey = `${sheet.name}:::${col.colIndex}`;
          if (usedTargets.has(targetKey)) continue;

          const colScore = scoreColumnHeaderForCrossSheet(
            gCol.label,
            col,
            sheetMatch.matchedTokens
          );
          const total =
            sheetMatch.score +
            colScore +
            (sheet.name === primaryMapping.sheetName ? 5 : 0);

          const isStrongMatch =
            sheetMatch.score >= 100 || colScore >= 75;
          if (isStrongMatch && total > bestScore) {
            bestScore = total;
            bestTarget = { sheetName: sheet.name, colIndex: col.colIndex };
          }
        }
      }

      if (bestTarget && bestScore >= 95) {
        crossSheetGradeMappings[gCol.id] = bestTarget;
        usedTargets.add(`${bestTarget.sheetName}:::${bestTarget.colIndex}`);
      }
    }

    // Pass 2: Fallback for remaining columns using primaryMapping (only if target isn't already claimed)
    for (const gCol of gradeData.columns) {
      if (Object.prototype.hasOwnProperty.call(crossSheetGradeMappings, gCol.id)) continue;
      const fallbackIdx = primaryMapping.gradeMappings[gCol.id] ?? null;
      if (fallbackIdx !== null) {
        const key = `${primaryMapping.sheetName}:::${fallbackIdx}`;
        if (!usedTargets.has(key)) {
          crossSheetGradeMappings[gCol.id] = {
            sheetName: primaryMapping.sheetName,
            colIndex: fallbackIdx,
          };
          usedTargets.add(key);
          continue;
        }
      }
      crossSheetGradeMappings[gCol.id] = null;
    }
  }

  const syncedGradeMappings: Record<string, number | null> = {};
  for (const gCol of gradeData.columns) {
    const target = crossSheetGradeMappings[gCol.id] ?? null;
    syncedGradeMappings[gCol.id] =
      target && target.sheetName === primaryMapping.sheetName ? target.colIndex : null;
  }

  const nextMapping: ExcelTemplateMapping = {
    ...primaryMapping,
    gradeMappings: syncedGradeMappings,
    crossSheetGradeMappings,
  };

  const targetedSheets = getTargetedSheetNames(nextMapping, gradeData.columns);
  const crossSheetObservationMappings: Record<string, SheetObservationMapping> = {};

  for (const targetSheetName of targetedSheets) {
    const sheetSummary = sheets.find((s) => s.name === targetSheetName);
    const obsCol =
      targetSheetName === primaryMapping.sheetName
        ? primaryMapping.observationCol
        : sheetSummary
        ? detectSheetObservationCol(sheetSummary)
        : null;
    const sheetCols = gradeData.columns.filter(
      (c) => crossSheetGradeMappings[c.id]?.sheetName === targetSheetName
    );
    const primarySourceId = primaryMapping.observationSourceColId;
    const isPrimarySourceRelevant =
      targetedSheets.length <= 1 ||
      primarySourceId === null ||
      (primarySourceId !== undefined && sheetCols.some((c) => c.id === primarySourceId));

    crossSheetObservationMappings[targetSheetName] = {
      colTarget: obsCol !== null ? { sheetName: targetSheetName, colIndex: obsCol } : null,
      sourceColId:
        targetSheetName === primaryMapping.sheetName && isPrimarySourceRelevant
          ? primarySourceId
          : undefined,
    };
  }

  return {
    ...nextMapping,
    crossSheetObservationMappings,
  };
}

export interface StudentRowMatchResult {
  studentId: string;
  matchedExcelRowIndex: number | null;
  matchedExcelDisplayName: string;
  matchScore: number;
}

function tokenOverlapScore(a: string, b: string): number {
  const normA = normalizeForMatch(a);
  const normB = normalizeForMatch(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const tokensA = normA.split(' ').filter(Boolean);
  const tokensB = normB.split(' ').filter(Boolean);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  // Check reversed order (e.g., "ALAMI Sara" vs "Sara ALAMI")
  if ([...tokensA].sort().join(' ') === [...tokensB].sort().join(' ')) {
    return 0.98;
  }

  let matches = 0;
  for (const tA of tokensA) {
    if (tokensB.some((tB) => tB === tA || (tA.length >= 4 && tB.startsWith(tA)) || (tB.length >= 4 && tA.startsWith(tB)))) {
      matches++;
    }
  }

  return matches / Math.max(tokensA.length, tokensB.length);
}

export function getExcelRowDisplayName(
  row: ExcelExistingRow,
  mapping: ExcelTemplateMapping
): string {
  const parts: string[] = [];
  if (mapping.matriculeCol && row.cells[mapping.matriculeCol]) {
    parts.push(`[${row.cells[mapping.matriculeCol]}]`);
  }
  if (mapping.fullNameCol && row.cells[mapping.fullNameCol]) {
    parts.push(row.cells[mapping.fullNameCol]);
  } else {
    if (mapping.nomCol && row.cells[mapping.nomCol]) parts.push(row.cells[mapping.nomCol]);
    if (mapping.prenomCol && row.cells[mapping.prenomCol]) parts.push(row.cells[mapping.prenomCol]);
  }
  return parts.join(' ').trim() || `Ligne ${row.rowIndex}`;
}

export function computeStudentMatches(
  sheet: ExcelWorksheetSummary,
  mapping: ExcelTemplateMapping,
  students: StudentRow[]
): Record<string, StudentRowMatchResult> {
  const results: Record<string, StudentRowMatchResult> = {};
  const usedRows = new Set<number>();

  for (const st of students) {
    const stFull = `${st.nom} ${st.prenom}`.trim();
    const stMat = normalizeForMatch(st.matricule);

    let bestRow: ExcelExistingRow | null = null;
    let bestScore = 0;

    for (const exRow of sheet.existingRows) {
      if (usedRows.has(exRow.rowIndex)) continue;

      if (stMat && mapping.matriculeCol) {
        const exMat = normalizeForMatch(exRow.cells[mapping.matriculeCol] || '');
        if (exMat && exMat === stMat) {
          bestRow = exRow;
          bestScore = 1;
          break;
        }
      }

      const exFull = mapping.fullNameCol
        ? exRow.cells[mapping.fullNameCol] || ''
        : `${mapping.nomCol ? exRow.cells[mapping.nomCol] || '' : ''} ${
            mapping.prenomCol ? exRow.cells[mapping.prenomCol] || '' : ''
          }`.trim();

      const score = tokenOverlapScore(stFull, exFull);
      if (score > bestScore) {
        bestScore = score;
        bestRow = exRow;
      }
    }

    if (bestRow && bestScore >= 0.5) {
      usedRows.add(bestRow.rowIndex);
      results[st.id] = {
        studentId: st.id,
        matchedExcelRowIndex: bestRow.rowIndex,
        matchedExcelDisplayName: getExcelRowDisplayName(bestRow, mapping),
        matchScore: bestScore,
      };
    } else {
      results[st.id] = {
        studentId: st.id,
        matchedExcelRowIndex: null,
        matchedExcelDisplayName: '',
        matchScore: 0,
      };
    }
  }

  return results;
}

export function findBestMatchingSheet(
  sheets: ExcelWorksheetSummary[],
  gradeData: GradeSheetData
): {
  sheet: ExcelWorksheetSummary;
  mapping: ExcelTemplateMapping;
  matchedCount: number;
} {
  let bestSheet = sheets[0];
  let bestMapping = autoSuggestMapping(bestSheet, gradeData);
  let bestMatchedCount = 0;
  let bestScore = -1;

  const classNorm = normalizeForMatch(gradeData.metadata.classe || '');
  const subjectNorm = normalizeForMatch(gradeData.metadata.matiere || '');

  for (const sheet of sheets) {
    const mapping = autoSuggestMapping(sheet, gradeData);
    const matches = computeStudentMatches(sheet, mapping, gradeData.students);
    const matchedCount = Object.values(matches).filter(
      (m) => m.matchedExcelRowIndex !== null
    ).length;

    const sheetNorm = normalizeForMatch(sheet.name);
    let score = matchedCount * 10;
    if (classNorm && sheetNorm && (sheetNorm.includes(classNorm) || classNorm.includes(sheetNorm))) {
      score += 15;
    }
    if (subjectNorm && sheetNorm && (sheetNorm.includes(subjectNorm) || subjectNorm.includes(sheetNorm))) {
      score += 5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestSheet = sheet;
      bestMapping = mapping;
      bestMatchedCount = matchedCount;
    }
  }

  return {
    sheet: bestSheet,
    mapping: autoSuggestCrossSheetMappings(sheets, bestMapping, gradeData),
    matchedCount: bestMatchedCount,
  };
}

interface WorksheetObservationTask {
  colIndex: number;
  sourceColumns: GradeColumn[];
  sourceColId?: string | null;
  allowStoredStudentObs: boolean;
}

function collectPatchesForWorksheet(
  lastRowNumber: number,
  mapping: ExcelTemplateMapping,
  gradeData: GradeSheetData,
  matches: Record<string, { matchedExcelRowIndex: number | null }>,
  manualOverrides: Record<string, number | null>,
  obsTasksOverride?: WorksheetObservationTask[]
): { patches: SurgicalCellPatch[]; writtenCount: number } {
  let nextAppendRow = Math.max(
    mapping.startDataRowIndex,
    lastRowNumber + 1
  );

  // In fill_sequential mode, start cleanly at startDataRowIndex
  let seqRow = mapping.startDataRowIndex;
  let writtenCount = 0;
  const patches: SurgicalCellPatch[] = [];

  const obsTasks: WorksheetObservationTask[] =
    obsTasksOverride ??
    (mapping.observationCol
      ? [
          {
            colIndex: mapping.observationCol,
            sourceColumns: gradeData.columns,
            sourceColId: mapping.observationSourceColId,
            allowStoredStudentObs: true,
          },
        ]
      : []);

  for (const student of gradeData.students) {
    let targetRowNum: number | null = null;

    if (mapping.writeMode === 'fill_sequential') {
      targetRowNum = seqRow++;
    } else {
      const override = manualOverrides[student.id];
      if (override !== undefined) {
        targetRowNum = override;
      } else {
        targetRowNum = matches[student.id]?.matchedExcelRowIndex ?? null;
      }

      if (targetRowNum === null && mapping.appendUnmatched) {
        targetRowNum = nextAppendRow++;
      }
    }

    if (targetRowNum === null) continue;

    writtenCount++;

    // Only write identity columns if the user explicitly unchecked "pasteOnlyGrades" AND this is a newly appended/sequential row
    const isAppendedRow =
      mapping.writeMode === 'fill_sequential' ||
      (matches[student.id]?.matchedExcelRowIndex === null && manualOverrides[student.id] === undefined);

    if (isAppendedRow && !mapping.pasteOnlyGrades) {
      if (mapping.numeroCol) {
        patches.push({
          rowIndex: targetRowNum,
          colIndex: mapping.numeroCol,
          value: student.numero,
          onlyIfEmpty: mapping.onlyFillEmptyCells,
        });
      }
      if (mapping.matriculeCol && student.matricule) {
        patches.push({
          rowIndex: targetRowNum,
          colIndex: mapping.matriculeCol,
          value: student.matricule,
          onlyIfEmpty: mapping.onlyFillEmptyCells,
        });
      }
      if (mapping.fullNameCol) {
        const fullName = `${student.nom.toUpperCase()} ${student.prenom}`.trim();
        if (fullName) {
          patches.push({
            rowIndex: targetRowNum,
            colIndex: mapping.fullNameCol,
            value: fullName,
            onlyIfEmpty: mapping.onlyFillEmptyCells,
          });
        }
      } else {
        if (mapping.nomCol && student.nom.trim()) {
          patches.push({
            rowIndex: targetRowNum,
            colIndex: mapping.nomCol,
            value: student.nom.toUpperCase(),
            onlyIfEmpty: mapping.onlyFillEmptyCells,
          });
        }
        if (mapping.prenomCol && student.prenom.trim()) {
          patches.push({
            rowIndex: targetRowNum,
            colIndex: mapping.prenomCol,
            value: student.prenom,
            onlyIfEmpty: mapping.onlyFillEmptyCells,
          });
        }
      }
    }

    // Paste grades into mapped Excel columns
    for (const col of gradeData.columns) {
      const targetColIdx = mapping.gradeMappings[col.id];
      if (!targetColIdx) continue;
      const entry = student.scores[col.id];
      if (!entry) continue;

      if (entry.value !== null && !Number.isNaN(entry.value) && Number.isFinite(entry.value)) {
        patches.push({
          rowIndex: targetRowNum,
          colIndex: targetColIdx,
          value: entry.value,
          onlyIfEmpty: mapping.onlyFillEmptyCells,
        });
      } else if (entry.rawText.trim()) {
        patches.push({
          rowIndex: targetRowNum,
          colIndex: targetColIdx,
          value: entry.rawText.trim(),
          onlyIfEmpty: mapping.onlyFillEmptyCells,
        });
      }
    }

    for (const task of obsTasks) {
      let obsToWrite = '';
      const storedObs = student.observation.trim();

      if (
        task.allowStoredStudentObs &&
        storedObs &&
        (mapping.autoFillObservations === false || !isAutoObservationLabel(storedObs))
      ) {
        obsToWrite = storedObs;
      } else if (
        task.allowStoredStudentObs &&
        storedObs &&
        task.sourceColumns.length === gradeData.columns.length &&
        task.sourceColId === undefined
      ) {
        obsToWrite = storedObs;
      }

      if (!obsToWrite && mapping.autoFillObservations !== false) {
        const basisCols =
          task.sourceColumns.length > 0 ? task.sourceColumns : gradeData.columns;
        const defaultScale =
          gradeData.metadata.baremeParDefaut > 0 ? gradeData.metadata.baremeParDefaut : 10;
        const obsSourceColId =
          task.sourceColId !== undefined
            ? task.sourceColId
            : task.sourceColumns.length === 1
            ? task.sourceColumns[0].id
            : detectDefaultObservationSourceColId(basisCols);
        const basis = computeObservationBasis(
          student,
          obsSourceColId ? gradeData.columns : basisCols,
          defaultScale,
          obsSourceColId
        );
        if (basis.value !== null) {
          obsToWrite = computeMention(
            basis.value,
            basis.scale,
            mapping.observationLang ?? 'ar'
          );
        }
      } else if (!obsToWrite && task.allowStoredStudentObs && storedObs) {
        obsToWrite = storedObs;
      }

      if (obsToWrite) {
        patches.push({
          rowIndex: targetRowNum,
          colIndex: task.colIndex,
          value: obsToWrite,
          onlyIfEmpty: mapping.onlyFillEmptyCells,
        });
      }
    }
  }

  return { patches, writtenCount };
}

export async function injectMultipleSheetsIntoExcelWorkbook(
  originalBuffer: ArrayBuffer,
  jobs: Array<{
    sheetName: string;
    mapping: ExcelTemplateMapping;
    gradeData: GradeSheetData;
    matches: Record<string, { matchedExcelRowIndex: number | null }>;
    manualOverrides: Record<string, number | null>;
  }>,
  templateSheets?: ExcelWorksheetSummary[]
): Promise<{ blob: Blob; totalWrittenCount: number; sheetsFilled: string[] }> {
  if (originalBuffer.byteLength <= 0 || originalBuffer.byteLength > MAX_XLSX_BYTES) {
    throw new Error('La taille du fichier Excel dépasse la limite autorisée (20 Mo).');
  }

  const summaryCache = new Map<string, ExcelWorksheetSummary>();
  if (templateSheets) {
    for (const s of templateSheets) {
      summaryCache.set(s.name, s);
    }
  }

  let loadedWorkbook: ExcelJS.Workbook | null = null;
  const ensureWorkbookLoaded = async (): Promise<ExcelJS.Workbook> => {
    if (!loadedWorkbook) {
      loadedWorkbook = new ExcelJS.Workbook();
      await loadedWorkbook.xlsx.load(originalBuffer);
    }
    return loadedWorkbook;
  };

  const getWorksheetSummary = async (
    sheetName: string
  ): Promise<ExcelWorksheetSummary> => {
    const cached = summaryCache.get(sheetName);
    if (cached) return cached;
    const wb = await ensureWorkbookLoaded();
    const ws = wb.getWorksheet(sheetName);
    if (!ws) {
      throw new Error(`La feuille « ${sheetName} » est introuvable dans le fichier Excel.`);
    }
    const extracted = extractWorksheetSummary(ws);
    summaryCache.set(sheetName, extracted);
    return extracted;
  };

  let totalWrittenCount = 0;
  const sheetsFilledSet = new Set<string>();
  const patchesBySheetName = new Map<string, SurgicalCellPatch[]>();

  for (const job of jobs) {
    const gradesBySheet = new Map<string, Record<string, number>>();
    for (const col of job.gradeData.columns) {
      const target = resolveGradeTarget(job.mapping, col.id);
      if (!target) continue;
      const existing = gradesBySheet.get(target.sheetName) ?? {};
      existing[col.id] = target.colIndex;
      gradesBySheet.set(target.sheetName, existing);
    }

    const gradeTargetedSheets = Array.from(gradesBySheet.keys());
    const sourceObsSheets =
      gradeTargetedSheets.length > 0 ? gradeTargetedSheets : [job.sheetName];
    const hasCrossSheetTargets =
      sourceObsSheets.some((s) => s !== job.sheetName) ||
      sourceObsSheets.length > 1 ||
      Boolean(job.mapping.crossSheetObservationMappings);

    const obsTasksByTargetSheet = new Map<string, WorksheetObservationTask[]>();

    for (const srcSheetName of sourceObsSheets) {
      const explicitObsCfg = job.mapping.crossSheetObservationMappings?.[srcSheetName];
      let resolvedColTarget: CrossSheetColumnTarget | null = null;
      let resolvedSourceColId: string | null | undefined = undefined;

      if (explicitObsCfg) {
        resolvedColTarget = explicitObsCfg.colTarget;
        resolvedSourceColId = explicitObsCfg.sourceColId;
      } else if (srcSheetName === job.sheetName) {
        resolvedColTarget =
          job.mapping.observationCol !== null
            ? { sheetName: job.sheetName, colIndex: job.mapping.observationCol }
            : null;
        resolvedSourceColId = job.mapping.observationSourceColId;
      } else {
        const summary = await getWorksheetSummary(srcSheetName);
        const autoObsCol = detectSheetObservationCol(summary);
        resolvedColTarget =
          autoObsCol !== null ? { sheetName: srcSheetName, colIndex: autoObsCol } : null;
      }

      if (!resolvedColTarget) continue;

      const sheetGradeColsMap = gradesBySheet.get(srcSheetName);
      const sheetGradeCols = sheetGradeColsMap
        ? job.gradeData.columns.filter((c) => Boolean(sheetGradeColsMap[c.id]))
        : [];
      const sourceColumns =
        sheetGradeCols.length > 0 ? sheetGradeCols : job.gradeData.columns;

      const list = obsTasksByTargetSheet.get(resolvedColTarget.sheetName) ?? [];
      list.push({
        colIndex: resolvedColTarget.colIndex,
        sourceColumns,
        sourceColId:
          resolvedSourceColId !== undefined
            ? resolvedSourceColId
            : srcSheetName === job.sheetName && !hasCrossSheetTargets
            ? job.mapping.observationSourceColId
            : undefined,
        allowStoredStudentObs:
          resolvedColTarget.sheetName === job.sheetName &&
          (!hasCrossSheetTargets ||
            (sourceObsSheets.length === 1 && sourceObsSheets[0] === job.sheetName)),
      });
      obsTasksByTargetSheet.set(resolvedColTarget.sheetName, list);
    }

    const sheetsToProcess = Array.from(
      new Set([...gradeTargetedSheets, ...Array.from(obsTasksByTargetSheet.keys())])
    );
    if (sheetsToProcess.length === 0) {
      sheetsToProcess.push(job.sheetName);
    }

    for (const targetSheetName of sheetsToProcess) {
      const summary = await getWorksheetSummary(targetSheetName);
      const targetGradeMappings = gradesBySheet.get(targetSheetName) ?? {};
      const obsTasks = obsTasksByTargetSheet.get(targetSheetName) ?? [];

      let targetMapping: ExcelTemplateMapping;
      let targetMatches: Record<string, { matchedExcelRowIndex: number | null }>;
      let targetManualOverrides: Record<string, number | null>;

      if (targetSheetName === job.sheetName) {
        targetMapping = {
          ...job.mapping,
          gradeMappings: targetGradeMappings,
        };
        targetMatches = job.matches;
        targetManualOverrides = job.manualOverrides;
      } else {
        const suggested = autoSuggestMapping(summary, job.gradeData);
        targetMapping = {
          ...suggested,
          writeMode:
            summary.existingRows.length > 0 ? job.mapping.writeMode : 'fill_sequential',
          appendUnmatched: job.mapping.appendUnmatched,
          onlyFillEmptyCells: job.mapping.onlyFillEmptyCells,
          pasteOnlyGrades: job.mapping.pasteOnlyGrades,
          observationLang: job.mapping.observationLang,
          autoFillObservations: job.mapping.autoFillObservations,
          gradeMappings: targetGradeMappings,
        };
        targetMatches = computeStudentMatches(summary, targetMapping, job.gradeData.students);
        targetManualOverrides = {};
      }

      const lastDataRow = summary.existingRows.reduce(
        (maxR, r) => Math.max(maxR, r.rowIndex),
        summary.startDataRowIndex - 1
      );
      const { patches, writtenCount } = collectPatchesForWorksheet(
        Math.max(summary.rowCount, lastDataRow),
        targetMapping,
        job.gradeData,
        targetMatches,
        targetManualOverrides,
        obsTasks
      );

      if (patches.length > 0) {
        const existingPatches = patchesBySheetName.get(targetSheetName) ?? [];
        existingPatches.push(...patches);
        patchesBySheetName.set(targetSheetName, existingPatches);
      }
      totalWrittenCount += writtenCount;
      sheetsFilledSet.add(targetSheetName);
    }
  }

  const blob = await patchXlsxWorkbookCells(originalBuffer, patchesBySheetName);

  return {
    blob,
    totalWrittenCount,
    sheetsFilled: Array.from(sheetsFilledSet),
  };
}

export async function injectGradesIntoExcelTemplate(
  originalBuffer: ArrayBuffer,
  mapping: ExcelTemplateMapping,
  gradeData: GradeSheetData,
  matches: Record<string, StudentRowMatchResult>,
  manualOverrides: Record<string, number | null>
): Promise<{ blob: Blob; outputFileName: string; writtenCount: number }> {
  const { blob, totalWrittenCount } = await injectMultipleSheetsIntoExcelWorkbook(
    originalBuffer,
    [
      {
        sheetName: mapping.sheetName,
        mapping,
        gradeData,
        matches,
        manualOverrides,
      },
    ]
  );

  return {
    blob,
    outputFileName: '',
    writtenCount: totalWrittenCount,
  };
}

export function buildTsvColumnsForPaste(gradeData: GradeSheetData, onlyGrades = false): string {
  const lines: string[] = [];
  for (const s of gradeData.students) {
    const gradeCells = gradeData.columns.map((c) => {
      const entry = s.scores[c.id];
      if (entry && entry.value !== null && !Number.isNaN(entry.value)) {
        return entry.value.toFixed(2).replace('.', ',');
      }
      return entry?.rawText ? neutralizeSpreadsheetFormula(entry.rawText, true) : '';
    });

    if (onlyGrades) {
      lines.push(gradeCells.join('\t'));
    } else {
      const row: string[] = [
        String(s.numero),
        neutralizeSpreadsheetFormula(s.nom.toUpperCase(), true),
        neutralizeSpreadsheetFormula(s.prenom, true),
        ...gradeCells,
      ];
      if (s.observation.trim()) {
        row.push(neutralizeSpreadsheetFormula(s.observation.trim(), true));
      }
      lines.push(row.join('\t'));
    }
  }
  return lines.join('\n');
}
