import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  RefreshCw,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { Product, Store, UserRole } from '../types';
import { cn } from '../lib/utils';
import {
  parseCsvText,
  autoDetectColumnMapping,
  buildCsvPreviewRows,
  buildSampleStockCsv,
  CsvColumnMapping,
  CsvDuplicateMode,
  CsvSortMode,
  CsvPreviewRow
} from '../lib/csvStockImport';

interface CsvStockImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  stores: Store[];
  selectedStoreId: string | 'ALL';
  products: Product[];
  userRole: UserRole;
  assignedStoreIds?: string[];
  f: (amount: number) => string;
  isSubmitting: boolean;
  onImport: (rows: CsvPreviewRow[], targetStoreId: string) => Promise<void>;
}

const CsvStockImportModal: React.FC<CsvStockImportModalProps> = ({
  isOpen,
  onClose,
  stores,
  selectedStoreId,
  products,
  userRole,
  assignedStoreIds,
  f,
  isSubmitting,
  onImport
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const availableStores = useMemo(
    () =>
      stores.filter(
        (s) => userRole === 'executive' || assignedStoreIds?.includes(s.id)
      ),
    [stores, userRole, assignedStoreIds]
  );

  const [targetStoreId, setTargetStoreId] = useState<string>('');
  const [rawText, setRawText] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [hasHeaderOverride, setHasHeaderOverride] = useState<boolean | undefined>(undefined);
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    name: null,
    quantity: null,
    buyingPrice: null,
    sellingPrice: null,
    category: null,
    unit: null,
    lowStockThreshold: null
  });
  const [duplicateMode, setDuplicateMode] = useState<CsvDuplicateMode>('restock');
  const [smartAutoArrange, setSmartAutoArrange] = useState<boolean>(true);
  const [sortMode, setSortMode] = useState<CsvSortMode>('category_name');
  const [defaultMarkupPercent, setDefaultMarkupPercent] = useState<string>('0');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const initialStore =
        selectedStoreId !== 'ALL' && availableStores.some((s) => s.id === selectedStoreId)
          ? selectedStoreId
          : availableStores[0]?.id || '';
      setTargetStoreId(initialStore);
      setLocalError(null);
    }
  }, [isOpen, selectedStoreId, availableStores]);

  const parsedCsv = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseCsvText(rawText, hasHeaderOverride);
  }, [rawText, hasHeaderOverride]);

  useEffect(() => {
    if (parsedCsv && parsedCsv.headers.length > 0) {
      setMapping(autoDetectColumnMapping(parsedCsv.headers, parsedCsv.rows));
    }
  }, [parsedCsv]);

  const previewRows = useMemo(() => {
    if (!parsedCsv || parsedCsv.rows.length === 0) return [];
    const markupNum = Number(defaultMarkupPercent);
    return buildCsvPreviewRows({
      rows: parsedCsv.rows,
      mapping,
      existingProducts: products,
      targetStoreId,
      duplicateMode,
      defaultMarkupPercent: Number.isFinite(markupNum) ? markupNum : 0,
      hasHeader: parsedCsv.hasHeader,
      smartAutoArrange,
      sortMode
    });
  }, [parsedCsv, mapping, products, targetStoreId, duplicateMode, defaultMarkupPercent, smartAutoArrange, sortMode]);

  const summary = useMemo(() => {
    let createCount = 0;
    let restockCount = 0;
    let skipCount = 0;
    let invalidCount = 0;
    let totalBuyingValue = 0;
    let autoOrganizedCount = 0;

    for (const row of previewRows) {
      if (row.action === 'create') {
        createCount++;
        totalBuyingValue += row.quantity * row.buyingPrice;
        if (row.unitSeparated || row.autoArranged) autoOrganizedCount++;
      } else if (row.action === 'restock') {
        restockCount++;
        totalBuyingValue += row.quantity * row.buyingPrice;
        if (row.unitSeparated || row.autoArranged) autoOrganizedCount++;
      } else if (row.action === 'skip') {
        skipCount++;
      } else {
        invalidCount++;
      }
    }

    return {
      createCount,
      restockCount,
      skipCount,
      invalidCount,
      actionableCount: createCount + restockCount,
      totalBuyingValue,
      autoOrganizedCount
    };
  }, [previewRows]);

  const resetCsv = () => {
    setRawText('');
    setFileName('');
    setHasHeaderOverride(undefined);
    setLocalError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileRead = (file: File) => {
    setLocalError(null);
    if (file.size > 5 * 1024 * 1024) {
      setLocalError('CSV file is too large (max 5MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = typeof e.target?.result === 'string' ? e.target.result : '';
      if (!content.trim()) {
        setLocalError('Selected file appears to be empty.');
        return;
      }
      setHasHeaderOverride(undefined);
      setFileName(file.name);
      setRawText(content);
      setShowPasteBox(false);
    };
    reader.onerror = () => {
      setLocalError('Failed to read the CSV file.');
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileRead(file);
    }
  };

  const handleDownloadSample = () => {
    const csvContent = buildSampleStockCsv();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rowina-stock-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = async () => {
    setLocalError(null);
    if (!targetStoreId) {
      setLocalError('Please select or create a target store before importing.');
      return;
    }
    if (!smartAutoArrange && (mapping.name === null || mapping.quantity === null || mapping.buyingPrice === null)) {
      setLocalError('Please map Stock Name, Quantity, and Buying Price columns.');
      return;
    }
    const actionable = previewRows.filter(
      (r) => r.action === 'create' || r.action === 'restock'
    );
    if (actionable.length === 0) {
      setLocalError('No valid stock rows found to import.');
      return;
    }
    try {
      await onImport(actionable, targetStoreId);
      resetCsv();
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to import CSV stock.');
    }
  };

  const updateMapping = (field: keyof CsvColumnMapping, val: string) => {
    const idx = val === '' ? null : Number(val);
    setMapping((prev) => ({ ...prev, [field]: idx }));
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/90 backdrop-blur-md"
        />
        <motion.div
          initial={{ y: 30, opacity: 0, scale: 0.98 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 30, opacity: 0, scale: 0.98 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className="relative bg-rowina-gray border border-zinc-800 w-full max-w-3xl rounded-[2.5rem] p-6 sm:p-10 shadow-2xl flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="flex justify-between items-start gap-4 mb-6 shrink-0">
            <div>
              <h3 className="text-2xl font-bold rowina-title">IMPORT STOCK CSV</h3>
              <p className="rowina-mono text-[10px] text-zinc-500 mt-1 uppercase tracking-wider">
                BULK LOAD ITEM NAMES, QUANTITIES &amp; BUYING PRICES
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-zinc-500 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="space-y-6 overflow-y-auto pr-2 custom-scrollbar flex-1">
            {localError && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 flex items-center gap-3 text-rose-400">
                <AlertCircle size={18} className="shrink-0" />
                <p className="rowina-mono text-[11px]">{localError}</p>
              </div>
            )}

            {/* Target Store & Template Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] rowina-mono text-zinc-500 ml-2 uppercase tracking-widest">
                  Target Store
                </label>
                {availableStores.length > 0 ? (
                  <select
                    value={targetStoreId}
                    onChange={(e) => setTargetStoreId(e.target.value)}
                    className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-4 py-3 text-xs rowina-mono text-white focus:border-rowina-blue outline-none"
                  >
                    {availableStores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name.toUpperCase()}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl px-4 py-3 text-[10px] rowina-mono text-rose-400">
                    CREATE A STORE FIRST BEFORE IMPORTING
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[10px] rowina-mono text-zinc-500 ml-2 uppercase tracking-widest">
                  CSV Template &amp; Input
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSample}
                    className="flex-1 bg-rowina-black border border-zinc-800 hover:border-zinc-700 text-zinc-300 rounded-2xl px-4 py-3 text-[10px] rowina-mono flex items-center justify-center gap-2 transition-all"
                  >
                    <Download size={14} className="text-rowina-blue" /> SAMPLE CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPasteBox((v) => !v)}
                    className={cn(
                      'flex-1 border rounded-2xl px-4 py-3 text-[10px] rowina-mono flex items-center justify-center gap-2 transition-all',
                      showPasteBox
                        ? 'bg-rowina-blue/15 border-rowina-blue text-rowina-blue'
                        : 'bg-rowina-black border-zinc-800 hover:border-zinc-700 text-zinc-300'
                    )}
                  >
                    <ClipboardPaste size={14} /> PASTE CSV
                  </button>
                </div>
              </div>
            </div>

            {/* File Dropzone or Paste Input */}
            {!showPasteBox ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  'border-2 border-dashed rounded-3xl p-6 text-center cursor-pointer transition-all',
                  isDragging
                    ? 'border-rowina-blue bg-rowina-blue/10'
                    : rawText
                      ? 'border-emerald-500/40 bg-emerald-500/5'
                      : 'border-zinc-800 bg-rowina-black/60 hover:border-zinc-700'
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv,text/plain,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileRead(file);
                  }}
                />
                <div className="flex flex-col items-center gap-2">
                  {rawText ? (
                    <>
                      <FileSpreadsheet size={28} className="text-emerald-500" />
                      <p className="text-sm font-bold text-white">
                        {fileName || 'CSV Data Loaded'}
                      </p>
                      <p className="rowina-mono text-[10px] text-zinc-400">
                        {parsedCsv?.rows.length || 0} DATA ROWS DETECTED • CLICK TO REPLACE FILE
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          resetCsv();
                        }}
                        className="mt-1 text-[10px] rowina-mono text-zinc-500 hover:text-rose-400 underline"
                      >
                        CLEAR FILE
                      </button>
                    </>
                  ) : (
                    <>
                      <Upload size={28} className="text-rowina-blue" />
                      <p className="text-sm font-bold text-white">
                        Drop your CSV file here or click to browse
                      </p>
                      <p className="rowina-mono text-[10px] text-zinc-500">
                        AUTO-DETECTS COLUMNS, SEPARATES UNITS &amp; ITEMS, AND ARRANGES DISORGANIZED CSVs
                      </p>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between items-center px-2">
                  <label className="text-[10px] rowina-mono text-zinc-500 uppercase tracking-widest">
                    Paste CSV or Spreadsheet Rows
                  </label>
                  {rawText && (
                    <button
                      type="button"
                      onClick={resetCsv}
                      className="text-[10px] rowina-mono text-zinc-500 hover:text-rose-400"
                    >
                      CLEAR
                    </button>
                  )}
                </div>
                <textarea
                  rows={5}
                  value={rawText}
                  onChange={(e) => {
                    setFileName('');
                    setHasHeaderOverride(undefined);
                    setRawText(e.target.value);
                  }}
                  placeholder={
                    'Paste clean or disorganized stock rows (units/columns auto-separated & arranged):\nSugar (kgs), 25 kgs, 120, 150\n25 pcs Wireless Mouse | 8.50 | 15.00 | Electronics'
                  }
                  className="w-full bg-rowina-black border border-zinc-800 rounded-2xl p-4 text-xs rowina-mono text-white focus:border-rowina-blue outline-none"
                />
              </div>
            )}

            {/* Column Mapping & Import Options */}
            {parsedCsv && parsedCsv.headers.length > 0 && (
              <>
                <div className="bg-rowina-black/70 border border-zinc-800 rounded-3xl p-5 space-y-4">
                  <div className="flex flex-wrap justify-between items-center gap-3">
                    <h4 className="rowina-mono text-[11px] font-bold text-white uppercase tracking-widest">
                      Column Mapping &amp; Auto-Arrange
                    </h4>
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 text-[10px] rowina-mono text-rowina-blue cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={smartAutoArrange}
                          onChange={(e) => setSmartAutoArrange(e.target.checked)}
                          className="accent-rowina-blue rounded"
                        />
                        AUTO-SEPARATE UNITS &amp; FIX ROWS
                      </label>
                      <label className="flex items-center gap-2 text-[10px] rowina-mono text-zinc-400 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={parsedCsv.hasHeader}
                          onChange={(e) => setHasHeaderOverride(e.target.checked)}
                          className="accent-rowina-blue rounded"
                        />
                        FIRST ROW IS HEADER
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] rowina-mono text-rowina-blue uppercase">
                        Item Name *
                      </label>
                      <select
                        value={mapping.name ?? ''}
                        onChange={(e) => updateMapping('name', e.target.value)}
                        className="w-full bg-rowina-gray border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rowina-blue outline-none"
                      >
                        <option value="">-- Select Column --</option>
                        {parsedCsv.headers.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] rowina-mono text-rowina-blue uppercase">
                        Quantity *
                      </label>
                      <select
                        value={mapping.quantity ?? ''}
                        onChange={(e) => updateMapping('quantity', e.target.value)}
                        className="w-full bg-rowina-gray border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rowina-blue outline-none"
                      >
                        <option value="">-- Select Column --</option>
                        {parsedCsv.headers.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] rowina-mono text-rowina-blue uppercase">
                        Buying Price *
                      </label>
                      <select
                        value={mapping.buyingPrice ?? ''}
                        onChange={(e) => updateMapping('buyingPrice', e.target.value)}
                        className="w-full bg-rowina-gray border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rowina-blue outline-none"
                      >
                        <option value="">-- Select Column --</option>
                        {parsedCsv.headers.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] rowina-mono text-zinc-400 uppercase">
                        Selling Price (Optional)
                      </label>
                      <select
                        value={mapping.sellingPrice ?? ''}
                        onChange={(e) => updateMapping('sellingPrice', e.target.value)}
                        className="w-full bg-rowina-gray border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rowina-blue outline-none"
                      >
                        <option value="">Auto (Buying + Markup)</option>
                        {parsedCsv.headers.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] rowina-mono text-zinc-400 uppercase">
                        Category (Optional)
                      </label>
                      <select
                        value={mapping.category ?? ''}
                        onChange={(e) => updateMapping('category', e.target.value)}
                        className="w-full bg-rowina-gray border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rowina-blue outline-none"
                      >
                        <option value="">Default (General)</option>
                        {parsedCsv.headers.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] rowina-mono text-zinc-400 uppercase">
                        Unit (Optional)
                      </label>
                      <select
                        value={mapping.unit ?? ''}
                        onChange={(e) => updateMapping('unit', e.target.value)}
                        className="w-full bg-rowina-gray border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rowina-blue outline-none"
                      >
                        <option value="">{smartAutoArrange ? 'Auto-Extract / pcs' : 'Default (pcs)'}</option>
                        {parsedCsv.headers.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Duplicate Strategy, Sort Arrangement & Default Markup */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-zinc-800/80">
                    <div className="space-y-1.5">
                      <label className="text-[9px] rowina-mono text-zinc-400 uppercase">
                        Existing Item Behavior
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setDuplicateMode('restock')}
                          className={cn(
                            'px-2.5 py-2 rounded-xl text-[10px] rowina-mono border transition-all text-center',
                            duplicateMode === 'restock'
                              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400 font-bold'
                              : 'bg-rowina-gray border-zinc-800 text-zinc-400 hover:text-white'
                          )}
                        >
                          RESTOCK
                        </button>
                        <button
                          type="button"
                          onClick={() => setDuplicateMode('skip')}
                          className={cn(
                            'px-2.5 py-2 rounded-xl text-[10px] rowina-mono border transition-all text-center',
                            duplicateMode === 'skip'
                              ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 font-bold'
                              : 'bg-rowina-gray border-zinc-800 text-zinc-400 hover:text-white'
                          )}
                        >
                          SKIP DUPS
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9px] rowina-mono text-zinc-400 uppercase">
                        Arrange Rows By
                      </label>
                      <select
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value as CsvSortMode)}
                        className="w-full bg-rowina-gray border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rowina-blue outline-none"
                      >
                        <option value="category_name">Category &amp; Item Name</option>
                        <option value="name_asc">Item Name (A–Z)</option>
                        <option value="original">Original Row Order</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9px] rowina-mono text-zinc-400 uppercase">
                        Default Markup % (Auto Price)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          max="1000"
                          step="1"
                          value={defaultMarkupPercent}
                          onChange={(e) => setDefaultMarkupPercent(e.target.value)}
                          className="w-full bg-rowina-gray border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-rowina-blue outline-none"
                        />
                        <span className="rowina-mono text-xs text-zinc-500">%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Preview Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-rowina-black/70 border border-zinc-800 rounded-2xl p-3">
                    <p className="rowina-mono text-[9px] text-zinc-500 uppercase">New Items</p>
                    <p className="text-lg font-bold text-rowina-blue">{summary.createCount}</p>
                  </div>
                  <div className="bg-rowina-black/70 border border-zinc-800 rounded-2xl p-3">
                    <p className="rowina-mono text-[9px] text-zinc-500 uppercase">Restocks</p>
                    <p className="text-lg font-bold text-emerald-500">{summary.restockCount}</p>
                  </div>
                  <div className="bg-rowina-black/70 border border-zinc-800 rounded-2xl p-3">
                    <p className="rowina-mono text-[9px] text-zinc-500 uppercase">Skipped / Errors</p>
                    <p className="text-lg font-bold text-zinc-300">
                      {summary.skipCount} /{' '}
                      <span className={summary.invalidCount > 0 ? 'text-rose-500' : 'text-zinc-500'}>
                        {summary.invalidCount}
                      </span>
                    </p>
                  </div>
                  <div className="bg-rowina-black/70 border border-zinc-800 rounded-2xl p-3">
                    <p className="rowina-mono text-[9px] text-zinc-500 uppercase">Buying Value</p>
                    <p className="text-lg font-bold text-white truncate">
                      {f(summary.totalBuyingValue)}
                    </p>
                  </div>
                </div>

                {/* Preview Table */}
                <div className="bg-rowina-black/70 border border-zinc-800 rounded-3xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap justify-between items-center gap-2">
                    <span className="rowina-mono text-[10px] text-zinc-400 uppercase tracking-widest">
                      Import Preview ({previewRows.length} rows)
                    </span>
                    <div className="flex items-center gap-3">
                      {summary.autoOrganizedCount > 0 && (
                        <span className="inline-flex items-center gap-1 rowina-mono text-[9px] text-rowina-blue">
                          <Sparkles size={11} />
                          {summary.autoOrganizedCount} AUTO-SEPARATED / ARRANGED
                        </span>
                      )}
                      {summary.invalidCount > 0 && (
                        <span className="rowina-mono text-[9px] text-rose-400">
                          INVALID ROWS WILL BE EXCLUDED
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-zinc-950/90 sticky top-0 z-10">
                        <tr className="rowina-mono text-[9px] text-zinc-500 uppercase border-b border-zinc-800">
                          <th className="py-2.5 px-3">Row</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Item Name</th>
                          <th className="py-2.5 px-3">Unit</th>
                          <th className="py-2.5 px-3 text-right">Qty</th>
                          <th className="py-2.5 px-3 text-right">Buying</th>
                          <th className="py-2.5 px-3 text-right">Selling</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-900 text-xs">
                        {previewRows.slice(0, 200).map((row) => (
                          <tr
                            key={row.rowNumber}
                            className={cn(
                              'hover:bg-zinc-900/40',
                              row.action === 'invalid' && 'bg-rose-500/5',
                              row.action === 'skip' && 'opacity-50'
                            )}
                          >
                            <td className="py-2.5 px-3 rowina-mono text-[10px] text-zinc-500">
                              #{row.rowNumber}
                            </td>
                            <td className="py-2.5 px-3">
                              {row.action === 'create' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rowina-blue/15 text-rowina-blue rowina-mono text-[9px] font-bold">
                                  NEW
                                </span>
                              )}
                              {row.action === 'restock' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 rowina-mono text-[9px] font-bold">
                                  <RefreshCw size={9} /> RESTOCK
                                </span>
                              )}
                              {row.action === 'skip' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 rowina-mono text-[9px]">
                                  SKIPPED
                                </span>
                              )}
                              {row.action === 'invalid' && (
                                <span
                                  title={row.error}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 rowina-mono text-[9px] font-bold"
                                >
                                  ERROR
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <p className="font-medium text-white truncate max-w-[180px]">
                                {row.name || '—'}
                              </p>
                              {row.error ? (
                                <p className="rowina-mono text-[9px] text-rose-400">{row.error}</p>
                              ) : (
                                <p className="rowina-mono text-[9px] text-zinc-500">
                                  {row.category}
                                  {(row.unitSeparated || row.autoArranged) && (
                                    <span className="text-rowina-blue ml-1.5">• AUTO</span>
                                  )}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-zinc-800/80 text-zinc-200 rowina-mono text-[10px]">
                                {row.unit}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right rowina-mono text-white">
                              {row.matchedProduct && row.action === 'restock' ? (
                                <span className="inline-flex items-center gap-1 justify-end">
                                  <span className="text-zinc-500">{row.matchedProduct.stockQuantity}</span>
                                  <ArrowRight size={10} className="text-emerald-500" />
                                  <span className="text-emerald-400 font-bold">
                                    {row.matchedProduct.stockQuantity + row.quantity}
                                  </span>
                                </span>
                              ) : (
                                <span>{row.quantity}</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right rowina-mono text-zinc-200">
                              {f(row.buyingPrice)}
                            </td>
                            <td className="py-2.5 px-3 text-right rowina-mono">
                              {row.matchedProduct && row.action === 'restock' && row.sellingPriceAuto ? (
                                <span className="text-zinc-400" title="Preserves existing selling price">
                                  {f(row.matchedProduct.sellingPrice)}
                                </span>
                              ) : (
                                <span className={row.sellingPriceAuto ? 'text-zinc-400' : 'text-rowina-blue'}>
                                  {f(row.sellingPrice)}
                                  {row.sellingPriceAuto ? ' *' : ''}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {previewRows.length > 200 && (
                      <p className="p-3 text-center rowina-mono text-[10px] text-zinc-500 border-t border-zinc-800">
                        SHOWING FIRST 200 OF {previewRows.length} ROWS (ALL VALID ROWS WILL BE IMPORTED)
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer Action */}
          <div className="pt-6 mt-4 border-t border-zinc-800 flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="sm:w-1/3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 py-4 rounded-2xl font-bold rowina-mono text-xs tracking-widest transition-all"
            >
              CANCEL
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={isSubmitting || summary.actionableCount === 0 || !targetStoreId}
              className={cn(
                'sm:w-2/3 py-4 rounded-2xl font-bold rowina-mono text-xs tracking-widest transition-all flex items-center justify-center gap-2',
                isSubmitting || summary.actionableCount === 0 || !targetStoreId
                  ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  : 'rowina-pill-active'
              )}
            >
              <CheckCircle2 size={16} />
              {isSubmitting
                ? 'IMPORTING STOCK...'
                : `IMPORT ${summary.actionableCount} ${summary.actionableCount === 1 ? 'ITEM' : 'ITEMS'}`}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default CsvStockImportModal;
