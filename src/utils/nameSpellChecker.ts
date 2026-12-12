import type {
  ExcelTemplateMapping,
  ExcelWorksheetSummary,
  StudentNameCheck,
  StudentRow,
} from '../types/gradeSheet.ts';

export interface ReferenceStudentEntry {
  rowIndex: number;
  matricule: string;
  nom: string;
  prenom: string;
  fullName: string;
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Arabic diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitFullName(fullName: string): { nom: string; prenom: string } {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return { nom: '', prenom: '' };
  const parts = cleaned.split(' ');
  if (parts.length === 1) return { nom: parts[0], prenom: '' };

  // Heuristic: if first word(s) are uppercase Latin (common in Francophone sheets: "ALAMI Sara"),
  // keep uppercase prefix as nom and remainder as prenom
  const upperPrefix: string[] = [];
  let idx = 0;
  while (idx < parts.length - 1) {
    const p = parts[idx];
    if (p.length > 0 && p === p.toUpperCase() && /[A-Z]/.test(p)) {
      upperPrefix.push(p);
      idx++;
    } else {
      break;
    }
  }
  if (upperPrefix.length > 0 && idx < parts.length) {
    return {
      nom: upperPrefix.join(' '),
      prenom: parts.slice(idx).join(' '),
    };
  }

  // Otherwise first token as nom, remaining as prenom
  return {
    nom: parts[0],
    prenom: parts.slice(1).join(' '),
  };
}

export function extractReferenceStudents(
  sheet: ExcelWorksheetSummary,
  mapping: ExcelTemplateMapping
): ReferenceStudentEntry[] {
  const list: ReferenceStudentEntry[] = [];

  for (const row of sheet.existingRows) {
    const matricule = mapping.matriculeCol ? (row.cells[mapping.matriculeCol] || '').trim() : '';
    let nom = mapping.nomCol ? (row.cells[mapping.nomCol] || '').trim() : '';
    let prenom = mapping.prenomCol ? (row.cells[mapping.prenomCol] || '').trim() : '';
    const fullCell = mapping.fullNameCol ? (row.cells[mapping.fullNameCol] || '').trim() : '';

    if (fullCell && !nom && !prenom) {
      const split = splitFullName(fullCell);
      nom = split.nom;
      prenom = split.prenom;
    }

    const fullName = fullCell || `${nom} ${prenom}`.trim();
    if (!fullName && !matricule) continue;

    list.push({
      rowIndex: row.rowIndex,
      matricule,
      nom,
      prenom,
      fullName,
    });
  }

  return list;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(a, b) / maxLen;
}

export function computeNameSimilarity(ocrFull: string, refFull: string): number {
  const normOcr = normalizeText(ocrFull);
  const normRef = normalizeText(refFull);
  if (!normOcr || !normRef) return 0;
  if (normOcr === normRef) return 1;

  // Also compare with spaces removed (handles "EL MANSOURI" vs "ELMANSOURI" or "عبد الله" vs "عبدالله")
  const compactOcr = normOcr.replace(/\s+/g, '');
  const compactRef = normRef.replace(/\s+/g, '');
  if (compactOcr === compactRef) return 0.99;

  const directSim = stringSimilarity(normOcr, normRef);
  const compactSim = stringSimilarity(compactOcr, compactRef);

  const tokensOcr = normOcr.split(' ').filter(Boolean);
  const tokensRef = normRef.split(' ').filter(Boolean);

  // Order-invariant sorted comparison (handles "NOM Prenom" vs "Prenom NOM")
  const sortedSim = stringSimilarity(
    [...tokensOcr].sort().join(' '),
    [...tokensRef].sort().join(' ')
  );

  // Best token-to-token pairing average
  let tokenSimSum = 0;
  for (const tOcr of tokensOcr) {
    let bestT = 0;
    for (const tRef of tokensRef) {
      const sim = stringSimilarity(tOcr, tRef);
      if (sim > bestT) bestT = sim;
    }
    tokenSimSum += bestT;
  }
  const tokenAvgSim =
    tokensOcr.length > 0
      ? (tokenSimSum / Math.max(tokensOcr.length, tokensRef.length))
      : 0;

  return Math.max(directSim, compactSim, sortedSim, tokenAvgSim);
}

function alignOrderWithOcr(
  ocrNom: string,
  ocrPrenom: string,
  ref: ReferenceStudentEntry
): { nom: string; prenom: string } {
  if (ref.nom && ref.prenom) {
    // Check if OCR swapped nom/prenom relative to reference
    const straight =
      computeNameSimilarity(ocrNom, ref.nom) + computeNameSimilarity(ocrPrenom, ref.prenom);
    const swapped =
      computeNameSimilarity(ocrNom, ref.prenom) + computeNameSimilarity(ocrPrenom, ref.nom);

    if (swapped > straight + 0.35 && !ocrPrenom) {
      return { nom: ref.nom, prenom: ref.prenom };
    }
    return { nom: ref.nom, prenom: ref.prenom };
  }
  const split = splitFullName(ref.fullName);
  return { nom: split.nom, prenom: split.prenom };
}

export interface SpellCheckSummary {
  students: StudentRow[];
  verifiedCount: number;
  autoCorrectedCount: number;
  suggestionCount: number;
  unmatchedCount: number;
}

export function verifyStudentNamesAgainstReference(
  students: StudentRow[],
  referenceList: ReferenceStudentEntry[]
): SpellCheckSummary {
  if (referenceList.length === 0) {
    return {
      students: students.map((s) => {
        const copy = { ...s };
        delete copy.nameCheck;
        return copy;
      }),
      verifiedCount: 0,
      autoCorrectedCount: 0,
      suggestionCount: 0,
      unmatchedCount: 0,
    };
  }

  // Score every (student, reference) pair so greedy matching assigns the strongest matches first
  interface CandidatePair {
    studentIdx: number;
    refIdx: number;
    score: number;
    byMatricule: boolean;
  }

  const pairs: CandidatePair[] = [];

  students.forEach((st, studentIdx) => {
    const ocrFull = `${st.nom} ${st.prenom}`.trim();
    const stMat = normalizeText(st.matricule);

    referenceList.forEach((ref, refIdx) => {
      const refMat = normalizeText(ref.matricule);
      const byMatricule = Boolean(stMat && refMat && stMat === refMat);
      const nameSim = computeNameSimilarity(ocrFull, ref.fullName);
      const score = byMatricule ? 1.5 : nameSim;
      if (byMatricule || nameSim >= 0.52) {
        pairs.push({ studentIdx, refIdx, score, byMatricule });
      }
    });
  });

  pairs.sort((a, b) => b.score - a.score);

  const assignedStudent = new Map<number, CandidatePair>();
  const usedRef = new Set<number>();

  for (const pair of pairs) {
    if (assignedStudent.has(pair.studentIdx) || usedRef.has(pair.refIdx)) continue;
    assignedStudent.set(pair.studentIdx, pair);
    usedRef.add(pair.refIdx);
  }

  let verifiedCount = 0;
  let autoCorrectedCount = 0;
  let suggestionCount = 0;
  let unmatchedCount = 0;

  const updatedStudents = students.map((st, idx) => {
    const match = assignedStudent.get(idx);
    if (!match) {
      unmatchedCount++;
      const nameCheck: StudentNameCheck = {
        status: 'unmatched',
        originalNom: st.nom,
        originalPrenom: st.prenom,
        suggestedNom: st.nom,
        suggestedPrenom: st.prenom,
        similarity: 0,
      };
      return { ...st, nameCheck };
    }

    const ref = referenceList[match.refIdx];
    const aligned = alignOrderWithOcr(st.nom, st.prenom, ref);
    const ocrFull = `${st.nom} ${st.prenom}`.trim();
    const refFull = `${aligned.nom} ${aligned.prenom}`.trim();
    const rawSim = computeNameSimilarity(ocrFull, refFull);
    const similarity = Math.round(rawSim * 100) / 100;

    const exactNormalized = normalizeText(ocrFull) === normalizeText(refFull);
    const exactLiteral =
      st.nom.trim() === aligned.nom.trim() && st.prenom.trim() === aligned.prenom.trim();

    if (exactNormalized || exactLiteral) {
      verifiedCount++;
      const nameCheck: StudentNameCheck = {
        status: 'verified',
        originalNom: st.nom,
        originalPrenom: st.prenom,
        suggestedNom: aligned.nom,
        suggestedPrenom: aligned.prenom,
        similarity: 1,
        matchedByMatricule: match.byMatricule,
      };
      // Standardize exact casing/accents cleanly to reference
      return {
        ...st,
        nom: aligned.nom,
        prenom: aligned.prenom,
        nameCheck,
      };
    }

    // High-confidence OCR typo OR exact matricule anchor -> auto-correct with undo option
    if (match.byMatricule || rawSim >= 0.72) {
      autoCorrectedCount++;
      const nameCheck: StudentNameCheck = {
        status: 'auto_corrected',
        originalNom: st.nom,
        originalPrenom: st.prenom,
        suggestedNom: aligned.nom,
        suggestedPrenom: aligned.prenom,
        similarity,
        matchedByMatricule: match.byMatricule,
      };
      return {
        ...st,
        nom: aligned.nom,
        prenom: aligned.prenom,
        nameCheck,
      };
    }

    // Medium confidence -> keep OCR name and surface 1-click spelling suggestion
    suggestionCount++;
    const nameCheck: StudentNameCheck = {
      status: 'suggestion',
      originalNom: st.nom,
      originalPrenom: st.prenom,
      suggestedNom: aligned.nom,
      suggestedPrenom: aligned.prenom,
      similarity,
    };
    return { ...st, nameCheck };
  });

  return {
    students: updatedStudents,
    verifiedCount,
    autoCorrectedCount,
    suggestionCount,
    unmatchedCount,
  };
}
