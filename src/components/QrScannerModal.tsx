import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  QrCode,
  Camera,
  ShoppingCart,
  Package,
  Upload,
  AlertCircle,
  RefreshCw,
  Keyboard
} from 'lucide-react';
import { Product } from '../types';
import { cn } from '../lib/utils';

export type QrScanActionMode = 'sale' | 'restock';

interface QrScannerModalProps {
  isOpen: boolean;
  initialMode: QrScanActionMode;
  products: Product[];
  onClose: () => void;
  onProductMatched: (product: Product, mode: QrScanActionMode) => void;
}

export function matchProductFromQrPayload(rawText: string, products: Product[]): Product | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  let candidateId = trimmed;
  let candidateName = '';

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed.productId === 'string') candidateId = parsed.productId.trim();
      else if (typeof parsed.id === 'string') candidateId = parsed.id.trim();
      if (typeof parsed.name === 'string') candidateName = parsed.name.trim();
    } catch {
      // Treat as plain text if not valid JSON
    }
  } else if (trimmed.toLowerCase().startsWith('rowina:product:')) {
    candidateId = trimmed.slice('rowina:product:'.length).trim();
  }

  const byId = products.find((p) => p.id === candidateId || p.id === trimmed);
  if (byId) return byId;

  const normalizedTarget = (candidateName || candidateId).toLowerCase();
  const byExactName = products.find((p) => p.name.trim().toLowerCase() === normalizedTarget);
  if (byExactName) return byExactName;

  if (normalizedTarget.length >= 2) {
    const byPartialName = products.find((p) => p.name.trim().toLowerCase().includes(normalizedTarget));
    if (byPartialName) return byPartialName;
  }

  return null;
}

const SCANNER_REGION_ID = 'rowina-qr-reader';

const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  initialMode,
  products,
  onClose,
  onProductMatched
}) => {
  const [mode, setMode] = useState<QrScanActionMode>(initialMode);
  const [cameraStatus, setCameraStatus] = useState<'starting' | 'active' | 'error'>('starting');
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isRunningRef = useRef(false);
  const handlingScanRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const modeRef = useRef<QrScanActionMode>(mode);
  const productsRef = useRef<Product[]>(products);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setScanError(null);
      setManualCode('');
      handlingScanRef.current = false;
    }
  }, [isOpen, initialMode]);

  const stopScanner = async () => {
    const instance = scannerRef.current;
    if (!instance) return;
    try {
      if (isRunningRef.current) {
        await instance.stop();
        isRunningRef.current = false;
      }
      instance.clear();
    } catch {
      isRunningRef.current = false;
    } finally {
      scannerRef.current = null;
    }
  };

  const handleDecodedPayload = async (decodedText: string) => {
    if (handlingScanRef.current) return;
    const matched = matchProductFromQrPayload(decodedText, productsRef.current);
    if (!matched) {
      setScanError(`No product matched label "${decodedText.slice(0, 60)}".`);
      return;
    }

    handlingScanRef.current = true;
    await stopScanner();
    onProductMatched(matched, modeRef.current);
  };

  useEffect(() => {
    if (!isOpen) {
      void stopScanner();
      return;
    }

    let cancelled = false;

    const startCameraScanner = async () => {
      setCameraStatus('starting');
      setScanError(null);

      // Wait a tick for the modal DOM container to mount
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (cancelled) return;

      const container = document.getElementById(SCANNER_REGION_ID);
      if (!container) return;

      await stopScanner();
      if (cancelled) return;

      try {
        const availableCameras = await Html5Qrcode.getCameras();
        if (cancelled) return;
        setCameras(availableCameras || []);

        const instance = new Html5Qrcode(SCANNER_REGION_ID);
        scannerRef.current = instance;

        const cameraSource: string | { facingMode: string } = selectedCameraId
          ? selectedCameraId
          : { facingMode: 'environment' };

        await instance.start(
          cameraSource,
          {
            fps: 10,
            qrbox: { width: 220, height: 220 },
            aspectRatio: 1.0
          },
          (decodedText) => {
            void handleDecodedPayload(decodedText);
          },
          () => {
            // Ignore per-frame decode misses while scanning
          }
        );

        if (cancelled) {
          await stopScanner();
          return;
        }

        isRunningRef.current = true;
        setCameraStatus('active');
      } catch (err) {
        if (cancelled) return;
        isRunningRef.current = false;
        setCameraStatus('error');
        const msg = err instanceof Error ? err.message : 'Unable to start camera.';
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
          setScanError('Camera access was denied. Enable camera permissions or upload/enter a QR code below.');
        } else {
          setScanError('No live camera detected. You can upload a QR label image or enter the label code below.');
        }
      }
    };

    void startCameraScanner();

    return () => {
      cancelled = true;
      void stopScanner();
    };
  }, [isOpen, selectedCameraId]);

  const handleFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanError(null);
    try {
      let decoded = '';
      if (scannerRef.current && !isRunningRef.current) {
        decoded = await scannerRef.current.scanFile(file, false);
      } else {
        await stopScanner();
        const fileScanner = new Html5Qrcode(SCANNER_REGION_ID);
        scannerRef.current = fileScanner;
        decoded = await fileScanner.scanFile(file, false);
      }
      await handleDecodedPayload(decoded);
    } catch {
      setScanError('Could not read a QR code from that image. Try a clearer image or enter the code manually.');
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    await handleDecodedPayload(manualCode);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            className="bg-rowina-gray border border-zinc-800 w-full max-w-lg rounded-[36px] p-6 sm:p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar"
          >
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rowina-blue/10 border border-rowina-blue/30 flex items-center justify-center text-rowina-blue">
                  <QrCode size={20} />
                </div>
                <div>
                  <h3 className="rowina-mono text-xs font-bold text-rowina-blue uppercase tracking-widest">
                    QR Label Scanner
                  </h3>
                  <p className="rowina-mono text-[9px] text-zinc-500 uppercase">
                    Scan product label to select stock
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await stopScanner();
                  onClose();
                }}
                aria-label="Close QR scanner"
                className="p-2 text-zinc-500 hover:text-white transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Action Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 bg-rowina-black p-1.5 rounded-2xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setMode('sale')}
                className={cn(
                  "py-2.5 px-3 rounded-xl rowina-mono text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer",
                  mode === 'sale'
                    ? "bg-rowina-blue text-black"
                    : "text-zinc-500 hover:text-white"
                )}
              >
                <ShoppingCart size={14} /> Add to Sale
              </button>
              <button
                type="button"
                onClick={() => setMode('restock')}
                className={cn(
                  "py-2.5 px-3 rounded-xl rowina-mono text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer",
                  mode === 'restock'
                    ? "bg-emerald-500 text-black"
                    : "text-zinc-500 hover:text-white"
                )}
              >
                <Package size={14} /> Add to Restock
              </button>
            </div>

            {/* Camera Viewport */}
            <div className="relative bg-rowina-black border border-zinc-800 rounded-3xl overflow-hidden min-h-[240px] flex flex-col items-center justify-center">
              <div id={SCANNER_REGION_ID} className="w-full" />

              {cameraStatus === 'starting' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-rowina-black/90 text-zinc-400">
                  <Camera size={28} className="text-rowina-blue animate-pulse" />
                  <p className="rowina-mono text-[10px] uppercase tracking-widest">Initializing Camera...</p>
                </div>
              )}

              {cameraStatus === 'error' && (
                <div className="p-6 text-center space-y-3">
                  <Camera size={28} className="text-zinc-600 mx-auto" />
                  <p className="rowina-mono text-[10px] text-zinc-400 uppercase tracking-wider">
                    Live Camera Unavailable
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedCameraId((prev) => (prev ? null : cameras[0]?.id || null))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-800 text-[9px] rowina-mono font-bold text-rowina-blue hover:border-rowina-blue transition-all cursor-pointer"
                  >
                    <RefreshCw size={12} /> RETRY CAMERA
                  </button>
                </div>
              )}
            </div>

            {cameras.length > 1 && cameraStatus === 'active' && (
              <div className="flex items-center justify-between gap-2">
                <span className="rowina-mono text-[9px] text-zinc-500 uppercase">Camera</span>
                <select
                  value={selectedCameraId || ''}
                  onChange={(e) => setSelectedCameraId(e.target.value || null)}
                  className="bg-rowina-black border border-zinc-800 rounded-xl px-3 py-1.5 text-[10px] rowina-mono text-zinc-300 outline-none focus:border-rowina-blue"
                >
                  <option value="">Default (Rear)</option>
                  {cameras.map((cam) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || cam.id}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scanError && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3.5 flex items-start gap-2.5 text-rose-400">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <p className="rowina-mono text-[10px] leading-relaxed">{scanError}</p>
              </div>
            )}

            {/* Image Upload & Manual Label Code Fallback */}
            <div className="space-y-3 pt-2 border-t border-zinc-800">
              <div className="flex items-center justify-between gap-3">
                <span className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest">
                  Or Scan From Image / Code
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileScan}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-rowina-blue/30 bg-rowina-blue/10 text-rowina-blue text-[9px] rowina-mono font-bold uppercase hover:bg-rowina-blue hover:text-black transition-all cursor-pointer"
                >
                  <Upload size={12} /> Upload QR Image
                </button>
              </div>

              <form onSubmit={handleManualSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <Keyboard size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="PASTE QR CODE OR PRODUCT NAME..."
                    className="w-full bg-rowina-black border border-zinc-800 rounded-2xl pl-9 pr-3 py-2.5 text-xs rowina-mono text-white placeholder:text-zinc-600 focus:border-rowina-blue outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase bg-zinc-800 text-white hover:bg-rowina-blue hover:text-black transition-all cursor-pointer"
                >
                  MATCH
                </button>
              </form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default QrScannerModal;
