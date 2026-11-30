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
}

export type CsvDuplicateMode = 'restock' | 'skip';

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
  error?: string;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function detectDelimiter(text: string): string {
  const sampleLines = text
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 5);

  if (sampleLines.length === 0) return ',';

  const candidates = [',', ';', '\t'];
  let bestDelimiter = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    let counts: number[] = [];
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
    const min = Math.min(...counts);
    const max = Math.max(...counts);
    const consistencyBonus = min === max && min > 0 ? 10 : 0;
    const score = total + consistencyBonus;
    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestDelimiter;
}

export function parseCsvRows(text: string, forcedDelimiter?: string): { rows: string[][]; delimiter: string } {
  const cleaned = text.replace(/^\uFEFF/, '');
  const delimiter = forcedDelimiter || detectDelimiter(cleaned);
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
        if (currentRow.some((cell) => cell.length > 0)) {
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
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return { rows, delimiter };
}

const HEADER_KEYWORDS = new Set([
  'name', 'item', 'itemname', 'stockname', 'product', 'productname', 'title', 'sku', 'description', 'goods',
  'qty', 'quantity', 'stock', 'stockquantity', 'stockqty', 'count', 'units', 'onhand', 'initialstock',
  'buying', 'buyingprice', 'buyprice', 'cost', 'costprice', 'unitcost', 'purchaseprice', 'wholesaleprice', 'bp',
  'selling', 'sellingprice', 'sellprice', 'retailprice', 'price', 'unitprice', 'sp',
  'category', 'cat', 'group', 'unit', 'uom', 'threshold', 'lowstock', 'lowstockthreshold', 'minstock'
]);

export function detectHasHeader(rows: string[][]): boolean {
  if (rows.length === 0) return true;
  const firstRow = rows[0];
  const keywordHits = firstRow.filter((cell) => HEADER_KEYWORDS.has(normalizeHeader(cell))).length;
  if (keywordHits >= 2) return true;
  if (rows.length === 1) return keywordHits >= 1;

  // If any cell in first row is a pure number (like quantity or price), it is likely data, not a header
  const numericInFirstRow = firstRow.some((cell) => {
    const trimmed = cell.trim();
    return trimmed !== '' && /^[$€£]?\s*-?\d[\d,.\s]*$/.test(trimmed);
  });

  if (numericInFirstRow && keywordHits === 0) {
    return false;
  }
  return true;
}

export function parseCsvText(text: string, overrideHasHeader?: boolean): ParsedCsvResult {
  const { rows: rawRows, delimiter } = parseCsvRows(text);
  if (rawRows.length === 0) {
    return { headers: [], rows: [], delimiter, hasHeader: true };
  }

  const maxCols = Math.max(...rawRows.map((r) => r.length));
  const paddedRows = rawRows.map((r) => {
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
    hasHeader
  };
}

const COLUMN_ALIASES: Record<keyof CsvColumnMapping, string[]> = {
  name: ['name', 'itemname', 'stockname', 'productname', 'item', 'product', 'title', 'goods', 'description', 'sku'],
  quantity: ['quantity', 'qty', 'stockquantity', 'stockqty', 'stock', 'count', 'units', 'onhand', 'initialstock'],
  buyingPrice: ['buyingprice', 'buying', 'buyprice', 'costprice', 'unitcost', 'cost', 'purchaseprice', 'wholesaleprice', 'bp'],
  sellingPrice: ['sellingprice', 'selling', 'sellprice', 'retailprice', 'unitprice', 'price', 'sp', 'mrp'],
  category: ['category', 'cat', 'group', 'department', 'type'],
  unit: ['unit', 'uom', 'measure', 'unitofmeasure'],
  lowStockThreshold: ['lowstockthreshold', 'lowstock', 'threshold', 'minstock', 'reorderlevel', 'minqty', 'alert']
};

export function autoDetectColumnMapping(headers: string[]): CsvColumnMapping {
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

  // Fallback for headerless 3-column CSVs like: Item, Qty, Buying Price
  if (mapping.name === null && mapping.quantity === null && mapping.buyingPrice === null && headers.length >= 3) {
    if (!usedIndices.has(0)) mapping.name = 0;
    if (!usedIndices.has(1)) mapping.quantity = 1;
    if (!usedIndices.has(2)) mapping.buyingPrice = 2;
    if (headers.length >= 4 && !usedIndices.has(3)) mapping.sellingPrice = 3;
  }

  return mapping;
}

export function parseNumericCell(raw: string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Strip common currency symbols/codes and spaces
  cleaned = cleaned.replace(/^(USD|KES|TZS|UGX|RWF|BIF|SSP|ETB|SOS|DJF|ERN|KSh|TSh|USh|RF|FBu|Br|Fdj|Nfk|\$|€|£)\s*/i, '');
  cleaned = cleaned.replace(/\s*(USD|KES|TZS|UGX|RWF|BIF|SSP|ETB|SOS|DJF|ERN|KSh|TSh|USh|RF|FBu|Br|Fdj|Nfk|\$|€|£)$/i, '');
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

export function buildCsvPreviewRows(params: {
  rows: string[][];
  mapping: CsvColumnMapping;
  existingProducts: Product[];
  targetStoreId: string;
  duplicateMode: CsvDuplicateMode;
  defaultMarkupPercent: number;
  hasHeader: boolean;
}): CsvPreviewRow[] {
  const {
    rows,
    mapping,
    existingProducts,
    targetStoreId,
    duplicateMode,
    defaultMarkupPercent,
    hasHeader
  } = params;

  const storeProductsByName = new Map<string, Product>();
  for (const product of existingProducts) {
    if (product.storeId === targetStoreId) {
      storeProductsByName.set(product.name.trim().toLowerCase(), product);
    }
  }

  const seenCsvNames = new Set<string>();
  const markupFactor = 1 + (Number.isFinite(defaultMarkupPercent) ? defaultMarkupPercent : 0) / 100;

  return rows.map((row, idx) => {
    const rowNumber = hasHeader ? idx + 2 : idx + 1;
    const rawName = mapping.name !== null ? (row[mapping.name] || '').trim() : '';
    const rawQty = mapping.quantity !== null ? row[mapping.quantity] : '';
    const rawBuying = mapping.buyingPrice !== null ? row[mapping.buyingPrice] : '';
    const rawSelling = mapping.sellingPrice !== null ? row[mapping.sellingPrice] : '';
    const rawCategory = mapping.category !== null ? (row[mapping.category] || '').trim() : '';
    const rawUnit = mapping.unit !== null ? (row[mapping.unit] || '').trim() : '';
    const rawThreshold = mapping.lowStockThreshold !== null ? row[mapping.lowStockThreshold] : '';

    const parsedQty = parseNumericCell(rawQty);
    const parsedBuying = parseNumericCell(rawBuying);
    const parsedSelling = parseNumericCell(rawSelling);
    const parsedThreshold = parseNumericCell(rawThreshold);

    const quantity = parsedQty ?? 0;
    const buyingPrice = parsedBuying ?? 0;
    const sellingPriceAuto = parsedSelling === null;
    const sellingPrice = parsedSelling !== null
      ? round(parsedSelling)
      : round(Math.max(0, buyingPrice * Math.max(0, markupFactor)));
    const category = (rawCategory || 'General').slice(0, 50);
    const unit = (rawUnit || 'pcs').slice(0, 20);
    const lowStockThreshold = parsedThreshold !== null && parsedThreshold >= 0 ? Math.round(parsedThreshold) : 5;

    let error: string | undefined;
    if (mapping.name === null || mapping.quantity === null || mapping.buyingPrice === null) {
      error = 'Map Name, Quantity, and Buying Price columns first';
    } else if (!rawName) {
      error = 'Missing item name';
    } else if (rawName.length > 100) {
      error = 'Name exceeds 100 characters';
    } else if (parsedQty === null) {
      error = 'Invalid quantity';
    } else if (parsedQty < 0 || parsedQty > 1000000) {
      error = 'Quantity must be between 0 and 1,000,000';
    } else if (parsedBuying === null) {
      error = 'Invalid buying price';
    } else if (parsedBuying < 0 || parsedBuying > 1000000000) {
      error = 'Buying price out of range';
    } else if (sellingPrice < 0 || sellingPrice > 1000000000) {
      error = 'Selling price out of range';
    }

    if (error) {
      return {
        rowNumber,
        name: rawName,
        quantity,
        buyingPrice,
        sellingPrice,
        sellingPriceAuto,
        category,
        unit,
        lowStockThreshold,
        action: 'invalid',
        error
      };
    }

    const normalizedName = rawName.toLowerCase();
    const matchedProduct = storeProductsByName.get(normalizedName);
    const seenInCsv = seenCsvNames.has(normalizedName);
    seenCsvNames.add(normalizedName);

    if (matchedProduct || seenInCsv) {
      if (duplicateMode === 'skip') {
        return {
          rowNumber,
          name: rawName,
          quantity,
          buyingPrice,
          sellingPrice,
          sellingPriceAuto,
          category,
          unit,
          lowStockThreshold,
          matchedProduct,
          action: 'skip'
        };
      }
      return {
        rowNumber,
        name: rawName,
        quantity,
        buyingPrice,
        sellingPrice,
        sellingPriceAuto,
        category,
        unit,
        lowStockThreshold,
        matchedProduct,
        action: 'restock'
      };
    }

    return {
      rowNumber,
      name: rawName,
      quantity,
      buyingPrice,
      sellingPrice,
      sellingPriceAuto,
      category,
      unit,
      lowStockThreshold,
      action: 'create'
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
