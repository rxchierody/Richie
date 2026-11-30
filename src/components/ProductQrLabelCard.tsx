import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { QrCode, Download, Printer } from 'lucide-react';
import { Product } from '../types';

interface ProductQrLabelCardProps {
  product: Product;
  priceLabel: string;
}

const ProductQrLabelCard: React.FC<ProductQrLabelCardProps> = ({ product, priceLabel }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isPrintingSingle, setIsPrintingSingle] = useState(false);
  const labelPayload = `rowina:product:${product.id}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(labelPayload, {
      width: 240,
      margin: 2,
      color: {
        dark: '#050505',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [labelPayload]);

  useEffect(() => {
    if (!isPrintingSingle) return;
    const handleAfterPrint = () => setIsPrintingSingle(false);
    window.addEventListener('afterprint', handleAfterPrint);
    const timer = window.setTimeout(() => {
      window.print();
    }, 80);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      window.clearTimeout(timer);
    };
  }, [isPrintingSingle]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    const safeName = product.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'product';
    link.download = `${safeName}-qr-label.png`;
    link.click();
  };

  return (
    <div className="bg-rowina-gray border border-zinc-800 p-5 sm:p-6 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-5">
      <div className="space-y-2 text-center sm:text-left">
        <div className="flex items-center justify-center sm:justify-start gap-2 text-rowina-blue">
          <QrCode size={16} />
          <h3 className="rowina-mono text-xs font-bold uppercase tracking-widest">Product QR Label</h3>
        </div>
        <p className="text-sm font-bold text-white">{product.name}</p>
        <p className="rowina-mono text-[10px] text-zinc-500 uppercase">
          PRICE: {priceLabel} • SCAN IN STORE FOR INSTANT SALE OR RESTOCK
        </p>
        <p className="rowina-mono text-[9px] text-zinc-600 break-all">
          CODE: {labelPayload}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!qrDataUrl}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-rowina-blue/30 bg-rowina-blue/10 text-rowina-blue hover:bg-rowina-blue hover:text-black transition-all text-[10px] rowina-mono font-bold uppercase cursor-pointer disabled:opacity-40"
          >
            <Download size={13} /> Download PNG
          </button>
          <button
            type="button"
            onClick={() => qrDataUrl && setIsPrintingSingle(true)}
            disabled={!qrDataUrl}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-zinc-700 bg-zinc-900/70 text-white hover:border-rowina-blue hover:text-rowina-blue transition-all text-[10px] rowina-mono font-bold uppercase cursor-pointer disabled:opacity-40"
          >
            <Printer size={13} /> Print Label
          </button>
        </div>
      </div>

      {qrDataUrl && (
        <div className="bg-white p-3 rounded-2xl shrink-0 shadow-md">
          <img src={qrDataUrl} alt={`QR label for ${product.name}`} className="w-28 h-28" />
        </div>
      )}

      {isPrintingSingle && qrDataUrl && typeof document !== 'undefined' &&
        createPortal(
          <div className="hidden rowina-print-sheet p-6">
            <div className="inline-flex flex-col items-center border-2 border-dashed border-zinc-400 rounded-xl p-5 text-center max-w-[240px]">
              <img src={qrDataUrl} alt={product.name} className="w-36 h-36 mb-2" />
              <p className="text-sm font-bold text-black">{product.name}</p>
              <p className="text-xs font-mono font-bold text-black mt-0.5">{priceLabel}</p>
              <p className="text-[9px] font-mono text-zinc-600 mt-1">{product.category} • {product.unit}</p>
              <p className="text-[8px] font-mono text-zinc-500 mt-1 break-all">{labelPayload}</p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default ProductQrLabelCard;
