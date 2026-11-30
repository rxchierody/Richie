import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import jsPDF from 'jspdf';
import { motion, AnimatePresence } from 'motion/react';
import { X, QrCode, Printer, Download, Search, Plus, Minus, CheckSquare, Square } from 'lucide-react';
import { Product } from '../types';
import { cn } from '../lib/utils';

interface QrLabelSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  f: (amount: number) => string;
  storeName?: string;
}

type LabelColumns = 2 | 3;

const STORAGE_KEY_COPIES = 'rowina_qr_label_copies';

const loadSavedCopies = (): Record<string, number> => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_COPIES);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const QrLabelSheetModal: React.FC<QrLabelSheetModalProps> = ({
  isOpen,
  onClose,
  products,
  f,
  storeName
}) => {
  const [search, setSearch] = useState('');
  const [copiesMap, setCopiesMap] = useState<Record<string, number>>(loadSavedCopies);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [showPrice, setShowPrice] = useState(true);
  const [showMeta, setShowMeta] = useState(true);
  const [columns, setColumns] = useState<LabelColumns>(3);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isPrintingSheet, setIsPrintingSheet] = useState(false);

  // Persist label copy selections across refreshes
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_COPIES, JSON.stringify(copiesMap));
    } catch {
      // Ignore storage quota errors
    }
  }, [copiesMap]);

  // Pre-seed first few products if nothing has been selected yet when modal opens
  useEffect(() => {
    if (!isOpen || products.length === 0) return;
    const hasAnySelected = products.some(p => (copiesMap[p.id] || 0) > 0);
    if (!hasAnySelected) {
      const initial: Record<string, number> = {};
      products.slice(0, 6).forEach(p => {
        initial[p.id] = 1;
      });
      setCopiesMap(initial);
    }
  }, [isOpen, products]);

  // Generate QR data URLs for products
  useEffect(() => {
    if (!isOpen || products.length === 0) return;
    let cancelled = false;

    const generateAll = async () => {
      const missing = products.filter(p => !qrMap[p.id]);
      if (missing.length === 0) return;
      const entries = await Promise.all(
        missing.map(async (p) => {
          const payload = `rowina:product:${p.id}`;
          try {
            const url = await QRCode.toDataURL(payload, {
              width: 240,
              margin: 1,
              color: { dark: '#050505', light: '#ffffff' }
            });
            return [p.id, url] as const;
          } catch {
            return [p.id, ''] as const;
          }
        })
      );
      if (!cancelled) {
        setQrMap(prev => {
          const next = { ...prev };
          for (const [id, url] of entries) {
            if (url) next[id] = url;
          }
          return next;
        });
      }
    };

    generateAll();
    return () => {
      cancelled = true;
    };
  }, [isOpen, products, qrMap]);

  useEffect(() => {
    if (!isPrintingSheet) return;
    const handleAfterPrint = () => setIsPrintingSheet(false);
    window.addEventListener('afterprint', handleAfterPrint);
    const timer = window.setTimeout(() => {
      window.print();
    }, 80);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      window.clearTimeout(timer);
    };
  }, [isPrintingSheet]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      p => p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const expandedLabels = useMemo(() => {
    const list: Array<{ product: Product; copyIndex: number }> = [];
    for (const product of products) {
      const count = Math.max(0, Math.min(50, copiesMap[product.id] || 0));
      for (let i = 0; i < count; i++) {
        list.push({ product, copyIndex: i });
      }
    }
    return list;
  }, [products, copiesMap]);

  const selectedProductCount = useMemo(
    () => products.filter(p => (copiesMap[p.id] || 0) > 0).length,
    [products, copiesMap]
  );

  const toggleProduct = (productId: string) => {
    setCopiesMap(prev => ({
      ...prev,
      [productId]: (prev[productId] || 0) > 0 ? 0 : 1
    }));
  };

  const updateCopies = (productId: string, delta: number) => {
    setCopiesMap(prev => {
      const current = prev[productId] || 0;
      const next = Math.max(0, Math.min(50, current + delta));
      return { ...prev, [productId]: next };
    });
  };

  const selectAllVisible = () => {
    setCopiesMap(prev => {
      const next = { ...prev };
      filteredProducts.forEach(p => {
        if (!next[p.id] || next[p.id] <= 0) next[p.id] = 1;
      });
      return next;
    });
  };

  const selectLowStock = () => {
    const next: Record<string, number> = {};
    products.forEach(p => {
      const threshold = p.lowStockThreshold ?? 5;
      if (p.stockQuantity <= threshold) {
        next[p.id] = 1;
      }
    });
    setCopiesMap(next);
  };

  const clearSelection = () => {
    setCopiesMap({});
  };

  const handleDownloadPdf = async () => {
    if (expandedLabels.length === 0 || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const marginX = 12;
      const marginTop = 18;
      const marginBottom = 12;
      const gap = 5;
      const cols = columns;
      const cardWidth = (pageWidth - marginX * 2 - gap * (cols - 1)) / cols;
      const cardHeight = cols === 3 ? 58 : 72;
      const rowsPerPage = Math.max(1, Math.floor((pageHeight - marginTop - marginBottom + gap) / (cardHeight + gap)));
      const perPage = cols * rowsPerPage;

      const drawHeader = (pageNum: number) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(15, 23, 42);
        pdf.text(`ROWINA PRODUCT QR LABELS${storeName ? ` — ${storeName.toUpperCase()}` : ''}`, marginX, 11);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(100, 116, 139);
        pdf.text(`Page ${pageNum} • ${expandedLabels.length} labels`, pageWidth - marginX, 11, { align: 'right' });
      };

      drawHeader(1);

      for (let idx = 0; idx < expandedLabels.length; idx++) {
        if (idx > 0 && idx % perPage === 0) {
          pdf.addPage();
          drawHeader(Math.floor(idx / perPage) + 1);
        }

        const slotIndex = idx % perPage;
        const col = slotIndex % cols;
        const row = Math.floor(slotIndex / cols);
        const x = marginX + col * (cardWidth + gap);
        const y = marginTop + row * (cardHeight + gap);

        const { product } = expandedLabels[idx];
        const payload = `rowina:product:${product.id}`;
        const qrUrl =
          qrMap[product.id] ||
          (await QRCode.toDataURL(payload, {
            width: 240,
            margin: 1,
            color: { dark: '#050505', light: '#ffffff' }
          }));

        // Dashed cut border
        pdf.setDrawColor(180, 190, 200);
        pdf.setLineDashPattern([2, 2], 0);
        pdf.roundedRect(x, y, cardWidth, cardHeight, 2.5, 2.5, 'S');
        pdf.setLineDashPattern([], 0);

        const qrSize = cols === 3 ? 30 : 38;
        const qrX = x + (cardWidth - qrSize) / 2;
        const qrY = y + 4;
        pdf.addImage(qrUrl, 'PNG', qrX, qrY, qrSize, qrSize);

        let textY = qrY + qrSize + 4.5;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(cols === 3 ? 8.5 : 10);
        pdf.setTextColor(10, 10, 10);
        const maxTitleChars = cols === 3 ? 22 : 30;
        const displayName =
          product.name.length > maxTitleChars
            ? `${product.name.slice(0, maxTitleChars - 1)}…`
            : product.name;
        pdf.text(displayName, x + cardWidth / 2, textY, { align: 'center' });

        if (showPrice) {
          textY += 4.2;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(cols === 3 ? 8 : 9.5);
          pdf.setTextColor(10, 132, 255);
          pdf.text(f(product.sellingPrice), x + cardWidth / 2, textY, { align: 'center' });
        }

        if (showMeta) {
          textY += 3.8;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6.5);
          pdf.setTextColor(100, 116, 139);
          pdf.text(`${product.category || 'General'} • ${product.unit || 'pcs'}`, x + cardWidth / 2, textY, {
            align: 'center'
          });
        }

        pdf.setFont('courier', 'normal');
        pdf.setFontSize(5.5);
        pdf.setTextColor(140, 150, 165);
        pdf.text(payload.slice(0, 32), x + cardWidth / 2, y + cardHeight - 2.5, { align: 'center' });
      }

      const dateTag = new Date().toISOString().slice(0, 10);
      pdf.save(`rowina-qr-labels-${dateTag}.pdf`);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/90 backdrop-blur-md"
          />
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', damping: 26, stiffness: 360 }}
            className="relative bg-rowina-gray border border-zinc-800 w-full max-w-4xl rounded-[2.25rem] p-6 sm:p-8 shadow-2xl max-h-[90vh] flex flex-col gap-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-rowina-blue">
                  <QrCode size={18} />
                  <span className="rowina-mono text-[10px] font-bold uppercase tracking-widest">
                    Store Barcode &amp; Label Studio
                  </span>
                </div>
                <h3 className="text-2xl font-bold rowina-title mt-1">Printable QR Labels</h3>
                <p className="rowina-mono text-[10px] text-zinc-500 uppercase mt-1">
                  Print or export scannable product tags for instant Store QR sales &amp; restocks
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-zinc-500 hover:text-white p-2 rounded-full hover:bg-zinc-800 transition-colors cursor-pointer"
                aria-label="Close QR label generator"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-0 flex-1 overflow-hidden">
              {/* Left: Product Picker & Settings */}
              <div className="lg:col-span-5 flex flex-col gap-3 min-h-0">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" size={14} />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="SEARCH PRODUCTS..."
                    className="w-full bg-rowina-black border border-zinc-800 rounded-xl pl-9 pr-3 py-2.5 text-xs rowina-mono focus:border-rowina-blue outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="px-2.5 py-1.5 rounded-lg bg-rowina-black border border-zinc-800 hover:border-rowina-blue text-[9px] rowina-mono font-bold text-zinc-300 cursor-pointer"
                  >
                    SELECT ALL
                  </button>
                  <button
                    type="button"
                    onClick={selectLowStock}
                    className="px-2.5 py-1.5 rounded-lg bg-rowina-black border border-zinc-800 hover:border-amber-500 text-[9px] rowina-mono font-bold text-amber-400 cursor-pointer"
                  >
                    LOW STOCK
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="px-2.5 py-1.5 rounded-lg bg-rowina-black border border-zinc-800 hover:border-rose-500 text-[9px] rowina-mono font-bold text-zinc-500 hover:text-rose-400 cursor-pointer"
                  >
                    CLEAR
                  </button>
                </div>

                {/* Product list with copy stepper */}
                <div className="flex-1 min-h-[200px] max-h-[340px] lg:max-h-none overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                  {filteredProducts.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-zinc-800 rounded-2xl">
                      <p className="rowina-mono text-[10px] text-zinc-500 uppercase">No products match</p>
                    </div>
                  ) : (
                    filteredProducts.map((product) => {
                      const copies = copiesMap[product.id] || 0;
                      const isSelected = copies > 0;
                      return (
                        <div
                          key={product.id}
                          className={cn(
                            'flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all',
                            isSelected
                              ? 'bg-rowina-blue/10 border-rowina-blue/50'
                              : 'bg-rowina-black/60 border-zinc-800 hover:border-zinc-700'
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => toggleProduct(product.id)}
                            className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer"
                          >
                            {isSelected ? (
                              <CheckSquare size={16} className="text-rowina-blue shrink-0" />
                            ) : (
                              <Square size={16} className="text-zinc-600 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{product.name}</p>
                              <p className="rowina-mono text-[9px] text-zinc-500">
                                {f(product.sellingPrice)} • {product.stockQuantity} {product.unit}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCopies(product.id, -1)}
                              disabled={copies <= 0}
                              className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                              aria-label={`Decrease copies for ${product.name}`}
                            >
                              <Minus size={12} />
                            </button>
                            <span className="w-7 text-center rowina-mono text-[11px] font-bold tabular-nums text-white">
                              {copies}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCopies(product.id, 1)}
                              className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-rowina-blue cursor-pointer"
                              aria-label={`Increase copies for ${product.name}`}
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Label Options */}
                <div className="bg-rowina-black/60 border border-zinc-800 rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rowina-mono text-[9px] text-zinc-400 uppercase">Grid Size</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setColumns(3)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-[9px] rowina-mono font-bold cursor-pointer transition-all',
                          columns === 3 ? 'bg-rowina-blue text-black' : 'bg-zinc-900 text-zinc-400'
                        )}
                      >
                        3 / ROW
                      </button>
                      <button
                        type="button"
                        onClick={() => setColumns(2)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-[9px] rowina-mono font-bold cursor-pointer transition-all',
                          columns === 2 ? 'bg-rowina-blue text-black' : 'bg-zinc-900 text-zinc-400'
                        )}
                      >
                        2 / ROW
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPrice(v => !v)}
                      className={cn(
                        'flex-1 py-1.5 px-2.5 rounded-lg border text-[9px] rowina-mono font-bold cursor-pointer transition-all',
                        showPrice
                          ? 'bg-rowina-blue/15 border-rowina-blue/50 text-rowina-blue'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                      )}
                    >
                      {showPrice ? '✓ PRICE SHOWN' : 'PRICE HIDDEN'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMeta(v => !v)}
                      className={cn(
                        'flex-1 py-1.5 px-2.5 rounded-lg border text-[9px] rowina-mono font-bold cursor-pointer transition-all',
                        showMeta
                          ? 'bg-rowina-blue/15 border-rowina-blue/50 text-rowina-blue'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                      )}
                    >
                      {showMeta ? '✓ CATEGORY/UNIT' : 'COMPACT TAG'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Live Sheet Preview */}
              <div className="lg:col-span-7 flex flex-col gap-3 min-h-0">
                <div className="flex items-center justify-between">
                  <span className="rowina-mono text-[10px] text-zinc-400 uppercase tracking-widest">
                    Sheet Preview ({selectedProductCount} items • {expandedLabels.length} labels)
                  </span>
                </div>

                <div className="flex-1 min-h-[240px] max-h-[420px] overflow-y-auto rounded-2xl bg-white p-4 border border-zinc-700 custom-scrollbar">
                  {expandedLabels.length === 0 ? (
                    <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-6">
                      <QrCode size={32} className="text-zinc-400 mb-2" />
                      <p className="font-mono text-xs font-bold text-zinc-700 uppercase">
                        Select at least one product
                      </p>
                      <p className="font-mono text-[10px] text-zinc-500 mt-1">
                        Choose products on the left to build a printable QR label sheet.
                      </p>
                    </div>
                  ) : (
                    <div
                      className={cn(
                        'grid gap-3',
                        columns === 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
                      )}
                    >
                      {expandedLabels.map(({ product, copyIndex }) => {
                        const qrUrl = qrMap[product.id];
                        const payload = `rowina:product:${product.id}`;
                        return (
                          <div
                            key={`${product.id}-${copyIndex}`}
                            className="border border-dashed border-zinc-300 rounded-xl p-3 flex flex-col items-center text-center bg-white"
                          >
                            {qrUrl ? (
                              <img
                                src={qrUrl}
                                alt={`QR for ${product.name}`}
                                className={cn(columns === 3 ? 'w-20 h-20' : 'w-24 h-24', 'mb-1.5')}
                              />
                            ) : (
                              <div className={cn(columns === 3 ? 'w-20 h-20' : 'w-24 h-24', 'bg-zinc-100 rounded mb-1.5')} />
                            )}
                            <p className="text-xs font-bold text-zinc-900 leading-tight line-clamp-2">
                              {product.name}
                            </p>
                            {showPrice && (
                              <p className="font-mono text-[11px] font-bold text-blue-600 mt-0.5 tabular-nums">
                                {f(product.sellingPrice)}
                              </p>
                            )}
                            {showMeta && (
                              <p className="font-mono text-[9px] text-zinc-500 mt-0.5 uppercase">
                                {product.category || 'General'} • {product.unit || 'pcs'}
                              </p>
                            )}
                            <p className="font-mono text-[8px] text-zinc-400 mt-1 truncate max-w-full">
                              {payload}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={expandedLabels.length === 0 || isGeneratingPdf}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl border border-rowina-blue/40 bg-rowina-blue/10 text-rowina-blue hover:bg-rowina-blue hover:text-black transition-all rowina-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-40"
              >
                <Download size={15} />
                {isGeneratingPdf ? 'BUILDING PDF...' : 'DOWNLOAD PRINTABLE PDF'}
              </button>
              <button
                type="button"
                onClick={() => expandedLabels.length > 0 && setIsPrintingSheet(true)}
                disabled={expandedLabels.length === 0}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl rowina-pill-active rowina-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-40"
              >
                <Printer size={15} />
                PRINT LABELS NOW
              </button>
            </div>
          </motion.div>

          {/* Portal print sheet rendered only during print */}
          {isPrintingSheet && expandedLabels.length > 0 && typeof document !== 'undefined' &&
            createPortal(
              <div className="hidden rowina-print-sheet p-4">
                <div className="flex items-center justify-between border-b border-zinc-300 pb-2 mb-4">
                  <p className="font-mono text-xs font-bold uppercase text-black">
                    ROWINA QR PRODUCT LABELS{storeName ? ` — ${storeName}` : ''}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-600">{expandedLabels.length} LABELS</p>
                </div>
                <div className={cn('grid gap-3', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
                  {expandedLabels.map(({ product, copyIndex }) => (
                    <div
                      key={`print-${product.id}-${copyIndex}`}
                      className="border border-dashed border-zinc-400 rounded-lg p-3 flex flex-col items-center text-center break-inside-avoid"
                    >
                      {qrMap[product.id] && (
                        <img
                          src={qrMap[product.id]}
                          alt={product.name}
                          className={cn(columns === 3 ? 'w-24 h-24' : 'w-32 h-32', 'mb-1.5')}
                        />
                      )}
                      <p className="text-xs font-bold text-black leading-tight">{product.name}</p>
                      {showPrice && (
                        <p className="font-mono text-[11px] font-bold text-black mt-0.5 tabular-nums">
                          {f(product.sellingPrice)}
                        </p>
                      )}
                      {showMeta && (
                        <p className="font-mono text-[9px] text-zinc-600 mt-0.5">
                          {product.category || 'General'} • {product.unit || 'pcs'}
                        </p>
                      )}
                      <p className="font-mono text-[8px] text-zinc-500 mt-1 break-all">
                        rowina:product:{product.id}
                      </p>
                    </div>
                  ))}
                </div>
              </div>,
              document.body
            )}
        </div>
      )}
    </AnimatePresence>
  );
};

export default QrLabelSheetModal;
