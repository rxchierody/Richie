import React from 'react';
import {
  ArrowLeft,
  Printer,
  Download,
  UserCheck,
  Receipt,
  Calendar,
  CreditCard,
  Building2,
  Package,
  Hash,
  MessageCircle
} from 'lucide-react';
import jsPDF from 'jspdf';
import { Product, Sale, Store } from '../types';
import { round } from '../lib/utils';

interface ReceiptDetailViewProps {
  sale: Sale;
  product?: Product;
  store?: Store;
  businessLogo?: string;
  issuedBy?: string;
  customerPhone?: string;
  backLabel: string;
  formattedDate: string;
  f: (amount: number) => string;
  onBack: () => void;
  onSendMessage?: () => void;
}

export function getReceiptCustomerId(sale: Sale): string {
  if (sale.customerId && sale.customerId.trim()) {
    return sale.customerId.trim();
  }
  const cleanId = (sale.id || '000000').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `CUST-${(cleanId.slice(0, 6) || 'WALKIN')}`;
}

export function getReceiptNumber(sale: Sale): string {
  if (sale.receiptNumber && sale.receiptNumber.trim()) {
    return sale.receiptNumber.trim();
  }
  const cleanId = (sale.id || '000000').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `REC-${(cleanId.slice(0, 8) || '00000001')}`;
}

export function getReceiptCustomerLabel(sale: Sale): string {
  const name = (sale.customerName || '').trim();
  if (name) return name;
  return getReceiptCustomerId(sale);
}

const ReceiptDetailView: React.FC<ReceiptDetailViewProps> = ({
  sale,
  product,
  store,
  businessLogo,
  issuedBy,
  customerPhone,
  backLabel,
  formattedDate,
  f,
  onBack,
  onSendMessage
}) => {
  const receiptNo = getReceiptNumber(sale);
  const customerId = getReceiptCustomerId(sale);
  const customerName = (sale.customerName || '').trim();
  const displayPhone = (customerPhone || sale.customerPhone || '').trim();
  const unitPrice = Number(sale.sellingPrice) || 0;
  const quantity = Number(sale.quantity) || 0;
  const subtotal = round(unitPrice * quantity);
  const discount = round(Number(sale.discount) || 0);
  const netTotal = round(Math.max(0, subtotal - discount));

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a5'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 14;

    if (businessLogo && /^data:image\/(png|jpeg|jpg);base64,/i.test(businessLogo)) {
      try {
        const formatType = businessLogo.startsWith('data:image/jpeg') || businessLogo.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
        doc.addImage(businessLogo, formatType, pageWidth / 2 - 9, y, 18, 18);
        y += 22;
      } catch {
        // Skip logo in PDF if image format is unsupported
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(10, 132, 255);
    doc.text('ROWINA SALES TRACKER', pageWidth / 2, y, { align: 'center' });
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    doc.text(store?.name ? `${store.name}${store.location ? ` • ${store.location}` : ''}` : 'Official Sales Receipt', pageWidth / 2, y, { align: 'center' });
    y += 8;

    doc.setDrawColor(210, 210, 210);
    doc.line(12, y, pageWidth - 12, y);
    y += 7;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(20, 20, 20);
    doc.text(`OFFICIAL RECEIPT  ${receiptNo}`, 12, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    doc.text(`Date Issued: ${formattedDate}`, 12, y);
    y += 5;
    doc.text(`Customer ID: ${customerId}`, 12, y);
    y += 5;
    if (customerName) {
      doc.text(`Customer Name: ${customerName}`, 12, y);
      y += 5;
    }
    doc.text(`Payment Method: ${sale.paymentMethod}`, 12, y);
    y += 5;
    if (issuedBy) {
      doc.text(`Issued By: ${issuedBy}`, 12, y);
      y += 5;
    }

    y += 3;
    doc.setDrawColor(210, 210, 210);
    doc.line(12, y, pageWidth - 12, y);
    y += 7;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(20, 20, 20);
    doc.text('ITEM', 12, y);
    doc.text('QTY', 86, y, { align: 'right' });
    doc.text('UNIT', 109, y, { align: 'right' });
    doc.text('TOTAL', pageWidth - 12, y, { align: 'right' });
    y += 4;
    doc.line(12, y, pageWidth - 12, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const itemName = product?.name || 'Sold Item';
    doc.text(itemName.slice(0, 32), 12, y);
    doc.text(`${quantity} ${product?.unit || 'pcs'}`, 86, y, { align: 'right' });
    doc.text(f(unitPrice), 109, y, { align: 'right' });
    doc.text(f(subtotal), pageWidth - 12, y, { align: 'right' });
    y += 6;

    if (product?.category) {
      doc.setFontSize(8);
      doc.setTextColor(110, 110, 110);
      doc.text(`Category: ${product.category}`, 12, y);
      y += 5;
    }

    y += 3;
    doc.setDrawColor(210, 210, 210);
    doc.line(12, y, pageWidth - 12, y);
    y += 7;

    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    doc.text('Subtotal:', 92, y, { align: 'right' });
    doc.text(f(subtotal), pageWidth - 12, y, { align: 'right' });
    y += 5;

    doc.text('Discount:', 92, y, { align: 'right' });
    doc.text(`-${f(discount)}`, pageWidth - 12, y, { align: 'right' });
    y += 6;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(10, 132, 255);
    doc.text('TOTAL PAID:', 92, y, { align: 'right' });
    doc.text(f(netTotal), pageWidth - 12, y, { align: 'right' });
    y += 12;

    doc.setDrawColor(225, 225, 225);
    doc.line(12, y, pageWidth - 12, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text('Thank you for your business!', pageWidth / 2, y, { align: 'center' });
    y += 4;
    doc.text(`Ref: ${sale.id}`, pageWidth / 2, y, { align: 'center' });

    doc.save(`${receiptNo}.pdf`);
  };

  return (
    <div className="space-y-8">
      {/* Top Action Bar (identical pattern to Store product detail view) */}
      <div className="flex flex-wrap justify-between items-center gap-3 print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors rowina-mono text-[10px] font-bold cursor-pointer"
        >
          <ArrowLeft size={16} /> {backLabel}
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {onSendMessage && (
            <button
              type="button"
              onClick={onSendMessage}
              className="flex items-center gap-2 bg-emerald-500 text-white hover:bg-emerald-600 transition-all rowina-mono text-[10px] font-bold px-4 py-2 rounded-full cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              <MessageCircle size={14} /> WHATSAPP / SMS
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex items-center gap-2 text-zinc-300 hover:text-white transition-colors rowina-mono text-[10px] font-bold border border-zinc-800 hover:border-zinc-700 px-4 py-2 rounded-full cursor-pointer"
          >
            <Download size={14} /> SAVE PDF
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-2 bg-rowina-blue text-black hover:opacity-90 transition-all rowina-mono text-[10px] font-bold px-5 py-2 rounded-full cursor-pointer shadow-lg shadow-rowina-blue/20"
          >
            <Printer size={14} /> PRINT RECEIPT
          </button>
        </div>
      </div>

      {/* Screen Header Summary (mirrors Store product header) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[8px] font-bold px-2.5 py-0.5 rounded rowina-mono uppercase bg-rowina-blue/20 text-rowina-blue">
              OFFICIAL RECEIPT
            </span>
            <span className="rowina-mono text-[10px] text-zinc-500">{receiptNo}</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold rowina-title mb-2">
            {product?.name || 'Sold Item'}
          </h2>
          <p className="rowina-mono text-[10px] sm:text-xs text-zinc-500">
            {customerName ? `${customerName} • ` : ''}{customerId} • {formattedDate}
          </p>
        </div>

        <div className="bg-rowina-gray/60 px-5 py-3.5 rounded-2xl border border-zinc-800/80 text-left sm:text-right self-stretch sm:self-auto">
          <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-wider mb-0.5">Total Paid</p>
          <p className="text-2xl sm:text-3xl font-bold text-rowina-blue">{f(netTotal)}</p>
        </div>
      </div>

      {/* Key Metric Cards (mirrors Store stock/price 3-card grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div className="bg-rowina-gray p-4 sm:p-6 rounded-3xl border border-zinc-800">
          <p className="rowina-mono text-[10px] text-zinc-500 mb-2 uppercase flex items-center gap-1.5">
            <UserCheck size={12} className="text-rowina-blue" /> Customer
          </p>
          <p className="text-base sm:text-lg font-bold text-white break-all">
            {customerName || customerId}
          </p>
          <p className="rowina-mono text-[9px] text-zinc-500 mt-1">
            ID: {customerId}{displayPhone ? ` • ${displayPhone}` : ''}
          </p>
        </div>

        <div className="bg-rowina-gray p-4 sm:p-6 rounded-3xl border border-zinc-800">
          <p className="rowina-mono text-[10px] text-zinc-500 mb-2 uppercase flex items-center gap-1.5">
            <CreditCard size={12} className="text-emerald-500" /> Payment &amp; Date
          </p>
          <p className="text-base sm:text-lg font-bold text-white">{sale.paymentMethod}</p>
          <p className="rowina-mono text-[9px] text-zinc-500 mt-1">{formattedDate}</p>
        </div>

        <div className="bg-rowina-gray p-4 sm:p-6 rounded-3xl border border-zinc-800">
          <p className="rowina-mono text-[10px] text-zinc-500 mb-2 uppercase flex items-center gap-1.5">
            <Package size={12} className="text-rowina-blue" /> Quantity &amp; Unit Price
          </p>
          <p className="text-base sm:text-lg font-bold text-rowina-blue">
            {quantity} {product?.unit || 'pcs'} × {f(unitPrice)}
          </p>
          <p className="rowina-mono text-[9px] text-zinc-500 mt-1">
            {discount > 0 ? `Discount: -${f(discount)}` : 'No discount applied'}
          </p>
        </div>
      </div>

      {/* Printable Detailed Receipt Sheet */}
      <div
        id="rowina-receipt-print-sheet"
        className="bg-rowina-gray border border-zinc-800 rounded-3xl p-6 sm:p-8 max-w-2xl mx-auto space-y-6"
      >
        {/* Receipt Brand & Store Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-zinc-800 pb-6">
          <div className="flex items-center gap-3.5">
            {businessLogo && (
              <img
                src={businessLogo}
                alt="Business Logo"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-contain bg-white/5 border border-zinc-700/60 p-1 shrink-0"
              />
            )}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Receipt size={18} className="text-rowina-blue" />
                <h3 className="text-lg font-bold tracking-tight text-white">Rowina Sales Tracker</h3>
              </div>
              {store && (
                <p className="rowina-mono text-[10px] text-zinc-400 flex items-center gap-1.5">
                  <Building2 size={11} />
                  {store.name}
                  {store.location ? ` • ${store.location}` : ''}
                </p>
              )}
            </div>
          </div>
          <div className="sm:text-right">
            <p className="rowina-mono text-[9px] text-zinc-500 uppercase">Receipt Number</p>
            <p className="rowina-mono text-sm font-bold text-rowina-blue flex items-center sm:justify-end gap-1">
              <Hash size={12} /> {receiptNo}
            </p>
          </div>
        </div>

        {/* Customer & Transaction Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-rowina-black/40 border border-zinc-800/80 rounded-2xl p-4">
          <div className="space-y-1.5">
            <p className="rowina-mono text-[9px] text-zinc-500 uppercase">Customer Details</p>
            {customerName && (
              <p className="text-sm font-bold text-white">{customerName}</p>
            )}
            <p className="rowina-mono text-[10px] text-rowina-blue">CUSTOMER ID: {customerId}</p>
            {displayPhone && (
              <p className="rowina-mono text-[10px] text-zinc-400">PHONE: {displayPhone}</p>
            )}
          </div>
          <div className="space-y-1.5 sm:text-right">
            <p className="rowina-mono text-[9px] text-zinc-500 uppercase flex items-center sm:justify-end gap-1">
              <Calendar size={10} /> Transaction Details
            </p>
            <p className="text-xs font-semibold text-white">{formattedDate}</p>
            <p className="rowina-mono text-[10px] text-zinc-400">
              PAYMENT: {sale.paymentMethod}
              {issuedBy ? ` • BY: ${issuedBy}` : ''}
            </p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 rowina-mono text-[9px] text-zinc-500 uppercase">
                <th className="py-3 pr-3">Item Description</th>
                <th className="py-3 px-2 text-right">Qty</th>
                <th className="py-3 px-2 text-right">Unit Price</th>
                <th className="py-3 pl-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              <tr>
                <td className="py-4 pr-3">
                  <p className="text-sm font-bold text-white">{product?.name || 'Sold Item'}</p>
                  {product?.category && (
                    <p className="rowina-mono text-[9px] text-zinc-500 mt-0.5">
                      CATEGORY: {product.category}
                    </p>
                  )}
                </td>
                <td className="py-4 px-2 text-right rowina-mono text-xs text-zinc-300">
                  {quantity} {product?.unit || 'pcs'}
                </td>
                <td className="py-4 px-2 text-right rowina-mono text-xs text-zinc-300">
                  {f(unitPrice)}
                </td>
                <td className="py-4 pl-3 text-right rowina-mono text-xs font-bold text-white">
                  {f(subtotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Totals Breakdown */}
        <div className="border-t border-zinc-800 pt-4 space-y-2.5">
          <div className="flex justify-between items-center text-xs rowina-mono text-zinc-400">
            <span>SUBTOTAL</span>
            <span>{f(subtotal)}</span>
          </div>
          <div className="flex justify-between items-center text-xs rowina-mono text-zinc-400">
            <span>DISCOUNT</span>
            <span className={discount > 0 ? 'text-emerald-500' : ''}>
              {discount > 0 ? `-${f(discount)}` : f(0)}
            </span>
          </div>
          <div className="flex justify-between items-center pt-3 border-t border-zinc-800/80">
            <span className="rowina-mono text-xs font-bold text-white uppercase">Total Paid ({sale.paymentMethod})</span>
            <span className="text-2xl font-bold text-rowina-blue">{f(netTotal)}</span>
          </div>
        </div>

        {/* Receipt Footer */}
        <div className="border-t border-dashed border-zinc-800 pt-5 text-center space-y-1">
          <p className="text-xs font-semibold text-zinc-300">Thank you for your business</p>
          <p className="rowina-mono text-[9px] text-zinc-500">
            VERIFICATION REF: {sale.id} • {receiptNo} • {customerId}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ReceiptDetailView;
