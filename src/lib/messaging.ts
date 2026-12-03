import { Client, ClientTransaction, Invoice, Product, Sale, Store } from '../types';
import { getReceiptCustomerId, getReceiptNumber } from '../components/ReceiptDetailView';
import { auth } from '../firebase';
import { round } from './utils';

export type SendChannel = 'whatsapp' | 'sms';

export interface SendMessageResult {
  confirmed: boolean;
  dispatched: boolean;
  provider: string;
  channel: SendChannel;
  recipient: string;
  sentAt: string;
  logId: string;
  externalId?: string | null;
}

export const COUNTRY_CODE_OPTIONS = [
  { code: '+256', label: 'UG (+256)' },
  { code: '+254', label: 'KE (+254)' },
  { code: '+255', label: 'TZ (+255)' },
  { code: '+250', label: 'RW (+250)' },
  { code: '+234', label: 'NG (+234)' },
  { code: '+233', label: 'GH (+233)' },
  { code: '+27', label: 'ZA (+27)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+1', label: 'US/CA (+1)' }
] as const;

export function sanitizeCountryCode(rawCode: string): string {
  const digits = (rawCode || '').replace(/[^\d]/g, '');
  return digits ? `+${digits}` : '+256';
}

/**
 * Normalizes a local or international phone number into digits-only E.164
 * and +-prefixed E.164 (+<digits>). Returns empty strings if invalid.
 */
export function normalizePhoneNumbers(
  rawPhone: string,
  defaultCountryCode = '+256'
): { whatsappDigits: string; smsTarget: string; isValid: boolean } {
  const trimmed = (rawPhone || '').trim();
  if (!trimmed || trimmed.toUpperCase() === 'N/A') {
    return { whatsappDigits: '', smsTarget: '', isValid: false };
  }

  const ccDigits = sanitizeCountryCode(defaultCountryCode).replace(/[^\d]/g, '');
  let cleaned = trimmed.replace(/[^\d+]/g, '');

  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2)}`;
  }

  let digits = '';
  if (cleaned.startsWith('+')) {
    digits = cleaned.slice(1).replace(/[^\d]/g, '');
  } else {
    const rawDigits = cleaned.replace(/[^\d]/g, '');
    if (!rawDigits) {
      return { whatsappDigits: '', smsTarget: '', isValid: false };
    }
    if (rawDigits.startsWith('0')) {
      digits = `${ccDigits}${rawDigits.slice(1)}`;
    } else if (rawDigits.length <= 9 && !rawDigits.startsWith(ccDigits)) {
      digits = `${ccDigits}${rawDigits}`;
    } else {
      digits = rawDigits;
    }
  }

  if (digits.length < 7 || digits.length > 15) {
    return { whatsappDigits: '', smsTarget: '', isValid: false };
  }

  return {
    whatsappDigits: digits,
    smsTarget: `+${digits}`,
    isValid: true
  };
}

export async function confirmAndSendMessage(params: {
  channel: SendChannel;
  rawPhone: string;
  defaultCountryCode?: string;
  message: string;
  recipientName?: string;
  mode?: string;
}): Promise<SendMessageResult> {
  const { channel, rawPhone, defaultCountryCode = '+256', message, recipientName, mode } = params;
  const { smsTarget, isValid } = normalizePhoneNumbers(rawPhone, defaultCountryCode);
  if (!isValid || !smsTarget) {
    throw new Error('Enter a valid customer phone number before confirming.');
  }
  const trimmedMessage = (message || '').trim();
  if (!trimmedMessage) {
    throw new Error('Message content cannot be empty.');
  }

  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Please sign in to confirm and send messages.');
  }

  const response = await fetch('/api/messages/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({
      channel,
      recipient: smsTarget,
      message: trimmedMessage,
      recipientName,
      mode
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || 'Failed to confirm message send.');
  }
  return data as SendMessageResult;
}

export function buildReceiptMessage(params: {
  sale: Sale;
  product?: Product;
  store?: Store;
  issuedBy?: string;
  formattedDate: string;
  f: (amount: number) => string;
}): string {
  const { sale, product, store, issuedBy, formattedDate, f } = params;
  const receiptNo = getReceiptNumber(sale);
  const customerId = getReceiptCustomerId(sale);
  const customerName = (sale.customerName || '').trim();
  const unitPrice = Number(sale.sellingPrice) || 0;
  const quantity = Number(sale.quantity) || 0;
  const subtotal = round(unitPrice * quantity);
  const discount = round(Number(sale.discount) || 0);
  const netTotal = round(Math.max(0, subtotal - discount));
  const storeLine = store?.name
    ? `${store.name}${store.location ? ` (${store.location})` : ''}`
    : 'Rowina Sales Tracker';

  const lines = [
    `*OFFICIAL RECEIPT - ${storeLine}*`,
    `Receipt No: ${receiptNo}`,
    `Date: ${formattedDate}`,
    customerName ? `Customer: ${customerName} (${customerId})` : `Customer ID: ${customerId}`,
    `--------------------------------`,
    `Item: ${product?.name || 'Sold Item'}`,
    `Qty: ${quantity} ${product?.unit || 'pcs'} x ${f(unitPrice)}`,
    `Subtotal: ${f(subtotal)}`,
    ...(discount > 0 ? [`Discount: -${f(discount)}`] : []),
    `*Total Paid: ${f(netTotal)}*`,
    `Payment Method: ${sale.paymentMethod}`,
    ...(issuedBy ? [`Served By: ${issuedBy}`] : []),
    `--------------------------------`,
    `Thank you for your business!`
  ];

  return lines.join('\n');
}

export type DebtReminderTone = 'friendly' | 'firm';

export function buildDebtReminderMessage(params: {
  client: Client;
  storeName?: string;
  f: (amount: number) => string;
  recentCredits?: ClientTransaction[];
  tone?: DebtReminderTone;
}): string {
  const { client, storeName, f, recentCredits = [], tone = 'friendly' } = params;
  const business = storeName?.trim() || 'our store';
  const amountText = f(Math.max(0, Number(client.totalDebt) || 0));
  const creditSummary = recentCredits
    .filter(t => t.type === 'CREDIT')
    .slice(0, 3)
    .map(t => `• ${t.description}${t.quantity && t.quantity > 1 ? ` (x${t.quantity})` : ''}: ${f(t.amount)}`);

  if (tone === 'firm') {
    return [
      `Hello ${client.name},`,
      ``,
      `This is an important payment reminder from *${business}*.`,
      `Your account currently has an overdue/outstanding balance of *${amountText}*.`,
      ...(creditSummary.length > 0 ? [``, `Recent credit items:`, ...creditSummary] : []),
      ``,
      `Please arrange settlement at your earliest convenience or reply to confirm your payment date. Thank you.`
    ].join('\n');
  }

  return [
    `Hello ${client.name},`,
    ``,
    `Friendly reminder from *${business}* regarding your outstanding balance of *${amountText}*.`,
    ...(creditSummary.length > 0 ? [``, `Recent items on account:`, ...creditSummary] : []),
    ``,
    `Whenever you're ready, please let us know how you'd like to clear or reduce this balance. Thank you for your continued business!`
  ].join('\n');
}

export function buildInvoiceReminderMessage(params: {
  invoice: Invoice;
  storeName?: string;
  formattedDate: string;
  f: (amount: number) => string;
}): string {
  const { invoice, storeName, formattedDate, f } = params;
  const business = storeName?.trim() || 'our store';
  const balance = round(Math.max(0, (Number(invoice.totalAmount) || 0) - (Number(invoice.paidAmount) || 0)));

  return [
    `Hello ${invoice.clientName},`,
    ``,
    `Reminder from *${business}* regarding Invoice dated ${formattedDate}.`,
    `Invoice Total: ${f(invoice.totalAmount)}`,
    `Amount Paid: ${f(invoice.paidAmount)}`,
    `*Balance Due: ${f(balance)}*`,
    ...(invoice.dueDate ? [`Due Date: ${invoice.dueDate}`] : []),
    ``,
    `Please reach out if you have any questions or once payment has been made. Thank you!`
  ].join('\n');
}
