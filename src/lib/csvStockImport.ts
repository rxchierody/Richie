import { Product } from '../types';
import { round } from './utils';

export interface CsvColumnMapping {
  name: number | null;
  quantity: number | null;
  buyingPrice: number | null;
  sellingPrice: number | null;
  category: number | null;
  unit: number | null;
  lowStockThreshold: number | null;
}

export interface ParsedCsvResult {
  headers: string[];
  rows: string[][];
  delimiter: string;
  hasHeader: boolean;
  skippedPreambleRows: number;
}

export type CsvDuplicateMode = 'restock' | 'skip';

export type CsvSortMode = 'category_name' | 'name_asc' | 'original';

export type CsvPreviewRowAction = 'create' | 'restock' | 'skip' | 'invalid';

export interface CsvPreviewRow {
  rowNumber: number;
  name: string;
  quantity: number;
  buyingPrice: number;
  sellingPrice: number;
  sellingPriceAuto: boolean;
  category: string;
  unit: string;
  lowStockThreshold: number;
  matchedProduct?: Product;
  action: CsvPreviewRowAction;
  autoArranged?: boolean;
  unitSeparated?: boolean;
  error?: string;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Canonical unit map (normalized lowercase token -> clean display unit)
const UNIT_CANONICAL_MAP: Record<string, string> = {
  pc: 'pcs',
  pcs: 'pcs',
  piece: 'pcs',
  pieces: 'pcs',
  pce: 'pcs',
  ea: 'pcs',
  each: 'pcs',
  unit: 'units',
  units: 'units',
  kg: 'kg',
  kgs: 'kgs',
  kilo: 'kg',
  kilos: 'kgs',
  kilogram: 'kg',
  kilograms: 'kgs',
  g: 'g',
  gm: 'g',
  gms: 'g',
  gram: 'g',
  grams: 'g',
  mg: 'mg',
  lb: 'lbs',
  lbs: 'lbs',
  pound: 'lbs',
  pounds: 'lbs',
  oz: 'oz',
  ton: 'tons',
  tons: 'tons',
  tonne: 'tonnes',
  tonnes: 'tonnes',
  l: 'L',
  ltr: 'L',
  ltrs: 'L',
  liter: 'L',
  liters: 'L',
  litre: 'L',
  litres: 'L',
  ml: 'ml',
  mls: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  millilitre: 'ml',
  millilitres: 'ml',
  gal: 'gal',
  gallon: 'gal',
  gallons: 'gal',
  box: 'boxes',
  boxes: 'boxes',
  bx: 'boxes',
  bxs: 'boxes',
  carton: 'cartons',
  cartons: 'cartons',
  ctn: 'cartons',
  ctns: 'cartons',
  case: 'cases',
  cases: 'cases',
  pack: 'packs',
  packs: 'packs',
  pk: 'packs',
  pks: 'packs',
  pkt: 'pkts',
  pkts: 'pkts',
  packet: 'pkts',
  packets: 'pkts',
  bag: 'bags',
  bags: 'bags',
  sack: 'sacks',
  sacks: 'sacks',
  bale: 'bales',
  bales: 'bales',
  bundle: 'bundles',
  bundles: 'bundles',
  bottle: 'bottles',
  bottles: 'bottles',
  btl: 'bottles',
  btls: 'bottles',
  can: 'cans',
  cans: 'cans',
  tin: 'tins',
  tins: 'tins',
  jar: 'jars',
  jars: 'jars',
  jug: 'jugs',
  jugs: 'jugs',
  drum: 'drums',
  drums: 'drums',
  jerrycan: 'jerrycans',
  jerrycans: 'jerrycans',
  bucket: 'buckets',
  buckets: 'buckets',
  tube: 'tubes',
  tubes: 'tubes',
  sachet: 'sachets',
  sachets: 'sachets',
  pouch: 'pouches',
  pouches: 'pouches',
  tray: 'trays',
  trays: 'trays',
  crate: 'crates',
  crates: 'crates',
  pallet: 'pallets',
  pallets: 'pallets',
  roll: 'rolls',
  rolls: 'rolls',
  sheet: 'sheets',
  sheets: 'sheets',
  bar: 'bars',
  bars: 'bars',
  loaf: 'loaves',
  loaves: 'loaves',
  pair: 'pairs',
  pairs: 'pairs',
  pr: 'pairs',
  prs: 'pairs',
  set: 'sets',
  sets: 'sets',
  doz: 'doz',
  dz: 'doz',
  dozen: 'doz',
  dozens: 'doz',
  gross: 'gross',
  ream: 'reams',
  reams: 'reams',
  tab: 'tabs',
  tabs: 'tabs',
  tablet: 'tabs',
  tablets: 'tabs',
  cap: 'caps',
  caps: 'caps',
  capsule: 'caps',
  capsules: 'caps',
  vial: 'vials',
  vials: 'vials',
  ampoule: 'ampoules',
  ampoules: 'ampoules',
  cup: 'cups',
  cups: 'cups',
  m: 'm',
  mtr: 'm',
  mtrs: 'm',
  meter: 'm',
  meters: 'm',
  metre: 'm',
  metres: 'm',
  cm: 'cm',
  mm: 'mm',
  ft: 'ft',
  foot: 'ft',
  feet: 'ft',
  yd: 'yds',
  yds: 'yds',
  yard: 'yds',
  yards: 'yds',
  sqm: 'sqm',
  sqft: 'sqft'
};

// Units safe to extract when standing bare at the end of a messy item name (excludes single-letter "g"/"m"/"l" unless attached to number/bracket)
const EXPLICIT_UNIT_WORDS = Object.keys(UNIT_CANONICAL_MAP).filter((u) => u.length >= 2);
const UNIT_REGEX_PART = Object.keys(UNIT_CANONICAL_MAP)
  .sort((a, b) => b.length - a.length)
  .join('|');
const EXPLICIT_UNIT_REGEX_PART = EXPLICIT_UNIT_WORDS
  .sort((a, b) => b.length - a.length)
  .join('|');

export function normalizeUnitToken(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().replace(/[.]+$/g, '');
  if (!cleaned) return null;
  return UNIT_CANONICAL_MAP[cleaned] || null;
}

export function isPureUnitCell(raw: string | undefined): boolean {
  return normalizeUnitToken(raw) !== null;
}

export function isSerialIndexCell(raw: string | undefined, expectedIndex?: number): boolean {
  if (!raw) return false;
  const cleaned = raw.trim();
  const match = cleaned.match(/^#?(\d{1,5})\.?$/);
  if (!match) return false;
  if (expectedIndex === undefined) return true;
  const val = Number(match[1]);
  return val === expectedIndex || val === expectedIndex + 1;
}

export function parseNumericCell(raw: string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Strip common currency symbols/codes and spaces
  cleaned = cleaned.replace(/^(USD|KES|TZS|UGX|RWF|BIF|SSP|ETB|SOS|DJF|ERN|KSh|TSh|USh|RF|FBu|Br|Fdj|Nfk|Shs|Sh|\$|€|£)\s*/i, '');
  cleaned = cleaned.replace(/\s*(USD|KES|TZS|UGX|RWF|BIF|SSP|ETB|SOS|DJF|ERN|KSh|TSh|USh|RF|FBu|Br|Fdj|Nfk|Shs|Sh|\$|€|£)$/i, '');
  cleaned = cleaned.replace(/\s+/g, '');

  if (!cleaned) return null;

  // Handle European decimal comma (e.g. "1250,50") vs thousands comma ("1,250.50" or "1,250")
  const hasDot = cleaned.includes('.');
  const commaCount = (cleaned.match(/,/g) || []).length;
  if (!hasDot && commaCount === 1) {
    const parts = cleaned.split(',');
    if (parts[1].length >= 1 && parts[1].length <= 2) {
      cleaned = `${parts[0]}.${parts[1]}`;
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function hasCurrencyMarker(raw: string | undefined): boolean {
  if (!raw) return false;
  return /(USD|KES|TZS|UGX|RWF|BIF|SSP|ETB|SOS|DJF|ERN|KSh|TSh|USh|Shs|\$|€|£)/i.test(raw.trim());
}

/**
 * Extracts a numeric quantity AND optional unit from cells like:
 * "25 kgs", "12pcs", "3.5 liters", "10 x boxes", "pcs 25", or "1,200"
 */
export function parseQuantityAndUnit(raw: string | undefined): {
  quantity: number | null;
  unit: string | null;
} {
  if (!raw) return { quantity: null, unit: null };
  const trimmed = raw.trim();
  if (!trimmed) return { quantity: null, unit: null };

  // Pure numeric cell first
  const directNum = parseNumericCell(trimmed);
  if (directNum !== null) {
    return { quantity: directNum, unit: null };
  }

  // Number followed by unit: "25 kgs", "12pcs", "10 x boxes", "3.5 L"
  const numFirstRe = new RegExp(
    `^(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:x\\s*)?(${UNIT_REGEX_PART})\\.?$`,
    'i'
  );
  const numFirstMatch = trimmed.match(numFirstRe);
  if (numFirstMatch) {
    const qty = parseNumericCell(numFirstMatch[1]);
    const unit = normalizeUnitToken(numFirstMatch[2]);
    if (qty !== null) {
      return { quantity: qty, unit };
    }
  }

  // Unit followed by number: "pcs 25", "kg: 10"
  const unitFirstRe = new RegExp(
    `^(${UNIT_REGEX_PART})\\s*[:\\-]?\\s*(\\d[\\d,]*(?:\\.\\d+)?)$`,
    'i'
  );
  const unitFirstMatch = trimmed.match(unitFirstRe);
  if (unitFirstMatch) {
    const unit = normalizeUnitToken(unitFirstMatch[1]);
    const qty = parseNumericCell(unitFirstMatch[2]);
    if (qty !== null) {
      return { quantity: qty, unit };
    }
  }

  return { quantity: null, unit: null };
}

/**
 * Separates embedded units and/or leading/trailing quantity+unit tokens from an item name.
 * Examples:
 * - "Sugar (kgs)" -> { name: "Sugar", unit: "kgs", quantity: null }
 * - "Cooking Oil - litres" -> { name: "Cooking Oil", unit: "L", quantity: null }
 * - "25 pcs Wireless Mouse" -> { name: "Wireless Mouse", unit: "pcs", quantity: 25 }
 * - "Cement 10 bags" -> { name: "Cement", unit: "bags", quantity: 10 }
 * - "Rice kg" -> { name: "Rice", unit: "kg", quantity: null }
 */
export function separateItemAndUnit(raw: string): {
  name: string;
  unit: string | null;
  quantity: number | null;
  unitSeparated: boolean;
} {
  let text = raw.trim().replace(/\s+/g, ' ');
  if (!text) return { name: '', unit: null, quantity: null, unitSeparated: false };

  let foundUnit: string | null = null;
  let foundQty: number | null = null;
  let unitSeparated = false;

  // 1. Explicit bracketed unit at end: "Sugar (kgs)", "Rice [kg]", "Oil (5L)"
  const bracketUnitRe = new RegExp(`\\s*[\\(\\[]\\s*(${UNIT_REGEX_PART})\\.?\\s*[\\)\\]]\\s*$`, 'i');
  const bracketMatch = text.match(bracketUnitRe);
  if (bracketMatch) {
    const u = normalizeUnitToken(bracketMatch[1]);
    if (u) {
      const candidateName = text.slice(0, bracketMatch.index).trim();
      if (candidateName.length >= 2) {
        text = candidateName;
        foundUnit = u;
        unitSeparated = true;
      }
    }
  }

  // 2. Leading qty + unit before item name: "25 pcs Wireless Mouse", "10 x bags Cement"
  const leadingQtyUnitRe = new RegExp(
    `^(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:x\\s*)?(${UNIT_REGEX_PART})\\.?\\s+(?:of\\s+)?(.+)$`,
    'i'
  );
  const leadingMatch = text.match(leadingQtyUnitRe);
  if (leadingMatch) {
    const qty = parseNumericCell(leadingMatch[1]);
    const u = normalizeUnitToken(leadingMatch[2]);
    const rest = leadingMatch[3].trim();
    if (qty !== null && u && rest.length >= 2 && !/^\d/.test(rest)) {
      foundQty = foundQty ?? qty;
      foundUnit = foundUnit ?? u;
      text = rest;
      unitSeparated = true;
    }
  }

  // 3. Delimited trailing qty + unit or unit only: "Sugar - 25 kgs", "Sugar - kgs", "Oil / bottles"
  const delimitedQtyUnitRe = new RegExp(
    `^(.+?)\\s*[-–—|/:]\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(${UNIT_REGEX_PART})\\.?$`,
    'i'
  );
  const delQtyMatch = text.match(delimitedQtyUnitRe);
  if (delQtyMatch) {
    const itemPart = delQtyMatch[1].trim();
    const qty = parseNumericCell(delQtyMatch[2]);
    const u = normalizeUnitToken(delQtyMatch[3]);
    if (itemPart.length >= 2 && qty !== null && u) {
      text = itemPart;
      foundQty = foundQty ?? qty;
      foundUnit = foundUnit ?? u;
      unitSeparated = true;
    }
  } else {
    const delimitedUnitRe = new RegExp(
      `^(.+?)\\s*[-–—|/:]\\s*(${UNIT_REGEX_PART})\\.?$`,
      'i'
    );
    const delUnitMatch = text.match(delimitedUnitRe);
    if (delUnitMatch) {
      const itemPart = delUnitMatch[1].trim();
      const u = normalizeUnitToken(delUnitMatch[2]);
      if (itemPart.length >= 2 && u) {
        text = itemPart;
        foundUnit = foundUnit ?? u;
        unitSeparated = true;
      }
    }
  }

  // 4. Trailing standalone "<qty> <unit>" or "<unit>" at end of name: "Sugar 25 kgs" or "Rice kgs"
  if (!foundUnit) {
    const trailingQtySpaceUnitRe = new RegExp(
      `^(.+?)\\s+(\\d[\\d,]*(?:\\.\\d+)?)\\s+(${EXPLICIT_UNIT_REGEX_PART})\\.?$`,
      'i'
    );
    const trailingQtySpaceMatch = text.match(trailingQtySpaceUnitRe);
    if (trailingQtySpaceMatch) {
      const itemPart = trailingQtySpaceMatch[1].trim();
      const qty = parseNumericCell(trailingQtySpaceMatch[2]);
      const u = normalizeUnitToken(trailingQtySpaceMatch[3]);
      if (itemPart.length >= 2 && qty !== null && u) {
        text = itemPart;
        foundQty = foundQty ?? qty;
        foundUnit = u;
        unitSeparated = true;
      }
    }
  }

  if (!foundUnit) {
    const trailingUnitOnlyRe = new RegExp(
      `^(.+?)\\s+(${EXPLICIT_UNIT_REGEX_PART})\\.?$`,
      'i'
    );
    const trailingUnitMatch = text.match(trailingUnitOnlyRe);
    if (trailingUnitMatch) {
      const itemPart = trailingUnitMatch[1].trim();
      const u = normalizeUnitToken(trailingUnitMatch[2]);
      if (itemPart.length >= 2 && u) {
        text = itemPart;
        foundUnit = u;
        unitSeparated = true;
      }
    }
  }

  // 5. Attached pack-unit token at very end (e.g. "Arabica Coffee Beans 1kg") -> extract unit hint WITHOUT stripping pack size if unit wasn't separated yet
  if (!foundUnit) {
    const attachedPackRe = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${UNIT_REGEX_PART})\\.?$`, 'i');
    const packMatch = text.match(attachedPackRe);
    if (packMatch) {
      const u = normalizeUnitToken(packMatch[2]);
      if (u) {
        foundUnit = u;
        unitSeparated = true;
      }
    }
  }

  text = text.replace(/^[-–—|/:\s]+|[-–—|/:\s]+$/g, '').trim();
  return {
    name: text,
    unit: foundUnit,
    quantity: foundQty,
    unitSeparated
  };
}

export function detectDelimiter(text: string): string {
  const sampleLines = text
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 8);

  if (sampleLines.length === 0) return ',';

  const candidates = [',', ';', '\t', '|'];
  let bestDelimiter = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts: number[] = [];
    for (const line of sampleLines) {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === delim && !inQuotes) {
          count++;
        }
      }
      counts.push(count);
    }
    const total = counts.reduce((a, b) => a + b, 0);
    if (total === 0) continue;
    const nonZeroCounts = counts.filter((c) => c > 0);
    const min = nonZeroCounts.length > 0 ? Math.min(...nonZeroCounts) : 0;
    const max = Math.max(...counts);
    const consistencyBonus = min === max && min > 0 ? 12 : 0;
    const score = total + consistencyBonus;
    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  if (bestScore <= 0) {
    // Check if lines are formatted with 2+ spaces (multi-space tabular copy-paste)
    const multiSpaceHits = sampleLines.filter((l) => /\s{2,}/.test(l)).length;
    if (multiSpaceHits >= Math.max(1, Math.floor(sampleLines.length / 2))) {
      return 'MULTISPACE';
    }
  }

  return bestDelimiter;
}

export function parseCsvRows(text: string, forcedDelimiter?: string): { rows: string[][]; delimiter: string } {
  const cleaned = text.replace(/^\uFEFF/, '');
  const delimiter = forcedDelimiter || detectDelimiter(cleaned);

  if (delimiter === 'MULTISPACE') {
    const rows = cleaned
      .split(/\r\n|\n|\r/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !/^[-=_*]{3,}$/.test(line))
      .map((line) => line.split(/\s{2,}/).map((cell) => cell.trim()));
    return { rows, delimiter: '  ' };
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];

    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && cleaned[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0 && !/^[-=_*]{3,}$/.test(cell))) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0 && !/^[-=_*]{3,}$/.test(cell))) {
    rows.push(currentRow);
  }

  return { rows, delimiter };
}

const HEADER_KEYWORDS = new Set([
  'name', 'item', 'itemname', 'stockname', 'product', 'productname', 'title', 'sku', 'description', 'goods', 'particular', 'particulars', 'commodity',
  'qty', 'quantity', 'stock', 'stockquantity', 'stockqty', 'count', 'units', 'onhand', 'initialstock', 'amountqty', 'qtyunit', 'qtyunits',
  'buying', 'buyingprice', 'buyprice', 'cost', 'costprice', 'unitcost', 'purchaseprice', 'wholesaleprice', 'bp', 'rate',
  'selling', 'sellingprice', 'sellprice', 'retail', 'retailprice', 'price', 'unitprice', 'sp', 'mrp',
  'category', 'cat', 'group', 'department', 'type',
  'unit', 'uom', 'measure', 'unitofmeasure', 'packaging',
  'threshold', 'lowstock', 'lowstockthreshold', 'minstock', 'reorderlevel'
]);

const SERIAL_HEADERS = new Set(['no', 'sno', 'sr', 'srno', 'id', 'row', 'index', 'num', 'number', 'line']);

function isSummaryFooterRow(row: string[]): boolean {
  const nonEmpty = row.map((c) => c.trim()).filter(Boolean);
  if (nonEmpty.length === 0) return true;
  const firstAlpha = nonEmpty.find((c) => /[a-zA-Z]/.test(c));
  if (!firstAlpha) return false;
  return /^(grand\s+)?(total|subtotal|summary)$/i.test(firstAlpha);
}

function findHeaderRowIndex(rows: string[][]): number {
  const limit = Math.min(rows.length, 6);
  let bestIdx = 0;
  let bestHits = 0;

  for (let i = 0; i < limit; i++) {
    const row = rows[i];
    const nonEmptyCount = row.filter((c) => c.trim().length > 0).length;
    if (nonEmptyCount < 2) continue;
    const hits = row.filter((cell) => HEADER_KEYWORDS.has(normalizeHeader(cell))).length;
    if (hits > bestHits) {
      bestHits = hits;
      bestIdx = i;
    }
  }

  if (bestHits >= 2) return bestIdx;

  // Skip single-cell title/banner rows at the very top (e.g., "STORE STOCK REPORT")
  for (let i = 0; i < Math.min(rows.length, 4); i++) {
    const nonEmptyCount = rows[i].filter((c) => c.trim().length > 0).length;
    if (nonEmptyCount >= 2) return i;
  }

  return 0;
}

export function detectHasHeader(rows: string[][]): boolean {
  if (rows.length === 0) return true;
  const firstRow = rows[0];
  const keywordHits = firstRow.filter((cell) => HEADER_KEYWORDS.has(normalizeHeader(cell))).length;
  if (keywordHits >= 2) return true;
  if (rows.length === 1) return keywordHits >= 1;

  // If any cell in first row looks like a pure number, qty+unit, or pure unit, it is likely data, not a header
  const dataLikeInFirstRow = firstRow.some((cell) => {
    const trimmed = cell.trim();
    if (!trimmed) return false;
    if (parseNumericCell(trimmed) !== null) return true;
    const qtyUnit = parseQuantityAndUnit(trimmed);
    if (qtyUnit.quantity !== null) return true;
    if (isPureUnitCell(trimmed)) return true;
    return false;
  });

  if (dataLikeInFirstRow && keywordHits === 0) {
    return false;
  }
  return keywordHits >= 1;
}

export function parseCsvText(text: string, overrideHasHeader?: boolean): ParsedCsvResult {
  const { rows: rawRows, delimiter } = parseCsvRows(text);
  if (rawRows.length === 0) {
    return { headers: [], rows: [], delimiter, hasHeader: true, skippedPreambleRows: 0 };
  }

  const trimmedStartIdx = findHeaderRowIndex(rawRows);
  const activeRows = rawRows
    .slice(trimmedStartIdx)
    .filter((row) => !isSummaryFooterRow(row));

  if (activeRows.length === 0) {
    return { headers: [], rows: [], delimiter, hasHeader: true, skippedPreambleRows: trimmedStartIdx };
  }

  const maxCols = Math.max(...activeRows.map((r) => r.length));
  const paddedRows = activeRows.map((r) => {
    if (r.length >= maxCols) return r;
    return [...r, ...Array(maxCols - r.length).fill('')];
  });

  const hasHeader = overrideHasHeader !== undefined ? overrideHasHeader : detectHasHeader(paddedRows);
  const headers = hasHeader
    ? paddedRows[0].map((h, idx) => h || `Column ${idx + 1}`)
    : Array.from({ length: maxCols }, (_, idx) => `Column ${idx + 1}`);
  const dataRows = hasHeader ? paddedRows.slice(1) : paddedRows;

  return {
    headers,
    rows: dataRows,
    delimiter,
    hasHeader,
    skippedPreambleRows: trimmedStartIdx
  };
}

const COLUMN_ALIASES: Record<keyof CsvColumnMapping, string[]> = {
  name: ['name', 'itemname', 'stockname', 'productname', 'item', 'product', 'title', 'goods', 'description', 'particular', 'particulars', 'commodity', 'sku'],
  quantity: ['quantity', 'qty', 'stockquantity', 'stockqty', 'stock', 'count', 'onhand', 'initialstock', 'qtyunit', 'qtyunits'],
  buyingPrice: ['buyingprice', 'buying', 'buyprice', 'costprice', 'unitcost', 'cost', 'purchaseprice', 'wholesaleprice', 'bp', 'rate'],
  sellingPrice: ['sellingprice', 'selling', 'sellprice', 'retailprice', 'retail', 'unitprice', 'price', 'sp', 'mrp'],
  category: ['category', 'cat', 'group', 'department', 'type'],
  unit: ['unit', 'uom', 'measure', 'unitofmeasure', 'packaging', 'units'],
  lowStockThreshold: ['lowstockthreshold', 'lowstock', 'threshold', 'minstock', 'reorderlevel', 'minqty', 'alert']
};

interface ColumnProfile {
  idx: number;
  nonEmpty: number;
  unitRatio: number;
  numericRatio: number;
  qtyUnitRatio: number;
  currencyRatio: number;
  textRatio: number;
  serialRatio: number;
  medianNum: number;
  avgTextLen: number;
  uniqueRatio: number;
}

function profileColumns(colCount: number, sampleRows: string[][]): ColumnProfile[] {
  const sample = sampleRows.slice(0, 30);
  const profiles: ColumnProfile[] = [];

  for (let col = 0; col < colCount; col++) {
    let nonEmpty = 0;
    let unitHits = 0;
    let numericHits = 0;
    let qtyUnitHits = 0;
    let currencyHits = 0;
    let textHits = 0;
    let serialHits = 0;
    let totalTextLen = 0;
    const nums: number[] = [];
    const distinctText = new Set<string>();

    sample.forEach((row, rIdx) => {
      const raw = (row[col] || '').trim();
      if (!raw) return;
      nonEmpty++;

      if (isPureUnitCell(raw)) {
        unitHits++;
        return;
      }

      if (hasCurrencyMarker(raw)) {
        currencyHits++;
      }

      const pureNum = parseNumericCell(raw);
      if (pureNum !== null) {
        numericHits++;
        nums.push(pureNum);
        if (col === 0 && isSerialIndexCell(raw, rIdx + 1)) {
          serialHits++;
        }
        return;
      }

      const qU = parseQuantityAndUnit(raw);
      if (qU.quantity !== null && qU.unit !== null) {
        qtyUnitHits++;
        numericHits++;
        nums.push(qU.quantity);
        return;
      }

      if (/[a-zA-Z]/.test(raw)) {
        textHits++;
        totalTextLen += raw.length;
        distinctText.add(raw.toLowerCase());
      }
    });

    const denom = Math.max(1, nonEmpty);
    const sortedNums = [...nums].sort((a, b) => a - b);
    const medianNum = sortedNums.length > 0 ? sortedNums[Math.floor(sortedNums.length / 2)] : 0;

    profiles.push({
      idx: col,
      nonEmpty,
      unitRatio: unitHits / denom,
      numericRatio: numericHits / denom,
      qtyUnitRatio: qtyUnitHits / denom,
      currencyRatio: currencyHits / denom,
      textRatio: textHits / denom,
      serialRatio: serialHits / denom,
      medianNum,
      avgTextLen: textHits > 0 ? totalTextLen / textHits : 0,
      uniqueRatio: textHits > 0 ? distinctText.size / textHits : 0
    });
  }

  return profiles;
}

export function autoDetectColumnMapping(headers: string[], sampleRows: string[][] = []): CsvColumnMapping {
  const mapping: CsvColumnMapping = {
    name: null,
    quantity: null,
    buyingPrice: null,
    sellingPrice: null,
    category: null,
    unit: null,
    lowStockThreshold: null
  };

  const normalizedHeaders = headers.map((h) => normalizeHeader(h));
  const usedIndices = new Set<number>();

  // Exclude explicit serial/ID columns from matching item/qty fields
  normalizedHeaders.forEach((h, i) => {
    if (SERIAL_HEADERS.has(h)) {
      usedIndices.add(i);
    }
  });

  const fields: (keyof CsvColumnMapping)[] = [
    'name',
    'quantity',
    'buyingPrice',
    'sellingPrice',
    'category',
    'unit',
    'lowStockThreshold'
  ];

  // Pass 1: exact alias matches
  for (const field of fields) {
    const aliases = COLUMN_ALIASES[field];
    for (const alias of aliases) {
      const idx = normalizedHeaders.findIndex((h, i) => !usedIndices.has(i) && h === alias);
      if (idx !== -1) {
        mapping[field] = idx;
        usedIndices.add(idx);
        break;
      }
    }
  }

  // Pass 2: substring matches for any unmapped fields
  for (const field of fields) {
    if (mapping[field] !== null) continue;
    const aliases = COLUMN_ALIASES[field];
    for (const alias of aliases) {
      if (alias.length < 3) continue;
      const idx = normalizedHeaders.findIndex((h, i) => !usedIndices.has(i) && h.includes(alias));
      if (idx !== -1) {
        mapping[field] = idx;
        usedIndices.add(idx);
        break;
      }
    }
  }

  // Pass 3: Content-based smart column inference for disorganized/headerless/unknown-header CSVs
  if (sampleRows.length > 0) {
    const profiles = profileColumns(headers.length, sampleRows);

    // Exclude serial index columns detected by data (1, 2, 3...)
    for (const p of profiles) {
      if (p.serialRatio >= 0.75 && p.nonEmpty >= 2 && !usedIndices.has(p.idx)) {
        usedIndices.add(p.idx);
      }
    }

    // 3a. Detect Unit column by content (>= 45% valid unit words)
    if (mapping.unit === null) {
      const unitCandidate = profiles
        .filter((p) => !usedIndices.has(p.idx) && p.nonEmpty > 0 && p.unitRatio >= 0.45)
        .sort((a, b) => b.unitRatio - a.unitRatio)[0];
      if (unitCandidate) {
        mapping.unit = unitCandidate.idx;
        usedIndices.add(unitCandidate.idx);
      }
    }

    // 3b. Detect Item Name column by text richness & uniqueness
    if (mapping.name === null) {
      const nameCandidate = profiles
        .filter((p) => !usedIndices.has(p.idx) && p.nonEmpty > 0 && p.textRatio >= 0.4)
        .sort((a, b) => {
          const scoreA = a.textRatio * 2 + a.uniqueRatio + Math.min(1, a.avgTextLen / 20);
          const scoreB = b.textRatio * 2 + b.uniqueRatio + Math.min(1, b.avgTextLen / 20);
          return scoreB - scoreA;
        })[0];
      if (nameCandidate) {
        mapping.name = nameCandidate.idx;
        usedIndices.add(nameCandidate.idx);
      }
    }

    // 3c. Detect Category column from remaining text-heavy columns
    if (mapping.category === null) {
      const catCandidate = profiles
        .filter((p) => !usedIndices.has(p.idx) && p.nonEmpty > 0 && p.textRatio >= 0.5 && p.unitRatio < 0.3)
        .sort((a, b) => b.textRatio - a.textRatio)[0];
      if (catCandidate) {
        mapping.category = catCandidate.idx;
        usedIndices.add(catCandidate.idx);
      }
    }

    // 3d. Classify remaining numeric / qty+unit columns into Quantity, Buying Price, Selling Price
    const numericCandidates = profiles
      .filter((p) => !usedIndices.has(p.idx) && p.nonEmpty > 0 && p.numericRatio >= 0.45);

    // If Quantity isn't mapped yet, prefer column with qty+unit combos or non-currency smaller median
    if (mapping.quantity === null && numericCandidates.length > 0) {
      const qtyCandidate = [...numericCandidates].sort((a, b) => {
        const aScore = a.qtyUnitRatio * 10 - a.currencyRatio * 10 - Math.log10(Math.max(1, a.medianNum));
        const bScore = b.qtyUnitRatio * 10 - b.currencyRatio * 10 - Math.log10(Math.max(1, b.medianNum));
        return bScore - aScore;
      })[0];

      if (qtyCandidate) {
        mapping.quantity = qtyCandidate.idx;
        usedIndices.add(qtyCandidate.idx);
      }
    }

    const remainingPriceCols = profiles
      .filter((p) => !usedIndices.has(p.idx) && p.nonEmpty > 0 && p.numericRatio >= 0.45)
      .sort((a, b) => a.medianNum - b.medianNum);

    if (mapping.buyingPrice === null && remainingPriceCols.length > 0) {
      mapping.buyingPrice = remainingPriceCols[0].idx;
      usedIndices.add(remainingPriceCols[0].idx);
    }

    if (mapping.sellingPrice === null && remainingPriceCols.length > 1) {
      mapping.sellingPrice = remainingPriceCols[1].idx;
      usedIndices.add(remainingPriceCols[1].idx);
    }

    if (mapping.lowStockThreshold === null) {
      const extraNumCols = profiles.filter((p) => !usedIndices.has(p.idx) && p.nonEmpty > 0 && p.numericRatio >= 0.5);
      if (extraNumCols.length > 0 && extraNumCols[0].medianNum <= 100) {
        mapping.lowStockThreshold = extraNumCols[0].idx;
        usedIndices.add(extraNumCols[0].idx);
      }
    }
  }

  // Fallback for short headerless rows if anything critical is still unmapped
  if (mapping.name === null && mapping.quantity === null && mapping.buyingPrice === null && headers.length >= 3) {
    if (!usedIndices.has(0)) mapping.name = 0;
    if (!usedIndices.has(1)) mapping.quantity = 1;
    if (!usedIndices.has(2)) mapping.buyingPrice = 2;
    if (headers.length >= 4 && !usedIndices.has(3)) mapping.sellingPrice = 3;
  }

  return mapping;
}

interface ExtractedRowFields {
  rawName: string;
  parsedQty: number | null;
  parsedBuying: number | null;
  parsedSelling: number | null;
  parsedThreshold: number | null;
  rawCategory: string;
  rawUnit: string;
  autoArranged: boolean;
  unitSeparated: boolean;
}

/**
 * Normalizes a row using mapped columns, and if cells in that row are disorganized
 * (swapped columns, merged unit+qty, merged unit+item, or single-line messy entries),
 * automatically classifies and re-arranges each cell into Item, Unit, Qty, Buying, Selling.
 */
function extractRowFields(
  row: string[],
  rowIndex: number,
  mapping: CsvColumnMapping,
  smartAutoArrange: boolean
): ExtractedRowFields {
  let rawName = mapping.name !== null ? (row[mapping.name] || '').trim() : '';
  const rawQty = mapping.quantity !== null ? (row[mapping.quantity] || '').trim() : '';
  const rawBuying = mapping.buyingPrice !== null ? (row[mapping.buyingPrice] || '').trim() : '';
  const rawSelling = mapping.sellingPrice !== null ? (row[mapping.sellingPrice] || '').trim() : '';
  let rawCategory = mapping.category !== null ? (row[mapping.category] || '').trim() : '';
  let rawUnit = mapping.unit !== null ? (row[mapping.unit] || '').trim() : '';
  const rawThreshold = mapping.lowStockThreshold !== null ? (row[mapping.lowStockThreshold] || '').trim() : '';

  // Reject category values that are actually numbers, pure units, or qty+unit tokens
  if (
    rawCategory &&
    (parseNumericCell(rawCategory) !== null ||
      isPureUnitCell(rawCategory) ||
      parseQuantityAndUnit(rawCategory).quantity !== null)
  ) {
    rawCategory = '';
  }

  const qtyFromQtyCell = parseQuantityAndUnit(rawQty);
  let parsedQty = qtyFromQtyCell.quantity;
  let unitSeparated = false;
  let autoArranged = false;

  if (!rawUnit && qtyFromQtyCell.unit) {
    rawUnit = qtyFromQtyCell.unit;
    unitSeparated = true;
  } else if (rawUnit) {
    const normalizedMappedUnit = normalizeUnitToken(rawUnit);
    if (normalizedMappedUnit) {
      rawUnit = normalizedMappedUnit;
    } else {
      // Handle unit cell containing "25 kgs" accidentally
      const unitCellQty = parseQuantityAndUnit(rawUnit);
      if (unitCellQty.unit) {
        rawUnit = unitCellQty.unit;
        if (parsedQty === null && unitCellQty.quantity !== null) {
          parsedQty = unitCellQty.quantity;
        }
        unitSeparated = true;
      }
    }
  }

  let parsedBuying = parseNumericCell(rawBuying);
  let parsedSelling = parseNumericCell(rawSelling);
  const parsedThreshold = parseNumericCell(rawThreshold);

  // Check if name itself has a merged qty+unit (which can cause remaining columns in a row to shift left)
  const preNameSep = smartAutoArrange && rawName ? separateItemAndUnit(rawName) : null;
  const sellingSlotHasText = Boolean(rawSelling) && parsedSelling === null && !isPureUnitCell(rawSelling);
  const categorySlotHasText = Boolean(rawCategory);
  const rowShiftedByMergedQty = Boolean(
    preNameSep &&
      preNameSep.quantity !== null &&
      ((sellingSlotHasText && !categorySlotHasText) || parsedQty === null)
  );

  // Check if mapped row needs smart recovery (e.g. name is numeric/unit, qty is invalid, buying price missing, or shifted)
  const nameLooksBad =
    !rawName ||
    parseNumericCell(rawName) !== null ||
    isPureUnitCell(rawName) ||
    (parseQuantityAndUnit(rawName).quantity !== null && rawName.split(/\s+/).length <= 2);
  const mappedRowBroken =
    nameLooksBad ||
    parsedQty === null ||
    parsedBuying === null ||
    rowShiftedByMergedQty;

  if (smartAutoArrange && mappedRowBroken) {
    const unitCandidates: string[] = [];
    const textCandidates: string[] = [];
    const qtyUnitCandidates: Array<{ qty: number; unit: string }> = [];
    const numericCandidates: Array<{ value: number; isCurrency: boolean; colIdx: number }> = [];

    row.forEach((cell, colIdx) => {
      const trimmed = (cell || '').trim();
      if (!trimmed) return;
      if (colIdx === 0 && isSerialIndexCell(trimmed, rowIndex + 1)) return;

      const uToken = normalizeUnitToken(trimmed);
      if (uToken) {
        unitCandidates.push(uToken);
        return;
      }

      const qU = parseQuantityAndUnit(trimmed);
      if (qU.quantity !== null && qU.unit !== null) {
        qtyUnitCandidates.push({ qty: qU.quantity, unit: qU.unit });
        return;
      }

      const num = parseNumericCell(trimmed);
      if (num !== null) {
        numericCandidates.push({
          value: num,
          isCurrency: hasCurrencyMarker(trimmed),
          colIdx
        });
        return;
      }

      if (/[a-zA-Z]/.test(trimmed)) {
        textCandidates.push(trimmed);
      }
    });

    if (textCandidates.length > 0) {
      let chosenNameText = !nameLooksBad ? rawName : '';
      let chosenCategory = rawCategory;

      if (!chosenNameText) {
        // Prefer text cells that contain an embedded unit/qty (e.g. "Rice kg") over plain category labels
        const rankedText = [...textCandidates].sort((a, b) => {
          const aSep = separateItemAndUnit(a).unitSeparated ? 1 : 0;
          const bSep = separateItemAndUnit(b).unitSeparated ? 1 : 0;
          if (aSep !== bSep) return bSep - aSep;
          return b.length - a.length;
        });
        chosenNameText = rankedText[0];
        if (!chosenCategory && rankedText.length > 1) {
          chosenCategory = rankedText.find((t) => t !== chosenNameText) || '';
        }
        autoArranged = true;
      } else if (rowShiftedByMergedQty && !chosenCategory) {
        const extraCat = textCandidates.find(
          (t) => t.toLowerCase() !== rawName.toLowerCase()
        );
        if (extraCat) {
          chosenCategory = extraCat;
          autoArranged = true;
        }
      }

      // Separate any embedded unit or qty from item name text
      const separated = separateItemAndUnit(chosenNameText);
      rawName = separated.name || chosenNameText;
      if (separated.unitSeparated) {
        unitSeparated = true;
      }

      if (!rawUnit || !normalizeUnitToken(rawUnit)) {
        if (unitCandidates.length > 0) {
          rawUnit = unitCandidates[0];
          autoArranged = true;
        } else if (qtyUnitCandidates.length > 0) {
          rawUnit = qtyUnitCandidates[0].unit;
          unitSeparated = true;
        } else if (separated.unit) {
          rawUnit = separated.unit;
          unitSeparated = true;
        }
      }

      // On shifted or broken rows, explicit qty+unit cells or separated item qty outrank un-labeled numbers
      if (parsedQty === null || rowShiftedByMergedQty || qtyUnitCandidates.length > 0) {
        if (separated.quantity !== null && (parsedQty === null || rowShiftedByMergedQty)) {
          parsedQty = separated.quantity;
          autoArranged = true;
        } else if (qtyUnitCandidates.length > 0) {
          parsedQty = qtyUnitCandidates[0].qty;
          autoArranged = true;
        } else if (parsedQty === null) {
          const nonCurrency = numericCandidates.filter((n) => !n.isCurrency);
          if (nonCurrency.length >= 2) {
            const bySmall = [...nonCurrency].sort((a, b) => a.value - b.value);
            parsedQty = bySmall[0].value;
            autoArranged = true;
          } else if (nonCurrency.length === 1 && numericCandidates.some((n) => n.isCurrency)) {
            parsedQty = nonCurrency[0].value;
            autoArranged = true;
          }
        }
      }

      if (parsedBuying === null || rowShiftedByMergedQty) {
        const pool = rowShiftedByMergedQty
          ? [...numericCandidates].sort((a, b) => a.value - b.value)
          : numericCandidates
              .filter((n) => n.value !== parsedQty || n.isCurrency)
              .sort((a, b) => a.value - b.value);
        if (pool.length > 0) {
          parsedBuying = pool[0].value;
          if ((parsedSelling === null || rowShiftedByMergedQty) && pool.length > 1) {
            parsedSelling = pool[1].value;
          }
          autoArranged = true;
        }
      }

      if (chosenCategory !== rawCategory) {
        return {
          rawName,
          parsedQty,
          parsedBuying,
          parsedSelling,
          parsedThreshold,
          rawCategory: chosenCategory,
          rawUnit,
          autoArranged,
          unitSeparated
        };
      }
    }
  }

  // Always separate embedded units/qty cleanly from item name when smartAutoArrange is enabled
  if (smartAutoArrange && rawName) {
    const separated = separateItemAndUnit(rawName);
    if (separated.name) {
      rawName = separated.name;
    }
    if (!rawUnit && separated.unit) {
      rawUnit = separated.unit;
      unitSeparated = true;
    }
    if (parsedQty === null && separated.quantity !== null) {
      parsedQty = separated.quantity;
      autoArranged = true;
    }
    if (separated.unitSeparated) {
      unitSeparated = true;
    }
  }

  return {
    rawName,
    parsedQty,
    parsedBuying,
    parsedSelling,
    parsedThreshold,
    rawCategory,
    rawUnit,
    autoArranged,
    unitSeparated
  };
}

export function buildCsvPreviewRows(params: {
  rows: string[][];
  mapping: CsvColumnMapping;
  existingProducts: Product[];
  targetStoreId: string;
  duplicateMode: CsvDuplicateMode;
  defaultMarkupPercent: number;
  hasHeader: boolean;
  smartAutoArrange?: boolean;
  sortMode?: CsvSortMode;
}): CsvPreviewRow[] {
  const {
    rows,
    mapping,
    existingProducts,
    targetStoreId,
    duplicateMode,
    defaultMarkupPercent,
    hasHeader,
    smartAutoArrange = true,
    sortMode = 'category_name'
  } = params;

  const storeProductsByName = new Map<string, Product>();
  for (const product of existingProducts) {
    if (product.storeId === targetStoreId) {
      storeProductsByName.set(product.name.trim().toLowerCase(), product);
    }
  }

  const markupFactor = 1 + (Number.isFinite(defaultMarkupPercent) ? defaultMarkupPercent : 0) / 100;

  // Step 1: Extract & separate every row's item name, unit, quantity, prices
  const extractedList = rows.map((row, idx) => {
    const rowNumber = hasHeader ? idx + 2 : idx + 1;
    const fields = extractRowFields(row, idx, mapping, smartAutoArrange);

    const quantity = fields.parsedQty ?? 0;
    const buyingPrice = fields.parsedBuying ?? 0;
    const sellingPriceAuto = fields.parsedSelling === null;
    const sellingPrice = fields.parsedSelling !== null
      ? round(fields.parsedSelling)
      : round(Math.max(0, buyingPrice * Math.max(0, markupFactor)));
    const category = (fields.rawCategory || 'General').slice(0, 50);
    const unit = (normalizeUnitToken(fields.rawUnit) || fields.rawUnit || 'pcs').slice(0, 20);
    const lowStockThreshold =
      fields.parsedThreshold !== null && fields.parsedThreshold >= 0
        ? Math.round(fields.parsedThreshold)
        : 5;

    let error: string | undefined;
    if (!smartAutoArrange && (mapping.name === null || mapping.quantity === null || mapping.buyingPrice === null)) {
      error = 'Map Name, Quantity, and Buying Price columns first';
    } else if (!fields.rawName) {
      error = 'Missing item name';
    } else if (fields.rawName.length > 100) {
      error = 'Name exceeds 100 characters';
    } else if (fields.parsedQty === null) {
      error = 'Invalid quantity';
    } else if (fields.parsedQty < 0 || fields.parsedQty > 1000000) {
      error = 'Quantity must be between 0 and 1,000,000';
    } else if (fields.parsedBuying === null) {
      error = 'Invalid buying price';
    } else if (fields.parsedBuying < 0 || fields.parsedBuying > 1000000000) {
      error = 'Buying price out of range';
    } else if (sellingPrice < 0 || sellingPrice > 1000000000) {
      error = 'Selling price out of range';
    }

    return {
      rowNumber,
      name: fields.rawName,
      quantity,
      buyingPrice,
      sellingPrice,
      sellingPriceAuto,
      category,
      unit,
      lowStockThreshold,
      autoArranged: fields.autoArranged,
      unitSeparated: fields.unitSeparated,
      error
    };
  });

  // Step 2: Arrange rows according to selected sortMode BEFORE duplicate/create assignment
  // so valid rows appear neatly organized and 'create' always precedes any 'restock' of the same item.
  const arrangedList = [...extractedList];
  if (sortMode === 'category_name') {
    arrangedList.sort((a, b) => {
      if (Boolean(a.error) !== Boolean(b.error)) return a.error ? 1 : -1;
      const catCmp = a.category.localeCompare(b.category, undefined, { sensitivity: 'base' });
      if (catCmp !== 0) return catCmp;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  } else if (sortMode === 'name_asc') {
    arrangedList.sort((a, b) => {
      if (Boolean(a.error) !== Boolean(b.error)) return a.error ? 1 : -1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }

  // Step 3: Assign create / restock / skip / invalid
  const seenCsvNames = new Set<string>();
  return arrangedList.map((item) => {
    if (item.error) {
      return {
        ...item,
        action: 'invalid' as const
      };
    }

    const normalizedName = item.name.trim().toLowerCase();
    const matchedProduct = storeProductsByName.get(normalizedName);
    const seenInCsv = seenCsvNames.has(normalizedName);
    seenCsvNames.add(normalizedName);

    if (matchedProduct || seenInCsv) {
      return {
        ...item,
        matchedProduct,
        action: duplicateMode === 'skip' ? ('skip' as const) : ('restock' as const)
      };
    }

    return {
      ...item,
      action: 'create' as const
    };
  });
}

export function buildSampleStockCsv(): string {
  return [
    'Name,Quantity,Buying Price,Selling Price,Category,Unit,Low Stock Threshold',
    '"Wireless Mouse",25,8.50,15.00,Electronics,pcs,5',
    '"USB-C Charging Cable",60,2.20,5.00,Electronics,pcs,10',
    '"Arabica Coffee Beans 1kg",15,12.00,18.50,Food,kgs,4'
  ].join('\n');
}
