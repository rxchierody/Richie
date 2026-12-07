import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const EAST_AFRICAN_CURRENCIES = [
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'USh' },
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh' },
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'TSh' },
  { code: 'RWF', name: 'Rwandan Franc', symbol: 'RF' },
  { code: 'BIF', name: 'Burundian Franc', symbol: 'FBu' },
  { code: 'SSP', name: 'South Sudanese Pound', symbol: 'SSP' },
  { code: 'ETB', name: 'Ethiopian Birr', symbol: 'Br' },
  { code: 'SOS', name: 'Somali Shilling', symbol: 'S' },
  { code: 'DJF', name: 'Djiboutian Franc', symbol: 'Fdj' },
  { code: 'ERN', name: 'Eritrean Nakfa', symbol: 'Nfk' },
];

export function formatCurrency(amount: number, currencyCode: string = 'UGX') {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: currencyCode === 'UGX' || currencyCode === 'TZS' || currencyCode === 'RWF' || currencyCode === 'BIF' ? 0 : 2,
    }).format(amount);
  } catch (e) {
    // Fallback if currency code is not supported by Intl
    const currency = EAST_AFRICAN_CURRENCIES.find(c => c.code === currencyCode) || EAST_AFRICAN_CURRENCIES[0];
    const decimals = currencyCode === 'UGX' || currencyCode === 'TZS' || currencyCode === 'RWF' || currencyCode === 'BIF' ? 0 : 2;
    return `${currency.symbol}${amount.toLocaleString('en-US', { minimumFractionDigits: decimals })}`;
  }
}

export type AdaptiveFigureVariant = 'stat' | 'breakdown' | 'report' | 'history' | 'compact' | 'sub';

export function getAdaptiveFigureSize(
  text: string,
  variant: AdaptiveFigureVariant = 'stat'
): string {
  const len = String(text || '').length;
  if (variant === 'sub') {
    if (len <= 11) return 'text-sm font-bold';
    if (len <= 15) return 'text-xs sm:text-sm font-bold';
    return 'text-[11px] sm:text-xs font-bold';
  }
  if (variant === 'compact') {
    if (len <= 10) return 'text-lg sm:text-xl';
    if (len <= 14) return 'text-base sm:text-lg';
    if (len <= 18) return 'text-sm sm:text-base';
    return 'text-xs sm:text-sm';
  }
  if (variant === 'history') {
    if (len <= 9) return 'text-lg sm:text-xl';
    if (len <= 13) return 'text-base sm:text-lg';
    if (len <= 17) return 'text-sm sm:text-base';
    return 'text-xs sm:text-sm';
  }
  if (variant === 'report') {
    if (len <= 10) return 'text-2xl sm:text-3xl lg:text-4xl';
    if (len <= 15) return 'text-xl sm:text-2xl lg:text-3xl';
    if (len <= 20) return 'text-lg sm:text-xl lg:text-2xl';
    return 'text-base sm:text-lg lg:text-xl';
  }
  if (variant === 'breakdown') {
    if (len <= 9) return 'text-2xl sm:text-3xl';
    if (len <= 13) return 'text-xl sm:text-2xl lg:text-[22px]';
    if (len <= 17) return 'text-lg sm:text-xl lg:text-[18px]';
    return 'text-base sm:text-lg lg:text-[15px]';
  }
  if (len <= 8) return 'text-2xl sm:text-3xl lg:text-[26px]';
  if (len <= 11) return 'text-xl sm:text-2xl lg:text-[22px]';
  if (len <= 14) return 'text-lg sm:text-xl lg:text-[18px]';
  if (len <= 17) return 'text-base sm:text-lg lg:text-[15px]';
  return 'text-sm sm:text-base lg:text-[13px]';
}

export function calculateMarkup(buying: number, selling: number) {
  if (buying === 0) return 0;
  return ((selling - buying) / buying) * 100;
}

export function calculateMargin(buying: number, selling: number) {
  if (selling === 0) return 0;
  return ((selling - buying) / selling) * 100;
}

export function round(value: number, decimals: number = 2): number {
  const multiplier = Math.pow(10, decimals);
  return Math.round(value * multiplier) / multiplier;
}

export function f(amount: number, currencyCode: string = 'UGX') {
  return formatCurrency(amount, currencyCode);
}
