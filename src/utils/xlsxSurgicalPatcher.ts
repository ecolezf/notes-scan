import JSZip from 'jszip';

export interface SurgicalCellPatch {
  rowIndex: number; // 1-indexed
  colIndex: number; // 1-indexed
  value: string | number;
  onlyIfEmpty: boolean;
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

function colLettersToNum(letters: string): number {
  let num = 0;
  for (let i = 0; i < letters.length; i++) {
    const code = letters.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      num = num * 26 + (code - 64);
    } else if (code >= 97 && code <= 122) {
      num = num * 26 + (code - 96);
    }
  }
  return num;
}

function parseCellRef(ref: string): { rowIndex: number; colIndex: number } | null {
  const m = /^([A-Za-z]+)(\d+)$/.exec(ref.trim());
  if (!m) return null;
  const colIndex = colLettersToNum(m[1]);
  const rowIndex = Number(m[2]);
  if (!colIndex || !Number.isInteger(rowIndex) || rowIndex <= 0) return null;
  return { rowIndex, colIndex };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripInvalidXmlChars(str: string): string {
  // Strip control characters disallowed by XML 1.0 (keep \t, \n, \r)
  return str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function neutralizeSpreadsheetFormula(raw: string): string {
  const cleaned = stripInvalidXmlChars(raw);
  if (/^[\t\r\n ]*[=+\-@]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

function getXmlAttr(openTag: string, attrName: string): string | null {
  // Match attr="val" or attr='val' on an opening tag
  const escapedName = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`);
  const m = re.exec(openTag);
  if (!m) return null;
  return decodeXmlEntities(m[1] ?? m[2] ?? '');
}

function findTagEnd(xml: string, openTagStart: number): { tagEnd: number; isSelfClosing: boolean } {
  let inQuote: '"' | "'" | null = null;
  for (let i = openTagStart; i < xml.length; i++) {
    const ch = xml[i];
    if (inQuote) {
      if (ch === inQuote) inQuote = null;
    } else if (ch === '"' || ch === "'") {
      inQuote = ch;
    } else if (ch === '>') {
      const prev = xml[i - 1];
      return { tagEnd: i + 1, isSelfClosing: prev === '/' };
    }
  }
  return { tagEnd: xml.length, isSelfClosing: false };
}

interface XmlElementSpan {
  start: number;
  end: number;
  openTag: string;
  inner: string;
  isSelfClosing: boolean;
}

function scanDirectTagSpans(xml: string, tagName: string): XmlElementSpan[] {
  const spans: XmlElementSpan[] = [];
  const openPrefix = `<${tagName}`;
  const closeTag = `</${tagName}>`;
  let cursor = 0;

  while (cursor < xml.length) {
    const idx = xml.indexOf(openPrefix, cursor);
    if (idx < 0) break;

    const afterName = xml[idx + openPrefix.length];
    if (
      afterName !== ' ' &&
      afterName !== '\t' &&
      afterName !== '\r' &&
      afterName !== '\n' &&
      afterName !== '>' &&
      afterName !== '/'
    ) {
      cursor = idx + openPrefix.length;
      continue;
    }

    const { tagEnd, isSelfClosing } = findTagEnd(xml, idx);
    const openTag = xml.slice(idx, tagEnd);

    if (isSelfClosing) {
      spans.push({
        start: idx,
        end: tagEnd,
        openTag,
        inner: '',
        isSelfClosing: true,
      });
      cursor = tagEnd;
    } else {
      const closeIdx = xml.indexOf(closeTag, tagEnd);
      if (closeIdx < 0) {
        cursor = tagEnd;
        continue;
      }
      const end = closeIdx + closeTag.length;
      spans.push({
        start: idx,
        end,
        openTag,
        inner: xml.slice(tagEnd, closeIdx),
        isSelfClosing: false,
      });
      cursor = end;
    }
  }

  return spans;
}

function parseSharedStrings(sharedStringsXml: string | null): string[] {
  if (!sharedStringsXml) return [];
  const siSpans = scanDirectTagSpans(sharedStringsXml, 'si');
  return siSpans.map((si) => {
    const cleanedInner = si.inner.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
    const tSpans = scanDirectTagSpans(cleanedInner, 't');
    return tSpans.map((t) => decodeXmlEntities(t.inner)).join('');
  });
}

function resolveSheetZipPaths(
  workbookXml: string,
  relsXml: string,
  zip: JSZip
): Map<string, string> {
  const relTargets = new Map<string, string>();
  const relTagRe = /<Relationship\b[^>]*>/g;
  let m: RegExpExecArray | null;
  while ((m = relTagRe.exec(relsXml)) !== null) {
    const tag = m[0];
    const id = getXmlAttr(tag, 'Id');
    const target = getXmlAttr(tag, 'Target');
    if (id && target) {
      relTargets.set(id, target);
    }
  }

  const map = new Map<string, string>();
  const sheetTagRe = /<sheet\b[^>]*>/g;
  while ((m = sheetTagRe.exec(workbookXml)) !== null) {
    const tag = m[0];
    const name = getXmlAttr(tag, 'name');
    let rid = getXmlAttr(tag, 'r:id') ?? getXmlAttr(tag, 'id');
    if (!rid) {
      const nsRidMatch = /\s[A-Za-z0-9_-]+:id\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(tag);
      if (nsRidMatch) {
        rid = decodeXmlEntities(nsRidMatch[1] ?? nsRidMatch[2] ?? '');
      }
    }
    if (!name || !rid) continue;
    const rawTarget = relTargets.get(rid);
    if (!rawTarget) continue;

    let normalized = rawTarget.replace(/\\/g, '/').replace(/^\/+/, '');
    if (normalized.startsWith('./')) normalized = normalized.slice(2);
    if (!normalized.startsWith('xl/') && !zip.file(normalized)) {
      normalized = `xl/${normalized}`;
    }
    if (zip.file(normalized)) {
      map.set(name, normalized);
    }
  }

  return map;
}

interface MergeRange {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

function parseMergeRanges(sheetXml: string): MergeRange[] {
  const ranges: MergeRange[] = [];
  const re = /<mergeCell\b[^>]*>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sheetXml)) !== null) {
    const ref = getXmlAttr(m[0], 'ref');
    if (!ref) continue;
    const parts = ref.split(':');
    if (parts.length !== 2) continue;
    const start = parseCellRef(parts[0]);
    const end = parseCellRef(parts[1]);
    if (!start || !end) continue;
    ranges.push({
      r1: Math.min(start.rowIndex, end.rowIndex),
      c1: Math.min(start.colIndex, end.colIndex),
      r2: Math.max(start.rowIndex, end.rowIndex),
      c2: Math.max(start.colIndex, end.colIndex),
    });
  }
  return ranges;
}

function resolveMergeMaster(
  rowIndex: number,
  colIndex: number,
  merges: MergeRange[]
): { rowIndex: number; colIndex: number } {
  for (const mg of merges) {
    if (
      rowIndex >= mg.r1 &&
      rowIndex <= mg.r2 &&
      colIndex >= mg.c1 &&
      colIndex <= mg.c2
    ) {
      return { rowIndex: mg.r1, colIndex: mg.c1 };
    }
  }
  return { rowIndex, colIndex };
}

function parseColumnBlockStyles(sheetXml: string): Map<number, string> {
  const styles = new Map<number, string>();
  const re = /<col\b[^>]*>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sheetXml)) !== null) {
    const min = Number(getXmlAttr(m[0], 'min'));
    const max = Number(getXmlAttr(m[0], 'max'));
    const style = getXmlAttr(m[0], 'style');
    if (!style || !Number.isInteger(min) || !Number.isInteger(max)) continue;
    for (let c = min; c <= Math.min(max, min + 200); c++) {
      styles.set(c, style);
    }
  }
  return styles;
}

function isExistingCellNonEmpty(
  cellSpan: XmlElementSpan,
  sharedStrings: string[]
): boolean {
  if (cellSpan.isSelfClosing || !cellSpan.inner) return false;
  const cellType = getXmlAttr(cellSpan.openTag, 't');

  if (cellType === 'inlineStr') {
    const tSpans = scanDirectTagSpans(cellSpan.inner, 't');
    const text = tSpans.map((t) => decodeXmlEntities(t.inner)).join('').trim();
    return text !== '';
  }

  const vSpans = scanDirectTagSpans(cellSpan.inner, 'v');
  if (vSpans.length === 0) return false;
  const rawVal = decodeXmlEntities(vSpans[0].inner).trim();
  if (rawVal === '') return false;

  if (cellType === 's') {
    const idx = Number(rawVal);
    if (!Number.isInteger(idx) || idx < 0 || idx >= sharedStrings.length) return false;
    return sharedStrings[idx].trim() !== '';
  }

  return true;
}

function cellHasFormula(cellSpan: XmlElementSpan): boolean {
  if (cellSpan.isSelfClosing || !cellSpan.inner) return false;
  return /<f[\s>/]/.test(cellSpan.inner);
}

function buildCellXml(
  cellRef: string,
  styleId: string | null,
  value: string | number
): string {
  const styleAttr = styleId !== null && styleId !== '' ? ` s="${escapeXml(styleId)}"` : '';
  if (typeof value === 'number') {
    return `<c r="${cellRef}"${styleAttr}><v>${value}</v></c>`;
  }
  const safeText = neutralizeSpreadsheetFormula(value);
  const needsPreserve = /^\s|\s$/.test(safeText);
  const spaceAttr = needsPreserve ? ' xml:space="preserve"' : '';
  return `<c r="${cellRef}"${styleAttr} t="inlineStr"><is><t${spaceAttr}>${escapeXml(safeText)}</t></is></c>`;
}

function patchSingleRowInner(
  rowNum: number,
  rowInner: string,
  patchesForRow: Map<number, SurgicalCellPatch>,
  sharedStrings: string[],
  colFallbackStyles: Map<number, string>
): string {
  const existingCells = scanDirectTagSpans(rowInner, 'c');

  interface ParsedCell {
    colIndex: number;
    span: XmlElementSpan;
  }

  const parsedCells: ParsedCell[] = [];
  for (const span of existingCells) {
    const ref = getXmlAttr(span.openTag, 'r');
    const parsedRef = ref ? parseCellRef(ref) : null;
    if (!parsedRef) continue;
    parsedCells.push({ colIndex: parsedRef.colIndex, span });
  }

  const existingByCol = new Map<number, ParsedCell>();
  for (const pc of parsedCells) {
    existingByCol.set(pc.colIndex, pc);
  }

  // Track replacements of existing cell spans and new cell insertions sorted by colIndex
  const replacements = new Map<XmlElementSpan, string>();
  const insertions: Array<{ colIndex: number; xml: string }> = [];

  for (const patch of patchesForRow.values()) {
    const existing = existingByCol.get(patch.colIndex);
    const cellRef = `${colNumToLetter(patch.colIndex)}${rowNum}`;

    if (existing) {
      if (cellHasFormula(existing.span)) {
        continue;
      }
      if (patch.onlyIfEmpty && isExistingCellNonEmpty(existing.span, sharedStrings)) {
        continue;
      }
      const styleId = getXmlAttr(existing.span.openTag, 's');
      replacements.set(existing.span, buildCellXml(cellRef, styleId, patch.value));
    } else {
      const styleId = colFallbackStyles.get(patch.colIndex) ?? null;
      insertions.push({
        colIndex: patch.colIndex,
        xml: buildCellXml(cellRef, styleId, patch.value),
      });
    }
  }

  if (replacements.size === 0 && insertions.length === 0) {
    return rowInner;
  }

  insertions.sort((a, b) => a.colIndex - b.colIndex);

  let out = '';
  let cursor = 0;
  let insIdx = 0;

  for (const pc of parsedCells) {
    while (insIdx < insertions.length && insertions[insIdx].colIndex < pc.colIndex) {
      out += insertions[insIdx].xml;
      insIdx++;
    }
    out += rowInner.slice(cursor, pc.span.start);
    const replacement = replacements.get(pc.span);
    out += replacement !== undefined ? replacement : rowInner.slice(pc.span.start, pc.span.end);
    cursor = pc.span.end;
  }

  out += rowInner.slice(cursor);
  while (insIdx < insertions.length) {
    out += insertions[insIdx].xml;
    insIdx++;
  }

  return out;
}

function patchWorksheetXml(
  sheetXml: string,
  patches: SurgicalCellPatch[],
  sharedStrings: string[]
): string {
  if (patches.length === 0) return sheetXml;

  const merges = parseMergeRanges(sheetXml);
  const colFallbackStyles = parseColumnBlockStyles(sheetXml);

  // Resolve merges and group by rowIndex
  const patchesByRow = new Map<number, Map<number, SurgicalCellPatch>>();
  for (const p of patches) {
    if (typeof p.value === 'number' && !Number.isFinite(p.value)) continue;
    if (p.value === '') continue;
    const target = resolveMergeMaster(p.rowIndex, p.colIndex, merges);
    let rowMap = patchesByRow.get(target.rowIndex);
    if (!rowMap) {
      rowMap = new Map<number, SurgicalCellPatch>();
      patchesByRow.set(target.rowIndex, rowMap);
    }
    rowMap.set(target.colIndex, {
      ...p,
      rowIndex: target.rowIndex,
      colIndex: target.colIndex,
    });
  }

  const sheetDataSpans = scanDirectTagSpans(sheetXml, 'sheetData');
  if (sheetDataSpans.length === 0) {
    return sheetXml;
  }
  const sheetDataSpan = sheetDataSpans[0];
  const existingRows = scanDirectTagSpans(sheetDataSpan.inner, 'row');

  // Collect observed cell styles per column across existing rows (preferring later/data rows)
  for (const rowSpan of existingRows) {
    if (rowSpan.isSelfClosing || !rowSpan.inner) continue;
    const cellSpans = scanDirectTagSpans(rowSpan.inner, 'c');
    for (const cSpan of cellSpans) {
      const styleId = getXmlAttr(cSpan.openTag, 's');
      if (!styleId) continue;
      const ref = getXmlAttr(cSpan.openTag, 'r');
      const parsed = ref ? parseCellRef(ref) : null;
      if (parsed) {
        colFallbackStyles.set(parsed.colIndex, styleId);
      }
    }
  }

  interface ParsedRow {
    rowNum: number;
    span: XmlElementSpan;
  }
  const parsedRows: ParsedRow[] = [];
  for (const span of existingRows) {
    const rVal = Number(getXmlAttr(span.openTag, 'r'));
    if (Number.isInteger(rVal) && rVal > 0) {
      parsedRows.push({ rowNum: rVal, span });
    }
  }

  const existingRowNums = new Set(parsedRows.map((r) => r.rowNum));
  const rowReplacements = new Map<XmlElementSpan, string>();

  for (const pr of parsedRows) {
    const rowPatches = patchesByRow.get(pr.rowNum);
    if (!rowPatches || rowPatches.size === 0) continue;

    const patchedInner = patchSingleRowInner(
      pr.rowNum,
      pr.span.inner,
      rowPatches,
      sharedStrings,
      colFallbackStyles
    );
    if (patchedInner === pr.span.inner) continue;

    const openTag = pr.span.isSelfClosing
      ? `${pr.span.openTag.slice(0, -2)}>`
      : pr.span.openTag;
    rowReplacements.set(pr.span, `${openTag}${patchedInner}</row>`);
  }

  const newRows: Array<{ rowNum: number; xml: string }> = [];
  for (const [rowNum, rowPatches] of patchesByRow.entries()) {
    if (existingRowNums.has(rowNum)) continue;
    const sortedPatches = Array.from(rowPatches.values()).sort(
      (a, b) => a.colIndex - b.colIndex
    );
    let cellsXml = '';
    for (const p of sortedPatches) {
      const cellRef = `${colNumToLetter(p.colIndex)}${rowNum}`;
      const styleId = colFallbackStyles.get(p.colIndex) ?? null;
      cellsXml += buildCellXml(cellRef, styleId, p.value);
    }
    if (cellsXml) {
      newRows.push({ rowNum, xml: `<row r="${rowNum}">${cellsXml}</row>` });
    }
  }

  if (rowReplacements.size === 0 && newRows.length === 0) {
    return sheetXml;
  }

  newRows.sort((a, b) => a.rowNum - b.rowNum);

  let rebuiltSheetDataInner = '';
  let cursor = 0;
  let newIdx = 0;

  for (const pr of parsedRows) {
    while (newIdx < newRows.length && newRows[newIdx].rowNum < pr.rowNum) {
      rebuiltSheetDataInner += newRows[newIdx].xml;
      newIdx++;
    }
    rebuiltSheetDataInner += sheetDataSpan.inner.slice(cursor, pr.span.start);
    const replacement = rowReplacements.get(pr.span);
    rebuiltSheetDataInner +=
      replacement !== undefined
        ? replacement
        : sheetDataSpan.inner.slice(pr.span.start, pr.span.end);
    cursor = pr.span.end;
  }

  rebuiltSheetDataInner += sheetDataSpan.inner.slice(cursor);
  while (newIdx < newRows.length) {
    rebuiltSheetDataInner += newRows[newIdx].xml;
    newIdx++;
  }

  const sheetDataOpenTag = sheetDataSpan.isSelfClosing
    ? `${sheetDataSpan.openTag.slice(0, -2)}>`
    : sheetDataSpan.openTag;

  return (
    sheetXml.slice(0, sheetDataSpan.start) +
    `${sheetDataOpenTag}${rebuiltSheetDataInner}</sheetData>` +
    sheetXml.slice(sheetDataSpan.end)
  );
}

function ensureFullCalcOnLoad(workbookXml: string): string {
  const re = /<calcPr\b([^>]*?)(\/?)>/;
  const m = re.exec(workbookXml);
  if (!m) return workbookXml;
  const attrs = m[1];
  if (/\bfullCalcOnLoad\s*=/.test(attrs)) {
    return workbookXml.replace(re, (_full, a, slash) => {
      const updatedAttrs = a.replace(/\bfullCalcOnLoad\s*=\s*(?:"[^"]*"|'[^']*')/, 'fullCalcOnLoad="1"');
      return `<calcPr${updatedAttrs}${slash}>`;
    });
  }
  return workbookXml.replace(re, `<calcPr${attrs} fullCalcOnLoad="1"${m[2]}>`);
}

export async function patchXlsxWorkbookCells(
  originalBuffer: ArrayBuffer,
  patchesBySheetName: Map<string, SurgicalCellPatch[]>
): Promise<Blob> {
  const zip = await JSZip.loadAsync(originalBuffer);

  const workbookFile = zip.file('xl/workbook.xml');
  const relsFile = zip.file('xl/_rels/workbook.xml.rels');
  if (!workbookFile || !relsFile) {
    throw new Error('Structure du classeur Excel (.xlsx) invalide.');
  }

  const workbookXml = await workbookFile.async('string');
  const relsXml = await relsFile.async('string');
  const sheetPaths = resolveSheetZipPaths(workbookXml, relsXml, zip);

  const sharedStringsFile = zip.file('xl/sharedStrings.xml');
  const sharedStringsXml = sharedStringsFile ? await sharedStringsFile.async('string') : null;
  const sharedStrings = parseSharedStrings(sharedStringsXml);

  let anyModified = false;

  for (const [sheetName, patches] of patchesBySheetName.entries()) {
    if (patches.length === 0) continue;
    const sheetPath = sheetPaths.get(sheetName);
    if (!sheetPath) {
      throw new Error(`La feuille « ${sheetName} » est introuvable dans le fichier Excel.`);
    }
    const sheetFile = zip.file(sheetPath);
    if (!sheetFile) {
      throw new Error(`Le fichier interne de la feuille « ${sheetName} » est introuvable.`);
    }
    const sheetXml = await sheetFile.async('string');
    const patchedXml = patchWorksheetXml(sheetXml, patches, sharedStrings);
    if (patchedXml !== sheetXml) {
      zip.file(sheetPath, patchedXml);
      anyModified = true;
    }
  }

  if (anyModified) {
    const updatedWorkbookXml = ensureFullCalcOnLoad(workbookXml);
    if (updatedWorkbookXml !== workbookXml) {
      zip.file('xl/workbook.xml', updatedWorkbookXml);
    }
  }

  const outBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return new Blob([outBytes.slice()], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
