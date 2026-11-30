import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, Download } from 'lucide-react';
import { Product } from '../types';

interface ProductQrLabelCardProps {
  product: Product;
  priceLabel: string;
}

const ProductQrLabelCard: React.FC<ProductQrLabelCardProps> = ({ product, priceLabel }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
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
        <button
          type="button"
          onClick={handleDownload}
          disabled={!qrDataUrl}
          className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-rowina-blue/30 bg-rowina-blue/10 text-rowina-blue hover:bg-rowina-blue hover:text-black transition-all text-[10px] rowina-mono font-bold uppercase cursor-pointer disabled:opacity-40"
        >
          <Download size={13} /> Download QR Label
        </button>
      </div>

      {qrDataUrl && (
        <div className="bg-white p-3 rounded-2xl shrink-0 shadow-md">
          <img src={qrDataUrl} alt={`QR label for ${product.name}`} className="w-28 h-28" />
        </div>
      )}
    </div>
  );
};

export default ProductQrLabelCard;
