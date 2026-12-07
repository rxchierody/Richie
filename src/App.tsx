/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus, 
  Trash2, 
  Edit2,
  Edit3, 
  TrendingUp, 
  DollarSign,
  X,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeft,
  Shield,
  Search as SearchIcon,
  MessageCircle,
  LogOut,
  LogIn,
  HelpCircle,
  Package,
  ShoppingCart,
  ReceiptIndianRupee,
  Calendar as CalendarIcon,
  Bell,
  AlertTriangle,
  CheckCircle,
  Activity,
  Users,
  CreditCard,
  FileText,
  Download,
  Lock,
  Key,
  Fingerprint,
  Printer,
  Eye,
  EyeOff,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  BellOff,
  Volume2,
  VolumeX,
  Upload,
  Sun,
  Moon,
  Target,
  History,
  Save,
  Wifi,
  WifiOff,
  Image as ImageIcon,
  Copy
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend,
  Cell,
  PieChart,
  Pie,
  AreaChart,
  Area,
  LineChart,
  Line,
  ReferenceLine
} from 'recharts';
import { 
  format, 
  subDays, 
  subMonths, 
  subYears, 
  parseISO, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  startOfDay,
  endOfDay,
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths,
  isToday,
  isValid
} from 'date-fns';
import { Product, Sale, Expense, ExpenseCategory, PaymentMethod, AlertRule, TriggeredAlert, AlertType, Restock, UserRole, Client, ClientTransaction, Store, UserProfile, Quotation, Invoice, DocumentItem, DailySalesGoal } from './types';
import { cn, formatCurrency, calculateMarkup, calculateMargin, round, EAST_AFRICAN_CURRENCIES } from './lib/utils';
import { auth, db } from './firebase';
import { AdaptiveFigure } from './components/AdaptiveFigure';
import CsvStockImportModal from './components/CsvStockImportModal';
import { CsvPreviewRow } from './lib/csvStockImport';
import ProfitMarginHeatmap from './components/ProfitMarginHeatmap';
import ReceiptDetailView, { getReceiptCustomerId, getReceiptCustomerLabel, getReceiptNumber } from './components/ReceiptDetailView';
import SendMessageModal, { SendMessagePayload } from './components/SendMessageModal';
import {
  buildDebtReminderMessage,
  buildInvoiceReminderMessage,
  buildReceiptMessage
} from './lib/messaging';
import { MessageSquare } from 'lucide-react';
import {
  InteractiveTutorialModal,
  HelpTutorialsHub,
  TUTORIAL_MODULES,
  TutorialTargetTab
} from './components/FeatureTutorial';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  EmailAuthProvider,
  linkWithCredential,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  updateProfile
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { 
  collection, 
  onSnapshot, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc,
  deleteField,
  query, 
  where, 
  getDoc,
  getDocs,
  getDocFromServer,
  writeBatch,
  increment,
  Timestamp
} from 'firebase/firestore';

const sanitizeJsonObject = <T,>(input: T): T => {
  if (Array.isArray(input)) {
    return input.map(sanitizeJsonObject) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input as Record<string, any>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = sanitizeJsonObject(v);
    }
    return out as T;
  }
  return input;
};

type Tab = 'portfolio' | 'history' | 'store' | 'clients' | 'calendar' | 'documents' | 'reports' | 'alerts' | 'staff' | 'stores' | 'security' | 'help' | 'subscription';
type TimePeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  constructor(props: { children: React.ReactNode }) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "An unexpected error occurred.";
      try {
        const errorData = JSON.parse(this.state.error?.message || "");
        if (errorData.error) {
          errorMessage = `System Error: ${errorData.error}`;
        }
      } catch (e) {
        errorMessage = this.state.error?.message || errorMessage;
      }

      return (
        <div className="min-h-screen bg-rowina-black flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-rowina-gray p-8 rounded-[40px] border border-rose-500/30 space-y-6 text-center">
            <div className="w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto text-rose-500">
              <AlertTriangle size={32} />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white">System Failure</h2>
              <p className="text-zinc-500 text-sm leading-relaxed">{errorMessage}</p>
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-rowina-blue text-black py-4 rounded-2xl font-bold rowina-mono text-sm tracking-widest hover:scale-[1.02] transition-all"
            >
              REBOOT SYSTEM
            </button>
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData ? auth.currentUser.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) : []
    },
    operationType,
    path
  };
  console.warn('Firestore Operation Warning/Error: ', JSON.stringify(errInfo));
  return errInfo.error;
}

// Subtle, non-intrusive Web Audio API sound alert chime for low-stock warnings
const playLowStockAlertSound = () => {
  try {
    const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtxClass) return;
    const ctx = new AudioCtxClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    
    const now = ctx.currentTime;
    
    // Subtle dual-tone harmonic chime (D5 -> A5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5
    gain1.gain.setValueAtTime(0.08, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.1); // A5
    osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.22); // D6
    gain2.gain.setValueAtTime(0.001, now);
    gain2.gain.setValueAtTime(0.06, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.35);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.45);
  } catch (err) {
    console.warn("Low stock audio alert could not play automatically:", err);
  }
};

const withTimeout = <T,>(promise: Promise<T>, ms = 8000, errorMsg = "Operation timed out. Please check your internet connection and try again."): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(errorMsg)), ms))
  ]);
};

type OfflineWriteOp =
  | { op: 'set'; collection: string; id: string; data: Record<string, any> }
  | { op: 'update'; collection: string; id: string; data: Record<string, any> }
  | { op: 'delete'; collection: string; id: string };

interface OfflineSyncItem {
  id: string;
  label: string;
  createdAt: string;
  ops: OfflineWriteOp[];
}

const isFatalFirestoreError = (err: unknown): boolean => {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    code.includes('permission-denied') ||
    code.includes('unauthenticated') ||
    code.includes('invalid-argument') ||
    msg.includes('permission') ||
    msg.includes('insufficient permissions')
  );
};

const compressLogoImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a PNG, JPG, SVG, or WebP image file.'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('Logo image must be under 5 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Empty image data.'));
        return;
      }
      const img = new window.Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        try {
          const maxDim = 256;
          const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
          const targetW = Math.max(32, Math.round((img.width || maxDim) * scale));
          const targetH = Math.max(32, Math.round((img.height || maxDim) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.clearRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const pngDataUrl = canvas.toDataURL('image/png');
          if (pngDataUrl.length <= 160000) {
            resolve(pngDataUrl);
          } else {
            resolve(canvas.toDataURL('image/jpeg', 0.85));
          }
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
};

const EmptyState = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction
}: {
  icon: any;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-rowina-gray/40 border border-dashed border-zinc-800 p-12 rounded-[2.5rem] text-center flex flex-col items-center justify-center space-y-4 max-w-lg mx-auto w-full"
    >
      <div className="w-16 h-16 rounded-full bg-zinc-800/50 border border-zinc-700/30 flex items-center justify-center text-zinc-500">
        <Icon size={28} />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-bold text-white tracking-tight">{title}</h3>
        <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest leading-relaxed max-w-xs mx-auto">{description}</p>
      </div>
      {actionLabel && onAction && (
        <button 
          onClick={onAction}
          className="mt-2 text-[10px] rowina-mono text-rowina-blue border border-rowina-blue/30 hover:bg-rowina-blue/10 px-5 py-2.5 rounded-full transition-all font-bold tracking-widest cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </motion.div>
  );
};

const StatCard = ({ 
  label, 
  value, 
  trend, 
  inverse = false, 
  highlight = "white" 
}: { 
  label: string; 
  value: string; 
  trend: number; 
  inverse?: boolean;
  highlight?: "white" | "emerald" | "rose";
}) => {
  const isPositive = trend >= 0;
  const isGood = inverse ? !isPositive : isPositive;
  
  return (
    <div className="bg-rowina-gray p-5 sm:p-6 rounded-[32px] border border-zinc-800 relative min-h-[110px] min-w-0 overflow-hidden flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest truncate">{label}</p>
        <div className={cn(
          "flex items-center gap-0.5 rowina-mono text-[10px] font-bold shrink-0",
          isGood ? "text-emerald-500" : "text-rose-500"
        )}>
          {isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {Math.abs(trend).toFixed(0)}%
        </div>
      </div>
      <div className="mt-3 min-w-0 w-full">
        <AdaptiveFigure
          text={value}
          variant="stat"
          className={cn(
            "font-bold tracking-tight",
            highlight === "emerald" ? "text-emerald-500" : highlight === "rose" ? "text-rose-500" : "text-white"
          )}
        />
      </div>
    </div>
  );
};

const safeStorage = {
  get: (key: string, defaultVal: string = ''): string => {
    try {
      if (typeof window === 'undefined') return defaultVal;
      return window.localStorage.getItem(key) ?? defaultVal;
    } catch {
      return defaultVal;
    }
  },
  getJSON: <T,>(key: string, defaultVal: T): T => {
    try {
      if (typeof window === 'undefined') return defaultVal;
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultVal;
    } catch {
      return defaultVal;
    }
  },
  set: (key: string, val: string) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, val);
      }
    } catch (e) {
      console.warn("Storage set failed:", e);
    }
  },
  setJSON: (key: string, val: any) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, JSON.stringify(val));
      }
    } catch (e) {
      console.warn("Storage setJSON failed:", e);
    }
  },
  remove: (key: string) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn("Storage remove failed:", e);
    }
  }
};

const normalizeDateKey = (value?: string | null): string => {
  if (!value) return '';
  const trimmed = String(value).trim();
  const isoPrefix = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoPrefix) return isoPrefix[1];
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return format(parsed, 'yyyy-MM-dd');
  }
  return '';
};

const safeFormatDate = (value: string | undefined | null, pattern: string, fallback = 'N/A'): string => {
  if (!value) return fallback;
  try {
    const normalized = normalizeDateKey(value);
    const parsed = normalized ? parseISO(normalized) : parseISO(String(value));
    if (isValid(parsed)) {
      return format(parsed, pattern);
    }
    const fallbackDate = new Date(String(value));
    return isValid(fallbackDate) ? format(fallbackDate, pattern) : fallback;
  } catch {
    return fallback;
  }
};

const loadDatedDraft = <T extends { date?: string }>(
  key: string,
  getDefault: () => T,
  hasUserEdits: (draft: Partial<T>) => boolean
): T => {
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const savedDraftsDay = safeStorage.get('rowina_drafts_day', '');
  const defaults = getDefault();
  const draft = safeStorage.getJSON<Partial<T>>(key, defaults);
  const normalizedDate = normalizeDateKey(draft?.date);
  if (savedDraftsDay !== todayStr || !normalizedDate) {
    if (!hasUserEdits(draft)) {
      const refreshed = { ...defaults, ...draft, date: todayStr } as T;
      safeStorage.setJSON(key, refreshed);
      return refreshed;
    }
  }
  return { ...defaults, ...draft, date: normalizedDate || todayStr } as T;
};

const generateCustomerCode = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `CUST-${suffix}`;
};

const generateReceiptCode = (dateStr: string): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const compactDate = dateStr.replace(/[^0-9]/g, '').slice(2, 8) || '000000';
  return `REC-${compactDate}-${suffix}`;
};

const VALID_TABS: Tab[] = [
  'portfolio',
  'history',
  'store',
  'clients',
  'calendar',
  'documents',
  'reports',
  'alerts',
  'staff',
  'stores',
  'security',
  'help',
  'subscription'
];

interface CachedAccountSnapshot {
  stores?: Store[];
  products?: Product[];
  sales?: Sale[];
  expenses?: Expense[];
  restocks?: Restock[];
  clients?: Client[];
  clientTransactions?: ClientTransaction[];
  quotations?: Quotation[];
  invoices?: Invoice[];
  alerts?: AlertRule[];
  triggeredAlerts?: TriggeredAlert[];
  dailyGoals?: DailySalesGoal[];
  staff?: UserProfile[];
  userProfile?: UserProfile | null;
  updatedAt?: string;
}

const getDefaultProductForm = (): Partial<Product> => ({
  name: '',
  category: 'General',
  unit: 'pcs',
  stockQuantity: undefined,
  buyingPrice: undefined,
  sellingPrice: undefined,
  lowStockThreshold: 5
});

const getDefaultSaleForm = (): Partial<Sale> => ({
  date: format(new Date(), 'yyyy-MM-dd'),
  productId: '',
  quantity: undefined,
  discount: undefined,
  paymentMethod: 'Cash',
  customerName: '',
  customerPhone: ''
});

const getDefaultExpenseForm = (): Partial<Expense> => ({
  date: format(new Date(), 'yyyy-MM-dd'),
  description: '',
  category: 'Other',
  amount: undefined
});

const getDefaultRestockForm = (): Partial<Restock> => ({
  date: format(new Date(), 'yyyy-MM-dd'),
  productId: '',
  quantity: undefined,
  unitCost: undefined
});

const getDefaultClientForm = (): Partial<Client> => ({
  name: '',
  phone: '',
  totalDebt: undefined
});

const getDefaultClientTransactionForm = (): Partial<ClientTransaction> => ({
  date: format(new Date(), 'yyyy-MM-dd'),
  type: 'CREDIT',
  amount: undefined,
  description: '',
  clientId: ''
});

const getDefaultQuotationForm = (): Partial<Quotation> => ({
  clientName: '',
  date: format(new Date(), 'yyyy-MM-dd'),
  items: [],
  status: 'Draft',
  totalAmount: 0
});

const getDefaultInvoiceForm = (): Partial<Invoice> => ({
  clientName: '',
  date: format(new Date(), 'yyyy-MM-dd'),
  items: [],
  status: 'Pending',
  totalAmount: 0,
  paidAmount: 0
});

const getDefaultAlertForm = (): Partial<AlertRule> => ({
  name: '',
  type: 'LOW_STOCK',
  threshold: undefined,
  isActive: true
});

const getDefaultStaffForm = (): {
  email: string;
  role: UserRole;
  displayName: string;
  assignedStoreIds: string[];
  canViewFinancialBreakdown: boolean;
  canUploadLogo: boolean;
  tempPassword?: string;
} => ({
  email: '',
  role: 'employee',
  displayName: '',
  assignedStoreIds: [],
  canViewFinancialBreakdown: true,
  canUploadLogo: false,
  tempPassword: ''
});

const getDefaultStoreForm = (): Partial<Store> => ({
  name: '',
  location: ''
});

const getDefaultGuestStore = (): Store => ({
  id: 'guest-store-main',
  userId: 'guest',
  name: 'Main Store',
  location: 'Guest Workspace',
  createdAt: new Date().toISOString()
});

export default function App() {
  const initialGuestMode = safeStorage.get('rowina_guest_mode', 'false') === 'true';
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => initialGuestMode);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [globalSuccess, setGlobalSuccess] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<any>(null);
  const [emailForm, setEmailForm] = useState({ email: '', password: '', username: '' });
  const [showAuthScreen, setShowAuthScreen] = useState(() => !initialGuestMode);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showCredentialHelpActions, setShowCredentialHelpActions] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [linkPasswordValue, setLinkPasswordValue] = useState('');
  const [linkPasswordStatus, setLinkPasswordStatus] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [isLinkingPassword, setIsLinkingPassword] = useState(false);

  const initialCachedUid = safeStorage.get('rowina_last_uid', '');
  const initialCache: CachedAccountSnapshot = initialCachedUid
    ? safeStorage.getJSON<CachedAccountSnapshot>(`rowina_backup_cache_${initialCachedUid}`, {})
    : (initialGuestMode ? safeStorage.getJSON<CachedAccountSnapshot>('rowina_guest_workspace', {}) : {});

  const [activeTab, setActiveTab] = useState<Tab>(() => {
    const saved = safeStorage.get('rowina_active_tab', 'portfolio') as Tab;
    return VALID_TABS.includes(saved) ? saved : 'portfolio';
  });
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<'1' | '3' | '6' | '12'>(() => {
    const saved = safeStorage.get('rowina_billing_cycle', '1');
    return saved === '3' || saved === '6' || saved === '12' ? saved : '1';
  });
  const [documentSubTab, setDocumentSubTab] = useState<'RECEIPTS' | 'INVOICES' | 'QUOTATIONS'>(() => {
    const saved = safeStorage.get('rowina_doc_subtab', 'RECEIPTS');
    return saved === 'INVOICES' || saved === 'QUOTATIONS' ? saved : 'RECEIPTS';
  });
  const [documentsDateFilter, setDocumentsDateFilter] = useState<string>(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const savedDay = safeStorage.get('rowina_documents_date_day', '');
    const savedFilter = safeStorage.get('rowina_documents_date_filter', todayStr);
    if (savedDay !== todayStr) {
      safeStorage.set('rowina_documents_date_day', todayStr);
      safeStorage.set('rowina_documents_date_filter', todayStr);
      return todayStr;
    }
    return normalizeDateKey(savedFilter) || todayStr;
  });
  const [expandedDocDays, setExpandedDocDays] = useState<Record<string, boolean>>({});
  const [timePeriod, setTimePeriod] = useState<TimePeriod>(() => {
    const saved = safeStorage.get('rowina_time_period', 'daily');
    return saved === 'weekly' || saved === 'monthly' || saved === 'yearly' ? saved : 'daily';
  });
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<PaymentMethod | 'ALL'>(() => {
    const saved = safeStorage.get('rowina_payment_filter', 'ALL');
    const allowed: Array<PaymentMethod | 'ALL'> = ['ALL', 'Cash', 'Credit', 'Mobile Money Transfer', 'Cheque', 'Bank'];
    return allowed.includes(saved as PaymentMethod | 'ALL') ? (saved as PaymentMethod | 'ALL') : 'ALL';
  });
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => initialCache.userProfile ?? null);
  const [userRole, setUserRole] = useState<UserRole>(() => initialCache.userProfile?.role || (initialGuestMode ? 'executive' : 'employee'));
  const [currencyCode, setCurrencyCode] = useState(() =>
    safeStorage.get('rowina_currency_user_selected') === 'true'
      ? safeStorage.get('rowina_currency', 'UGX')
      : 'UGX'
  );
  const [dailySalesGoal, setDailySalesGoal] = useState<string>(() => safeStorage.get('rowina_daily_sales_goal', ''));
  const [dailyGoals, setDailyGoals] = useState<DailySalesGoal[]>(() => {
    const localGoals = safeStorage.getJSON<DailySalesGoal[]>('rowina_daily_sales_goals', []);
    if (localGoals.length > 0) return localGoals;
    return Array.isArray(initialCache.dailyGoals) ? initialCache.dailyGoals : [];
  });
  const [calendarGoalInput, setCalendarGoalInput] = useState<string>('');
  const [isSavingGoal, setIsSavingGoal] = useState(false);
  const [historyDate, setHistoryDate] = useState<string>(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const savedDay = safeStorage.get('rowina_history_date_day', '');
    const savedDate = normalizeDateKey(safeStorage.get('rowina_history_date', todayStr));
    if (savedDay !== todayStr || !savedDate) {
      safeStorage.set('rowina_history_date_day', todayStr);
      safeStorage.set('rowina_history_date', todayStr);
      return todayStr;
    }
    return savedDate;
  });
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'ACTIVITY' | 'DOCUMENTS'>(() => {
    const saved = safeStorage.get('rowina_history_filter', 'ALL');
    return saved === 'ACTIVITY' || saved === 'DOCUMENTS' ? saved : 'ALL';
  });
  const [expandedHistorySections, setExpandedHistorySections] = useState<Record<string, boolean>>({});
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = safeStorage.get('rowina_theme', 'dark');
    return saved === 'light' ? 'light' : 'dark';
  });
  const toggleTheme = () => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  const f = (amount: number) => formatCurrency(amount, currencyCode);

  const [appLockConfig, setAppLockConfig] = useState<{
    type: 'pin' | 'password' | null;
    configured: boolean;
    sealedToken?: string | null;
  }>(() => {
    const raw = safeStorage.getJSON<any>('rowina_lock_config', { type: null, configured: false, sealedToken: null });
    const validType = raw?.type === 'pin' || raw?.type === 'password' ? raw.type : null;
    const configured = Boolean(raw?.configured && validType);
    return { type: validType, configured, sealedToken: typeof raw?.sealedToken === 'string' ? raw.sealedToken : null };
  });
  const [appLockDraftType, setAppLockDraftType] = useState<'pin' | 'password' | null>(() => appLockConfig.type);
  const [appLockDraftValue, setAppLockDraftValue] = useState('');
  const [isSavingAppLock, setIsSavingAppLock] = useState(false);
  const [isAppLocked, setIsAppLocked] = useState(() => {
    const raw = safeStorage.getJSON<any>('rowina_lock_config', { type: null, configured: false });
    return Boolean(raw?.configured && (raw?.type === 'pin' || raw?.type === 'password'));
  });
  const [lockInput, setLockInput] = useState('');
  const [lockError, setLockError] = useState<string | null>(null);

  // AI Insights State
  const [aiInsights, setAiInsights] = useState<{ id: string; text: string; type: 'stock' | 'sales' | 'general'; timestamp: string }[]>(() =>
    safeStorage.getJSON('rowina_ai_insights', [])
  );
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const backupFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const logoFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const wasAuthenticatedRef = React.useRef<boolean>(false);
  const creatingProfileForUidRef = React.useRef<string | null>(null);

  // Offline Access & Automatic Cloud Sync State
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineSyncQueue, setOfflineSyncQueue] = useState<OfflineSyncItem[]>(() => {
    const queueKey = initialCachedUid ? `rowina_offline_sync_queue_${initialCachedUid}` : 'rowina_offline_sync_queue_local';
    const raw = safeStorage.getJSON<OfflineSyncItem[]>(queueKey, []);
    return Array.isArray(raw) ? raw : [];
  });
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const isSyncingQueueRef = React.useRef(false);
  const offlineSyncQueueRef = React.useRef<OfflineSyncItem[]>(offlineSyncQueue);
  const userUidRef = React.useRef<string | null>(null);

  // Custom Business Logo (stored locally & rendered on header + printable/PDF receipts)
  const [businessLogo, setBusinessLogo] = useState<string>(() => {
    const specificKey = initialCachedUid ? `rowina_business_logo_${initialCachedUid}` : '';
    return (specificKey ? safeStorage.get(specificKey, '') : '') || safeStorage.get('rowina_business_logo_default', '');
  });

  useEffect(() => {
    safeStorage.setJSON('rowina_lock_config', {
      type: appLockConfig.type,
      configured: appLockConfig.configured,
      sealedToken: appLockConfig.sealedToken || null
    });
  }, [appLockConfig]);

  useEffect(() => {
    safeStorage.set('rowina_currency', currencyCode);
  }, [currencyCode]);

  useEffect(() => {
    safeStorage.set('rowina_daily_sales_goal', dailySalesGoal);
  }, [dailySalesGoal]);

  useEffect(() => {
    safeStorage.set('rowina_active_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    safeStorage.set('rowina_billing_cycle', billingCycle);
  }, [billingCycle]);

  useEffect(() => {
    safeStorage.set('rowina_doc_subtab', documentSubTab);
  }, [documentSubTab]);

  useEffect(() => {
    safeStorage.set('rowina_time_period', timePeriod);
  }, [timePeriod]);

  useEffect(() => {
    safeStorage.set('rowina_payment_filter', paymentMethodFilter);
  }, [paymentMethodFilter]);

  useEffect(() => {
    const normalized = normalizeDateKey(historyDate) || format(new Date(), 'yyyy-MM-dd');
    safeStorage.set('rowina_history_date', normalized);
    safeStorage.set('rowina_history_date_day', format(new Date(), 'yyyy-MM-dd'));
  }, [historyDate]);

  useEffect(() => {
    safeStorage.set('rowina_history_filter', historyFilter);
  }, [historyFilter]);

  useEffect(() => {
    safeStorage.setJSON('rowina_ai_insights', aiInsights);
  }, [aiInsights]);

  useEffect(() => {
    safeStorage.set('rowina_theme', theme);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('light', theme === 'light');
      document.documentElement.setAttribute('data-theme', theme);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', theme === 'light' ? '#f4f6f9' : '#050505');
      }
    }
  }, [theme]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && appLockConfig.configured && appLockConfig.type) {
        setIsAppLocked(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [appLockConfig.configured, appLockConfig.type]);

  const [stores, setStores] = useState<Store[]>(() => {
    if (Array.isArray(initialCache.stores) && initialCache.stores.length > 0) return initialCache.stores;
    return initialGuestMode ? [getDefaultGuestStore()] : [];
  });
  const [selectedStoreId, setSelectedStoreId] = useState<string | 'ALL'>(() => {
    const saved = safeStorage.get('rowina_selected_store_id', 'ALL') || 'ALL';
    if (initialGuestMode && saved === 'ALL') {
      const firstGuestStore = (Array.isArray(initialCache.stores) && initialCache.stores[0]?.id) || 'guest-store-main';
      return firstGuestStore;
    }
    return saved;
  });
  const [products, setProducts] = useState<Product[]>(() => (Array.isArray(initialCache.products) ? initialCache.products : []));
  const [sales, setSales] = useState<Sale[]>(() => (Array.isArray(initialCache.sales) ? initialCache.sales : []));
  const [expenses, setExpenses] = useState<Expense[]>(() => (Array.isArray(initialCache.expenses) ? initialCache.expenses : []));
  const [restocks, setRestocks] = useState<Restock[]>(() => (Array.isArray(initialCache.restocks) ? initialCache.restocks : []));
  const [clients, setClients] = useState<Client[]>(() => (Array.isArray(initialCache.clients) ? initialCache.clients : []));
  const [clientTransactions, setClientTransactions] = useState<ClientTransaction[]>(() => (Array.isArray(initialCache.clientTransactions) ? initialCache.clientTransactions : []));
  const [quotations, setQuotations] = useState<Quotation[]>(() => (Array.isArray(initialCache.quotations) ? initialCache.quotations : []));
  const [invoices, setInvoices] = useState<Invoice[]>(() => (Array.isArray(initialCache.invoices) ? initialCache.invoices : []));
  const [alerts, setAlerts] = useState<AlertRule[]>(() => (Array.isArray(initialCache.alerts) ? initialCache.alerts : []));
  const [triggeredAlerts, setTriggeredAlerts] = useState<TriggeredAlert[]>(() => (Array.isArray(initialCache.triggeredAlerts) ? initialCache.triggeredAlerts : []));
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const savedCreateModal = safeStorage.get('rowina_open_create_modal', '');
  const [isProductModalOpen, setIsProductModalOpen] = useState(() => savedCreateModal === 'product');
  const [isCsvImportModalOpen, setIsCsvImportModalOpen] = useState(false);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(() => savedCreateModal === 'sale');
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(() => savedCreateModal === 'expense');
  const [isRestockModalOpen, setIsRestockModalOpen] = useState(() => savedCreateModal === 'restock');
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(() => savedCreateModal === 'alert');
  const [isClientModalOpen, setIsClientModalOpen] = useState(() => savedCreateModal === 'client');
  const [isQuotationModalOpen, setIsQuotationModalOpen] = useState(() => savedCreateModal === 'quotation');
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(() => savedCreateModal === 'invoice');
  const [isClientTransactionModalOpen, setIsClientTransactionModalOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(() => savedCreateModal === 'staff');
  const [isStoreModalOpen, setIsStoreModalOpen] = useState(() => savedCreateModal === 'store');
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);
  const tutorialStorageKey = user?.uid || initialCachedUid || 'guest';
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [tutorialModuleId, setTutorialModuleId] = useState<string>(() =>
    safeStorage.get(`rowina_tutorial_module_${initialCachedUid || 'guest'}`, 'portfolio') || 'portfolio'
  );
  const [tutorialStepIndex, setTutorialStepIndex] = useState<number>(() => {
    const raw = Number(safeStorage.get(`rowina_tutorial_step_${initialCachedUid || 'guest'}`, '0'));
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  });
  const [tutorialCompletedIds, setTutorialCompletedIds] = useState<string[]>(() =>
    safeStorage.getJSON<string[]>(`rowina_tutorial_completed_${initialCachedUid || 'guest'}`, [])
  );
  
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [editingStaff, setEditingStaff] = useState<UserProfile | null>(null);
  const [staffAssignedPasswords, setStaffAssignedPasswords] = useState<Record<string, string>>({});
  const [revealedStaffPasswordEmails, setRevealedStaffPasswordEmails] = useState<Record<string, boolean>>({});
  const [copiedStaffPasswordEmail, setCopiedStaffPasswordEmail] = useState<string>('');
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string>(() => safeStorage.get('rowina_selected_product_id', ''));
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>(() => safeStorage.get('rowina_selected_receipt_id', ''));
  const [selectedHistoryReceiptId, setSelectedHistoryReceiptId] = useState<string>('');
  const [sendMessagePayload, setSendMessagePayload] = useState<SendMessagePayload | null>(null);
  const [clientsDebtFilter, setClientsDebtFilter] = useState<'ALL' | 'OWING'>('ALL');
  const [isPortfolioBreakdownOpen, setIsPortfolioBreakdownOpen] = useState(() => safeStorage.get('rowina_portfolio_breakdown_open', 'false') === 'true');
  
  const [productForm, setProductForm] = useState<Partial<Product>>(() => safeStorage.getJSON('rowina_draft_product', getDefaultProductForm()));
  const [saleForm, setSaleForm] = useState<Partial<Sale>>(() =>
    loadDatedDraft('rowina_draft_sale', getDefaultSaleForm, (d) => Boolean(d.productId || d.quantity || d.discount))
  );
  const [expenseForm, setExpenseForm] = useState<Partial<Expense>>(() =>
    loadDatedDraft('rowina_draft_expense', getDefaultExpenseForm, (d) => Boolean((d.description || '').trim() || d.amount))
  );
  const [restockForm, setRestockForm] = useState<Partial<Restock>>(() =>
    loadDatedDraft('rowina_draft_restock', getDefaultRestockForm, (d) => Boolean(d.productId || d.quantity))
  );
  const [clientForm, setClientForm] = useState<Partial<Client>>(() => safeStorage.getJSON('rowina_draft_client', getDefaultClientForm()));
  const [clientTransactionForm, setClientTransactionForm] = useState<Partial<ClientTransaction>>(() =>
    loadDatedDraft('rowina_draft_client_tx', getDefaultClientTransactionForm, (d) => Boolean(d.amount || (d.description || '').trim() || d.clientId))
  );
  const [quotationForm, setQuotationForm] = useState<Partial<Quotation>>(() =>
    loadDatedDraft('rowina_draft_quotation', getDefaultQuotationForm, (d) => Boolean((d.clientName || '').trim() || (d.items && d.items.length > 0)))
  );
  const [invoiceForm, setInvoiceForm] = useState<Partial<Invoice>>(() =>
    loadDatedDraft('rowina_draft_invoice', getDefaultInvoiceForm, (d) => Boolean((d.clientName || '').trim() || (d.items && d.items.length > 0)))
  );
  const [alertForm, setAlertForm] = useState<Partial<AlertRule>>(() => safeStorage.getJSON('rowina_draft_alert', getDefaultAlertForm()));
  const [staffForm, setStaffForm] = useState<{
    email: string;
    role: UserRole;
    displayName: string;
    assignedStoreIds: string[];
    canViewFinancialBreakdown: boolean;
    canUploadLogo: boolean;
    tempPassword?: string;
  }>(() => ({
    ...getDefaultStaffForm(),
    ...safeStorage.getJSON('rowina_draft_staff', {}),
    tempPassword: ''
  }));
  const [storeForm, setStoreForm] = useState<Partial<Store>>(() => safeStorage.getJSON('rowina_draft_store', getDefaultStoreForm()));
  
  const [reportDate, setReportDate] = useState(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const savedDay = safeStorage.get('rowina_report_date_day', '');
    const savedDate = normalizeDateKey(safeStorage.get('rowina_report_date', todayStr));
    if (savedDay !== todayStr || !savedDate) {
      safeStorage.set('rowina_report_date_day', todayStr);
      safeStorage.set('rowina_report_date', todayStr);
      return todayStr;
    }
    return savedDate;
  });
  const [selectedDate, setSelectedDate] = useState(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const savedDay = safeStorage.get('rowina_calendar_selected_date_day', '');
    const saved = safeStorage.get('rowina_calendar_selected_date', '');
    if (savedDay === todayStr && saved) {
      const parsed = parseISO(saved);
      if (isValid(parsed)) return parsed;
    }
    return new Date();
  });
  const [currentMonth, setCurrentMonth] = useState(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const savedDay = safeStorage.get('rowina_calendar_selected_date_day', '');
    const saved = safeStorage.get('rowina_calendar_selected_date', '');
    if (savedDay === todayStr && saved) {
      const parsed = parseISO(saved);
      if (isValid(parsed)) return parsed;
    }
    return new Date();
  });
  const [modalSearch, setModalSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showStaffPassword, setShowStaffPassword] = useState(false);
  const [productsSearch, setProductsSearch] = useState(() => safeStorage.get('rowina_search_products', ''));
  const [receiptsSearch, setReceiptsSearch] = useState(() => safeStorage.get('rowina_search_receipts', ''));

  useEffect(() => {
    if (globalError) {
      const timer = setTimeout(() => setGlobalError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [globalError]);

  useEffect(() => {
    if (globalSuccess) {
      const timer = setTimeout(() => setGlobalSuccess(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [globalSuccess]);
  const [clientsSearch, setClientsSearch] = useState(() => safeStorage.get('rowina_search_clients', ''));
  const [staffSearch, setStaffSearch] = useState('');
  const [alertsSearch, setAlertsSearch] = useState('');

  const [staff, setStaff] = useState<UserProfile[]>(() => (Array.isArray(initialCache.staff) ? initialCache.staff : []));

  useEffect(() => {
    safeStorage.set('rowina_selected_store_id', selectedStoreId);
  }, [selectedStoreId]);

  useEffect(() => {
    safeStorage.set('rowina_selected_product_id', selectedProductId || '');
  }, [selectedProductId]);

  useEffect(() => {
    safeStorage.set('rowina_selected_receipt_id', selectedReceiptId || '');
  }, [selectedReceiptId]);

  useEffect(() => {
    if (documentSubTab !== 'RECEIPTS' && selectedReceiptId) {
      setSelectedReceiptId('');
    }
  }, [documentSubTab]);

  useEffect(() => {
    safeStorage.set('rowina_portfolio_breakdown_open', isPortfolioBreakdownOpen ? 'true' : 'false');
  }, [isPortfolioBreakdownOpen]);

  const isMandatoryFirstTimeTour = Boolean(
    user?.uid &&
    userProfile &&
    userProfile.id === user.uid &&
    userProfile.tutorialCompleted === false
  );

  useEffect(() => {
    if (!user?.uid) return;
    setTutorialCompletedIds(safeStorage.getJSON<string[]>(`rowina_tutorial_completed_${user.uid}`, []));
    setTutorialModuleId(safeStorage.get(`rowina_tutorial_module_${user.uid}`, 'portfolio') || 'portfolio');
    const rawStep = Number(safeStorage.get(`rowina_tutorial_step_${user.uid}`, '0'));
    setTutorialStepIndex(Number.isFinite(rawStep) && rawStep >= 0 ? rawStep : 0);
  }, [user?.uid]);

  useEffect(() => {
    safeStorage.setJSON(`rowina_tutorial_completed_${tutorialStorageKey}`, tutorialCompletedIds);
  }, [tutorialStorageKey, tutorialCompletedIds]);

  useEffect(() => {
    safeStorage.set(`rowina_tutorial_module_${tutorialStorageKey}`, tutorialModuleId);
  }, [tutorialStorageKey, tutorialModuleId]);

  useEffect(() => {
    safeStorage.set(`rowina_tutorial_step_${tutorialStorageKey}`, String(tutorialStepIndex));
  }, [tutorialStorageKey, tutorialStepIndex]);

  useEffect(() => {
    if (!isAuthReady || !user?.uid || isAppLocked || !isMandatoryFirstTimeTour) return;
    if (!isTutorialOpen) {
      setIsTutorialOpen(true);
    }
    const visibleMods = TUTORIAL_MODULES.filter((m) => userRole === 'executive' || !m.executiveOnly);
    const activeMod = visibleMods.find((m) => m.id === tutorialModuleId) || visibleMods[0];
    if (activeMod && activeMod.tab !== activeTab) {
      if (activeMod.tab === 'portfolio') setIsPortfolioBreakdownOpen(false);
      setActiveTab(activeMod.tab);
    }
  }, [isAuthReady, user?.uid, isAppLocked, isMandatoryFirstTimeTour, isTutorialOpen, tutorialModuleId, userRole, activeTab]);

  useEffect(() => {
    const normalized = normalizeDateKey(reportDate) || format(new Date(), 'yyyy-MM-dd');
    safeStorage.set('rowina_report_date', normalized);
    safeStorage.set('rowina_report_date_day', format(new Date(), 'yyyy-MM-dd'));
  }, [reportDate]);

  useEffect(() => {
    if (isValid(selectedDate)) {
      safeStorage.set('rowina_calendar_selected_date', format(selectedDate, 'yyyy-MM-dd'));
      safeStorage.set('rowina_calendar_selected_date_day', format(new Date(), 'yyyy-MM-dd'));
    }
  }, [selectedDate]);

  useEffect(() => {
    safeStorage.set('rowina_search_products', productsSearch);
  }, [productsSearch]);

  useEffect(() => {
    safeStorage.set('rowina_search_receipts', receiptsSearch);
  }, [receiptsSearch]);

  useEffect(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    safeStorage.set('rowina_documents_date_day', todayStr);
    safeStorage.set('rowina_documents_date_filter', documentsDateFilter);
  }, [documentsDateFilter]);

  useEffect(() => {
    safeStorage.set('rowina_search_clients', clientsSearch);
  }, [clientsSearch]);

  useEffect(() => {
    if (!editingProduct) safeStorage.setJSON('rowina_draft_product', productForm);
  }, [productForm, editingProduct]);

  useEffect(() => {
    safeStorage.setJSON('rowina_draft_sale', saleForm);
    safeStorage.set('rowina_drafts_day', format(new Date(), 'yyyy-MM-dd'));
  }, [saleForm]);

  useEffect(() => {
    safeStorage.setJSON('rowina_draft_expense', expenseForm);
    safeStorage.set('rowina_drafts_day', format(new Date(), 'yyyy-MM-dd'));
  }, [expenseForm]);

  useEffect(() => {
    safeStorage.setJSON('rowina_draft_restock', restockForm);
    safeStorage.set('rowina_drafts_day', format(new Date(), 'yyyy-MM-dd'));
  }, [restockForm]);

  useEffect(() => {
    if (!editingClient) safeStorage.setJSON('rowina_draft_client', clientForm);
  }, [clientForm, editingClient]);

  useEffect(() => {
    safeStorage.setJSON('rowina_draft_client_tx', clientTransactionForm);
    safeStorage.set('rowina_drafts_day', format(new Date(), 'yyyy-MM-dd'));
  }, [clientTransactionForm]);

  useEffect(() => {
    safeStorage.setJSON('rowina_draft_quotation', quotationForm);
    safeStorage.set('rowina_drafts_day', format(new Date(), 'yyyy-MM-dd'));
  }, [quotationForm]);

  useEffect(() => {
    safeStorage.setJSON('rowina_draft_invoice', invoiceForm);
    safeStorage.set('rowina_drafts_day', format(new Date(), 'yyyy-MM-dd'));
  }, [invoiceForm]);

  useEffect(() => {
    safeStorage.setJSON('rowina_draft_alert', alertForm);
  }, [alertForm]);

  useEffect(() => {
    if (!editingStaff) {
      const { tempPassword: _omitTempPassword, ...safeDraft } = staffForm;
      safeStorage.setJSON('rowina_draft_staff', safeDraft);
    }
  }, [staffForm, editingStaff]);

  useEffect(() => {
    if (!editingStore) safeStorage.setJSON('rowina_draft_store', storeForm);
  }, [storeForm, editingStore]);

  useEffect(() => {
    const activeCreate =
      isProductModalOpen && !editingProduct ? 'product' :
      isSaleModalOpen ? 'sale' :
      isExpenseModalOpen ? 'expense' :
      isRestockModalOpen ? 'restock' :
      isAlertModalOpen ? 'alert' :
      isClientModalOpen && !editingClient ? 'client' :
      isQuotationModalOpen ? 'quotation' :
      isInvoiceModalOpen ? 'invoice' :
      isStaffModalOpen && !editingStaff ? 'staff' :
      isStoreModalOpen && !editingStore ? 'store' : '';
    safeStorage.set('rowina_open_create_modal', activeCreate);
  }, [
    isProductModalOpen,
    editingProduct,
    isSaleModalOpen,
    isExpenseModalOpen,
    isRestockModalOpen,
    isAlertModalOpen,
    isClientModalOpen,
    editingClient,
    isQuotationModalOpen,
    isInvoiceModalOpen,
    isStaffModalOpen,
    editingStaff,
    isStoreModalOpen,
    editingStore
  ]);

  // PWA Install Logic
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallButton, setShowInstallButton] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
    setIsIOS(ios);
    setIsStandalone(standalone);

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallButton(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      if (isIOS) {
        setConfirmModal({
          isOpen: true,
          title: 'INSTALL ON IOS',
          message: 'To install Rowina Audit on your iPhone/iPad: tap the share button (square with arrow) in Safari and then select "Add to Home Screen".',
          onConfirm: () => setConfirmModal(prev => ({ ...prev, isOpen: false }))
        });
      }
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowInstallButton(false);
    }
    setDeferredPrompt(null);
  };

  const closeAllModals = () => {
    setIsProductModalOpen(false);
    setIsCsvImportModalOpen(false);
    setIsSaleModalOpen(false);
    setIsExpenseModalOpen(false);
    setIsRestockModalOpen(false);
    setIsAlertModalOpen(false);
    setIsClientModalOpen(false);
    setIsClientTransactionModalOpen(false);
    setIsStaffModalOpen(false);
    setIsStoreModalOpen(false);
    setIsSupportModalOpen(false);
    if (!isMandatoryFirstTimeTour) {
      setIsTutorialOpen(false);
    }
    setIsQuotationModalOpen(false);
    setIsInvoiceModalOpen(false);
    setEditingProduct(null);
    setEditingClient(null);
    setEditingStaff(null);
    setEditingStore(null);
    setModalSearch('');
    setShowStaffPassword(false);
    setGlobalError(null);
    safeStorage.set('rowina_open_create_modal', '');
  };

  const requireAuth = (action: () => void) => {
    if (!user) {
      setAuthMode('login');
      setShowAuthScreen(true);
      return;
    }
    action();
  };

  const enterGuestMode = () => {
    safeStorage.set('rowina_guest_mode', 'true');
    setIsGuestMode(true);
    setUserRole('executive');
    setUserProfile(null);
    const savedGuest = safeStorage.getJSON<CachedAccountSnapshot>('rowina_guest_workspace', {});
    const loadedStores = Array.isArray(savedGuest.stores) && savedGuest.stores.length > 0
      ? savedGuest.stores
      : [getDefaultGuestStore()];
    setStores(loadedStores);
    setProducts(Array.isArray(savedGuest.products) ? savedGuest.products : []);
    setSales(Array.isArray(savedGuest.sales) ? savedGuest.sales : []);
    setExpenses(Array.isArray(savedGuest.expenses) ? savedGuest.expenses : []);
    setRestocks(Array.isArray(savedGuest.restocks) ? savedGuest.restocks : []);
    setClients(Array.isArray(savedGuest.clients) ? savedGuest.clients : []);
    setClientTransactions(Array.isArray(savedGuest.clientTransactions) ? savedGuest.clientTransactions : []);
    setQuotations(Array.isArray(savedGuest.quotations) ? savedGuest.quotations : []);
    setInvoices(Array.isArray(savedGuest.invoices) ? savedGuest.invoices : []);
    setAlerts(Array.isArray(savedGuest.alerts) ? savedGuest.alerts : []);
    setTriggeredAlerts(Array.isArray(savedGuest.triggeredAlerts) ? savedGuest.triggeredAlerts : []);
    if (Array.isArray(savedGuest.dailyGoals)) {
      setDailyGoals(savedGuest.dailyGoals);
    }
    setSelectedStoreId(prev =>
      prev && prev !== 'ALL' && loadedStores.some(s => s.id === prev) ? prev : loadedStores[0].id
    );
    if (activeTab === 'staff' || activeTab === 'subscription') {
      setActiveTab('portfolio');
    }
    setLoginError(null);
    setShowAuthScreen(false);
    setGlobalSuccess('Guest Mode active — browse the dashboard. Sign in to record entries.');
  };

  const getDayStats = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const daySales = sales.filter(s => normalizeDateKey(s.date) === dateStr);
    const dayExpenses = expenses.filter(e => normalizeDateKey(e.date) === dateStr);
    const dayRestocks = restocks.filter(r => normalizeDateKey(r.date) === dateStr);
    
    const revenue = round(daySales.reduce((acc, s) => acc + (s.quantity * s.sellingPrice - s.discount), 0));
    const expenseTotal = round(dayExpenses.reduce((acc, e) => acc + e.amount, 0));
    const restockCost = round(dayRestocks.reduce((acc, r) => acc + (r.quantity * r.unitCost), 0));
    
    // Use COGS (Cost of Goods Sold) for accurate profit calculation
    const cogs = round(daySales.reduce((acc, sale) => {
      const buyingPrice = sale.buyingPrice ?? products.find(p => p.id === sale.productId)?.buyingPrice ?? 0;
      return acc + (sale.quantity * buyingPrice);
    }, 0));
    
    const netProfit = round(revenue - expenseTotal - cogs);
    
    return { revenue, expenseTotal, restockCost, netProfit };
  };
  
  // Auth and User Profile Sync
  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      try {
        setUser(currentUser);
        setIsAuthReady(true);

        if (unsubscribeProfile) {
          unsubscribeProfile();
          unsubscribeProfile = null;
        }

        if (currentUser) {
          const prevUid = safeStorage.get('rowina_last_uid', '');
          const wasGuestSession = safeStorage.get('rowina_guest_mode', 'false') === 'true';
          safeStorage.remove('rowina_guest_mode');
          setIsGuestMode(false);
          setShowAuthScreen(false);
          if ((prevUid && prevUid !== currentUser.uid) || (!prevUid && wasGuestSession)) {
            if (prevUid) safeStorage.remove(`rowina_backup_cache_${prevUid}`);
            setStores([]);
            setProducts([]);
            setSales([]);
            setExpenses([]);
            setRestocks([]);
            setClients([]);
            setClientTransactions([]);
            setQuotations([]);
            setInvoices([]);
            setAlerts([]);
            setTriggeredAlerts([]);
            setStaff([]);
            setStaffAssignedPasswords({});
            setUserProfile(null);
            setOfflineSyncQueue([]);
          }
          safeStorage.set('rowina_last_uid', currentUser.uid);
          wasAuthenticatedRef.current = true;

          const userDocRef = doc(db, 'users', currentUser.uid);
          const emailDocRef = doc(db, 'users', currentUser.email?.toLowerCase() || 'unknown');

          // Sync server-side App Lock status for this user
          currentUser.getIdToken().then(async (token) => {
            try {
              const lockResp = await fetch('/api/security/lock', {
                headers: { Authorization: `Bearer ${token}` }
              });
              if (lockResp.ok) {
                const lockData = await lockResp.json();
                setAppLockConfig({
                  type: lockData.type === 'pin' || lockData.type === 'password' ? lockData.type : null,
                  configured: Boolean(lockData.configured),
                  sealedToken: lockData.sealedToken || null
                });
                setAppLockDraftType(lockData.type === 'pin' || lockData.type === 'password' ? lockData.type : null);
                if (!lockData.configured) {
                  setIsAppLocked(false);
                }
              }
            } catch {
              // ignore transient lock check error
            }
          }).catch(() => {});

          // Preserve cached role when already loaded so UI does not flicker or reset tab on refresh
          const cachedSnapshot = safeStorage.getJSON<CachedAccountSnapshot>(`rowina_backup_cache_${currentUser.uid}`, {});
          const initialRole: UserRole = cachedSnapshot.userProfile?.role || 'executive';
          setUserRole(initialRole);

          // Real-time synchronization of user profile without blocking timeouts
          unsubscribeProfile = onSnapshot(userDocRef, async (userDoc) => {
            if (userDoc.exists()) {
              const data = userDoc.data() as UserProfile & { tempPassword?: unknown };
              const effectiveRole: UserRole = data.role || 'executive';
              const effectiveOwnerId = data.ownerId || (effectiveRole === 'executive' ? currentUser.uid : undefined);
              const effectiveTutorialCompleted = data.tutorialCompleted === false ? false : true;
              const { tempPassword: legacyTempPassword, ...cleanData } = data;
              setUserProfile({
                ...cleanData,
                role: effectiveRole,
                ownerId: effectiveOwnerId,
                canViewFinancialBreakdown: data.canViewFinancialBreakdown !== false,
                canUploadLogo: effectiveRole === 'executive',
                id: userDoc.id,
                tutorialCompleted: effectiveTutorialCompleted
              });
              setUserRole(effectiveRole);

              const backfillUpdates: Record<string, any> = {};
              if (!data.role) {
                backfillUpdates.role = effectiveRole;
              }
              if (!data.ownerId && effectiveRole === 'executive') {
                backfillUpdates.ownerId = currentUser.uid;
              }
              if (legacyTempPassword !== undefined) {
                backfillUpdates.tempPassword = deleteField();
              }
              if (Object.keys(backfillUpdates).length > 0) {
                updateDoc(userDocRef, backfillUpdates).catch(err => console.warn("Failed to backfill user profile:", err));
              }
            } else {
              if (creatingProfileForUidRef.current === currentUser.uid) {
                return;
              }
              creatingProfileForUidRef.current = currentUser.uid;
              try {
                // Check if pre-authorized email configuration exists
                let emailDocData: UserProfile | null = null;
                if (currentUser.email) {
                  try {
                    const emailDoc = await getDoc(emailDocRef);
                    if (emailDoc.exists()) {
                      emailDocData = emailDoc.data() as UserProfile;
                    }
                  } catch {
                    // Email pre-auth doc check is optional
                  }
                }

                // Peek server-side staff invite metadata non-destructively before profile write
                let pendingInvite: {
                  ownerId?: string;
                  displayName?: string;
                  role?: UserRole;
                  assignedStoreIds?: string[];
                  canViewFinancialBreakdown?: boolean;
                  canUploadLogo?: boolean;
                } | null = null;
                let idToken = '';
                try {
                  idToken = await currentUser.getIdToken();
                  const invResp = await fetch('/api/staff/consume-invite', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${idToken}`
                    },
                    body: JSON.stringify({ peekOnly: true })
                  });
                  if (invResp.ok) {
                    const invJson = await invResp.json();
                    if (invJson?.found) {
                      pendingInvite = invJson;
                    }
                  }
                } catch {
                  // optional backend invite peek
                }

                const role: UserRole = emailDocData?.role || pendingInvite?.role || 'executive';
                const displayName = emailDocData?.displayName || pendingInvite?.displayName || currentUser.displayName || '';
                const assignedStoreIds = Array.isArray(emailDocData?.assignedStoreIds)
                  ? emailDocData.assignedStoreIds
                  : (Array.isArray(pendingInvite?.assignedStoreIds) ? pendingInvite.assignedStoreIds : []);
                const resolvedOwnerId = emailDocData?.ownerId || pendingInvite?.ownerId || (role === 'executive' ? currentUser.uid : undefined);
                const resolvedBreakdownPerm =
                  emailDocData?.canViewFinancialBreakdown !== undefined
                    ? emailDocData.canViewFinancialBreakdown
                    : (pendingInvite?.canViewFinancialBreakdown !== false);
                const resolvedLogoPerm = role === 'executive';

                // Omit undefined properties and never store plaintext tempPassword in Firestore
                const profilePayload: Record<string, any> = {
                  email: currentUser.email || '',
                  role,
                  displayName,
                  assignedStoreIds,
                  canViewFinancialBreakdown: resolvedBreakdownPerm,
                  canUploadLogo: resolvedLogoPerm,
                  notificationsEnabled: true,
                  lowStockSoundEnabled: true,
                  tutorialCompleted: false
                };
                if (resolvedOwnerId) {
                  profilePayload.ownerId = resolvedOwnerId;
                }

                const newProfile: UserProfile = {
                  id: currentUser.uid,
                  email: profilePayload.email,
                  role,
                  displayName,
                  assignedStoreIds,
                  ownerId: resolvedOwnerId,
                  canViewFinancialBreakdown: resolvedBreakdownPerm,
                  canUploadLogo: resolvedLogoPerm,
                  notificationsEnabled: true,
                  lowStockSoundEnabled: true,
                  tutorialCompleted: false
                };

                try {
                  await setDoc(userDocRef, profilePayload);
                  if (pendingInvite && idToken) {
                    fetch('/api/staff/consume-invite', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${idToken}`
                      },
                      body: JSON.stringify({ peekOnly: false })
                    }).catch(() => {});
                  }
                  if (emailDocData && currentUser.email) {
                    deleteDoc(emailDocRef).catch(() => {});
                  }
                } catch (err) {
                  console.warn("Failed to create initial user profile:", err);
                }
                setUserProfile(newProfile);
                setUserRole(role);
              } finally {
                if (creatingProfileForUidRef.current === currentUser.uid) {
                  creatingProfileForUidRef.current = null;
                }
              }
            }
          }, (error) => {
            console.warn("User profile realtime sync warning:", error);
          });
        } else {
          const guestActive = safeStorage.get('rowina_guest_mode', 'false') === 'true';
          setUserProfile(null);
          if (guestActive) {
            setIsGuestMode(true);
            setUserRole('executive');
            setShowAuthScreen(false);
            setStores(prev => (prev.length > 0 ? prev : [getDefaultGuestStore()]));
          } else {
            setUserRole('employee');
          }
        }
      } catch (globalAuthError) {
        console.warn("Global auth error:", globalAuthError);
      } finally {
        setIsAuthReady(true);
      }
    });

    return () => {
      if (unsubscribeProfile) unsubscribeProfile();
      unsubscribeAuth();
    };
  }, []);

  // Only clear cached user records on explicit sign-out after auth has settled
  useEffect(() => {
    if (!isAuthReady) return;
    if (!user && wasAuthenticatedRef.current) {
      const lastUid = safeStorage.get('rowina_last_uid', '');
      if (lastUid) {
        safeStorage.remove(`rowina_backup_cache_${lastUid}`);
        safeStorage.remove('rowina_last_uid');
      }
      wasAuthenticatedRef.current = false;
      setStores([]);
      setProducts([]);
      setSales([]);
      setExpenses([]);
      setRestocks([]);
      setClients([]);
      setClientTransactions([]);
      setQuotations([]);
      setInvoices([]);
      setAlerts([]);
      setTriggeredAlerts([]);
      setStaff([]);
      setStaffAssignedPasswords({});
      setUserProfile(null);
    }
  }, [isAuthReady, user]);

  // Load executive-only assigned staff passwords when viewing or editing staff
  useEffect(() => {
    if (!user?.uid || userRole !== 'executive') {
      setStaffAssignedPasswords({});
      return;
    }
    if (activeTab !== 'staff' && !isStaffModalOpen) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    let cancelled = false;
    user.getIdToken()
      .then(token =>
        fetch('/api/staff/passwords', {
          headers: { Authorization: `Bearer ${token}` }
        })
      )
      .then(async res => {
        if (!res.ok) return null;
        return res.json();
      })
      .then(data => {
        if (cancelled || !data || typeof data.passwords !== 'object' || !data.passwords) return;
        setStaffAssignedPasswords(prev => ({ ...prev, ...data.passwords }));
      })
      .catch(() => {
        // Ignore transient offline/fetch errors
      });

    return () => {
      cancelled = true;
    };
  }, [user, userRole, activeTab, isStaffModalOpen]);

  // Mirror synced account collections (or local Guest workspace) continuously so refresh/restart never loses data
  useEffect(() => {
    if (!user?.uid && !isGuestMode) return;
    const nowIso = new Date().toISOString();
    const snapshot: CachedAccountSnapshot = {
      stores,
      products,
      sales,
      expenses,
      restocks,
      clients,
      clientTransactions,
      quotations,
      invoices,
      alerts,
      triggeredAlerts,
      dailyGoals,
      staff,
      userProfile,
      updatedAt: nowIso
    };
    if (user?.uid) {
      safeStorage.setJSON(`rowina_backup_cache_${user.uid}`, snapshot);
    } else if (isGuestMode) {
      safeStorage.setJSON('rowina_guest_workspace', snapshot);
    }
    safeStorage.set('rowina_last_autosave_at', nowIso);
  }, [
    user?.uid,
    isGuestMode,
    stores,
    products,
    sales,
    expenses,
    restocks,
    clients,
    clientTransactions,
    quotations,
    invoices,
    alerts,
    triggeredAlerts,
    dailyGoals,
    staff,
    userProfile
  ]);

  const accountOwnerId = userProfile?.ownerId || user?.uid || (isGuestMode ? 'guest' : '');
  const assignedStoreIdsKey = (userProfile?.assignedStoreIds || []).join(',');
  const isProfileLoaded = Boolean(userProfile);
  const canManageBusinessLogo = userRole === 'executive' || isGuestMode;

  // Sync custom business logo key when account changes
  useEffect(() => {
    const ownerKey = accountOwnerId || user?.uid || 'default';
    const stored = safeStorage.get(`rowina_business_logo_${ownerKey}`, '') || safeStorage.get('rowina_business_logo_default', '');
    if (stored !== businessLogo && stored) {
      setBusinessLogo(stored);
    }
  }, [accountOwnerId, user?.uid]);

  const handleUploadBusinessLogo = async (file: File) => {
    if (!user) {
      setAuthMode('login');
      setShowAuthScreen(true);
      return;
    }
    if (!canManageBusinessLogo) {
      setGlobalError('Business logo upload is restricted to executives.');
      return;
    }
    try {
      setGlobalError(null);
      const dataUrl = await compressLogoImage(file);
      const ownerKey = accountOwnerId || user?.uid || 'default';
      safeStorage.set(`rowina_business_logo_${ownerKey}`, dataUrl);
      safeStorage.set('rowina_business_logo_default', dataUrl);
      setBusinessLogo(dataUrl);
      setGlobalSuccess('Business logo saved and applied to your header & receipts.');
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to load logo image.');
    }
  };

  const handleRemoveBusinessLogo = () => {
    if (!user) {
      setAuthMode('login');
      setShowAuthScreen(true);
      return;
    }
    if (!canManageBusinessLogo) {
      setGlobalError('Business logo management is restricted to executives.');
      return;
    }
    const ownerKey = accountOwnerId || user?.uid || 'default';
    safeStorage.remove(`rowina_business_logo_${ownerKey}`);
    safeStorage.remove('rowina_business_logo_default');
    setBusinessLogo('');
    setGlobalSuccess('Custom business logo removed.');
  };

  // Persist offline sync queue per signed-in user & keep refs live for background auto-sync
  useEffect(() => {
    offlineSyncQueueRef.current = offlineSyncQueue;
    const queueKey = user?.uid ? `rowina_offline_sync_queue_${user.uid}` : 'rowina_offline_sync_queue_local';
    safeStorage.setJSON(queueKey, offlineSyncQueue);
  }, [offlineSyncQueue, user?.uid]);

  useEffect(() => {
    userUidRef.current = user?.uid || null;
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    const saved = safeStorage.getJSON<OfflineSyncItem[]>(`rowina_offline_sync_queue_${user.uid}`, []);
    if (Array.isArray(saved) && saved.length > 0) {
      setOfflineSyncQueue(prev => {
        const merged = new Map<string, OfflineSyncItem>();
        saved.forEach(item => { if (item?.id) merged.set(item.id, item); });
        prev.forEach(item => { if (item?.id) merged.set(item.id, item); });
        return Array.from(merged.values());
      });
    }
  }, [user?.uid]);

  const applyOfflineWriteOps = async (ops: OfflineWriteOp[]) => {
    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((entry) => {
        const targetRef = doc(db, entry.collection, entry.id);
        if (entry.op === 'set') {
          batch.set(targetRef, entry.data, { merge: true });
        } else if (entry.op === 'update') {
          batch.set(targetRef, entry.data, { merge: true });
        } else if (entry.op === 'delete') {
          batch.delete(targetRef);
        }
      });
      await batch.commit();
    }
  };

  const flushOfflineQueue = async () => {
    if (isSyncingQueueRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const activeUid = userUidRef.current;
    const snapshotQueue = [...offlineSyncQueueRef.current];
    if (!activeUid || snapshotQueue.length === 0) return;

    isSyncingQueueRef.current = true;
    setIsSyncingQueue(true);
    let syncedCount = 0;
    const failedIds = new Set<string>();

    try {
      for (const item of snapshotQueue) {
        try {
          await withTimeout(applyOfflineWriteOps(item.ops), 8000, 'Cloud sync timed out.');
          syncedCount += 1;
        } catch (err) {
          if (isFatalFirestoreError(err)) {
            console.warn('Queued sync item rejected by Firestore:', item.label, err);
          } else {
            failedIds.add(item.id);
          }
        }
      }
      const processedIds = new Set(snapshotQueue.filter(i => !failedIds.has(i.id)).map(i => i.id));
      if (processedIds.size > 0) {
        setOfflineSyncQueue(prev => prev.filter(item => !processedIds.has(item.id)));
      }
      if (syncedCount > 0) {
        setGlobalSuccess(`Automatically synced ${syncedCount} offline ${syncedCount === 1 ? 'entry' : 'entries'} to cloud.`);
      }
    } finally {
      isSyncingQueueRef.current = false;
      setIsSyncingQueue(false);
    }
  };

  useEffect(() => {
    const syncNetworkAndFlush = () => {
      const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
      setIsOnline(onlineNow);
      if (onlineNow && userUidRef.current && offlineSyncQueueRef.current.length > 0 && !isSyncingQueueRef.current) {
        setTimeout(() => {
          flushOfflineQueue();
        }, 300);
      }
    };
    const handleOnline = () => syncNetworkAndFlush();
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleFocusOrVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncNetworkAndFlush();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocusOrVisibility);
    document.addEventListener('visibilitychange', handleFocusOrVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocusOrVisibility);
      document.removeEventListener('visibilitychange', handleFocusOrVisibility);
    };
  }, []);

  useEffect(() => {
    if (!user?.uid || offlineSyncQueue.length === 0) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    if (isOnline && !isSyncingQueueRef.current) {
      debounceTimer = setTimeout(() => {
        flushOfflineQueue();
      }, 300);
    }

    const retryInterval = setInterval(() => {
      const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
      setIsOnline(onlineNow);
      if (onlineNow && userUidRef.current && offlineSyncQueueRef.current.length > 0 && !isSyncingQueueRef.current) {
        flushOfflineQueue();
      }
    }, 8000);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(retryInterval);
    };
  }, [isOnline, user?.uid, offlineSyncQueue.length]);

  const commitOfflineFirst = async ({
    label,
    ops,
    commitPromise,
    onImmediateLocalUpdate,
  }: {
    label: string;
    ops: OfflineWriteOp[];
    commitPromise: () => Promise<any>;
    onImmediateLocalUpdate: () => void;
  }): Promise<{ queuedOffline: boolean }> => {
    // 1. Update local state & local backup snapshot immediately ("update at once after entry")
    onImmediateLocalUpdate();

    if (!user?.uid) {
      return { queuedOffline: false };
    }

    const queueId = `sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const queueEntry: OfflineSyncItem = {
      id: queueId,
      label,
      createdAt: new Date().toISOString(),
      ops,
    };

    const enqueue = () => {
      setOfflineSyncQueue(prev => [...prev.filter(item => item.id !== queueId), queueEntry]);
    };

    // 2. Fire Firestore persistent-cache write right away
    const writePromise = commitPromise();

    // Auto-clear from our visual queue once Firestore's persistentLocalCache completes server ack
    writePromise
      .then(() => {
        setOfflineSyncQueue(prev => prev.filter(item => item.id !== queueId));
      })
      .catch((err) => {
        if (isFatalFirestoreError(err)) {
          setOfflineSyncQueue(prev => prev.filter(item => item.id !== queueId));
          handleFirestoreError(err, OperationType.WRITE, ops[0]?.collection || 'unknown');
        }
      });

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueue();
      return { queuedOffline: true };
    }

    try {
      await withTimeout(writePromise, 2200, '__OFFLINE_OR_SLOW__');
      return { queuedOffline: false };
    } catch (err: any) {
      if (isFatalFirestoreError(err)) {
        throw err;
      }
      // Timeout / offline / transient disconnect: keep local state updated & queue for automatic sync later
      enqueue();
      return { queuedOffline: true };
    }
  };

  // Firestore Real-time Sync
  useEffect(() => {
    if (!isAuthReady || !user?.uid) return;

    const accountId = accountOwnerId || user.uid;
    const assignedStoreIds = assignedStoreIdsKey ? assignedStoreIdsKey.split(',').filter(Boolean) : [];

    const syncSelectedStore = (storesData: Store[]) => {
      if (storesData.length === 0) return;
      if (selectedStoreId !== 'ALL') {
        if (!storesData.find(s => s.id === selectedStoreId)) {
          setSelectedStoreId(storesData[0].id);
        }
      } else if (userRole !== 'executive') {
        setSelectedStoreId(storesData[0].id);
      }
    };

    let unsubStores: () => void = () => {};
    if (userRole === 'executive') {
      const targetOwnerIds = accountId && accountId !== user.uid ? [accountId, user.uid] : [user.uid];
      const storeQuery = targetOwnerIds.length > 1
        ? query(collection(db, 'stores'), where('userId', 'in', targetOwnerIds))
        : query(collection(db, 'stores'), where('userId', '==', targetOwnerIds[0]));

      unsubStores = onSnapshot(storeQuery, (snapshot) => {
        const storesData = snapshot.docs
          .map(d => ({ ...d.data(), id: d.id } as Store))
          .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
        setStores(storesData);
        syncSelectedStore(storesData);
      }, (err) => {
        const msg = handleFirestoreError(err, OperationType.LIST, 'stores');
        if (msg.toLowerCase().includes('permission')) {
          setGlobalError("Unable to sync stores (permission check). Refresh or sign in again.");
        }
      });
    } else if (assignedStoreIds.length > 0) {
      // Employees only have read access to their assigned store documents (get per storeId)
      const storeMap = new Map<string, Store>();
      const storeUnsubs = assignedStoreIds.map(storeId =>
        onSnapshot(doc(db, 'stores', storeId), (docSnap) => {
          if (docSnap.exists()) {
            storeMap.set(storeId, { ...docSnap.data(), id: docSnap.id } as Store);
          } else {
            storeMap.delete(storeId);
          }
          const storesData = Array.from(storeMap.values())
            .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
          setStores(storesData);
          syncSelectedStore(storesData);
        }, (err) => handleFirestoreError(err, OperationType.GET, `stores/${storeId}`))
      );
      unsubStores = () => storeUnsubs.forEach(u => u());
    } else {
      setStores([]);
    }

    const getQuery = (colName: string) => {
      const targetOwnerIds = accountId && accountId !== user.uid ? [accountId, user.uid] : [accountId];
      let baseQuery = userRole === 'executive' && targetOwnerIds.length > 1
        ? query(collection(db, colName), where('userId', 'in', targetOwnerIds))
        : query(collection(db, colName), where('userId', '==', accountId));
      if (selectedStoreId !== 'ALL') {
        return query(baseQuery, where('storeId', '==', selectedStoreId));
      }
      // If non-executive and ALL is selected, we must filter by assigned stores to satisfy rules and requirements
      if (userRole !== 'executive') {
        if (assignedStoreIds.length > 0) {
          // Firebase 'in' operator supports up to 30 values
          const limitedStoreIds = assignedStoreIds.slice(0, 30);
          return query(baseQuery, where('storeId', 'in', limitedStoreIds));
        } else {
          // No stores assigned, return a query that will yield no results for storeId
          return query(baseQuery, where('storeId', '==', 'NONE_ASSIGNED'));
        }
      }
      return baseQuery;
    };

    const unsubProducts = onSnapshot(getQuery('products'), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Product)));
    }, (err) => {
      const msg = handleFirestoreError(err, OperationType.LIST, 'products');
      if (msg.toLowerCase().includes('permission')) {
        setGlobalError("Unable to sync products (permission check). Refresh or sign in again.");
      }
    });

    const unsubSales = onSnapshot(getQuery('sales'), (snapshot) => {
      setSales(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Sale)));
    }, (err) => {
      const msg = handleFirestoreError(err, OperationType.LIST, 'sales');
      if (msg.toLowerCase().includes('permission')) {
        setGlobalError("Unable to sync sales (permission check). Refresh or sign in again.");
      }
    });

    const unsubExpenses = onSnapshot(getQuery('expenses'), (snapshot) => {
      setExpenses(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Expense)));
    }, (err) => {
      const msg = handleFirestoreError(err, OperationType.LIST, 'expenses');
      if (msg.toLowerCase().includes('permission')) {
        setGlobalError("Unable to sync expenses (permission check). Refresh or sign in again.");
      }
    });

    const unsubRestocks = onSnapshot(getQuery('restocks'), (snapshot) => {
      setRestocks(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Restock)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'restocks'));

    const unsubQuotations = onSnapshot(getQuery('quotations'), (snapshot) => {
      setQuotations(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Quotation)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'quotations'));

    const unsubInvoices = onSnapshot(getQuery('invoices'), (snapshot) => {
      setInvoices(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Invoice)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'invoices'));

    const unsubClients = onSnapshot(getQuery('clients'), (snapshot) => {
      setClients(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Client)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'clients'));

    const unsubTransactions = onSnapshot(getQuery('clientTransactions'), (snapshot) => {
      setClientTransactions(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as ClientTransaction)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'clientTransactions'));

    const unsubAlerts = onSnapshot(getQuery('alertRules'), (snapshot) => {
      setAlerts(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as AlertRule)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'alertRules'));

    const unsubTriggered = onSnapshot(getQuery('triggeredAlerts'), (snapshot) => {
      setTriggeredAlerts(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as TriggeredAlert)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'triggeredAlerts'));

    const unsubDailyGoals = onSnapshot(getQuery('dailySalesGoals'), (snapshot) => {
      setDailyGoals(snapshot.docs.map(d => ({ ...d.data(), id: d.id } as DailySalesGoal)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'dailySalesGoals'));

    let unsubStaff: () => void = () => {};
    if (userRole === 'executive' && isProfileLoaded) {
      const targetOwnerIds = accountId && accountId !== user.uid ? [accountId, user.uid] : [user.uid];
      const staffQuery = targetOwnerIds.length > 1
        ? query(collection(db, 'users'), where('ownerId', 'in', targetOwnerIds))
        : query(collection(db, 'users'), where('ownerId', '==', targetOwnerIds[0]));

      unsubStaff = onSnapshot(staffQuery, (snapshot) => {
        const userEmailLower = (user.email || '').toLowerCase();
        setStaff(snapshot.docs
          .map(d => ({ ...d.data(), id: d.id } as UserProfile))
          .filter(s => s.id !== user.uid && (s.email || '').toLowerCase() !== userEmailLower)
        );
      }, (err) => {
        const msg = handleFirestoreError(err, OperationType.LIST, 'users');
        if (msg.toLowerCase().includes('permission')) {
          setGlobalError("Unable to sync staff list (permission check). Refresh or sign in again.");
        }
      });
    } else if (userRole !== 'executive') {
      setStaff([]);
    }

    return () => {
      unsubStores();
      unsubProducts();
      unsubSales();
      unsubExpenses();
      unsubRestocks();
      unsubQuotations();
      unsubInvoices();
      unsubClients();
      unsubTransactions();
      unsubAlerts();
      unsubTriggered();
      unsubDailyGoals();
      unsubStaff();
    };
  }, [isAuthReady, user?.uid, selectedStoreId, userRole, accountOwnerId, assignedStoreIdsKey, isProfileLoaded]);

  useEffect(() => {
    safeStorage.setJSON('rowina_daily_sales_goals', dailyGoals);
  }, [dailyGoals]);

  const getGoalAmountForDate = (dateStr: string): number => {
    const goalsForDate = dailyGoals.filter(g => g.date === dateStr);
    if (goalsForDate.length === 0) return 0;
    if (selectedStoreId !== 'ALL') {
      const storeGoal = goalsForDate.find(g => g.storeId === selectedStoreId);
      return storeGoal ? Number(storeGoal.targetAmount) || 0 : 0;
    }
    const allGoal = goalsForDate.find(g => g.storeId === 'ALL');
    if (allGoal) return Number(allGoal.targetAmount) || 0;
    return round(goalsForDate.reduce((sum, g) => sum + (Number(g.targetAmount) || 0), 0));
  };

  useEffect(() => {
    setCalendarGoalInput('');
  }, [selectedDate, selectedStoreId]);

  const saveDailyGoalToCalendar = async (dateStr: string, amountStr: string, allowClear = false) => {
    if (!user) {
      setAuthMode('login');
      setShowAuthScreen(true);
      return;
    }
    if (isSavingGoal) return;
    const trimmed = amountStr.trim();
    if (trimmed === '' && !allowClear) {
      setGlobalError("Enter a sales goal amount to save.");
      return;
    }
    const numericVal = trimmed === '' ? 0 : Number(trimmed);
    if (isNaN(numericVal) || numericVal < 0) {
      setGlobalError("Daily sales goal must be 0 or greater.");
      return;
    }

    setIsSavingGoal(true);
    setGlobalError(null);
    const storeKey = selectedStoreId || 'ALL';
    const ownerId = accountOwnerId || user?.uid || 'local';
    const safeGoalId = `${ownerId}_${storeKey}_${dateStr}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

    try {
      if (trimmed === '' || numericVal === 0) {
        const result = await commitOfflineFirst({
          label: `Clear goal (${dateStr})`,
          ops: [{ op: 'delete', collection: 'dailySalesGoals', id: safeGoalId }],
          commitPromise: async () => {
            try {
              await deleteDoc(doc(db, 'dailySalesGoals', safeGoalId));
            } catch (delErr: any) {
              if (!String(delErr?.code || '').includes('not-found')) {
                throw delErr;
              }
            }
          },
          onImmediateLocalUpdate: () => {
            setDailyGoals(prev => prev.filter(g => !(g.date === dateStr && g.storeId === storeKey)));
            if (dateStr === format(new Date(), 'yyyy-MM-dd')) {
              setDailySalesGoal('');
            }
            if (dateStr === format(selectedDate, 'yyyy-MM-dd')) {
              setCalendarGoalInput('');
            }
          }
        });
        setGlobalSuccess(
          result.queuedOffline
            ? `Cleared sales goal offline — auto-syncs when online.`
            : `Cleared sales goal for ${format(parseISO(dateStr), 'MMM dd, yyyy')}.`
        );
      } else {
        const goalRecord: DailySalesGoal = {
          id: safeGoalId,
          userId: ownerId,
          storeId: storeKey,
          date: dateStr,
          targetAmount: round(numericVal),
          updatedAt: new Date().toISOString()
        };
        const { id: _ignoredId, ...payload } = goalRecord;
        const result = await commitOfflineFirst({
          label: `Sales goal (${dateStr})`,
          ops: [{ op: 'set', collection: 'dailySalesGoals', id: safeGoalId, data: payload }],
          commitPromise: () => setDoc(doc(db, 'dailySalesGoals', safeGoalId), payload),
          onImmediateLocalUpdate: () => {
            setDailyGoals(prev => [
              ...prev.filter(g => !(g.id === safeGoalId || (g.date === dateStr && g.storeId === storeKey))),
              goalRecord
            ]);
            if (dateStr === format(new Date(), 'yyyy-MM-dd')) {
              setDailySalesGoal('');
            }
            if (dateStr === format(selectedDate, 'yyyy-MM-dd')) {
              setCalendarGoalInput('');
            }
          }
        });
        setGlobalSuccess(
          result.queuedOffline
            ? `Sales goal saved offline — auto-syncs when online.`
            : `Sales goal for ${format(parseISO(dateStr), 'MMM dd, yyyy')} saved to Calendar.`
        );
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Failed to save daily sales goal";
      setGlobalError(rawMsg.toLowerCase().includes('permission') ? "Permission denied saving daily sales goal." : rawMsg);
      handleFirestoreError(err, OperationType.WRITE, 'dailySalesGoals');
    } finally {
      setIsSavingGoal(false);
    }
  };

  const handleExportFullBackup = () => {
    const exportedAt = new Date().toISOString();
    const backupPayload = {
      app: 'Rowina Audit',
      version: 1,
      exportedAt,
      account: {
        email: user?.email || '',
        uid: user?.uid || '',
        ownerId: accountOwnerId || ''
      },
      preferences: {
        currencyCode,
        theme,
        dailySalesGoal,
        selectedStoreId,
        timePeriod,
        paymentMethodFilter,
        activeTab,
        documentSubTab
      },
      data: {
        stores,
        products,
        sales,
        expenses,
        restocks,
        clients,
        clientTransactions,
        quotations,
        invoices,
        alerts,
        triggeredAlerts,
        dailyGoals
      }
    };

    const jsonString = JSON.stringify(backupPayload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rowina-full-backup-${format(new Date(), 'yyyy-MM-dd-HHmm')}.json`;
    link.click();
    URL.revokeObjectURL(url);

    safeStorage.set('rowina_last_backup_at', exportedAt);
    setGlobalSuccess('Full backup saved to your device.');
  };

  const handleRestoreBackupFile = async (file: File) => {
    if (!file || isRestoringBackup) return;
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('Backup file exceeds the 10 MB size limit.');
      }
      const text = await file.text();
      const parsed = sanitizeJsonObject(JSON.parse(text));
      const data = parsed?.data || parsed;
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid backup file structure.');
      }

      const bStores: Store[] = Array.isArray(data.stores) ? data.stores : [];
      const bProducts: Product[] = Array.isArray(data.products) ? data.products : [];
      const bSales: Sale[] = Array.isArray(data.sales) ? data.sales : [];
      const bExpenses: Expense[] = Array.isArray(data.expenses) ? data.expenses : [];
      const bRestocks: Restock[] = Array.isArray(data.restocks) ? data.restocks : [];
      const bClients: Client[] = Array.isArray(data.clients) ? data.clients : [];
      const bClientTx: ClientTransaction[] = Array.isArray(data.clientTransactions) ? data.clientTransactions : [];
      const bQuotations: Quotation[] = Array.isArray(data.quotations) ? data.quotations : [];
      const bInvoices: Invoice[] = Array.isArray(data.invoices) ? data.invoices : [];
      const bAlerts: AlertRule[] = Array.isArray(data.alerts) ? data.alerts : [];
      const bTriggered: TriggeredAlert[] = Array.isArray(data.triggeredAlerts) ? data.triggeredAlerts : [];
      const bGoals: DailySalesGoal[] = Array.isArray(data.dailyGoals) ? data.dailyGoals : [];

      const totalCount =
        bStores.length + bProducts.length + bSales.length + bExpenses.length +
        bRestocks.length + bClients.length + bClientTx.length + bQuotations.length +
        bInvoices.length + bAlerts.length + bTriggered.length + bGoals.length;

      if (totalCount === 0 && !parsed?.preferences) {
        throw new Error('This backup file does not contain any Rowina records.');
      }

      setConfirmModal({
        isOpen: true,
        title: 'RESTORE FULL BACKUP',
        message: `Restore ${totalCount} records from ${file.name}? Existing records with matching IDs will be updated and missing records will be restored.`,
        onConfirm: async () => {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          setIsRestoringBackup(true);
          setGlobalError(null);
          try {
            const prefs = parsed?.preferences;
            if (prefs && typeof prefs === 'object') {
              if (typeof prefs.currencyCode === 'string' && prefs.currencyCode.length <= 10) {
                safeStorage.set('rowina_currency_user_selected', 'true');
                setCurrencyCode(prefs.currencyCode);
              }
              if (prefs.theme === 'light' || prefs.theme === 'dark') setTheme(prefs.theme);
              if (typeof prefs.dailySalesGoal === 'string' && prefs.dailySalesGoal.length <= 32) setDailySalesGoal(prefs.dailySalesGoal);
              if (typeof prefs.selectedStoreId === 'string' && prefs.selectedStoreId.length <= 128) setSelectedStoreId(prefs.selectedStoreId);
              if (['daily', 'weekly', 'monthly', 'yearly'].includes(prefs.timePeriod)) {
                setTimePeriod(prefs.timePeriod as TimePeriod);
              }
              if (['ALL', 'Cash', 'Credit', 'Mobile Money Transfer', 'Cheque', 'Bank'].includes(prefs.paymentMethodFilter)) {
                setPaymentMethodFilter(prefs.paymentMethodFilter as PaymentMethod | 'ALL');
              }
            }

            const mergeById = <T extends { id: string }>(current: T[], incoming: T[]): T[] => {
              const map = new Map<string, T>();
              current.forEach(item => map.set(item.id, item));
              incoming.forEach(item => {
                if (item && item.id) map.set(item.id, item);
              });
              return Array.from(map.values());
            };

            if (bStores.length) setStores(prev => mergeById(prev, bStores));
            if (bProducts.length) setProducts(prev => mergeById(prev, bProducts));
            if (bSales.length) setSales(prev => mergeById(prev, bSales));
            if (bExpenses.length) setExpenses(prev => mergeById(prev, bExpenses));
            if (bRestocks.length) setRestocks(prev => mergeById(prev, bRestocks));
            if (bClients.length) setClients(prev => mergeById(prev, bClients));
            if (bClientTx.length) setClientTransactions(prev => mergeById(prev, bClientTx));
            if (bQuotations.length) setQuotations(prev => mergeById(prev, bQuotations));
            if (bInvoices.length) setInvoices(prev => mergeById(prev, bInvoices));
            if (bAlerts.length) setAlerts(prev => mergeById(prev, bAlerts));
            if (bTriggered.length) setTriggeredAlerts(prev => mergeById(prev, bTriggered));
            if (bGoals.length) setDailyGoals(prev => mergeById(prev, bGoals));

            if (user?.uid) {
              const ownerId = accountOwnerId || user.uid;
              const fallbackStoreId = bStores[0]?.id || stores[0]?.id || '';
              const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

              const sanitizeId = (rawId: string | undefined, prefix: string, idx: number) => {
                const cleaned = (rawId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
                return cleaned || `${prefix}_${Date.now()}_${idx}`;
              };

              bStores.forEach((s, idx) => {
                if (!s.name) return;
                const docId = sanitizeId(s.id, 'store', idx);
                ops.push(batch =>
                  batch.set(doc(db, 'stores', docId), {
                    userId: ownerId,
                    name: String(s.name).slice(0, 100),
                    location: String(s.location || '').slice(0, 200),
                    createdAt: s.createdAt || new Date().toISOString()
                  })
                );
              });

              bProducts.forEach((p, idx) => {
                const storeId = p.storeId || fallbackStoreId;
                if (!p.name || !storeId) return;
                const docId = sanitizeId(p.id, 'prod', idx);
                ops.push(batch =>
                  batch.set(doc(db, 'products', docId), {
                    userId: ownerId,
                    storeId,
                    name: String(p.name).slice(0, 100),
                    category: String(p.category || 'General').slice(0, 50),
                    unit: String(p.unit || 'pcs').slice(0, 20),
                    stockQuantity: Number(p.stockQuantity) || 0,
                    buyingPrice: Number(p.buyingPrice) || 0,
                    sellingPrice: Number(p.sellingPrice) || 0,
                    lowStockThreshold: Number(p.lowStockThreshold ?? 5)
                  })
                );
              });

              bSales.forEach((s, idx) => {
                const storeId = s.storeId || fallbackStoreId;
                if (!s.productId || !storeId || !(Number(s.quantity) > 0)) return;
                const docId = sanitizeId(s.id, 'sale', idx);
                const salePayload: Record<string, any> = {
                  userId: ownerId,
                  storeId,
                  date: s.date || format(new Date(), 'yyyy-MM-dd'),
                  productId: s.productId,
                  quantity: Number(s.quantity),
                  sellingPrice: Number(s.sellingPrice) || 0,
                  buyingPrice: Number(s.buyingPrice) || 0,
                  discount: Number(s.discount) || 0,
                  paymentMethod: String(s.paymentMethod || 'Cash').slice(0, 50)
                };
                if (typeof s.customerId === 'string' && s.customerId.trim()) {
                  salePayload.customerId = s.customerId.trim().slice(0, 64);
                }
                if (typeof s.customerName === 'string' && s.customerName.trim()) {
                  salePayload.customerName = s.customerName.trim().slice(0, 120);
                }
                if (typeof s.customerPhone === 'string' && s.customerPhone.trim()) {
                  salePayload.customerPhone = s.customerPhone.trim().slice(0, 32);
                }
                if (typeof s.receiptNumber === 'string' && s.receiptNumber.trim()) {
                  salePayload.receiptNumber = s.receiptNumber.trim().slice(0, 64);
                }
                ops.push(batch => batch.set(doc(db, 'sales', docId), salePayload));
              });

              bExpenses.forEach((e, idx) => {
                const storeId = e.storeId || fallbackStoreId;
                if (!e.description || !storeId) return;
                const docId = sanitizeId(e.id, 'exp', idx);
                ops.push(batch =>
                  batch.set(doc(db, 'expenses', docId), {
                    userId: ownerId,
                    storeId,
                    date: e.date || format(new Date(), 'yyyy-MM-dd'),
                    description: String(e.description).slice(0, 200),
                    category: String(e.category || 'Other').slice(0, 50),
                    amount: Number(e.amount) || 0
                  })
                );
              });

              bRestocks.forEach((r, idx) => {
                const storeId = r.storeId || fallbackStoreId;
                if (!r.productId || !storeId || !(Number(r.quantity) > 0)) return;
                const docId = sanitizeId(r.id, 'rst', idx);
                ops.push(batch =>
                  batch.set(doc(db, 'restocks', docId), {
                    userId: ownerId,
                    storeId,
                    date: r.date || format(new Date(), 'yyyy-MM-dd'),
                    productId: r.productId,
                    quantity: Number(r.quantity),
                    unitCost: Number(r.unitCost) || 0
                  })
                );
              });

              bClients.forEach((c, idx) => {
                const storeId = c.storeId || fallbackStoreId;
                if (!c.name || !storeId) return;
                const docId = sanitizeId(c.id, 'cli', idx);
                const existingClient = clients.find(cur => cur.id === docId);
                ops.push(batch =>
                  batch.set(doc(db, 'clients', docId), {
                    userId: ownerId,
                    storeId,
                    name: String(c.name).slice(0, 100),
                    phone: String(c.phone || 'N/A').slice(0, 20),
                    totalDebt: Number(c.totalDebt) || 0,
                    createdAt: existingClient?.createdAt || c.createdAt || format(new Date(), 'yyyy-MM-dd')
                  })
                );
              });

              bClientTx.forEach((t, idx) => {
                const storeId = t.storeId || fallbackStoreId;
                if (!t.clientId || !storeId) return;
                const docId = sanitizeId(t.id, 'ctx', idx);
                const txPayload: Record<string, any> = {
                  userId: ownerId,
                  storeId,
                  clientId: t.clientId,
                  date: t.date || format(new Date(), 'yyyy-MM-dd'),
                  type: t.type === 'PAYMENT' ? 'PAYMENT' : 'CREDIT',
                  amount: Number(t.amount) || 0,
                  description: String(t.description || '').slice(0, 500)
                };
                if (t.productId) txPayload.productId = t.productId;
                if (t.quantity !== undefined) txPayload.quantity = Number(t.quantity);
                ops.push(batch => batch.set(doc(db, 'clientTransactions', docId), txPayload));
              });

              bQuotations.forEach((q, idx) => {
                const storeId = q.storeId || fallbackStoreId;
                if (!q.clientName || !storeId) return;
                const docId = sanitizeId(q.id, 'quo', idx);
                ops.push(batch =>
                  batch.set(doc(db, 'quotations', docId), {
                    userId: ownerId,
                    storeId,
                    clientId: q.clientId || '',
                    clientName: String(q.clientName).slice(0, 100),
                    date: q.date || format(new Date(), 'yyyy-MM-dd'),
                    items: Array.isArray(q.items) ? q.items : [],
                    totalAmount: Number(q.totalAmount) || 0,
                    status: q.status || 'Draft'
                  })
                );
              });

              bInvoices.forEach((inv, idx) => {
                const storeId = inv.storeId || fallbackStoreId;
                if (!inv.clientName || !storeId) return;
                const docId = sanitizeId(inv.id, 'inv', idx);
                ops.push(batch =>
                  batch.set(doc(db, 'invoices', docId), {
                    userId: ownerId,
                    storeId,
                    clientId: inv.clientId || '',
                    clientName: String(inv.clientName).slice(0, 100),
                    date: inv.date || format(new Date(), 'yyyy-MM-dd'),
                    items: Array.isArray(inv.items) ? inv.items : [],
                    totalAmount: Number(inv.totalAmount) || 0,
                    paidAmount: Number(inv.paidAmount) || 0,
                    status: inv.status || 'Pending'
                  })
                );
              });

              bAlerts.forEach((a, idx) => {
                const storeId = a.storeId || fallbackStoreId;
                if (!a.name || !storeId) return;
                const docId = sanitizeId(a.id, 'alr', idx);
                const payload: Record<string, any> = {
                  userId: ownerId,
                  storeId,
                  name: String(a.name).slice(0, 100),
                  type: String(a.type || 'LOW_STOCK').slice(0, 50),
                  threshold: Number(a.threshold) || 0,
                  isActive: Boolean(a.isActive),
                  createdAt: a.createdAt || new Date().toISOString()
                };
                if (a.targetId) payload.targetId = a.targetId;
                ops.push(batch => batch.set(doc(db, 'alertRules', docId), payload));
              });

              bGoals.forEach((g, idx) => {
                if (!g.date) return;
                const storeKey = g.storeId || 'ALL';
                const goalId = `${ownerId}_${storeKey}_${g.date}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || `goal_${idx}`;
                ops.push(batch =>
                  batch.set(doc(db, 'dailySalesGoals', goalId), {
                    userId: ownerId,
                    storeId: storeKey,
                    date: g.date,
                    targetAmount: Math.max(0, Number(g.targetAmount) || 0),
                    updatedAt: g.updatedAt || new Date().toISOString()
                  })
                );
              });

              for (let i = 0; i < ops.length; i += 400) {
                const batch = writeBatch(db);
                ops.slice(i, i + 400).forEach(op => op(batch));
                if (typeof navigator !== 'undefined' && !navigator.onLine) {
                  batch.commit().catch(() => {});
                } else {
                  await Promise.race([
                    batch.commit(),
                    new Promise<void>((resolve) => setTimeout(resolve, 3500))
                  ]);
                }
              }
            }

            setGlobalSuccess(
              typeof navigator !== 'undefined' && !navigator.onLine
                ? `Restored ${totalCount} records offline — will sync to cloud when connected.`
                : `Restored ${totalCount} records from backup.`
            );
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to restore backup.';
            setGlobalError(msg);
          } finally {
            setIsRestoringBackup(false);
          }
        }
      });
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Could not read backup file.');
    }
  };

  // Test Connection
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. ");
        }
      }
    }
    testConnection();
  }, []);

  // Calculations
  const stats = useMemo(() => {
    const calculateStatsForPeriod = (startDate: Date, endDate: Date) => {
      const periodSales = sales.filter(s => {
        const d = parseISO(s.date);
        const matchesDate = d >= startDate && d <= endDate;
        const matchesPayment = paymentMethodFilter === 'ALL' || s.paymentMethod === paymentMethodFilter;
        return matchesDate && matchesPayment;
      });
      const periodExpenses = expenses.filter(e => {
        const d = parseISO(e.date);
        return d >= startDate && d <= endDate;
      });

      const grossSales = round(periodSales.reduce((acc, sale) => acc + (sale.quantity * sale.sellingPrice), 0));
      const totalDiscounts = round(periodSales.reduce((acc, sale) => acc + (sale.discount || 0), 0));
      const revenue = round(periodSales.reduce((acc, sale) => acc + (sale.quantity * sale.sellingPrice - sale.discount), 0));
      const cogs = round(periodSales.reduce((acc, sale) => {
        const buyingPrice = sale.buyingPrice ?? products.find(p => p.id === sale.productId)?.buyingPrice ?? 0;
        return acc + (sale.quantity * buyingPrice);
      }, 0));
      const grossProfit = round(revenue - cogs);
      const totalExpenses = round(periodExpenses.reduce((acc, exp) => acc + exp.amount, 0));
      const netProfit = round(grossProfit - totalExpenses);
      const margin = revenue > 0 ? round((netProfit / revenue) * 100) : 0;

      const paymentTotals = new Map<string, { total: number; count: number }>();
      periodSales.forEach(sale => {
        const method = sale.paymentMethod || 'Cash';
        const saleTotal = sale.quantity * sale.sellingPrice - sale.discount;
        const existing = paymentTotals.get(method) || { total: 0, count: 0 };
        paymentTotals.set(method, {
          total: round(existing.total + saleTotal),
          count: existing.count + 1
        });
      });
      const paymentBreakdown = Array.from(paymentTotals.entries())
        .map(([method, data]) => ({ method, ...data }))
        .sort((a, b) => b.total - a.total);

      const expenseCategoryTotals = new Map<string, { total: number; count: number }>();
      periodExpenses.forEach(exp => {
        const category = exp.category || 'Other';
        const existing = expenseCategoryTotals.get(category) || { total: 0, count: 0 };
        expenseCategoryTotals.set(category, {
          total: round(existing.total + exp.amount),
          count: existing.count + 1
        });
      });
      const expenseCategoryBreakdown = Array.from(expenseCategoryTotals.entries())
        .map(([category, data]) => ({ category, ...data }))
        .sort((a, b) => b.total - a.total);

      const salesCount = periodSales.length;
      const unitsSold = round(periodSales.reduce((acc, s) => acc + s.quantity, 0));
      const avgSaleValue = salesCount > 0 ? round(revenue / salesCount) : 0;
      const expensesCount = periodExpenses.length;
      const avgExpenseValue = expensesCount > 0 ? round(totalExpenses / expensesCount) : 0;
      const totalOutflow = round(totalExpenses + cogs);

      return {
        revenue,
        grossProfit,
        totalExpenses,
        netProfit,
        margin,
        breakdown: {
          grossSales,
          totalDiscounts,
          cogs,
          salesCount,
          unitsSold,
          avgSaleValue,
          expensesCount,
          avgExpenseValue,
          totalOutflow,
          paymentBreakdown,
          expenseCategoryBreakdown
        }
      };
    };

    const now = new Date();
    let currentStart: Date;
    let previousStart: Date;
    let previousEnd: Date;

    switch (timePeriod) {
      case 'daily':
        currentStart = startOfDay(now);
        previousStart = startOfDay(subDays(now, 1));
        previousEnd = endOfDay(subDays(now, 1));
        break;
      case 'weekly':
        currentStart = subDays(now, 7);
        previousStart = subDays(now, 14);
        previousEnd = subDays(now, 7);
        break;
      case 'monthly':
        currentStart = subMonths(now, 1);
        previousStart = subMonths(now, 2);
        previousEnd = subMonths(now, 1);
        break;
      case 'yearly':
        currentStart = subYears(now, 1);
        previousStart = subYears(now, 2);
        previousEnd = subYears(now, 1);
        break;
      default:
        currentStart = subDays(now, 7);
        previousStart = subDays(now, 14);
        previousEnd = subDays(now, 7);
    }

    const current = calculateStatsForPeriod(currentStart, now);
    const previous = calculateStatsForPeriod(previousStart, previousEnd);

    const calculateTrend = (curr: number, prev: number) => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      return ((curr - prev) / prev) * 100;
    };

    return {
      current,
      trends: {
        revenue: calculateTrend(current.revenue, previous.revenue),
        expenses: calculateTrend(current.totalExpenses, previous.totalExpenses),
        grossProfit: calculateTrend(current.grossProfit, previous.grossProfit),
        netProfit: calculateTrend(current.netProfit, previous.netProfit),
        margin: current.margin - previous.margin // Percentage point difference
      }
    };
  }, [sales, products, expenses, timePeriod, paymentMethodFilter]);

  // Alert Logic
  useEffect(() => {
    if (products.length === 0 && sales.length === 0) return;
    if (userProfile?.notificationsEnabled === false) return;

    const newTriggered: TriggeredAlert[] = [];
    const now = new Date();
    const nowIso = now.toISOString();

    alerts.filter(a => a.isActive).forEach(alert => {
      if (alert.type === 'LOW_STOCK') {
        const product = products.find(p => p.id === alert.targetId);
        if (product && product.stockQuantity <= alert.threshold) {
          const alreadyTriggered = triggeredAlerts.some(ta => ta.ruleId === alert.id && ta.message.includes(product.name));
          if (!alreadyTriggered) {
            newTriggered.push({
              id: Math.random().toString(36).substr(2, 9),
              userId: userProfile?.ownerId || user?.uid || (isGuestMode ? 'guest' : ''),
              storeId: alert.storeId,
              ruleId: alert.id,
              message: `CRITICAL: ${product.name} stock reached ${product.stockQuantity} (Threshold: ${alert.threshold})`,
              timestamp: nowIso,
              isRead: false
            });
          }
        }
      } else if (alert.type === 'SALES_TARGET') {
        const totalSales = sales.reduce((acc, s) => acc + (s.quantity * s.sellingPrice - s.discount), 0);
        if (totalSales >= alert.threshold) {
          const alreadyTriggered = triggeredAlerts.some(ta => ta.ruleId === alert.id);
          if (!alreadyTriggered) {
            newTriggered.push({
              id: Math.random().toString(36).substr(2, 9),
              userId: userProfile?.ownerId || user?.uid || (isGuestMode ? 'guest' : ''),
              storeId: alert.storeId,
              ruleId: alert.id,
              message: `OBJECTIVE REACHED: Sales target of ${f(alert.threshold)} achieved! Current: ${f(totalSales)}`,
              timestamp: nowIso,
              isRead: false
            });
          }
        }
      } else if (alert.type === 'PROFIT_MARGIN') {
        if (stats.current.margin < alert.threshold && stats.current.revenue > 0) {
          const alreadyTriggered = triggeredAlerts.some(ta => ta.ruleId === alert.id && format(parseISO(ta.timestamp), 'yyyy-MM-dd') === format(now, 'yyyy-MM-dd'));
          if (!alreadyTriggered) {
            newTriggered.push({
              id: Math.random().toString(36).substr(2, 9),
              userId: userProfile?.ownerId || user?.uid || (isGuestMode ? 'guest' : ''),
              storeId: alert.storeId,
              ruleId: alert.id,
              message: `MARGIN ALERT: Current profit margin (${stats.current.margin.toFixed(1)}%) is below threshold (${alert.threshold}%)`,
              timestamp: nowIso,
              isRead: false
            });
          }
        }
      } else if (alert.type === 'SALES_VELOCITY') {
        const product = products.find(p => p.id === alert.targetId);
        if (product) {
          const last24h = subDays(now, 1);
          const productSalesLast24h = sales.filter(s => {
            const d = parseISO(s.date);
            return s.productId === product.id && d >= last24h;
          }).reduce((acc, s) => acc + s.quantity, 0);

          if (productSalesLast24h >= alert.threshold) {
            const alreadyTriggered = triggeredAlerts.some(ta => ta.ruleId === alert.id && ta.message.includes(product.name) && (now.getTime() - parseISO(ta.timestamp).getTime() < 3600000)); // Once per hour
            if (!alreadyTriggered) {
              newTriggered.push({
                id: Math.random().toString(36).substr(2, 9),
                userId: userProfile?.ownerId || user?.uid || (isGuestMode ? 'guest' : ''),
                storeId: alert.storeId,
                ruleId: alert.id,
                message: `VELOCITY ALERT: ${product.name} is selling fast! ${productSalesLast24h} units sold in last 24h.`,
                timestamp: nowIso,
                isRead: false
              });
            }
          }
        }
      }
    });

    // Integrated Low Stock Threshold on Product level
    products.forEach(product => {
      if (product.lowStockThreshold !== undefined && product.stockQuantity <= product.lowStockThreshold) {
        const alreadyTriggered = triggeredAlerts.some(ta => ta.ruleId === 'manual-stock' && ta.message.includes(product.name));
        if (!alreadyTriggered) {
          newTriggered.push({
            id: `stock-${product.id}-${Date.now()}`,
            userId: userProfile?.ownerId || user?.uid || (isGuestMode ? 'guest' : ''),
            storeId: product.storeId,
            ruleId: 'manual-stock',
            message: `STOCK ALERT: ${product.name} is low (${product.stockQuantity} ${product.unit} left). Threshold set at ${product.lowStockThreshold}.`,
            timestamp: nowIso,
            isRead: false
          });
        }
      }
    });

    if (newTriggered.length > 0) {
      // Play subtle audible sound alert if enabled (default enabled)
      if (userProfile?.lowStockSoundEnabled !== false && newTriggered.some(a => a.ruleId === 'manual-stock')) {
        playLowStockAlertSound();
      }

      newTriggered.forEach(alert => {
        // Send actual browser device notification if enabled
        if (userProfile?.externalNotificationsEnabled && "Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("Rowina Audit Surveillance", {
              body: alert.message,
              icon: "/favicon.ico"
            });
          } catch (e) {
            console.error("Failed to display device notification", e);
          }
        }
      });

      if (!user?.uid) {
        setTriggeredAlerts(prev => [...prev, ...newTriggered]);
        return;
      }

      const batch = writeBatch(db);
      newTriggered.forEach(alert => {
        const alertRef = doc(collection(db, 'triggeredAlerts'));
        batch.set(alertRef, alert);
      });
      batch.commit().catch(err => handleFirestoreError(err, OperationType.CREATE, 'triggeredAlerts'));
    }
  }, [products, sales, alerts, stats, isGuestMode, user?.uid]);

  const chartData = useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = subDays(new Date(), i);
      return format(date, 'yyyy-MM-dd');
    }).reverse();

    return last7Days.map(date => {
      const daySales = sales
        .filter(s => s.date === date && (paymentMethodFilter === 'ALL' || s.paymentMethod === paymentMethodFilter))
        .reduce((acc, s) => acc + (s.quantity * s.sellingPrice - s.discount), 0);
      const dayExpenses = expenses
        .filter(e => e.date === date)
        .reduce((acc, e) => acc + e.amount, 0);
      return {
        name: format(parseISO(date), 'MMM dd'),
        sales: daySales,
        expenses: dayExpenses,
      };
    });
  }, [sales, expenses, paymentMethodFilter]);

  // Handlers
  const generateAiStockInsights = async () => {
    if (isGeneratingAi) return;

    const lowStockProducts = products.filter(p => (p.lowStockThreshold !== undefined && p.stockQuantity <= p.lowStockThreshold) || p.stockQuantity <= 5);
    if (lowStockProducts.length === 0) {
      setGlobalError("Inventory healthy. No critical low stock detected.");
      return;
    }

    setIsGeneratingAi(true);
    setGlobalError(null);
    try {
      const idToken = user ? await user.getIdToken() : '';
      const response = await fetch('/api/gemini/stock-insights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          lowStockProducts: lowStockProducts.map(p => ({
            name: p.name,
            stockQuantity: p.stockQuantity,
            unit: p.unit,
            lowStockThreshold: p.lowStockThreshold ?? 5,
            category: p.category,
          })),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "AI Neural Link failed. Check configuration.");
      }

      const insight = {
        id: Math.random().toString(36).substr(2, 9),
        text: data?.text || "Strategic data stream interrupted. Please retry signal.",
        type: 'stock' as const,
        timestamp: new Date().toISOString()
      };

      setAiInsights(prev => [insight, ...prev].slice(0, 5));
    } catch (err) {
      console.error("AI Generation Error:", err);
      setGlobalError(err instanceof Error ? err.message : "AI Neural Link failed. Check configuration.");
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleAddProduct = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const trimmedName = (productForm.name || '').trim();
      if (!trimmedName) {
        throw new Error("Product Name is required.");
      }
      if (trimmedName.length > 100) {
        throw new Error("Product Name is too long (maximum 100 characters).");
      }

      const buyingPriceVal = Number(productForm.buyingPrice) || 0;
      const sellingPriceVal = Number(productForm.sellingPrice) || 0;
      const stockQtyVal = Number(productForm.stockQuantity) || 0;
      const lowStockThreshVal = Number(productForm.lowStockThreshold) || 0;

      if (isNaN(buyingPriceVal) || isNaN(sellingPriceVal) || isNaN(stockQtyVal) || isNaN(lowStockThreshVal)) {
        throw new Error("Invalid numeric values detected in product data.");
      }

      if (buyingPriceVal < 0 || sellingPriceVal < 0) {
        throw new Error("Prices cannot be negative.");
      }
      if (buyingPriceVal > 1000000000 || sellingPriceVal > 1000000000) {
        throw new Error("Price exceeds logical limits (max 1,000,000,000).");
      }
      if (stockQtyVal < 0) {
        throw new Error("Initial stock cannot be negative.");
      }
      if (stockQtyVal > 1000000) {
        throw new Error("Initial stock exceeds logical limits (max 1,000,000).");
      }

      const storeId = selectedStoreId === 'ALL' ? (editingProduct?.storeId || stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");

      const ownerId = accountOwnerId || user?.uid || (isGuestMode ? 'guest' : '');
      if (!ownerId) throw new Error("User identity not verified.");

      const payload = {
        name: trimmedName,
        category: ((productForm.category || 'General').trim() || 'General').slice(0, 50),
        unit: ((productForm.unit || 'pcs').trim() || 'pcs').slice(0, 20),
        userId: editingProduct?.userId || ownerId,
        storeId,
        stockQuantity: stockQtyVal,
        buyingPrice: buyingPriceVal,
        sellingPrice: sellingPriceVal,
        lowStockThreshold: lowStockThreshVal
      };

      if (editingProduct) {
        const docRef = doc(db, 'products', editingProduct.id);
        const updatedId = editingProduct.id;
        const result = await commitOfflineFirst({
          label: `Update product: ${trimmedName}`,
          ops: [{ op: 'update', collection: 'products', id: updatedId, data: payload }],
          commitPromise: () => updateDoc(docRef, payload),
          onImmediateLocalUpdate: () => {
            setProducts(prev => prev.map(p => p.id === updatedId ? { ...payload, id: updatedId } as Product : p));
            setEditingProduct(null);
          }
        });
        setGlobalSuccess(result.queuedOffline ? `Product "${trimmedName}" updated offline — auto-syncs when online.` : `Product "${trimmedName}" updated.`);
      } else {
        const colRef = collection(db, 'products');
        const newDocRef = doc(colRef);
        const result = await commitOfflineFirst({
          label: `Add product: ${trimmedName}`,
          ops: [{ op: 'set', collection: 'products', id: newDocRef.id, data: payload }],
          commitPromise: () => setDoc(newDocRef, payload),
          onImmediateLocalUpdate: () => {
            setProducts(prev => [...prev.filter(p => p.id !== newDocRef.id), { ...payload, id: newDocRef.id } as Product]);
          }
        });
        setGlobalSuccess(result.queuedOffline ? `Product "${trimmedName}" added offline — auto-syncs when online.` : `Product "${trimmedName}" added.`);
      }
      if (!editingProduct) {
        const fresh = getDefaultProductForm();
        setProductForm(fresh);
        safeStorage.remove('rowina_draft_product');
      }
      safeStorage.set('rowina_open_create_modal', '');
      setIsProductModalOpen(false);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Failed to save product";
      setGlobalError(rawMsg.toLowerCase().includes('permission') ? "Permission denied saving product. Check your store access or sign in again." : rawMsg);
      handleFirestoreError(err, editingProduct ? OperationType.UPDATE : OperationType.CREATE, 'products');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImportCsvStock = async (rows: CsvPreviewRow[], targetStoreId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    setGlobalSuccess(null);
    try {
      const ownerId = accountOwnerId || user?.uid || (isGuestMode ? 'guest' : '');
      if (!ownerId) throw new Error("User identity not verified.");
      if (!targetStoreId) throw new Error("Please select or create a store first.");

      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const createsByKey = new Map<string, {
        name: string;
        category: string;
        unit: string;
        stockQuantity: number;
        buyingPrice: number;
        sellingPrice: number;
        lowStockThreshold: number;
      }>();
      const updatesByProductId = new Map<string, {
        product: Product;
        addedQuantity: number;
        buyingPrice: number;
        sellingPrice?: number;
        unit?: string;
      }>();
      const restockEntries: Array<{ productId: string; quantity: number; unitCost: number }> = [];

      // Pass 1: aggregate all new items to create first so out-of-order restocks never miss createsByKey
      for (const row of rows) {
        if (row.action !== 'create') continue;
        const key = row.name.trim().toLowerCase();
        const existingCreate = createsByKey.get(key);
        if (existingCreate) {
          existingCreate.stockQuantity += row.quantity;
          existingCreate.buyingPrice = row.buyingPrice;
          if (!row.sellingPriceAuto) {
            existingCreate.sellingPrice = row.sellingPrice;
          }
          if ((!existingCreate.unit || existingCreate.unit === 'pcs') && row.unit) {
            existingCreate.unit = row.unit.slice(0, 20);
          }
        } else {
          createsByKey.set(key, {
            name: row.name.trim().slice(0, 100),
            category: (row.category || 'General').slice(0, 50),
            unit: (row.unit || 'pcs').slice(0, 20),
            stockQuantity: row.quantity,
            buyingPrice: row.buyingPrice,
            sellingPrice: row.sellingPrice,
            lowStockThreshold: row.lowStockThreshold
          });
        }
      }

      // Pass 2: process all restock rows against existing products or newly created CSV items
      for (const row of rows) {
        if (row.action !== 'restock') continue;
        const key = row.name.trim().toLowerCase();
        if (row.matchedProduct) {
          const existing = updatesByProductId.get(row.matchedProduct.id);
          const candidateUnit = !row.matchedProduct.unit && row.unit ? row.unit.slice(0, 20) : undefined;
          if (existing) {
            existing.addedQuantity += row.quantity;
            existing.buyingPrice = row.buyingPrice;
            if (!row.sellingPriceAuto) {
              existing.sellingPrice = row.sellingPrice;
            }
            if (candidateUnit && !existing.unit) {
              existing.unit = candidateUnit;
            }
          } else {
            updatesByProductId.set(row.matchedProduct.id, {
              product: row.matchedProduct,
              addedQuantity: row.quantity,
              buyingPrice: row.buyingPrice,
              sellingPrice: row.sellingPriceAuto ? undefined : row.sellingPrice,
              unit: candidateUnit
            });
          }
          if (row.quantity > 0) {
            restockEntries.push({
              productId: row.matchedProduct.id,
              quantity: row.quantity,
              unitCost: row.buyingPrice
            });
          }
        } else if (createsByKey.has(key)) {
          const pending = createsByKey.get(key)!;
          pending.stockQuantity += row.quantity;
          pending.buyingPrice = row.buyingPrice;
          if (!row.sellingPriceAuto) {
            pending.sellingPrice = row.sellingPrice;
          }
        }
      }

      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      const queueOps: OfflineWriteOp[] = [];
      const createdProductsLocal: Product[] = [];
      const updatedProductsMap = new Map<string, Partial<Product>>();
      const createdRestocksLocal: Restock[] = [];

      for (const item of createsByKey.values()) {
        const newDocRef = doc(collection(db, 'products'));
        const prodPayload = {
          userId: ownerId,
          storeId: targetStoreId,
          ...item
        };
        ops.push((batch) => batch.set(newDocRef, prodPayload));
        queueOps.push({ op: 'set', collection: 'products', id: newDocRef.id, data: prodPayload });
        createdProductsLocal.push({ ...prodPayload, id: newDocRef.id } as Product);
      }

      for (const entry of updatesByProductId.values()) {
        const prodRef = doc(db, 'products', entry.product.id);
        const updatePayload: Record<string, any> = {
          stockQuantity: entry.product.stockQuantity + entry.addedQuantity,
          buyingPrice: entry.buyingPrice
        };
        if (entry.sellingPrice !== undefined) {
          updatePayload.sellingPrice = entry.sellingPrice;
        }
        if (entry.unit) {
          updatePayload.unit = entry.unit;
        }
        ops.push((batch) => batch.update(prodRef, updatePayload));
        queueOps.push({ op: 'update', collection: 'products', id: entry.product.id, data: updatePayload });
        updatedProductsMap.set(entry.product.id, updatePayload);
      }

      for (const entry of restockEntries) {
        const restockRef = doc(collection(db, 'restocks'));
        const restockPayload = {
          userId: ownerId,
          storeId: targetStoreId,
          date: todayStr,
          productId: entry.productId,
          quantity: entry.quantity,
          unitCost: entry.unitCost
        };
        ops.push((batch) => batch.set(restockRef, restockPayload));
        queueOps.push({ op: 'set', collection: 'restocks', id: restockRef.id, data: restockPayload });
        createdRestocksLocal.push({ ...restockPayload, id: restockRef.id } as Restock);
      }

      if (ops.length === 0) {
        throw new Error("No valid stock changes to import.");
      }

      const result = await commitOfflineFirst({
        label: `CSV Import (${createsByKey.size} new, ${updatesByProductId.size} restocked)`,
        ops: queueOps,
        commitPromise: async () => {
          for (let i = 0; i < ops.length; i += 400) {
            const chunk = ops.slice(i, i + 400);
            const batch = writeBatch(db);
            chunk.forEach((op) => op(batch));
            await batch.commit();
          }
        },
        onImmediateLocalUpdate: () => {
          setProducts(prev => [
            ...prev.map(p => updatedProductsMap.has(p.id) ? { ...p, ...updatedProductsMap.get(p.id) } : p),
            ...createdProductsLocal
          ]);
          if (createdRestocksLocal.length > 0) {
            setRestocks(prev => [...prev, ...createdRestocksLocal]);
          }
        }
      });

      setGlobalSuccess(
        result.queuedOffline
          ? `Imported ${createsByKey.size} new and restocked ${updatesByProductId.size} items offline — auto-syncs when online.`
          : `Imported ${createsByKey.size} new and restocked ${updatesByProductId.size} existing items.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to import CSV stock";
      setGlobalError(msg);
      handleFirestoreError(err, OperationType.CREATE, 'products');
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddSale = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      if (!saleForm.productId) throw new Error("Please select a product.");
      const product = products.find(p => p.id === saleForm.productId);
      if (!product) throw new Error("Product not found.");
      
      const qtyVal = Number(saleForm.quantity);
      const discountVal = Number(saleForm.discount) || 0;

      if (isNaN(qtyVal) || qtyVal <= 0) {
        throw new Error("Quantity must be a valid number greater than 0.");
      }
      if (qtyVal > product.stockQuantity) {
        throw new Error(`Insufficient stock. Available: ${product.stockQuantity}`);
      }
      if (qtyVal > 1000000) {
        throw new Error("Sale quantity exceeds logical limits.");
      }
      if (isNaN(discountVal) || discountVal < 0) {
        throw new Error("Discount cannot be negative.");
      }
      
      const totalPrice = qtyVal * product.sellingPrice;
      if (discountVal > totalPrice) {
        throw new Error("Discount cannot exceed total sale value.");
      }

      const storeId = selectedStoreId === 'ALL' ? (product.storeId || stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");
      
      const ownerId = product.userId || accountOwnerId || user?.uid || (isGuestMode ? 'guest' : '');
      if (!ownerId) throw new Error("User identity not verified.");

      const batch = writeBatch(db);
      const newSaleDocRef = doc(collection(db, 'sales'));
      
      const sellingPriceValue = Number(product.sellingPrice) || 0;
      const buyingPriceValue = Number(product.buyingPrice) || 0;

      const recordedDate = normalizeDateKey(saleForm.date) || format(new Date(), 'yyyy-MM-dd');
      const trimmedCustomerName = (saleForm.customerName || '').trim().slice(0, 120);
      const trimmedCustomerPhone = (saleForm.customerPhone || '').trim().slice(0, 32);
      const generatedCustomerId = generateCustomerCode();
      const generatedReceiptNumber = generateReceiptCode(recordedDate);
      const saleData: Omit<Sale, 'id'> = { 
        userId: ownerId,
        storeId,
        date: recordedDate,
        productId: product.id,
        quantity: qtyVal,
        sellingPrice: sellingPriceValue,
        buyingPrice: buyingPriceValue,
        discount: discountVal,
        paymentMethod: (saleForm.paymentMethod || 'Cash') as PaymentMethod,
        customerId: generatedCustomerId,
        receiptNumber: generatedReceiptNumber,
        ...(trimmedCustomerName ? { customerName: trimmedCustomerName } : {}),
        ...(trimmedCustomerPhone ? { customerPhone: trimmedCustomerPhone } : {})
      };
      
      batch.set(newSaleDocRef, saleData);
      
      // Update stock safely
      const productDocRef = doc(db, 'products', product.id);
      const newStock = (Number(product.stockQuantity) || 0) - qtyVal;
      if (isNaN(newStock) || newStock < 0) throw new Error("Invalid stock calculation.");
      
      batch.update(productDocRef, { 
        stockQuantity: newStock
      });

      const result = await commitOfflineFirst({
        label: `Sale: ${qtyVal} × ${product.name}`,
        ops: [
          { op: 'set', collection: 'sales', id: newSaleDocRef.id, data: saleData },
          { op: 'update', collection: 'products', id: product.id, data: { stockQuantity: newStock } }
        ],
        commitPromise: () => batch.commit(),
        onImmediateLocalUpdate: () => {
          setSales(prev => [...prev.filter(s => s.id !== newSaleDocRef.id), { ...saleData, id: newSaleDocRef.id } as Sale]);
          setProducts(prev => prev.map(p => p.id === product.id ? { ...p, stockQuantity: newStock } : p));
          setHistoryDate(recordedDate);
          if (historyFilter === 'DOCUMENTS') setHistoryFilter('ALL');
        }
      });

      setSaleForm(getDefaultSaleForm());
      safeStorage.remove('rowina_draft_sale');
      safeStorage.set('rowina_open_create_modal', '');
      setModalSearch('');
      setIsSaleModalOpen(false);
      setGlobalSuccess(
        result.queuedOffline
          ? `Sale recorded offline (${qtyVal} × ${product.name}) — auto-syncs when online.`
          : `Sale recorded: ${qtyVal} × ${product.name}.`
      );
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Failed to add sale";
      setGlobalError(rawMsg.toLowerCase().includes('permission') ? "Permission denied recording sale. Check your store access or sign in again." : rawMsg);
      handleFirestoreError(err, OperationType.CREATE, 'sales');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddExpense = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const amountVal = Number(expenseForm.amount);
      if (isNaN(amountVal) || amountVal <= 0) {
        throw new Error("Amount must be a valid number greater than 0.");
      }
      if (amountVal > 1000000000) {
        throw new Error("Expense amount exceeds logical limits.");
      }

      const trimmedDesc = (expenseForm.description || '').trim();
      if (!trimmedDesc) {
        throw new Error("Description is required.");
      }
      if (trimmedDesc.length > 200) {
        throw new Error("Description is too long (maximum 200 characters).");
      }

      const storeId = selectedStoreId === 'ALL' ? (stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");

      const ownerId = accountOwnerId || user?.uid || (isGuestMode ? 'guest' : '');
      if (!ownerId) throw new Error("User identity not verified.");

      const colRef = collection(db, 'expenses');
      const newDocRef = doc(colRef);
      const recordedDate = normalizeDateKey(expenseForm.date) || format(new Date(), 'yyyy-MM-dd');
      const expenseData = { 
        userId: ownerId,
        storeId,
        date: recordedDate,
        description: trimmedDesc,
        category: (expenseForm.category || 'Other') as ExpenseCategory,
        amount: amountVal
      };
      const result = await commitOfflineFirst({
        label: `Expense: ${trimmedDesc}`,
        ops: [{ op: 'set', collection: 'expenses', id: newDocRef.id, data: expenseData }],
        commitPromise: () => setDoc(newDocRef, expenseData),
        onImmediateLocalUpdate: () => {
          setExpenses(prev => [...prev.filter(e => e.id !== newDocRef.id), { ...expenseData, id: newDocRef.id } as Expense]);
          setHistoryDate(recordedDate);
          if (historyFilter === 'DOCUMENTS') setHistoryFilter('ALL');
        }
      });

      setExpenseForm(getDefaultExpenseForm());
      safeStorage.remove('rowina_draft_expense');
      safeStorage.set('rowina_open_create_modal', '');
      setIsExpenseModalOpen(false);
      setGlobalSuccess(
        result.queuedOffline
          ? `Expense "${trimmedDesc}" saved offline — auto-syncs when online.`
          : `Expense "${trimmedDesc}" recorded.`
      );
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Failed to add expense";
      setGlobalError(rawMsg.toLowerCase().includes('permission') ? "Permission denied recording expense. Check your store access or sign in again." : rawMsg);
      handleFirestoreError(err, OperationType.CREATE, 'expenses');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddRestock = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      if (!restockForm.productId) throw new Error("Please select a product.");
      const product = products.find(p => p.id === restockForm.productId);
      if (!product) throw new Error("Product not found.");

      const qtyVal = Number(restockForm.quantity);
      if (isNaN(qtyVal) || qtyVal <= 0) {
        throw new Error("Quantity must be a valid number greater than 0.");
      }
      if (qtyVal > 10000000) {
        throw new Error("Quantity exceeds logical upper limit.");
      }

      const unitCostVal = restockForm.unitCost !== undefined ? Number(restockForm.unitCost) : product.buyingPrice;
      if (isNaN(unitCostVal) || unitCostVal < 0) {
        throw new Error("Unit cost must be a valid non-negative number.");
      }
      if (unitCostVal > 1000000000) {
        throw new Error("Unit cost exceeds logical upper limit.");
      }

      const storeId = selectedStoreId === 'ALL' ? (product.storeId || stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");

      const ownerId = product.userId || accountOwnerId || user?.uid || (isGuestMode ? 'guest' : '');
      if (!ownerId) throw new Error("User identity not verified.");

      const batch = writeBatch(db);
      const colRef = collection(db, 'restocks');
      const newDocRef = doc(colRef);
      const recordedDate = normalizeDateKey(restockForm.date) || format(new Date(), 'yyyy-MM-dd');
      const restockData = { 
        userId: ownerId,
        storeId,
        date: recordedDate,
        productId: product.id,
        quantity: qtyVal,
        unitCost: unitCostVal 
      };
      batch.set(newDocRef, restockData);
      
      const productDocRef = doc(db, 'products', product.id);
      const newStock = (Number(product.stockQuantity) || 0) + qtyVal;
      batch.update(productDocRef, { 
        stockQuantity: newStock 
      });

      const result = await commitOfflineFirst({
        label: `Restock: ${qtyVal} × ${product.name}`,
        ops: [
          { op: 'set', collection: 'restocks', id: newDocRef.id, data: restockData },
          { op: 'update', collection: 'products', id: product.id, data: { stockQuantity: newStock } }
        ],
        commitPromise: () => batch.commit(),
        onImmediateLocalUpdate: () => {
          setRestocks(prev => [...prev.filter(r => r.id !== newDocRef.id), { ...restockData, id: newDocRef.id } as Restock]);
          setProducts(prev => prev.map(p => p.id === product.id ? { ...p, stockQuantity: newStock } : p));
          setHistoryDate(recordedDate);
          if (historyFilter === 'DOCUMENTS') setHistoryFilter('ALL');
        }
      });

      setRestockForm(getDefaultRestockForm());
      safeStorage.remove('rowina_draft_restock');
      safeStorage.set('rowina_open_create_modal', '');
      setModalSearch('');
      setIsRestockModalOpen(false);
      setGlobalSuccess(
        result.queuedOffline
          ? `Restocked ${qtyVal} × ${product.name} offline — auto-syncs when online.`
          : `Restocked ${qtyVal} × ${product.name}.`
      );
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Failed to add restock";
      setGlobalError(rawMsg.toLowerCase().includes('permission') ? "Permission denied recording restock. Check your store access or sign in again." : rawMsg);
      handleFirestoreError(err, OperationType.CREATE, 'restocks');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddAlert = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const trimmedName = (alertForm.name || '').trim();
      if (!trimmedName) throw new Error("Alert name is required.");
      if (trimmedName.length > 100) throw new Error("Alert name is too long.");

      const thresholdVal = Number(alertForm.threshold);
      if (isNaN(thresholdVal) || thresholdVal < 0) {
        throw new Error("Threshold must be a valid non-negative number.");
      }
      if (thresholdVal > 1000000000) {
        throw new Error("Threshold exceeds logical upper limit.");
      }

      const storeId = selectedStoreId === 'ALL' ? (stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");

      const colRef = collection(db, 'alertRules');
      const newDocRef = doc(colRef);
      const alertPayload = { 
        ...alertForm, 
        name: trimmedName,
        userId: accountOwnerId || user?.uid || (isGuestMode ? 'guest' : ''),
        storeId,
        threshold: thresholdVal,
        createdAt: new Date().toISOString()
      };
      const result = await commitOfflineFirst({
        label: `Alert rule: ${trimmedName}`,
        ops: [{ op: 'set', collection: 'alertRules', id: newDocRef.id, data: alertPayload }],
        commitPromise: () => setDoc(newDocRef, alertPayload),
        onImmediateLocalUpdate: () => {
          setAlerts(prev => [...prev.filter(a => a.id !== newDocRef.id), { ...alertPayload, id: newDocRef.id } as AlertRule]);
        }
      });

      setAlertForm(getDefaultAlertForm());
      safeStorage.remove('rowina_draft_alert');
      safeStorage.set('rowina_open_create_modal', '');
      setIsAlertModalOpen(false);
      setGlobalSuccess(result.queuedOffline ? `Alert rule saved offline — auto-syncs when online.` : `Alert rule "${trimmedName}" saved.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to add alert";
      setGlobalError(msg);
      handleFirestoreError(err, OperationType.CREATE, 'alertRules');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddClient = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const trimmedName = (clientForm.name || '').trim();
      if (!trimmedName) throw new Error("Client name is required.");
      if (trimmedName.length > 100) throw new Error("Client name is too long.");

      const trimmedPhone = (clientForm.phone || '').trim();
      if (trimmedPhone.length > 30) throw new Error("Phone number is too long.");

      const debtVal = clientForm.totalDebt !== undefined ? Number(clientForm.totalDebt) : 0;
      if (isNaN(debtVal)) throw new Error("Total debt must be a valid number.");

      const storeId = selectedStoreId === 'ALL' ? (stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");

      const payload = {
        name: trimmedName,
        phone: trimmedPhone,
        totalDebt: debtVal,
        storeId
      };

      if (editingClient) {
        const docRef = doc(db, 'clients', editingClient.id);
        const updatedId = editingClient.id;
        const result = await commitOfflineFirst({
          label: `Update client: ${trimmedName}`,
          ops: [{ op: 'update', collection: 'clients', id: updatedId, data: payload }],
          commitPromise: () => updateDoc(docRef, payload),
          onImmediateLocalUpdate: () => {
            setClients(prev => prev.map(c => c.id === updatedId ? { ...c, ...payload } as Client : c));
            setEditingClient(null);
          }
        });
        setGlobalSuccess(result.queuedOffline ? `Client "${trimmedName}" updated offline — auto-syncs when online.` : `Client "${trimmedName}" updated.`);
      } else {
        const colRef = collection(db, 'clients');
        const newDocRef = doc(colRef);
        const newClientData = {
          ...payload,
          userId: accountOwnerId || user?.uid || (isGuestMode ? 'guest' : ''),
          createdAt: format(new Date(), 'yyyy-MM-dd')
        };
        const result = await commitOfflineFirst({
          label: `Add client: ${trimmedName}`,
          ops: [{ op: 'set', collection: 'clients', id: newDocRef.id, data: newClientData }],
          commitPromise: () => setDoc(newDocRef, newClientData),
          onImmediateLocalUpdate: () => {
            setClients(prev => [...prev.filter(c => c.id !== newDocRef.id), { ...newClientData, id: newDocRef.id } as Client]);
          }
        });
        setGlobalSuccess(result.queuedOffline ? `Client "${trimmedName}" added offline — auto-syncs when online.` : `Client "${trimmedName}" added.`);
      }
      if (!editingClient) {
        setClientForm(getDefaultClientForm());
        safeStorage.remove('rowina_draft_client');
      }
      safeStorage.set('rowina_open_create_modal', '');
      setIsClientModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save client";
      setGlobalError(msg);
      handleFirestoreError(err, editingClient ? OperationType.UPDATE : OperationType.CREATE, 'clients');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'DELETE CLIENT',
      message: 'Are you sure you want to delete this client? This will also remove all their ledger entries.',
      onConfirm: async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        setGlobalError(null);
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'clients', clientId));
          const relatedTx = clientTransactions.filter(t => t.clientId === clientId);
          relatedTx.forEach(t => {
            batch.delete(doc(db, 'clientTransactions', t.id));
          });

          await commitOfflineFirst({
            label: `Delete client`,
            ops: [
              { op: 'delete', collection: 'clients', id: clientId },
              ...relatedTx.map(t => ({ op: 'delete' as const, collection: 'clientTransactions', id: t.id }))
            ],
            commitPromise: () => batch.commit(),
            onImmediateLocalUpdate: () => {
              setClients(prev => prev.filter(c => c.id !== clientId));
              setClientTransactions(prev => prev.filter(t => t.clientId !== clientId));
            }
          });
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Failed to delete client";
          setGlobalError(msg);
          handleFirestoreError(err, OperationType.DELETE, `clients/${clientId}`);
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } finally {
          setIsSubmitting(false);
        }
      }
    });
  };

  const handleAddClientTransaction = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      if (!selectedClient) throw new Error("Please select a client first.");
      
      const amountVal = Number(clientTransactionForm.amount);
      if (isNaN(amountVal) || amountVal <= 0) {
        throw new Error("Amount must be a valid number greater than 0.");
      }
      if (amountVal > 1000000000) {
        throw new Error("Amount exceeds logical upper limit.");
      }

      const qtyVal = clientTransactionForm.quantity !== undefined ? Number(clientTransactionForm.quantity) : undefined;
      if (qtyVal !== undefined && (isNaN(qtyVal) || qtyVal <= 0)) {
        throw new Error("Quantity must be a valid number greater than 0.");
      }

      const trimmedDesc = (clientTransactionForm.description || '').trim();
      if (trimmedDesc.length > 200) {
        throw new Error("Description is too long.");
      }

      if (clientTransactionForm.type === 'CREDIT' && clientTransactionForm.productId) {
        const product = products.find(p => p.id === clientTransactionForm.productId);
        if (product && (qtyVal || 0) > product.stockQuantity) {
          throw new Error(`Insufficient stock. Available: ${product.stockQuantity}`);
        }
      }

      const storeId = selectedStoreId === 'ALL' ? (stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");

      const batch = writeBatch(db);
      const colRef = collection(db, 'clientTransactions');
      const newDocRef = doc(colRef);
      const transactionData: any = {
        date: normalizeDateKey(clientTransactionForm.date) || format(new Date(), 'yyyy-MM-dd'),
        type: clientTransactionForm.type || 'CREDIT',
        description: trimmedDesc,
        userId: accountOwnerId || user?.uid || (isGuestMode ? 'guest' : ''),
        storeId,
        amount: amountVal,
        clientId: selectedClient.id
      };
      
      if (clientTransactionForm.productId) {
        transactionData.productId = clientTransactionForm.productId;
      }
      
      if (qtyVal !== undefined) {
        transactionData.quantity = qtyVal;
      }
      
      batch.set(newDocRef, transactionData);
      
      // Update client debt
      const debtChange = clientTransactionForm.type === 'CREDIT' ? amountVal : -amountVal;
      const newDebt = (Number(selectedClient.totalDebt) || 0) + debtChange;
      const clientDocRef = doc(db, 'clients', selectedClient.id);
      batch.update(clientDocRef, { 
        totalDebt: newDebt 
      });

      const queueOps: OfflineWriteOp[] = [
        { op: 'set', collection: 'clientTransactions', id: newDocRef.id, data: transactionData },
        { op: 'update', collection: 'clients', id: selectedClient.id, data: { totalDebt: newDebt } }
      ];

      let updatedProductId: string | null = null;
      let updatedProductStock: number | null = null;

      // Update product stock if linked
      if (clientTransactionForm.type === 'CREDIT' && clientTransactionForm.productId && qtyVal) {
        const product = products.find(p => p.id === clientTransactionForm.productId);
        if (product) {
          updatedProductId = product.id;
          updatedProductStock = (Number(product.stockQuantity) || 0) - qtyVal;
          const productDocRef = doc(db, 'products', product.id);
          batch.update(productDocRef, { 
            stockQuantity: updatedProductStock 
          });
          queueOps.push({ op: 'update', collection: 'products', id: product.id, data: { stockQuantity: updatedProductStock } });
        }
      }

      const clientIdSnapshot = selectedClient.id;
      const result = await commitOfflineFirst({
        label: `Client ledger: ${selectedClient.name}`,
        ops: queueOps,
        commitPromise: () => batch.commit(),
        onImmediateLocalUpdate: () => {
          setClientTransactions(prev => [
            ...prev.filter(t => t.id !== newDocRef.id),
            { ...transactionData, id: newDocRef.id } as ClientTransaction
          ]);
          setClients(prev => prev.map(c => c.id === clientIdSnapshot ? { ...c, totalDebt: newDebt } : c));
          setSelectedClient(prev => prev && prev.id === clientIdSnapshot ? { ...prev, totalDebt: newDebt } : prev);
          if (updatedProductId && updatedProductStock !== null) {
            setProducts(prev => prev.map(p => p.id === updatedProductId ? { ...p, stockQuantity: updatedProductStock! } : p));
          }
        }
      });

      setClientTransactionForm(getDefaultClientTransactionForm());
      safeStorage.remove('rowina_draft_client_tx');
      setIsClientTransactionModalOpen(false);
      setGlobalSuccess(
        result.queuedOffline
          ? `Ledger entry saved offline — auto-syncs when online.`
          : `Client ledger entry recorded.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to record transaction";
      setGlobalError(msg);
      handleFirestoreError(err, OperationType.CREATE, 'clientTransactions');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddQuotation = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const trimmedClientName = (quotationForm.clientName || '').trim();
      if (!trimmedClientName) throw new Error("Client name is required.");
      if (trimmedClientName.length > 100) throw new Error("Client name is too long.");

      if (!quotationForm.items || quotationForm.items.length === 0) {
        throw new Error("At least one item is required.");
      }

      // Validate quotation items
      quotationForm.items.forEach((item, index) => {
        if (!item.productId) throw new Error(`Item ${index + 1} has no product selected.`);
        if (isNaN(item.quantity) || item.quantity <= 0) throw new Error(`Item ${index + 1} quantity must be greater than 0.`);
        if (isNaN(item.price) || item.price < 0) throw new Error(`Item ${index + 1} price cannot be negative.`);
      });

      const storeId = selectedStoreId === 'ALL' ? (stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");

      const colRef = collection(db, 'quotations');
      const newDocRef = doc(colRef);
      const quotePayload = {
        ...quotationForm,
        date: normalizeDateKey(quotationForm.date) || format(new Date(), 'yyyy-MM-dd'),
        clientName: trimmedClientName,
        userId: accountOwnerId || user?.uid || (isGuestMode ? 'guest' : ''),
        storeId,
      };
      const result = await commitOfflineFirst({
        label: `Quotation: ${trimmedClientName}`,
        ops: [{ op: 'set', collection: 'quotations', id: newDocRef.id, data: quotePayload }],
        commitPromise: () => setDoc(newDocRef, quotePayload),
        onImmediateLocalUpdate: () => {
          setQuotations(prev => [...prev.filter(q => q.id !== newDocRef.id), { ...quotePayload, id: newDocRef.id } as Quotation]);
        }
      });

      setQuotationForm({ ...getDefaultQuotationForm(), clientId: '' });
      safeStorage.remove('rowina_draft_quotation');
      safeStorage.set('rowina_open_create_modal', '');
      setIsQuotationModalOpen(false);
      setGlobalSuccess(result.queuedOffline ? `Quotation saved offline — auto-syncs when online.` : `Quotation created.`);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : "Failed to save quotation");
      handleFirestoreError(err, OperationType.CREATE, 'quotations');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddInvoice = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const trimmedClientName = (invoiceForm.clientName || '').trim();
      if (!trimmedClientName) throw new Error("Client name is required.");
      if (trimmedClientName.length > 100) throw new Error("Client name is too long.");

      if (!invoiceForm.items || invoiceForm.items.length === 0) {
        throw new Error("At least one item is required.");
      }

      // Validate invoice items
      invoiceForm.items.forEach((item, index) => {
        if (!item.productId) throw new Error(`Item ${index + 1} has no product selected.`);
        if (isNaN(item.quantity) || item.quantity <= 0) throw new Error(`Item ${index + 1} quantity must be greater than 0.`);
        if (isNaN(item.price) || item.price < 0) throw new Error(`Item ${index + 1} price cannot be negative.`);
      });

      const totalVal = Number(invoiceForm.totalAmount) || 0;
      const paidVal = Number(invoiceForm.paidAmount) || 0;
      if (isNaN(totalVal) || totalVal < 0 || isNaN(paidVal) || paidVal < 0) {
        throw new Error("Total and Paid amounts must be valid non-negative numbers.");
      }
      if (paidVal > totalVal) {
        throw new Error("Paid amount cannot exceed total invoice amount.");
      }

      const storeId = selectedStoreId === 'ALL' ? (stores[0]?.id || '') : selectedStoreId;
      if (!storeId) throw new Error("Please select or create a store first.");

      const userId = accountOwnerId || user?.uid || (isGuestMode ? 'guest' : '');
      const batch = writeBatch(db);
      
      let finalClientId = invoiceForm.clientId;
      const queueOps: OfflineWriteOp[] = [];
      let createdNewClient: Client | null = null;

      // 1. Check if client exists, if not create one
      if (!finalClientId) {
        const clientRef = doc(collection(db, 'clients'));
        finalClientId = clientRef.id;
        const newClientPayload = {
          name: trimmedClientName,
          email: '',
          phone: 'N/A', 
          address: '',
          totalDebt: 0,
          userId,
          storeId,
          createdAt: format(new Date(), 'yyyy-MM-dd') 
        };
        batch.set(clientRef, newClientPayload);
        queueOps.push({ op: 'set', collection: 'clients', id: finalClientId, data: newClientPayload });
        createdNewClient = { ...newClientPayload, id: finalClientId } as Client;
      }

      const colRef = collection(db, 'invoices');
      const newDocRef = doc(colRef);
      const invoiceData = {
        ...invoiceForm,
        date: normalizeDateKey(invoiceForm.date) || format(new Date(), 'yyyy-MM-dd'),
        clientName: trimmedClientName,
        clientId: finalClientId,
        userId,
        storeId,
        totalAmount: totalVal,
        paidAmount: paidVal
      };
      
      batch.set(newDocRef, invoiceData);
      queueOps.push({ op: 'set', collection: 'invoices', id: newDocRef.id, data: invoiceData });

      // 2. Add to client ledger and update debt
      const balance = totalVal - paidVal;
      let createdTx: ClientTransaction | null = null;
      let updatedDebt: number | null = null;
      if (balance > 0 && finalClientId) {
        const existingClient = clients.find(c => c.id === finalClientId);
        updatedDebt = (Number(existingClient?.totalDebt) || 0) + balance;
        batch.update(doc(db, 'clients', finalClientId), {
          totalDebt: updatedDebt
        });
        queueOps.push({ op: 'update', collection: 'clients', id: finalClientId, data: { totalDebt: updatedDebt } });
        
        const transRef = doc(collection(db, 'clientTransactions'));
        const txPayload = {
          date: format(new Date(), 'yyyy-MM-dd'),
          type: 'CREDIT' as const,
          amount: balance,
          description: `Invoice generated: #${newDocRef.id.slice(0, 5)}`,
          clientId: finalClientId,
          userId,
          storeId
        };
        batch.set(transRef, txPayload);
        queueOps.push({ op: 'set', collection: 'clientTransactions', id: transRef.id, data: txPayload });
        createdTx = { ...txPayload, id: transRef.id } as ClientTransaction;
      }

      const result = await commitOfflineFirst({
        label: `Invoice: ${trimmedClientName}`,
        ops: queueOps,
        commitPromise: () => batch.commit(),
        onImmediateLocalUpdate: () => {
          setInvoices(prev => [...prev.filter(i => i.id !== newDocRef.id), { ...invoiceData, id: newDocRef.id } as Invoice]);
          if (createdNewClient) {
            setClients(prev => [...prev.filter(c => c.id !== createdNewClient!.id), { ...createdNewClient!, totalDebt: updatedDebt ?? 0 }]);
          } else if (updatedDebt !== null && finalClientId) {
            setClients(prev => prev.map(c => c.id === finalClientId ? { ...c, totalDebt: updatedDebt! } : c));
          }
          if (createdTx) {
            setClientTransactions(prev => [...prev.filter(t => t.id !== createdTx!.id), createdTx!]);
          }
        }
      });

      setInvoiceForm({ ...getDefaultInvoiceForm(), clientId: '' });
      safeStorage.remove('rowina_draft_invoice');
      safeStorage.set('rowina_open_create_modal', '');
      setIsInvoiceModalOpen(false);
      setGlobalSuccess(result.queuedOffline ? `Invoice saved offline — auto-syncs when online.` : `Invoice created.`);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : "Failed to save invoice");
      handleFirestoreError(err, OperationType.CREATE, 'invoices');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConvertQuotationToInvoice = async (quotation: Quotation) => {
    if (!user) {
      setAuthMode('login');
      setShowAuthScreen(true);
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      const colRef = collection(db, 'invoices');
      const newDocRef = doc(colRef);
      const userId = quotation.userId;
      const storeId = quotation.storeId;
      
      let finalClientId = quotation.clientId;
      const queueOps: OfflineWriteOp[] = [];
      let createdNewClient: Client | null = null;

      // 1. Create client if it doesn't exist
      if (!finalClientId) {
        const clientRef = doc(collection(db, 'clients'));
        finalClientId = clientRef.id;
        const newClientPayload = {
          name: quotation.clientName,
          email: '',
          phone: 'N/A', // Required by rules
          address: '',
          totalDebt: 0,
          userId,
          storeId,
          createdAt: format(new Date(), 'yyyy-MM-dd') // Required by rules
        };
        batch.set(clientRef, newClientPayload);
        queueOps.push({ op: 'set', collection: 'clients', id: finalClientId, data: newClientPayload });
        createdNewClient = { ...newClientPayload, id: finalClientId } as Client;
      }

      const invoiceData = {
        clientName: quotation.clientName,
        clientId: finalClientId || '',
        date: format(new Date(), 'yyyy-MM-dd'),
        items: quotation.items,
        totalAmount: quotation.totalAmount,
        paidAmount: 0,
        status: 'Pending' as const,
        userId,
        storeId
      };
      
      batch.set(newDocRef, invoiceData);
      queueOps.push({ op: 'set', collection: 'invoices', id: newDocRef.id, data: invoiceData });
      
      // 2. Update quotation status
      batch.update(doc(db, 'quotations', quotation.id), { status: 'Accepted' });
      queueOps.push({ op: 'update', collection: 'quotations', id: quotation.id, data: { status: 'Accepted' } });
      
      // 3. Update client debt and ledger
      const existingClient = clients.find(c => c.id === finalClientId);
      const updatedDebt = (Number(existingClient?.totalDebt) || 0) + quotation.totalAmount;
      batch.update(doc(db, 'clients', finalClientId), {
        totalDebt: updatedDebt
      });
      queueOps.push({ op: 'update', collection: 'clients', id: finalClientId, data: { totalDebt: updatedDebt } });
      
      const transRef = doc(collection(db, 'clientTransactions'));
      const txPayload = {
        date: format(new Date(), 'yyyy-MM-dd'),
        type: 'CREDIT' as const,
        amount: quotation.totalAmount,
        description: `Invoice generated from Quotation #${quotation.id.slice(0, 5)}`,
        clientId: finalClientId,
        userId,
        storeId
      };
      batch.set(transRef, txPayload);
      queueOps.push({ op: 'set', collection: 'clientTransactions', id: transRef.id, data: txPayload });
      
      await commitOfflineFirst({
        label: `Convert quotation to invoice`,
        ops: queueOps,
        commitPromise: () => batch.commit(),
        onImmediateLocalUpdate: () => {
          setInvoices(prev => [...prev.filter(i => i.id !== newDocRef.id), { ...invoiceData, id: newDocRef.id } as Invoice]);
          setQuotations(prev => prev.map(q => q.id === quotation.id ? { ...q, status: 'Accepted' } : q));
          if (createdNewClient) {
            setClients(prev => [...prev.filter(c => c.id !== createdNewClient!.id), { ...createdNewClient!, totalDebt: updatedDebt }]);
          } else {
            setClients(prev => prev.map(c => c.id === finalClientId ? { ...c, totalDebt: updatedDebt } : c));
          }
          setClientTransactions(prev => [...prev.filter(t => t.id !== transRef.id), { ...txPayload, id: transRef.id } as ClientTransaction]);
        }
      });
      setDocumentSubTab('INVOICES');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'invoices');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePayInvoice = async (invoice: Invoice) => {
    if (!user) {
      setAuthMode('login');
      setShowAuthScreen(true);
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      const queueOps: OfflineWriteOp[] = [];
      
      // 1. Update Invoice Status
      batch.update(doc(db, 'invoices', invoice.id), { 
        status: 'Paid',
        paidAmount: invoice.totalAmount
      });
      queueOps.push({ op: 'update', collection: 'invoices', id: invoice.id, data: { status: 'Paid', paidAmount: invoice.totalAmount } });
      
      // 2. Reduce Client Debt if linked
      let updatedClientDebt: number | null = null;
      let createdPaymentTx: ClientTransaction | null = null;
      if (invoice.clientId) {
        const client = clients.find(c => c.id === invoice.clientId);
        if (client) {
          updatedClientDebt = Math.max(0, (client.totalDebt || 0) - invoice.totalAmount);
          batch.update(doc(db, 'clients', client.id), {
            totalDebt: updatedClientDebt
          });
          queueOps.push({ op: 'update', collection: 'clients', id: client.id, data: { totalDebt: updatedClientDebt } });
          
          // Add payment transaction
          const transRef = doc(collection(db, 'clientTransactions'));
          const txPayload = {
            date: format(new Date(), 'yyyy-MM-dd'),
            type: 'PAYMENT' as const,
            amount: invoice.totalAmount,
            description: `Payment for Invoice #${invoice.id.slice(0, 5)}`,
            clientId: client.id,
            userId: invoice.userId,
            storeId: invoice.storeId
          };
          batch.set(transRef, txPayload);
          queueOps.push({ op: 'set', collection: 'clientTransactions', id: transRef.id, data: txPayload });
          createdPaymentTx = { ...txPayload, id: transRef.id } as ClientTransaction;
        }
      }
      
      // 3. Create Sale records and update Stock for each item
      const createdSales: Sale[] = [];
      const updatedStockMap = new Map<string, number>();
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      for (const item of invoice.items) {
        const product = products.find(p => p.id === item.productId);
        if (product) {
          const saleRef = doc(collection(db, 'sales'));
          const salePayload: Omit<Sale, 'id'> = {
            date: todayStr,
            productId: item.productId,
            quantity: item.quantity,
            sellingPrice: item.price,
            buyingPrice: product.buyingPrice,
            discount: 0,
            paymentMethod: 'Cash',
            userId: invoice.userId,
            storeId: invoice.storeId,
            customerId: generateCustomerCode(),
            receiptNumber: generateReceiptCode(todayStr),
            ...(invoice.clientName ? { customerName: invoice.clientName } : {})
          };
          batch.set(saleRef, salePayload);
          queueOps.push({ op: 'set', collection: 'sales', id: saleRef.id, data: salePayload });
          createdSales.push({ ...salePayload, id: saleRef.id } as Sale);
          
          const nextStock = product.stockQuantity - item.quantity;
          batch.update(doc(db, 'products', product.id), {
            stockQuantity: nextStock
          });
          queueOps.push({ op: 'update', collection: 'products', id: product.id, data: { stockQuantity: nextStock } });
          updatedStockMap.set(product.id, nextStock);
        }
      }
      
      await commitOfflineFirst({
        label: `Pay invoice #${invoice.id.slice(0, 5)}`,
        ops: queueOps,
        commitPromise: () => batch.commit(),
        onImmediateLocalUpdate: () => {
          setInvoices(prev => prev.map(inv => inv.id === invoice.id ? { ...inv, status: 'Paid', paidAmount: invoice.totalAmount } : inv));
          if (invoice.clientId && updatedClientDebt !== null) {
            setClients(prev => prev.map(c => c.id === invoice.clientId ? { ...c, totalDebt: updatedClientDebt! } : c));
          }
          if (createdPaymentTx) {
            setClientTransactions(prev => [...prev.filter(t => t.id !== createdPaymentTx!.id), createdPaymentTx!]);
          }
          if (createdSales.length > 0) {
            setSales(prev => [...prev, ...createdSales]);
          }
          if (updatedStockMap.size > 0) {
            setProducts(prev => prev.map(p => updatedStockMap.has(p.id) ? { ...p, stockQuantity: updatedStockMap.get(p.id)! } : p));
          }
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoice.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddStaff = async () => {
    if (isSubmitting) return;
    if (!user?.uid) {
      setGlobalError("Please sign in to manage staff.");
      return;
    }
    if (userRole !== 'executive') {
      setGlobalError("Only executives can authorize or manage staff.");
      return;
    }

    // Plan Enforcement: Basic plan limited to 3 staff members
    if (userRole === 'executive' && (userProfile?.plan || 'Free') === 'Basic') {
      if (staff.length >= 3 && !editingStaff) {
        setGlobalError("BASIC PLAN LIMIT: Maximum 3 staff members allowed. Upgrade to PRO for unlimited personnel.");
        return;
      }
    }

    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const trimmedDisplayName = (staffForm.displayName || '').trim();
      const trimmedEmail = (staffForm.email || '').trim().toLowerCase();
      const trimmedTempPassword = (staffForm.tempPassword || '').trim();
      const selectedRole: UserRole = staffForm.role === 'executive' ? 'executive' : 'employee';

      if (!trimmedDisplayName) {
        throw new Error("Display name is required.");
      }
      if (trimmedDisplayName.length > 100) {
        throw new Error("Display name is too long.");
      }
      if (!trimmedEmail) {
        throw new Error("Email address is required.");
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        throw new Error("Please enter a valid email address.");
      }
      if (trimmedEmail.length > 100) {
        throw new Error("Email address is too long.");
      }
      if (trimmedEmail === (user.email || '').toLowerCase() && !editingStaff) {
        throw new Error("You are already the account executive.");
      }
      if (trimmedTempPassword && (trimmedTempPassword.length < 6 || trimmedTempPassword.length > 128)) {
        throw new Error("Staff password must be 6 to 128 characters.");
      }

      if (!editingStaff && staff.some(s => (s.email || '').toLowerCase() === trimmedEmail)) {
        throw new Error("This email is already in your staff list. Edit their existing profile instead.");
      }

      const validStoreIds = new Set(stores.map(s => s.id));
      const cleanStoreIds = Array.isArray(staffForm.assignedStoreIds)
        ? staffForm.assignedStoreIds.filter(id => Boolean(id) && (validStoreIds.size === 0 || validStoreIds.has(id)))
        : [];

      const onlineNow = typeof navigator === 'undefined' || navigator.onLine;
      if (!onlineNow && trimmedTempPassword) {
        throw new Error("You are offline. Connect to the internet to assign a staff password, or leave the password blank to save staff offline.");
      }

      const ownerUid = userProfile?.ownerId || user.uid;
      const canViewFinancialBreakdown = true;
      const canUploadLogo = selectedRole === 'executive';

      if (onlineNow) {
        // Ensure executive profile document exists in Firestore before server-side role verification
        const execEmail = (userProfile?.email || user.email || '').trim().toLowerCase();
        if (execEmail && emailRegex.test(execEmail)) {
          try {
            await withTimeout(
              setDoc(
                doc(db, 'users', user.uid),
                {
                  email: execEmail,
                  role: 'executive',
                  ownerId: ownerUid,
                  displayName: userProfile?.displayName || user.displayName || ''
                },
                { merge: true }
              ),
              4000,
              '__EXEC_SYNC_SLOW__'
            );
          } catch (syncErr) {
            console.warn("Executive profile pre-sync check skipped:", syncErr);
          }
        }

        const idToken = await user.getIdToken();
        const inviteResp = await fetch('/api/staff/invite', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`
          },
          body: JSON.stringify({
            email: trimmedEmail,
            displayName: trimmedDisplayName,
            role: selectedRole,
            assignedStoreIds: cleanStoreIds,
            canViewFinancialBreakdown,
            canUploadLogo,
            tempPassword: trimmedTempPassword
          })
        });
        const inviteJson = await inviteResp.json().catch(() => ({}));
        if (!inviteResp.ok) {
          throw new Error(inviteJson?.error || "Failed to register staff invite on server.");
        }
        const savedPassword =
          typeof inviteJson?.assignedPassword === 'string' && inviteJson.assignedPassword
            ? inviteJson.assignedPassword
            : trimmedTempPassword;
        if (savedPassword) {
          setStaffAssignedPasswords(prev => ({ ...prev, [trimmedEmail]: savedPassword }));
        }
      }

      const payload: Record<string, any> = {
        displayName: trimmedDisplayName,
        email: trimmedEmail,
        role: selectedRole,
        assignedStoreIds: cleanStoreIds,
        canViewFinancialBreakdown,
        canUploadLogo
      };

      if (editingStaff) {
        const docRef = doc(db, 'users', editingStaff.id);
        const updatedId = editingStaff.id;
        const updateData = { ...payload, ownerId: editingStaff.ownerId || ownerUid };
        const result = await commitOfflineFirst({
          label: `Update staff: ${trimmedDisplayName}`,
          ops: [{ op: 'update', collection: 'users', id: updatedId, data: updateData }],
          commitPromise: () => updateDoc(docRef, { ...updateData, tempPassword: deleteField() }),
          onImmediateLocalUpdate: () => {
            setStaff(prev => prev.map(s => s.id === updatedId ? { ...s, ...updateData } as UserProfile : s));
            setEditingStaff(null);
          }
        });
        setGlobalSuccess(
          result.queuedOffline
            ? `Staff profile updated offline for ${trimmedDisplayName} — auto-syncs when online.`
            : `Staff profile updated for ${trimmedDisplayName}.`
        );
      } else {
        // Use email as ID for pre-authorized staff so they can be found on first login (no plaintext password stored)
        const docRef = doc(db, 'users', trimmedEmail);
        const newStaffPayload = {
          ...payload,
          ownerId: ownerUid
        };
        const result = await commitOfflineFirst({
          label: `Authorize staff: ${trimmedDisplayName}`,
          ops: [{ op: 'set', collection: 'users', id: trimmedEmail, data: newStaffPayload }],
          commitPromise: () => setDoc(docRef, newStaffPayload),
          onImmediateLocalUpdate: () => {
            setStaff(prev => [
              ...prev.filter(s => s.id !== trimmedEmail && (s.email || '').toLowerCase() !== trimmedEmail),
              { ...newStaffPayload, id: trimmedEmail } as UserProfile
            ]);
          }
        });
        setGlobalSuccess(
          result.queuedOffline
            ? `${trimmedDisplayName} added offline — auto-syncs when online.`
            : trimmedTempPassword
              ? `${trimmedDisplayName} authorized! They can now sign in with ${trimmedEmail} and their assigned password.`
              : `${trimmedDisplayName} authorized as ${selectedRole === 'executive' ? 'Executive' : 'Staff'}.`
        );
      }
      if (!editingStaff) {
        setStaffForm(getDefaultStaffForm());
        safeStorage.remove('rowina_draft_staff');
      }
      setShowStaffPassword(false);
      safeStorage.set('rowina_open_create_modal', '');
      setIsStaffModalOpen(false);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Failed to save staff";
      const friendlyMsg = rawMsg.toLowerCase().includes('permission')
        ? "Permission denied saving staff. Please sign out and sign back in as Executive."
        : rawMsg;
      setGlobalError(friendlyMsg);
      handleFirestoreError(err, editingStaff ? OperationType.UPDATE : OperationType.CREATE, 'users');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddStore = async () => {
    if (!user?.uid && !isGuestMode) {
      setGlobalError("Please sign in to manage stores.");
      return;
    }
    const trimmedName = (storeForm.name || '').trim();
    if (!trimmedName) {
      setGlobalError("Store Name is required.");
      return;
    }
    if (trimmedName.length > 100) {
      setGlobalError("Store Name is too long (maximum 100 characters).");
      return;
    }

    const trimmedLocation = (storeForm.location || '').trim();
    if (trimmedLocation.length > 200) {
      setGlobalError("Store Location is too long (maximum 200 characters).");
      return;
    }
    
    if (isSubmitting) return;

    // Plan Enforcement: Basic plan limited to 1 store
    if (userRole === 'executive' && (userProfile?.plan || 'Free') === 'Basic') {
      if (stores.length >= 1 && !editingStore) {
        setGlobalError("BASIC PLAN LIMIT: 1 store location allowed. Upgrade to PRO for unlimited expansion.");
        return;
      }
    }

    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const payload = {
        name: trimmedName,
        location: trimmedLocation
      };

      if (editingStore) {
        const docRef = doc(db, 'stores', editingStore.id);
        const updatedId = editingStore.id;
        const result = await commitOfflineFirst({
          label: `Update store: ${trimmedName}`,
          ops: [{ op: 'update', collection: 'stores', id: updatedId, data: payload }],
          commitPromise: () => updateDoc(docRef, payload),
          onImmediateLocalUpdate: () => {
            setStores(prev => prev.map(s => s.id === updatedId ? { ...s, ...payload } : s));
            setEditingStore(null);
          }
        });
        setGlobalSuccess(result.queuedOffline ? `Store "${trimmedName}" updated offline — auto-syncs when online.` : `Store "${trimmedName}" updated.`);
      } else {
        const colRef = collection(db, 'stores');
        const newDocRef = doc(colRef);
        const createdAt = new Date().toISOString();
        const ownerUid = accountOwnerId || user?.uid || 'guest';
        const newStoreDoc = {
          ...payload,
          userId: ownerUid,
          createdAt
        };
        const result = await commitOfflineFirst({
          label: `Create store: ${trimmedName}`,
          ops: [{ op: 'set', collection: 'stores', id: newDocRef.id, data: newStoreDoc }],
          commitPromise: () => setDoc(newDocRef, newStoreDoc),
          onImmediateLocalUpdate: () => {
            setStores(prev => [
              ...prev.filter(s => s.id !== newDocRef.id),
              { ...newStoreDoc, id: newDocRef.id }
            ]);
          }
        });
        setGlobalSuccess(result.queuedOffline ? `Store "${trimmedName}" created offline — auto-syncs when online.` : `Store "${trimmedName}" created.`);
      }
      if (!editingStore) {
        setStoreForm(getDefaultStoreForm());
        safeStorage.remove('rowina_draft_store');
      }
      safeStorage.set('rowina_open_create_modal', '');
      setIsStoreModalOpen(false);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Failed to save store";
      const friendlyMsg = rawMsg.toLowerCase().includes('permission')
        ? "Permission denied saving store. Please sign out and sign back in as Executive."
        : rawMsg;
      setGlobalError(friendlyMsg);
      handleFirestoreError(err, editingStore ? OperationType.UPDATE : OperationType.CREATE, 'stores');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteStore = async (storeId: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'DELETE STORE',
      message: 'Are you sure you want to delete this store? This will PERMANENTLY delete all products, sales, expenses, and other data associated with it.',
      onConfirm: async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        setGlobalError(null);
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'stores', storeId));
          const delProducts = products.filter(p => p.storeId === storeId);
          const delSales = sales.filter(s => s.storeId === storeId);
          const delExpenses = expenses.filter(e => e.storeId === storeId);
          const delRestocks = restocks.filter(r => r.storeId === storeId);
          const delClients = clients.filter(c => c.storeId === storeId);
          const delAlerts = alerts.filter(a => a.storeId === storeId);
          const delTriggered = triggeredAlerts.filter(t => t.storeId === storeId);

          delProducts.forEach(p => batch.delete(doc(db, 'products', p.id)));
          delSales.forEach(s => batch.delete(doc(db, 'sales', s.id)));
          delExpenses.forEach(e => batch.delete(doc(db, 'expenses', e.id)));
          delRestocks.forEach(r => batch.delete(doc(db, 'restocks', r.id)));
          delClients.forEach(c => batch.delete(doc(db, 'clients', c.id)));
          delAlerts.forEach(a => batch.delete(doc(db, 'alertRules', a.id)));
          delTriggered.forEach(t => batch.delete(doc(db, 'triggeredAlerts', t.id)));

          const staffToUpdate = staff.filter(s => s.assignedStoreIds?.includes(storeId));
          const staffOps: OfflineWriteOp[] = [];
          for (const s of staffToUpdate) {
            const nextStoreIds = (s.assignedStoreIds || []).filter((id: string) => id !== storeId);
            batch.update(doc(db, 'users', s.id), { assignedStoreIds: nextStoreIds });
            staffOps.push({ op: 'update', collection: 'users', id: s.id, data: { assignedStoreIds: nextStoreIds } });
          }

          await commitOfflineFirst({
            label: `Delete store`,
            ops: [
              { op: 'delete', collection: 'stores', id: storeId },
              ...delProducts.map(p => ({ op: 'delete' as const, collection: 'products', id: p.id })),
              ...delSales.map(s => ({ op: 'delete' as const, collection: 'sales', id: s.id })),
              ...delExpenses.map(e => ({ op: 'delete' as const, collection: 'expenses', id: e.id })),
              ...delRestocks.map(r => ({ op: 'delete' as const, collection: 'restocks', id: r.id })),
              ...delClients.map(c => ({ op: 'delete' as const, collection: 'clients', id: c.id })),
              ...delAlerts.map(a => ({ op: 'delete' as const, collection: 'alertRules', id: a.id })),
              ...delTriggered.map(t => ({ op: 'delete' as const, collection: 'triggeredAlerts', id: t.id })),
              ...staffOps
            ],
            commitPromise: () => batch.commit(),
            onImmediateLocalUpdate: () => {
              setStores(prev => prev.filter(s => s.id !== storeId));
              setProducts(prev => prev.filter(p => p.storeId !== storeId));
              setSales(prev => prev.filter(s => s.storeId !== storeId));
              setExpenses(prev => prev.filter(e => e.storeId !== storeId));
              setRestocks(prev => prev.filter(r => r.storeId !== storeId));
              setClients(prev => prev.filter(c => c.storeId !== storeId));
              setAlerts(prev => prev.filter(a => a.storeId !== storeId));
              setTriggeredAlerts(prev => prev.filter(t => t.storeId !== storeId));
              if (staffToUpdate.length > 0) {
                setStaff(prev => prev.map(s => ({
                  ...s,
                  assignedStoreIds: (s.assignedStoreIds || []).filter((id: string) => id !== storeId)
                })));
              }
            }
          });

          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          setGlobalSuccess("Store deleted.");
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Failed to delete store";
          setGlobalError(msg);
          handleFirestoreError(err, OperationType.DELETE, `stores/${storeId}`);
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } finally {
          setIsSubmitting(false);
        }
      }
    });
  };

  const handleDeleteStaff = async (staffId: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'REMOVE STAFF',
      message: 'Are you sure you want to remove this staff member? They will lose all access.',
      onConfirm: async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        setGlobalError(null);
        try {
          const targetStaff = staff.find(s => s.id === staffId);
          if (targetStaff?.email && user && (typeof navigator === 'undefined' || navigator.onLine)) {
            user.getIdToken().then(token =>
              fetch('/api/staff/invite/clear', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ email: targetStaff.email })
              }).catch(() => {})
            ).catch(() => {});
          }
          const result = await commitOfflineFirst({
            label: `Remove staff: ${targetStaff?.displayName || staffId}`,
            ops: [{ op: 'delete', collection: 'users', id: staffId }],
            commitPromise: () => deleteDoc(doc(db, 'users', staffId)),
            onImmediateLocalUpdate: () => {
              setStaff(prev => prev.filter(s => s.id !== staffId));
              if (targetStaff?.email) {
                const emailKey = targetStaff.email.toLowerCase();
                setStaffAssignedPasswords(prev => {
                  const next = { ...prev };
                  delete next[emailKey];
                  return next;
                });
              }
            }
          });
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          setGlobalSuccess(result.queuedOffline ? "Staff removed offline — auto-syncs when online." : "Staff member removed.");
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Failed to remove staff";
          setGlobalError(msg);
          handleFirestoreError(err, OperationType.DELETE, `users/${staffId}`);
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } finally {
          setIsSubmitting(false);
        }
      }
    });
  };

  const handleDeleteProduct = async (productId: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'DELETE PRODUCT',
      message: 'Are you sure you want to delete this product? This will remove it from the inventory permanently along with its history.',
      onConfirm: async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        setGlobalError(null);
        try {
          const prodDelBatch = writeBatch(db);
          prodDelBatch.delete(doc(db, 'products', productId));
          const relatedSales = sales.filter(s => s.productId === productId);
          const relatedRestocks = restocks.filter(r => r.productId === productId);
          relatedSales.forEach(s => prodDelBatch.delete(doc(db, 'sales', s.id)));
          relatedRestocks.forEach(r => prodDelBatch.delete(doc(db, 'restocks', r.id)));

          await commitOfflineFirst({
            label: `Delete product`,
            ops: [
              { op: 'delete', collection: 'products', id: productId },
              ...relatedSales.map(s => ({ op: 'delete' as const, collection: 'sales', id: s.id })),
              ...relatedRestocks.map(r => ({ op: 'delete' as const, collection: 'restocks', id: r.id }))
            ],
            commitPromise: () => prodDelBatch.commit(),
            onImmediateLocalUpdate: () => {
              setProducts(prev => prev.filter(p => p.id !== productId));
              setSales(prev => prev.filter(s => s.productId !== productId));
              setRestocks(prev => prev.filter(r => r.productId !== productId));
              if (selectedProductId === productId) {
                setSelectedProductId('');
              }
            }
          });
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          setGlobalSuccess("Product deleted.");
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Failed to delete product";
          setGlobalError(msg);
          handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } finally {
          setIsSubmitting(false);
        }
      }
    });
  };

  const handleMarkAllAlertsRead = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const unread = triggeredAlerts.filter(a => !a.isRead);
      const batch = writeBatch(db);
      unread.forEach(a => {
        batch.update(doc(db, 'triggeredAlerts', a.id), { isRead: true });
      });
      await commitOfflineFirst({
        label: 'Mark alerts read',
        ops: unread.map(a => ({ op: 'update' as const, collection: 'triggeredAlerts', id: a.id, data: { isRead: true } })),
        commitPromise: () => batch.commit(),
        onImmediateLocalUpdate: () => {
          setTriggeredAlerts(prev => prev.map(a => ({ ...a, isRead: true })));
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'triggeredAlerts');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClearAllAlerts = async () => {
    setConfirmModal({
      isOpen: true,
      title: 'CLEAR INCIDENTS',
      message: 'Are you sure you want to clear all active incidents? This action cannot be undone.',
      onConfirm: async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        try {
          const batch = writeBatch(db);
          const toDelete = [...triggeredAlerts];
          toDelete.forEach(a => {
            batch.delete(doc(db, 'triggeredAlerts', a.id));
          });
          await commitOfflineFirst({
            label: 'Clear incidents',
            ops: toDelete.map(a => ({ op: 'delete' as const, collection: 'triggeredAlerts', id: a.id })),
            commitPromise: () => batch.commit(),
            onImmediateLocalUpdate: () => {
              setTriggeredAlerts([]);
            }
          });
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, 'triggeredAlerts');
        } finally {
          setIsSubmitting(false);
        }
      }
    });
  };

  const handleDeleteAlert = async (alertId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      await commitOfflineFirst({
        label: 'Delete alert rule',
        ops: [{ op: 'delete', collection: 'alertRules', id: alertId }],
        commitPromise: () => deleteDoc(doc(db, 'alertRules', alertId)),
        onImmediateLocalUpdate: () => {
          setAlerts(prev => prev.filter(a => a.id !== alertId));
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete alert";
      setGlobalError(msg);
      handleFirestoreError(err, OperationType.DELETE, `alertRules/${alertId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleAlert = async (alert: AlertRule) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGlobalError(null);
    try {
      const nextActive = !alert.isActive;
      const docRef = doc(db, 'alertRules', alert.id);
      await commitOfflineFirst({
        label: 'Toggle alert rule',
        ops: [{ op: 'update', collection: 'alertRules', id: alert.id, data: { isActive: nextActive } }],
        commitPromise: () => updateDoc(docRef, { isActive: nextActive }),
        onImmediateLocalUpdate: () => {
          setAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, isActive: nextActive } : a));
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to toggle alert";
      setGlobalError(msg);
      handleFirestoreError(err, OperationType.UPDATE, `alertRules/${alert.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const dateStr = safeFormatDate(reportDate, 'MMMM dd, yyyy', reportDate);
    const storeLabel = selectedStoreId === 'ALL'
      ? 'All Stores'
      : (stores.find(s => s.id === selectedStoreId)?.name || 'Selected Store');
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(10, 132, 255); // Rowina Blue
    doc.text('ROWINA SALES TRACKER', 105, 20, { align: 'center' });
    
    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`DAILY OPERATIONAL REPORT: ${dateStr} (${storeLabel})`, 105, 30, { align: 'center' });

    const getSectionStartY = (minY = 40) => {
      const lastY = (doc as any).lastAutoTable?.finalY;
      let nextY = typeof lastY === 'number' ? lastY + 12 : minY;
      if (nextY > 255) {
        doc.addPage();
        nextY = 20;
      }
      return nextY;
    };
    
    // Stats Summary
    const reportDateKey = normalizeDateKey(reportDate) || reportDate;
    const daySales = sales.filter(s => normalizeDateKey(s.date) === reportDateKey);
    const dayExpenses = expenses.filter(e => normalizeDateKey(e.date) === reportDateKey);
    const dayRestocks = restocks.filter(r => normalizeDateKey(r.date) === reportDateKey);
    
    const revenue = round(daySales.reduce((acc, s) => acc + (s.quantity * s.sellingPrice - s.discount), 0));
    const totalExpenses = round(dayExpenses.reduce((acc, e) => acc + e.amount, 0));
    const restockCost = round(dayRestocks.reduce((acc, r) => acc + (r.quantity * r.unitCost), 0));
    
    const cogs = round(daySales.reduce((acc, sale) => {
      const buyingPrice = sale.buyingPrice ?? products.find(p => p.id === sale.productId)?.buyingPrice ?? 0;
      return acc + (sale.quantity * buyingPrice);
    }, 0));
    
    const netProfit = round(revenue - totalExpenses - cogs);

    const clientsWithDebt = clients
      .filter(c => (Number(c.totalDebt) || 0) > 0)
      .sort((a, b) => (Number(b.totalDebt) || 0) - (Number(a.totalDebt) || 0));
    const totalOutstandingDebt = round(
      clients.reduce((acc, c) => acc + Math.max(0, Number(c.totalDebt) || 0), 0)
    );

    const lowStockProducts = products
      .filter(p => {
        const threshold = p.lowStockThreshold ?? 5;
        return (Number(p.stockQuantity) || 0) <= threshold;
      })
      .sort((a, b) => (Number(a.stockQuantity) || 0) - (Number(b.stockQuantity) || 0));

    const statsBody = [
      ['Total Revenue', f(revenue)],
      ['Operational Expenses', f(totalExpenses)],
      ['Restock Investment', f(restockCost)],
      ['Total Outstanding Client Debt', f(totalOutstandingDebt)],
      ['Low-Stock Items Count', `${lowStockProducts.length} item${lowStockProducts.length === 1 ? '' : 's'}`],
    ];

    if (userRole === 'executive') {
      statsBody.splice(3, 0, ['Net Daily Profit', f(netProfit)]);
    }

    autoTable(doc, {
      startY: 40,
      head: [['Metric', 'Value']],
      body: statsBody,
      theme: 'striped',
      headStyles: { fillColor: [10, 132, 255] }
    });

    // Sales Table
    if (daySales.length > 0) {
      const y = getSectionStartY();
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text('SALES LOG', 14, y);
      
      autoTable(doc, {
        startY: y + 5,
        head: [['Product', 'Qty', 'Price', 'Discount', 'Total']],
        body: daySales.map(s => {
          const product = products.find(p => p.id === s.productId);
          return [
            product?.name || 'Unknown',
            s.quantity,
            f(s.sellingPrice),
            f(s.discount),
            f(s.quantity * s.sellingPrice - s.discount)
          ];
        }),
      });
    }

    // Expenses Table
    if (dayExpenses.length > 0) {
      const y = getSectionStartY();
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text('EXPENSE LOG', 14, y);
      
      autoTable(doc, {
        startY: y + 5,
        head: [['Description', 'Category', 'Amount']],
        body: dayExpenses.map(e => [
          e.description,
          e.category,
          f(e.amount)
        ]),
      });
    }

    // Client Debt Summary Section
    {
      const y = getSectionStartY();
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text('CLIENT DEBT SUMMARY', 14, y);

      const debtBody: (string | number)[][] = clientsWithDebt.length > 0
        ? [
            ...clientsWithDebt.map(c => [
              c.name || 'Unnamed Client',
              c.phone || 'N/A',
              f(round(Number(c.totalDebt) || 0))
            ]),
            [
              'TOTAL OUTSTANDING DEBT',
              `${clientsWithDebt.length} debtor${clientsWithDebt.length === 1 ? '' : 's'} (${clients.length} total clients)`,
              f(totalOutstandingDebt)
            ]
          ]
        : [
            ['No outstanding client debts', `${clients.length} total clients`, f(0)]
          ];

      autoTable(doc, {
        startY: y + 5,
        head: [['Client', 'Phone / Summary', 'Outstanding Debt']],
        body: debtBody,
        theme: 'striped',
        headStyles: { fillColor: [245, 158, 11] },
        didParseCell: (data) => {
          if (clientsWithDebt.length > 0 && data.section === 'body' && data.row.index === debtBody.length - 1) {
            data.cell.styles.fontStyle = 'bold';
          }
        }
      });
    }

    // Low-Stock Products Section
    {
      const y = getSectionStartY();
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text('LOW-STOCK PRODUCTS', 14, y);

      const lowStockBody: (string | number)[][] = lowStockProducts.length > 0
        ? lowStockProducts.map(p => {
            const qty = Number(p.stockQuantity) || 0;
            const threshold = p.lowStockThreshold ?? 5;
            const unit = p.unit || 'pcs';
            return [
              p.name,
              p.category || 'General',
              `${qty} ${unit}`,
              `${threshold} ${unit}`,
              qty <= 0 ? 'OUT OF STOCK' : 'LOW STOCK'
            ];
          })
        : [
            ['All inventory levels healthy', '-', `${products.length} items tracked`, '-', 'OK']
          ];

      autoTable(doc, {
        startY: y + 5,
        head: [['Product', 'Category', 'Current Stock', 'Threshold', 'Status']],
        body: lowStockBody,
        theme: 'striped',
        headStyles: { fillColor: [239, 68, 68] }
      });
    }

    doc.save(`Rowina_Report_${reportDate}.pdf`);
  };

  const handleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setLoginError(null);
    setShowCredentialHelpActions(false);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login error details:", error);
      if (error.code === 'auth/popup-blocked') {
        setLoginError("POPUP BLOCKED. ALLOW POPUPS FOR THIS SITE OR USE EMAIL & PASSWORD.");
      } else if (error.code === 'auth/unauthorized-domain') {
        const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setLoginError(`DOMAIN "${currentHost.toUpperCase()}" IS NOT AUTHORIZED FOR GOOGLE SIGN-IN. ADD IT IN FIREBASE CONSOLE → AUTHENTICATION → AUTHORIZED DOMAINS, OR USE EMAIL & PASSWORD.`);
      } else if (isStandalone) {
        setLoginError("GOOGLE SIGN-IN IS RESTRICTED IN INSTALLED PWA MODE. PLEASE USE EMAIL & PASSWORD.");
      } else if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        // User closed the popup, no need for error message
      } else {
        setLoginError(error.message?.toUpperCase().replace('FIREBASE: ', '') || "GOOGLE SIGN-IN FAILED. TRY EMAIL.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    
    const emailInput = emailForm.email.trim().toLowerCase();
    const usernameInput = emailForm.username.trim();
    const usernameLower = usernameInput.toLowerCase();
    const password = emailForm.password;
    
    if (authMode === 'login') {
      if (!emailInput && !usernameInput) {
        setLoginError("PLEASE PROVIDE USERNAME OR EMAIL ADDRESS");
        return;
      }
      if (!password) {
        setLoginError("AUTHENTICATION PASS IS REQUIRED");
        return;
      }
    } else {
      if (!emailInput || !password || !usernameInput) {
        setLoginError("ALL FIELDS REQUIRED FOR ACCOUNT CREATION");
        return;
      }
    }

    setIsLoggingIn(true);
    setLoginError(null);
    setResetSent(false);
    setShowCredentialHelpActions(false);

    let targetEmail = emailInput;

    try {
      if (authMode === 'login') {
        // Resolve email from username via server-side lookup when emailInput is missing or not an email
        if (!targetEmail || !targetEmail.includes('@')) {
          if (usernameLower.includes('@')) {
            targetEmail = usernameLower;
          } else if (usernameLower) {
            let resolvedEmail: string | null = null;
            try {
              const resp = await fetch('/api/auth/resolve-username', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: usernameLower })
              });
              if (resp.ok) {
                const json = await resp.json();
                if (json?.found && typeof json.email === 'string') {
                  resolvedEmail = json.email;
                }
              }
            } catch (err) {
              console.warn("Backend username lookup error:", err);
            }

            if (resolvedEmail) {
              targetEmail = resolvedEmail.toLowerCase();
            } else {
              setLoginError(`NO ACCREDITED PROFILE FOUND FOR USERNAME "${usernameInput}". PLEASE ENTER YOUR REGISTERED EMAIL OR CREATE AN ACCOUNT.`);
              setIsLoggingIn(false);
              return;
            }
          }
        }

        const emailLower = targetEmail;

        let userCredential;
        try {
          userCredential = await signInWithEmailAndPassword(auth, emailLower, password);
        } catch (error: any) {
          // Verify staff temporary invite password on backend server (never expose or compare in client)
          let verifiedInvite: { valid?: boolean; displayName?: string } | null = null;
          try {
            const inviteResp = await fetch('/api/auth/verify-staff-invite', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: emailLower, password })
            });
            if (inviteResp.ok) {
              verifiedInvite = await inviteResp.json();
            }
          } catch (e) {
            console.warn("Staff invite verification error:", e);
          }

          if (verifiedInvite?.valid) {
            try {
              userCredential = await createUserWithEmailAndPassword(auth, emailLower, password);
              if (verifiedInvite.displayName) {
                await updateProfile(userCredential.user, { displayName: verifiedInvite.displayName });
              }
            } catch (createErr: any) {
              if (createErr.code === 'auth/email-already-in-use') {
                setLoginError("THIS EMAIL ALREADY HAS AN ACCOUNT PASSWORD. SIGN IN WITH YOUR EXISTING PASSWORD, GOOGLE, OR RESET PASSWORD BELOW.");
                setShowCredentialHelpActions(true);
                return;
              }
              throw createErr;
            }
          } else {
            // No invite match and signIn failed
            console.error("Firebase Auth sign-in failed:", error.code, error.message);
            if (error.code === 'auth/user-not-found') {
              setLoginError(`ACCOUNT NOT FOUND FOR ${emailLower.toUpperCase()}. CREATE AN ACCOUNT BELOW OR SET A PASSWORD.`);
              setShowCredentialHelpActions(true);
            } else if (error.code === 'auth/wrong-password') {
              setLoginError("INCORRECT PASSWORD. RETRY OR SEND A PASSWORD RESET LINK.");
              setShowCredentialHelpActions(true);
            } else if (error.code === 'auth/invalid-credential' || error.code === 'auth/invalid-login-credentials') {
              setLoginError(`SIGN-IN DENIED FOR ${emailLower.toUpperCase()}: WRONG PASSWORD, NO ACCOUNT YET, OR THIS EMAIL WAS CREATED WITH GOOGLE SIGN-IN (NO PASSWORD SET YET).`);
              setShowCredentialHelpActions(true);
            } else if (error.code === 'auth/invalid-email') {
              setLoginError("INVALID EMAIL ADDRESS FORMAT.");
            } else if (error.code === 'auth/too-many-requests') {
              setLoginError("TOO MANY FAILED ATTEMPTS. WAIT A MOMENT OR RESET YOUR PASSWORD.");
              setShowCredentialHelpActions(true);
            } else {
              setLoginError(error.message?.toUpperCase().replace('FIREBASE: ', '') || "LOGIN FAILED. PLEASE CHECK DETAILS.");
            }
            return;
          }
        }

        // Register/update username mapping via backend and authenticated Firestore
        if (usernameInput && userCredential?.user) {
          try {
            const token = await userCredential.user.getIdToken();
            await fetch('/api/auth/register-username', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify({ username: usernameLower, displayName: usernameInput })
            });
            await setDoc(doc(db, 'usernames', usernameLower), {
              email: emailLower,
              uid: userCredential.user.uid,
              displayName: usernameInput
            }, { merge: true });
          } catch (e) {
            console.warn("Could not save username mapping:", e);
          }
        }
        if (emailForm.username.trim() && userCredential?.user) {
          try {
            await updateProfile(userCredential.user, { displayName: emailForm.username.trim() });
            const userRef = doc(db, 'users', userCredential.user.uid);
            const existingProfile = await getDoc(userRef);
            if (existingProfile.exists()) {
              await updateDoc(userRef, { displayName: emailForm.username.trim() });
            }
          } catch (e) {
            console.warn("Could not update display name on login:", e);
          }
        }
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, targetEmail, password);
        await updateProfile(userCredential.user, { displayName: emailForm.username });
        if (usernameLower) {
          try {
            const token = await userCredential.user.getIdToken();
            await fetch('/api/auth/register-username', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify({ username: usernameLower, displayName: emailForm.username })
            });
            await setDoc(doc(db, 'usernames', usernameLower), {
              email: targetEmail,
              uid: userCredential.user.uid,
              displayName: emailForm.username
            }, { merge: true });
          } catch (e) {
            console.warn("Could not save username mapping on signup:", e);
          }
        }
      }
      setShowAuthScreen(false);
    } catch (error: any) {
      console.error("Email auth failed:", error);
      if (error.code === 'auth/network-request-failed' || !navigator.onLine) {
        setLoginError("NETWORK ERROR: PLEASE CHECK YOUR CONNECTION OR DISABLE AD-BLOCKERS");
      } else if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        setLoginError("INVALID ACCOUNT DETAILS");
        setShowCredentialHelpActions(true);
      } else if (error.code === 'auth/email-already-in-use') {
        setLoginError("THIS EMAIL IS ALREADY REGISTERED (POSSIBLY VIA GOOGLE SIGN-IN). USE GOOGLE ACCESS OR SEND A PASSWORD SETUP EMAIL BELOW.");
        setShowCredentialHelpActions(true);
      } else if (error.code === 'auth/weak-password') {
        setLoginError("PASSWORD MUST BE AT LEAST 6 CHARACTERS.");
      } else if (error.code === 'auth/too-many-requests') {
        setLoginError("TOO MANY ATTEMPTS. TRY AGAIN LATER.");
      } else {
        setLoginError(error.message?.toUpperCase().replace('FIREBASE: ', '') || "AUTHENTICATION FAILED");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleForgotPassword = async (overrideEmail?: string) => {
    const rawTarget = (overrideEmail ?? emailForm.email).trim().toLowerCase();
    if (!rawTarget || !rawTarget.includes('@')) {
      setLoginError("ENTER A VALID EMAIL ADDRESS FIRST");
      return;
    }
    setIsLoggingIn(true);
    setLoginError(null);
    setResetSent(false);
    try {
      await sendPasswordResetEmail(auth, rawTarget);
      setResetSent(true);
      setShowCredentialHelpActions(false);
    } catch (err: any) {
      console.error("Auth error:", err);
      if (err.code === 'auth/network-request-failed' || !navigator.onLine) {
        setLoginError("NETWORK ERROR. CHECK CONNECTION.");
      } else if (err.code === 'auth/invalid-email') {
        setLoginError("INVALID EMAIL ADDRESS FORMAT.");
      } else if (err.code === 'auth/too-many-requests') {
        setLoginError("TOO MANY REQUESTS. WAIT A FEW MINUTES BEFORE TRYING AGAIN.");
      } else {
        setLoginError(err.message.toUpperCase().replace('FIREBASE: ', ''));
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLinkEmailPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    if (linkPasswordValue.length < 6) {
      setLinkPasswordStatus({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    setIsLinkingPassword(true);
    setLinkPasswordStatus(null);
    try {
      const credential = EmailAuthProvider.credential(user.email, linkPasswordValue);
      await linkWithCredential(user, credential);
      setLinkPasswordValue('');
      setLinkPasswordStatus({
        type: 'success',
        text: `Password login enabled for ${user.email}. You can now sign in with either Email+Password or Google.`
      });
    } catch (err: any) {
      console.error("Link email/password error:", err);
      if (err.code === 'auth/provider-already-linked' || err.code === 'auth/credential-already-in-use') {
        setLinkPasswordStatus({ type: 'success', text: 'Email & password sign-in is already linked to this account.' });
      } else if (err.code === 'auth/requires-recent-login') {
        setLinkPasswordStatus({ type: 'error', text: 'Please log out and sign back in with Google once, then set your password here.' });
      } else if (err.code === 'auth/weak-password') {
        setLinkPasswordStatus({ type: 'error', text: 'Password is too weak. Use at least 6 characters.' });
      } else {
        setLinkPasswordStatus({ type: 'error', text: err.message || 'Failed to enable password login.' });
      }
    } finally {
      setIsLinkingPassword(false);
    }
  };

  const setupRecaptcha = () => {
    if (!(window as any).recaptchaVerifier) {
      try {
        (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
          'size': 'invisible',
          'callback': () => {
            // reCAPTCHA solved
          }
        });
      } catch (error) {
        console.error("Recaptcha init failed:", error);
      }
    }
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    if (!phoneNumber) {
      setLoginError("PHONE NUMBER REQUIRED");
      return;
    }

    setIsLoggingIn(true);
    setLoginError(null);
    try {
      setupRecaptcha();
      const appVerifier = (window as any).recaptchaVerifier;
      const result = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
      setConfirmationResult(result);
    } catch (error: any) {
      console.error("SMS send failed:", error);
      setLoginError("FAILED TO SEND SMS. USE FORMAT: +254...");
      if ((window as any).recaptchaVerifier) {
        (window as any).recaptchaVerifier.clear();
        (window as any).recaptchaVerifier = null;
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn || !confirmationResult) return;
    if (!verificationCode) {
      setLoginError("VERIFICATION CODE REQUIRED");
      return;
    }

    setIsLoggingIn(true);
    setLoginError(null);
    try {
      await confirmationResult.confirm(verificationCode);
      setShowAuthScreen(false);
    } catch (error: any) {
      console.error("Verification failed:", error);
      setLoginError("INVALID VERIFICATION CODE");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleUnlock = async () => {
    if (!lockInput.trim()) {
      setLockError('ENTER ' + (appLockConfig.type === 'pin' ? 'PIN' : 'PASSWORD'));
      return;
    }
    if (!user) {
      setLockError('PLEASE SIGN IN FIRST');
      return;
    }
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/security/lock/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ value: lockInput })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.unlocked) {
        setIsAppLocked(false);
        setLockInput('');
        setLockError(null);
      } else {
        setLockError(data?.error || 'INVALID ' + (appLockConfig.type === 'pin' ? 'PIN' : 'PASSWORD'));
        setLockInput('');
      }
    } catch {
      setLockError('COULD NOT VERIFY LOCK. CHECK CONNECTION.');
    }
  };

  const handleSaveAppLock = async () => {
    if (!user || !appLockDraftType || isSavingAppLock) return;
    const trimmed = appLockDraftValue.trim();
    if (appLockDraftType === 'pin' && !/^\d{4,12}$/.test(trimmed)) {
      setGlobalError('PIN must be 4 to 12 digits.');
      return;
    }
    if (appLockDraftType === 'password' && trimmed.length < 4) {
      setGlobalError('Password must be at least 4 characters.');
      return;
    }
    setIsSavingAppLock(true);
    setGlobalError(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/security/lock/set', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ type: appLockDraftType, value: trimmed })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || 'Failed to save app lock.');
      }
      setAppLockConfig({
        type: appLockDraftType,
        configured: true,
        sealedToken: data.sealedToken || null
      });
      setAppLockDraftValue('');
      setGlobalSuccess(`${appLockDraftType === 'pin' ? 'PIN' : 'Password'} lock saved securely on server.`);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to save app lock.');
    } finally {
      setIsSavingAppLock(false);
    }
  };

  const handleDisableAppLock = async () => {
    if (user) {
      try {
        const token = await user.getIdToken();
        await fetch('/api/security/lock', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch {
        // continue clearing local lock state
      }
    }
    safeStorage.remove('rowina_lock_config');
    setAppLockConfig({ type: null, configured: false, sealedToken: null });
    setAppLockDraftType(null);
    setAppLockDraftValue('');
    setIsAppLocked(false);
    setGlobalSuccess('App lock disabled.');
  };

  const handleForgotLock = async () => {
    await handleDisableAppLock();
    await handleLogout();
  };

  const handleActivateSubscription = async (plan: 'Basic' | 'Pro') => {
    if (!user?.uid) {
      setGlobalError('Please sign in to manage subscriptions.');
      return;
    }
    setConfirmModal(prev => ({ ...prev, isOpen: false }));
    try {
      setIsSubmitting(true);
      const token = await user.getIdToken();
      const resp = await fetch('/api/subscription/activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          plan,
          billingCycle: Number(billingCycle)
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || 'Subscription verification failed.');
      }

      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        plan: data.plan,
        hasSubscribed: Boolean(data.hasSubscribed)
      });
      setUserProfile(prev => prev ? { ...prev, plan: data.plan, hasSubscribed: Boolean(data.hasSubscribed) } : null);
      setGlobalSuccess(`${data.plan} plan activated (${data.receiptId}).`);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Subscription activation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      const uid = user?.uid || safeStorage.get('rowina_last_uid', '');
      if (uid) {
        safeStorage.remove(`rowina_backup_cache_${uid}`);
        safeStorage.remove(`rowina_offline_sync_queue_${uid}`);
      }
      safeStorage.remove('rowina_last_uid');
      safeStorage.remove('rowina_guest_mode');
      setIsGuestMode(false);
      setOfflineSyncQueue([]);
      wasAuthenticatedRef.current = false;
      await signOut(auth);
      setActiveTab('portfolio');
      setShowAuthScreen(true);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-rowina-black flex items-center justify-center p-6">
        <div className="text-center space-y-4 max-w-sm">
          <div className="w-12 h-12 border-3 border-rowina-blue border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="rowina-mono text-zinc-400 text-xs tracking-widest uppercase font-bold">Initializing Rowina Systems...</p>
          <button
            type="button"
            onClick={() => setIsAuthReady(true)}
            className="text-[10px] rowina-mono text-zinc-600 hover:text-rowina-blue tracking-wider pt-2 block mx-auto transition-colors underline"
          >
            Tap to enter if connection is slow
          </button>
        </div>
      </div>
    );
  }

  if (isAuthReady && !user && showAuthScreen) {
    return (
      <div className="min-h-screen bg-rowina-black flex items-center justify-center p-6 sm:p-12 overflow-y-auto">
        <div className="max-w-md w-full py-12 pb-20 space-y-12 text-center">
          <div className="space-y-4 relative">
            <button
              type="button"
              onClick={toggleTheme}
              className="absolute -top-12 left-0 sm:-left-8 bg-zinc-900 border border-zinc-800 p-3 rounded-2xl text-zinc-400 hover:text-rowina-blue hover:border-rowina-blue transition-all active:scale-95 shadow-xl"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            {(showInstallButton || (isIOS && !isStandalone)) && (
              <motion.button
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={handleInstallClick}
                className="absolute -top-12 right-0 sm:-right-8 bg-zinc-900 border border-zinc-800 p-3 rounded-2xl text-rowina-blue hover:scale-105 transition-all active:scale-95 shadow-xl"
                title="Install App"
              >
                <Download size={20} />
              </motion.button>
            )}
            <div className="flex flex-col items-center gap-4">
              <img
                src="/pwa-192x192.png"
                alt="Rowina Audit Logo"
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl object-cover border border-zinc-800 shadow-2xl"
              />
              <h1 className="text-5xl sm:text-7xl rowina-title font-bold text-white tracking-tight">Rowina<br />Audit</h1>
            </div>
            <p className="rowina-mono text-zinc-500 text-xs tracking-[0.4em] uppercase font-bold">Secure Core v2.0</p>
          </div>
          
          <div className="bg-rowina-gray p-8 sm:p-10 rounded-[48px] border border-zinc-800 shadow-2xl">
            <div className="space-y-10">
                <>
                  {!isForgotPassword && (
                    <div className="flex bg-rowina-black p-1 rounded-2xl border border-zinc-800/80 mb-6">
                      <button
                        type="button"
                        onClick={() => { setAuthMode('login'); setLoginError(null); setResetSent(false); setShowCredentialHelpActions(false); }}
                        className={cn(
                          "flex-1 py-3 rounded-xl text-xs font-bold rowina-mono uppercase tracking-wider transition-all",
                          authMode === 'login' ? "bg-rowina-blue text-black shadow-md" : "text-zinc-500 hover:text-zinc-300"
                        )}
                      >
                        Login
                      </button>
                      <button
                        type="button"
                        onClick={() => { setAuthMode('signup'); setLoginError(null); setResetSent(false); setShowCredentialHelpActions(false); }}
                        className={cn(
                          "flex-1 py-3 rounded-xl text-xs font-bold rowina-mono uppercase tracking-wider transition-all",
                          authMode === 'signup' ? "bg-rowina-blue text-black shadow-md" : "text-zinc-500 hover:text-zinc-300"
                        )}
                      >
                        Create Account
                      </button>
                    </div>
                  )}

                  <div className="space-y-2 text-center text-balance">
                    <h2 className="text-2xl font-bold text-white uppercase tracking-tight">
                      {isForgotPassword ? 'Reset Access' : (authMode === 'login' ? 'Secure Login' : 'Create Account')}
                    </h2>
                    <p className="text-zinc-500 text-sm">
                      {isForgotPassword 
                        ? "We'll send you a recovery link." 
                        : (authMode === 'login' ? 'Welcome back. Provide credentials below.' : 'Create your account to access Rowina Audit.')}
                    </p>
                  </div>
                  
                  <form 
                    onSubmit={isForgotPassword ? (e) => { e.preventDefault(); handleForgotPassword(); } : handleEmailAuth} 
                    className="space-y-6"
                  >
                    <div className="space-y-4">
                      {isForgotPassword ? (
                        <input 
                          type="email"
                          placeholder="EMAIL ADDRESS"
                          value={emailForm.email}
                          onChange={e => setEmailForm({...emailForm, email: e.target.value})}
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-5 text-sm focus:border-rowina-blue outline-none transition-all shadow-inner"
                          required
                        />
                      ) : (
                        <>
                          <input 
                            type="text"
                            placeholder={authMode === 'login' ? "USER NAME / ACCREDITED NAME" : "FULL NAME / USERNAME"}
                            value={emailForm.username}
                            onChange={e => setEmailForm({...emailForm, username: e.target.value})}
                            className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-5 text-sm focus:border-rowina-blue outline-none transition-all shadow-inner"
                            required={authMode === 'signup'}
                          />
                          <input 
                            type="text"
                            placeholder={authMode === 'login' ? "EMAIL ADDRESS (OPTIONAL IF USERNAME ENTERED)" : "EMAIL ADDRESS"}
                            value={emailForm.email}
                            onChange={e => setEmailForm({...emailForm, email: e.target.value})}
                            className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-5 text-sm focus:border-rowina-blue outline-none transition-all shadow-inner"
                            required={authMode === 'signup'}
                          />
                          <div className="relative">
                            <input 
                              type={showPassword ? "text" : "password"}
                              placeholder="AUTHENTICATION PASS"
                              value={emailForm.password}
                              onChange={e => setEmailForm({...emailForm, password: e.target.value})}
                              className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-5 text-sm focus:border-rowina-blue outline-none transition-all pr-12 shadow-inner"
                              required
                            />
                            <button 
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-6 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 transition-colors"
                            >
                              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                          </div>
                        </>
                      )}
                      
                      {!isForgotPassword && authMode === 'login' && (
                        <div className="flex justify-end">
                          <button 
                            type="button"
                            onClick={() => setIsForgotPassword(true)}
                            className="text-[10px] rowina-mono text-zinc-600 hover:text-rowina-blue transition-all uppercase tracking-widest font-bold"
                          >
                            Lost Credentials?
                          </button>
                        </div>
                      )}
                    </div>

                    {loginError && (
                      <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-xl text-center space-y-3">
                        <p className="text-rose-500 text-[10px] rowina-mono font-bold uppercase tracking-widest leading-relaxed">{loginError}</p>
                        {showCredentialHelpActions && (
                          <div className="flex flex-wrap gap-2 justify-center pt-1">
                            {emailForm.email.includes('@') && (
                              <button
                                type="button"
                                disabled={isLoggingIn}
                                onClick={() => handleForgotPassword(emailForm.email)}
                                className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-[9px] rowina-mono font-bold text-rowina-blue hover:border-rowina-blue transition-all uppercase tracking-wider"
                              >
                                Set / Reset Password via Email
                              </button>
                            )}
                            {authMode === 'login' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAuthMode('signup');
                                  setLoginError(null);
                                  setShowCredentialHelpActions(false);
                                }}
                                className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-[9px] rowina-mono font-bold text-emerald-400 hover:border-emerald-400 transition-all uppercase tracking-wider"
                              >
                                Create New Account
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {resetSent && (
                      <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl text-center">
                        <p className="text-emerald-500 text-[10px] rowina-mono font-bold uppercase tracking-widest">Password setup / recovery link sent! Check your Inbox &amp; Spam folder.</p>
                      </div>
                    )}

                    <button 
                      type="submit"
                      disabled={isLoggingIn}
                      className="w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest uppercase transition-all rowina-pill-active shadow-lg shadow-rowina-blue/20"
                    >
                      {isLoggingIn 
                        ? (isForgotPassword ? 'Sending...' : 'Initializing...') 
                        : (isForgotPassword ? 'Send Recovery Link' : (authMode === 'login' ? 'Access Now' : 'Sign Up'))}
                    </button>
                  </form>
                  
                  {isForgotPassword && (
                    <button 
                      onClick={() => { setIsForgotPassword(false); setResetSent(false); setLoginError(null); }}
                      className="w-full text-[10px] rowina-mono text-zinc-600 hover:text-white uppercase tracking-widest text-center"
                    >
                      ← Back to Login
                    </button>
                  )}
                </>
            </div>

            {!isForgotPassword && (
              <div className="pt-10 border-t border-zinc-800/50 mt-10 space-y-6">
                <div className="flex items-center gap-4 text-zinc-800">
                  <div className="flex-1 h-[1px] bg-zinc-800" />
                  <span className="text-[10px] rowina-mono uppercase tracking-[0.4em]">External</span>
                  <div className="flex-1 h-[1px] bg-zinc-800" />
                </div>
                
                <button 
                  type="button"
                  onClick={handleLogin}
                  disabled={isLoggingIn}
                  className="w-full bg-zinc-900 border border-zinc-800 py-5 rounded-2xl flex items-center justify-center gap-3 hover:bg-zinc-800 transition-all text-[11px] font-bold rowina-mono uppercase tracking-[0.2em] text-zinc-300 shadow-inner disabled:opacity-50"
                >
                  <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="G" className="w-5 h-5 grayscale opacity-50" />
                  {isLoggingIn ? 'Connecting Google...' : 'Google Access'}
                </button>

                <div className="pt-4 flex flex-col gap-6">
                  <button 
                    onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setLoginError(null); setShowCredentialHelpActions(false); }}
                    className="text-[10px] rowina-mono text-zinc-500 hover:text-white transition-all uppercase tracking-widest text-center"
                  >
                    {authMode === 'login' ? "Need an account? Create Account →" : "← Already registered? Login"}
                  </button>
                  
                  <button 
                    type="button"
                    onClick={enterGuestMode}
                    className="text-[10px] rowina-mono text-zinc-400 hover:text-rowina-blue transition-all uppercase tracking-widest text-center cursor-pointer"
                  >
                    Guest Bypass
                  </button>
                </div>
              </div>
            )}
          </div>
          
          <p className="text-[10px] rowina-mono text-zinc-700 uppercase tracking-widest">
            Authorized Personnel Only • Encrypted Session
          </p>
        </div>
      </div>
    );
  }

  if (isAppLocked && appLockConfig.configured && appLockConfig.type && user) {
    return (
      <div className="min-h-screen bg-rowina-black flex items-center justify-center p-6">
        <div className="max-w-md w-full space-y-12 text-center">
          <div className="space-y-4">
            <h1 className="text-6xl sm:text-8xl rowina-title font-bold text-white">Rowina<br />Sales</h1>
            <p className="rowina-mono text-zinc-500 text-xs tracking-[0.3em] uppercase">System Locked</p>
          </div>
          
          <div className="bg-rowina-gray p-8 rounded-[40px] border border-zinc-800 space-y-8">
            <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto text-rowina-blue">
              <Lock size={32} />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white">Enter {appLockConfig.type === 'pin' ? 'PIN' : 'Password'}</h2>
              <p className="text-zinc-500 text-sm">Unlock your session to continue.</p>
            </div>

            <div className="space-y-4">
              <input 
                type="password"
                inputMode={appLockConfig.type === 'pin' ? 'numeric' : 'text'}
                placeholder={appLockConfig.type === 'pin' ? '••••' : 'PASSWORD'}
                value={lockInput}
                onChange={e => setLockInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleUnlock()}
                className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-center text-2xl tracking-[0.5em] focus:border-rowina-blue outline-none transition-all"
                autoFocus
              />
              {lockError && <p className="text-rose-500 text-[10px] rowina-mono uppercase">{lockError}</p>}
              <button 
                onClick={handleUnlock}
                className="w-full bg-rowina-blue text-black py-4 rounded-2xl font-bold rowina-mono text-sm tracking-widest hover:scale-[1.02] transition-all"
              >
                UNLOCK
              </button>
            </div>
            
            <div className="flex flex-col gap-4 pt-4">
              <button 
                onClick={handleForgotLock}
                className="text-[10px] rowina-mono text-zinc-600 uppercase tracking-widest hover:text-rowina-blue transition-all"
              >
                Forgot {appLockConfig.type === 'pin' ? 'PIN' : 'Password'}? Reset via Logout
              </button>
              <button 
                onClick={handleLogout}
                className="text-[10px] rowina-mono text-zinc-500 uppercase tracking-widest hover:text-white transition-all"
              >
                Switch Account
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-rowina-black text-zinc-100 p-6 md:p-12 max-w-2xl mx-auto pb-32">
      <input
        ref={logoFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) {
            handleUploadBusinessLogo(file);
          }
        }}
      />
      {/* Global Error Toast */}
      <AnimatePresence>
        {globalError && (
          <motion.div 
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-md px-6 pointer-events-none"
          >
            <div className="bg-rose-500 text-white p-4 rounded-2xl shadow-2xl flex items-center justify-between gap-4 border border-rose-400 pointer-events-auto">
              <div className="flex items-center gap-3">
                <AlertTriangle size={18} />
                <p className="text-[10px] rowina-mono font-bold uppercase tracking-widest">{globalError}</p>
              </div>
              <button type="button" onClick={() => setGlobalError(null)} className="p-1 hover:bg-white/20 rounded-lg transition-all">
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
        {globalSuccess && (
          <motion.div 
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-md px-6 pointer-events-none"
          >
            <div className="bg-emerald-500 text-black p-4 rounded-2xl shadow-2xl flex items-center justify-between gap-4 border border-emerald-400 pointer-events-auto">
              <div className="flex items-center gap-3">
                <CheckCircle2 size={18} />
                <p className="text-[10px] rowina-mono font-bold uppercase tracking-widest">{globalSuccess}</p>
              </div>
              <button type="button" onClick={() => setGlobalSuccess(null)} className="p-1 hover:bg-black/10 rounded-lg transition-all">
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* PWA Install Button */}
      {(showInstallButton || (isIOS && !isStandalone)) && (
        <motion.button
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={handleInstallClick}
          className="fixed bottom-24 right-6 z-50 bg-rowina-blue text-black px-6 py-4 rounded-full font-bold rowina-mono text-xs tracking-widest shadow-2xl shadow-rowina-blue/20 flex items-center gap-3 hover:scale-105 transition-all active:scale-95"
        >
          <img src="/pwa-192x192.png" alt="" className="w-6 h-6 rounded-lg object-cover" />
          <Download size={18} />
          INSTALL ROWINA AUDIT
        </motion.button>
      )}

      {/* Header */}
      <header className="mb-12">
        <div className="flex justify-between items-start gap-4 mb-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <img
              src={businessLogo || '/pwa-192x192.png'}
              alt={businessLogo ? 'Business Logo' : 'Rowina Audit Logo'}
              referrerPolicy="no-referrer"
              className={cn(
                "w-12 h-12 sm:w-16 sm:h-16 rounded-2xl border border-zinc-800 shrink-0 shadow-lg",
                businessLogo ? "object-contain bg-white/5 p-1.5" : "object-cover"
              )}
            />
            <h1 className="text-4xl sm:text-6xl rowina-title font-bold">Rowina<br />Audit</h1>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3 items-start justify-end">
            <div className="flex flex-col gap-2">
              {stores.length > 0 && (
                <div className="relative">
                  <select 
                    value={selectedStoreId}
                    onChange={(e) => setSelectedStoreId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-full px-4 py-1.5 text-[8px] rowina-mono text-zinc-300 focus:outline-none focus:border-rowina-blue transition-all appearance-none cursor-pointer pr-8"
                  >
                    {userRole === 'executive' && <option value="ALL">ALL STORES</option>}
                    {stores
                      .filter(s => userRole === 'executive' || userProfile?.assignedStoreIds?.includes(s.id))
                      .map(s => (
                        <option key={s.id} value={s.id}>{s.name.toUpperCase()}</option>
                      ))
                    }
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none" size={10} />
                </div>
              )}
              <div className="px-3 py-1 bg-zinc-900 rounded-full border border-zinc-800 text-[8px] rowina-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className={cn("w-1.5 h-1.5 rounded-full", !user && isGuestMode ? "bg-amber-400" : (userRole === 'executive' ? "bg-rowina-blue" : "bg-zinc-500"))} />
                <span className={!user && isGuestMode ? "text-amber-400" : (userRole === 'executive' ? "text-rowina-blue" : "text-zinc-400")}>
                  {!user && isGuestMode ? 'GUEST' : userRole.toUpperCase()}
                </span>
              </div>
              <select 
                value={currencyCode}
                onChange={(e) => {
                  safeStorage.set('rowina_currency_user_selected', 'true');
                  setCurrencyCode(e.target.value);
                }}
                className="bg-zinc-900 border border-zinc-800 rounded-full px-3 py-1 text-[8px] rowina-mono text-zinc-300 focus:outline-none focus:border-rowina-blue transition-all appearance-none cursor-pointer text-center"
              >
                {EAST_AFRICAN_CURRENCIES.map(c => (
                  <option key={c.code} value={c.code}>{c.code} - {c.name}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-12 h-12 rounded-full border border-zinc-800 flex items-center justify-center text-zinc-500 hover:text-rowina-blue hover:border-rowina-blue transition-all"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={22} /> : <Moon size={22} />}
            </button>
            <div className="relative">
              <button 
                onClick={() => requireAuth(() => setActiveTab('alerts'))}
                className={cn(
                  "w-12 h-12 rounded-full border border-zinc-800 flex items-center justify-center transition-all",
                  triggeredAlerts.some(a => !a.isRead) ? "text-rowina-blue border-rowina-blue animate-pulse" : "text-zinc-500 hover:text-white hover:border-zinc-600"
                )}
              >
                <Bell size={24} />
              </button>
              {triggeredAlerts.some(a => !a.isRead) && (
                <span className="absolute top-0 right-0 w-3 h-3 bg-rowina-blue rounded-full border-2 border-rowina-black" />
              )}
            </div>
            {appLockConfig.configured && appLockConfig.type && (
              <button 
                onClick={() => requireAuth(() => setIsAppLocked(true))}
                className="w-12 h-12 rounded-full border border-zinc-800 flex items-center justify-center text-zinc-500 hover:text-rowina-blue hover:border-rowina-blue transition-all"
                title="Lock App"
              >
                <Lock size={24} />
              </button>
            )}
            <button 
              onClick={() => setActiveTab('help')}
              className={cn(
                "w-12 h-12 rounded-full border border-zinc-800 flex items-center justify-center transition-all",
                activeTab === 'help' ? "text-rowina-blue border-rowina-blue" : "text-zinc-500 hover:text-white hover:border-zinc-600"
              )}
              title="User Guide"
            >
              <HelpCircle size={24} />
            </button>
            {user ? (
              <button 
                onClick={handleLogout}
                className="w-12 h-12 rounded-full border border-zinc-800 flex items-center justify-center text-zinc-500 hover:text-rowina-blue hover:border-rowina-blue transition-all"
                title="Logout"
              >
                <LogOut size={24} />
              </button>
            ) : (
              <button 
                onClick={() => { setAuthMode('login'); setShowAuthScreen(true); }}
                className="w-12 h-12 rounded-full border border-zinc-800 flex items-center justify-center text-rowina-blue border-rowina-blue animate-pulse transition-all"
                title="Login"
              >
                <LogIn size={24} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Automatic Offline Access & Cloud Sync Status Bar */}
      {(!isOnline || offlineSyncQueue.length > 0 || isSyncingQueue) && (
        <div className={cn(
          "border p-4 rounded-2xl mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
          !isOnline
            ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
            : "bg-rowina-blue/10 border-rowina-blue/30 text-rowina-blue"
        )}>
          <div className="flex items-center gap-3">
            {!isOnline ? (
              <WifiOff size={18} className="text-amber-400 shrink-0" />
            ) : (
              <RefreshCw size={18} className={cn("text-rowina-blue shrink-0", (isSyncingQueue || offlineSyncQueue.length > 0) && "animate-spin")} />
            )}
            <div>
              <p className="text-[10px] rowina-mono font-bold uppercase tracking-wider">
                {!isOnline
                  ? 'Offline Mode Active — New entries update immediately & sync automatically once online'
                  : `Auto-Syncing ${offlineSyncQueue.length} saved ${offlineSyncQueue.length === 1 ? 'entry' : 'entries'} to cloud...`}
              </p>
              {offlineSyncQueue.length > 0 && !isOnline && (
                <p className="text-[9px] rowina-mono text-amber-300/80 uppercase tracking-widest mt-0.5">
                  {offlineSyncQueue.length} {offlineSyncQueue.length === 1 ? 'entry' : 'entries'} saved locally — automatic cloud sync queued
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* External Notifications Command Banner (WhatsApp-Style) */}
      {userProfile && (
        <div className="bg-rowina-gray border border-zinc-800 p-5 rounded-[24px] mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex items-center gap-4">
            <div className={cn(
              "w-12 h-12 rounded-2xl flex items-center justify-center transition-all",
              userProfile?.externalNotificationsEnabled ? "bg-rowina-blue/20 text-rowina-blue shadow-[0_0_15px_rgba(10,132,255,0.25)]" : "bg-zinc-800 text-zinc-500"
            )}>
              {userProfile?.externalNotificationsEnabled ? <Bell size={24} className="animate-bounce" /> : <BellOff size={24} />}
            </div>
            <div>
              <h4 className="text-sm font-bold text-white tracking-tight uppercase">Device Notification Center</h4>
              <p className="text-[10px] rowina-mono text-zinc-500 uppercase tracking-widest leading-none mt-1">
                {userProfile?.externalNotificationsEnabled ? "WhatsApp-style desktop alerts active" : "Signals disabled • Click to authorize notifications"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={playLowStockAlertSound}
              className="flex items-center gap-1.5 px-3.5 py-3 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 font-bold rowina-mono text-[9px] tracking-widest transition-all border border-zinc-700/50"
              title="Preview subtle low stock chime sound"
            >
              <Volume2 size={13} className="text-rowina-blue" />
              <span className="hidden sm:inline">TEST CHIME</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!userProfile) return;
                const next = userProfile.lowStockSoundEnabled === false;
                try {
                  if (user?.uid && userProfile.id !== 'guest') {
                    await updateDoc(doc(db, 'users', userProfile.id), { lowStockSoundEnabled: next });
                  }
                  setUserProfile({ ...userProfile, lowStockSoundEnabled: next });
                  if (next) playLowStockAlertSound();
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.id}`);
                }
              }}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-3 rounded-full font-bold rowina-mono text-[9px] tracking-widest transition-all border",
                userProfile?.lowStockSoundEnabled !== false
                  ? "bg-rowina-blue/20 text-rowina-blue border-rowina-blue/40 shadow-[0_0_12px_rgba(10,132,255,0.2)]"
                  : "bg-zinc-800 text-zinc-500 border-zinc-700/50"
              )}
              title="Toggle low stock sound alert"
            >
              {userProfile?.lowStockSoundEnabled !== false ? <Volume2 size={13} /> : <VolumeX size={13} />}
              <span>{userProfile?.lowStockSoundEnabled !== false ? "SOUND ON" : "MUTED"}</span>
            </button>

            <button 
              onClick={async () => {
                if (!userProfile) return;
                const next = !userProfile.externalNotificationsEnabled;
                if (next && "Notification" in window) {
                  const permission = await Notification.requestPermission();
                  if (permission !== "granted") {
                    setGlobalError("Notification permission denied by device. Please reset browser site permissions.");
                    return;
                  } else {
                    try {
                      new Notification("Rowina Audit", {
                        body: "WhatsApp-style device alerts successfully synchronized!",
                        icon: "/favicon.ico"
                      });
                    } catch (e) {
                      console.error("Notification constructor error:", e);
                    }
                  }
                }
                try {
                  if (user?.uid && userProfile.id !== 'guest') {
                    await updateDoc(doc(db, 'users', userProfile.id), { externalNotificationsEnabled: next });
                  }
                  setUserProfile({ ...userProfile, externalNotificationsEnabled: next });
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.id}`);
                }
              }}
              className={cn(
                "flex items-center gap-2 px-5 py-3 rounded-full font-bold rowina-mono text-[9px] tracking-widest transition-all hover:scale-[1.02] active:scale-[0.98]",
                userProfile?.externalNotificationsEnabled 
                  ? "bg-rowina-blue text-black shadow-lg shadow-rowina-blue/20" 
                  : "bg-zinc-800 text-zinc-400 hover:text-white"
              )}
            >
              {userProfile?.externalNotificationsEnabled ? "ONLINE / SYNCED" : "OFFLINE / CONNECT"}
              <div className={cn(
                "w-1.5 h-1.5 rounded-full",
                userProfile?.externalNotificationsEnabled ? "bg-black animate-ping" : "bg-zinc-600"
              )} />
            </button>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="bg-rowina-gray rounded-2xl p-1.5 flex mb-12 border border-zinc-800/50 gap-2 overflow-x-auto no-scrollbar items-center">
        {[
          { id: 'portfolio', label: 'PORTFOLIO' },
          { id: 'history', label: 'HISTORY' },
          { id: 'store', label: 'STORE' },
          { id: 'clients', label: 'CLIENTS' },
          { id: 'calendar', label: 'CALENDAR' },
          { id: 'documents', label: 'DOCUMENTS' },
          { id: 'reports', label: 'REPORTS' },
          { id: 'alerts', label: 'ALERTS' },
          { id: 'staff', label: 'STAFF' },
          { id: 'stores', label: 'STORES' },
          { id: 'subscription', label: 'SUBSCRIPTION' },
          { id: 'security', label: 'SECURITY' },
          { id: 'help', label: 'HELP' },
        ].filter(tab => {
          if (!user && isGuestMode) {
            return tab.id !== 'staff' && tab.id !== 'subscription';
          }
          if (userRole === 'executive') return true;
          return tab.id !== 'alerts' && tab.id !== 'staff' && tab.id !== 'stores' && tab.id !== 'subscription';
        }).map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              if (tab.id === 'portfolio') {
                setIsPortfolioBreakdownOpen(false);
              }
              if (['alerts', 'staff', 'stores', 'security'].includes(tab.id)) {
                requireAuth(() => setActiveTab(tab.id as Tab));
              } else {
                setActiveTab(tab.id as Tab);
              }
            }}
            className={cn(
              "flex-shrink-0 py-2 rounded-xl text-[9px] sm:text-[10px] font-bold rowina-mono transition-all duration-300 whitespace-nowrap px-3 sm:px-4",
              activeTab === tab.id 
                ? "rowina-pill-active" 
                : "text-zinc-500 hover:text-zinc-300"
            )}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Content */}
      <AnimatePresence>
        {activeTab === 'portfolio' && (
          <motion.div
            key="portfolio"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {!isPortfolioBreakdownOpen ? (
              <>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold rowina-title">
                  {timePeriod === 'daily' ? "Today's Overview" : "Portfolio Overview"}
                </h2>
                <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
                  {timePeriod === 'daily' ? format(new Date(), 'MMMM dd, yyyy') : 'Aggregate Performance'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <div className="relative flex-1 md:flex-none">
                  <select 
                    value={timePeriod}
                    onChange={(e) => setTimePeriod(e.target.value as any)}
                    className="w-full bg-rowina-gray border border-zinc-800 rounded-2xl px-4 py-2 text-[10px] rowina-mono font-bold text-zinc-400 focus:text-white focus:border-rowina-blue outline-none appearance-none cursor-pointer transition-all uppercase pr-8"
                  >
                    <option value="daily">TODAY</option>
                    <option value="weekly">LAST 7 DAYS</option>
                    <option value="monthly">LAST 30 DAYS</option>
                    <option value="yearly">LAST YEAR</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none" size={12} />
                </div>
                <div className="relative flex-1 md:flex-none">
                  <select 
                    value={paymentMethodFilter}
                    onChange={(e) => setPaymentMethodFilter(e.target.value as any)}
                    className="w-full bg-rowina-gray border border-zinc-800 rounded-2xl px-4 py-2 text-[10px] rowina-mono font-bold text-zinc-400 focus:text-white focus:border-rowina-blue outline-none appearance-none cursor-pointer transition-all uppercase pr-8"
                  >
                    <option value="ALL">ALL PAYMENTS</option>
                    <option value="Cash">CASH</option>
                    <option value="Credit">CREDIT</option>
                    <option value="Mobile Money Transfer">MOBILE MONEY</option>
                    <option value="Cheque">CHEQUE</option>
                    <option value="Bank">BANK</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none" size={12} />
                </div>
                <button
                  type="button"
                  onClick={() => requireAuth(() => {
                    closeAllModals();
                    const todayStr = format(new Date(), 'yyyy-MM-dd');
                    setSaleForm(prev => {
                      const hasDraft = Boolean(prev.productId || prev.quantity || prev.discount);
                      return {
                        ...getDefaultSaleForm(),
                        ...prev,
                        date: hasDraft ? (normalizeDateKey(prev.date) || todayStr) : todayStr
                      };
                    });
                    setIsSaleModalOpen(true);
                  })}
                  className="text-[10px] rowina-mono font-bold text-rowina-blue border border-rowina-blue/30 px-3.5 py-2 rounded-2xl hover:bg-rowina-blue/10 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  ADD SALE
                </button>
                <button
                  type="button"
                  onClick={() => requireAuth(() => {
                    closeAllModals();
                    const todayStr = format(new Date(), 'yyyy-MM-dd');
                    setExpenseForm(prev => {
                      const hasDraft = Boolean((prev.description || '').trim() || prev.amount);
                      return {
                        ...getDefaultExpenseForm(),
                        ...prev,
                        date: hasDraft ? (normalizeDateKey(prev.date) || todayStr) : todayStr
                      };
                    });
                    setIsExpenseModalOpen(true);
                  })}
                  className="text-[10px] rowina-mono font-bold text-zinc-400 border border-zinc-800 px-3.5 py-2 rounded-2xl hover:text-white hover:bg-white/5 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  ADD EXPENSE
                </button>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard 
                label="Revenue" 
                value={f(stats.current.revenue)} 
                trend={stats.trends.revenue}
              />
              <StatCard 
                label="Expenses" 
                value={f(stats.current.totalExpenses)} 
                trend={stats.trends.expenses}
                inverse
              />
              {userRole === 'executive' && (
                <>
                  <StatCard 
                    label="Gross Profit" 
                    value={f(stats.current.grossProfit)} 
                    trend={stats.trends.grossProfit}
                  />
                  <StatCard 
                    label="Net Profit" 
                    value={f(stats.current.netProfit)} 
                    trend={stats.trends.netProfit}
                    highlight={stats.current.netProfit >= 0 ? "emerald" : "rose"}
                  />
                  <div className="bg-rowina-gray p-5 sm:p-6 rounded-[32px] border border-zinc-800 relative min-h-[110px] min-w-0 overflow-hidden flex flex-col justify-between sm:col-span-2 lg:col-span-1">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest truncate">Profit Margin</p>
                      <div className={cn(
                        "flex items-center gap-0.5 rowina-mono text-[10px] font-bold shrink-0",
                        stats.trends.margin >= 0 ? "text-emerald-500" : "text-rose-500"
                      )}>
                        {stats.trends.margin >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                        {Math.abs(stats.trends.margin).toFixed(1)}%
                      </div>
                    </div>
                    <div className="mt-3 min-w-0 w-full">
                      <AdaptiveFigure
                        text={`${stats.current.margin.toFixed(1)}%`}
                        variant="stat"
                        className="font-bold tracking-tight text-white"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Daily Sales Goal */}
            {(() => {
              const todayStr = format(new Date(), 'yyyy-MM-dd');
              const todayRevenue = getDayStats(new Date()).revenue;
              const savedTodayGoal = getGoalAmountForDate(todayStr);
              const typedGoalValue = Number(dailySalesGoal);
              const hasTypedGoal = dailySalesGoal.trim() !== '' && Number.isFinite(typedGoalValue) && typedGoalValue > 0;
              const goalValue = savedTodayGoal > 0 ? savedTodayGoal : (hasTypedGoal ? typedGoalValue : 0);
              const hasGoal = goalValue > 0;
              const rawPercent = hasGoal ? (todayRevenue / goalValue) * 100 : 0;
              const clampedPercent = Math.min(Math.max(rawPercent, 0), 100);
              const remaining = hasGoal ? Math.max(0, round(goalValue - todayRevenue)) : 0;
              const exceeded = hasGoal && todayRevenue > goalValue ? round(todayRevenue - goalValue) : 0;
              const isGoalMet = hasGoal && todayRevenue >= goalValue;
              const radius = 46;
              const circumference = 2 * Math.PI * radius;
              const strokeDashoffset = circumference * (1 - clampedPercent / 100);

              return (
                <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-6">
                  <div className="flex-1 w-full space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className={cn(
                          "p-2 rounded-xl border",
                          isGoalMet
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                            : "bg-rowina-blue/10 border-rowina-blue/30 text-rowina-blue"
                        )}>
                          <Target size={16} />
                        </div>
                        <div>
                          <h3 className="rowina-mono text-xs font-bold text-rowina-blue tracking-widest uppercase">
                            Daily Sales Goal
                          </h3>
                          <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-wider">
                            {format(new Date(), 'MMMM dd, yyyy')}
                          </p>
                        </div>
                      </div>
                      <span className={cn(
                        "rowina-mono text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border",
                        !hasGoal
                          ? "border-zinc-800 text-zinc-500"
                          : isGoalMet
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                            : "border-rowina-blue/30 bg-rowina-blue/10 text-rowina-blue"
                      )}>
                        {!hasGoal ? 'NO GOAL SET' : isGoalMet ? 'GOAL MET' : 'IN PROGRESS'}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <label htmlFor="daily-sales-goal-input" className="sr-only">
                          Daily Sales Goal
                        </label>
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 rowina-mono text-[11px] font-bold text-zinc-500 uppercase pointer-events-none">
                          {currencyCode}
                        </span>
                        <input
                          id="daily-sales-goal-input"
                          type="number"
                          min="0"
                          step="any"
                          inputMode="decimal"
                          value={dailySalesGoal}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '' || Number(val) >= 0) {
                              setDailySalesGoal(val);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveDailyGoalToCalendar(todayStr, dailySalesGoal);
                            }
                          }}
                          placeholder="SET DAILY GOAL..."
                          aria-label="Daily Sales Goal"
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl pl-14 pr-10 py-3 text-sm font-bold text-white placeholder:text-zinc-600 placeholder:rowina-mono placeholder:text-[10px] placeholder:tracking-widest focus:border-rowina-blue outline-none transition-all"
                        />
                        {dailySalesGoal !== '' && (
                          <button
                            type="button"
                            onClick={() => setDailySalesGoal('')}
                            aria-label="Clear daily sales goal"
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white transition-colors"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={isSavingGoal}
                        onClick={() => saveDailyGoalToCalendar(todayStr, dailySalesGoal)}
                        className="px-4 py-3 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 border border-rowina-blue/40 bg-rowina-blue/10 text-rowina-blue hover:bg-rowina-blue hover:text-black transition-all cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Save size={14} />
                        {isSavingGoal ? 'SAVING...' : 'SAVE TO CALENDAR'}
                      </button>
                      {savedTodayGoal > 0 && (
                        <button
                          type="button"
                          disabled={isSavingGoal}
                          onClick={() => saveDailyGoalToCalendar(todayStr, '', true)}
                          className="px-3.5 py-3 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest border border-zinc-800 text-zinc-400 hover:text-rose-500 hover:border-rose-500/30 transition-all cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          CLEAR
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                      <div className="min-w-0">
                        <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest truncate">Today&apos;s Sales</p>
                        <AdaptiveFigure text={f(todayRevenue)} variant="sub" className="text-white mt-0.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest truncate">Target</p>
                        <AdaptiveFigure text={hasGoal ? f(goalValue) : '—'} variant="sub" className="text-white mt-0.5" />
                      </div>
                      <div className="col-span-2 sm:col-span-1 min-w-0">
                        <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest truncate">
                          {isGoalMet ? 'Exceeded By' : 'Remaining'}
                        </p>
                        <AdaptiveFigure
                          text={!hasGoal ? '—' : isGoalMet ? `+${f(exceeded)}` : f(remaining)}
                          variant="sub"
                          className={cn(
                            "mt-0.5",
                            !hasGoal ? "text-zinc-500" : isGoalMet ? "text-emerald-500" : "text-white"
                          )}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Circular Progress Indicator */}
                  <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                    <svg className="w-28 h-28" viewBox="0 0 112 112" role="img" aria-label={`Daily sales goal progress: ${hasGoal ? Math.round(rawPercent) : 0}%`}>
                      <circle
                        cx="56"
                        cy="56"
                        r={radius}
                        fill="none"
                        stroke={theme === 'light' ? '#e2e8f0' : '#27272a'}
                        strokeWidth="8"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={radius}
                        fill="none"
                        stroke={isGoalMet ? '#10b981' : (theme === 'light' ? '#006ce0' : '#0A84FF')}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        transform="rotate(-90 56 56)"
                        className="transition-all duration-500 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                      <span className={cn(
                        "text-xl font-bold tracking-tight",
                        isGoalMet ? "text-emerald-500" : "text-white"
                      )}>
                        {hasGoal ? `${Math.round(rawPercent)}%` : '0%'}
                      </span>
                      <span className="rowina-mono text-[8px] text-zinc-500 uppercase tracking-widest mt-0.5">
                        {!hasGoal ? 'NO GOAL' : isGoalMet ? 'GOAL MET' : 'TO TARGET'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Period Breakdown Card (opens like Store item cards) */}
            {(() => {
              const periodLabel = timePeriod === 'daily'
                ? 'TODAY'
                : timePeriod === 'weekly'
                  ? 'LAST 7 DAYS'
                  : timePeriod === 'monthly'
                    ? 'LAST 30 DAYS'
                    : 'LAST YEAR';
              const { salesCount, expensesCount } = stats.current.breakdown;
              return (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setIsPortfolioBreakdownOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsPortfolioBreakdownOpen(true);
                    }
                  }}
                  className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center group cursor-pointer hover:border-rowina-blue/50 transition-all"
                >
                  <div>
                    <h4 className="font-bold text-white mb-1">Period Financial Breakdown</h4>
                    <p className="rowina-mono text-[10px] text-zinc-500 uppercase">
                      {periodLabel} • {salesCount} {salesCount === 1 ? 'SALE' : 'SALES'} • {expensesCount} {expensesCount === 1 ? 'EXPENSE' : 'EXPENSES'}
                    </p>
                    <p className={cn(
                      "rowina-mono text-[9px] mt-2 uppercase",
                      stats.current.netProfit >= 0 ? "text-emerald-500" : "text-rose-500"
                    )}>
                      NET PROFIT: {f(stats.current.netProfit)} ({stats.current.margin.toFixed(1)}% MARGIN)
                    </p>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    <div>
                      <div className="flex items-center justify-end gap-2">
                        <span className="hidden sm:inline-block text-[10px] rowina-mono text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded">
                          EXP: {f(stats.current.totalExpenses)}
                        </span>
                        <p className="text-rowina-blue font-bold">{f(stats.current.revenue)}</p>
                      </div>
                      <p className="rowina-mono text-[9px] text-zinc-500 uppercase mt-1">
                        VIEW DETAILS
                      </p>
                    </div>
                    <ChevronRight size={18} className="text-zinc-500 group-hover:text-rowina-blue group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                </div>
              );
            })()}

            {/* Weekly Performance Chart */}
            <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="rowina-mono text-xs font-bold text-rowina-blue tracking-widest uppercase">Last 7 Days</h3>
                <div className="flex gap-4">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-rowina-blue" />
                    <span className="text-[8px] rowina-mono text-zinc-500 uppercase">Sales</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-zinc-600" />
                    <span className="text-[8px] rowina-mono text-zinc-500 uppercase">Expenses</span>
                  </div>
                </div>
              </div>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'light' ? '#e2e8f0' : '#1a1a1a'} vertical={false} />
                    <XAxis 
                      dataKey="name" 
                      stroke={theme === 'light' ? '#64748b' : '#525252'} 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false} 
                      dy={10}
                    />
                    <YAxis 
                      stroke={theme === 'light' ? '#64748b' : '#525252'} 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false} 
                      tickFormatter={(value) => `$${value}`}
                    />
                    <Tooltip 
                      cursor={{ fill: theme === 'light' ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.05)' }}
                      contentStyle={{ 
                        backgroundColor: theme === 'light' ? '#ffffff' : '#050505', 
                        border: theme === 'light' ? '1px solid #e2e8f0' : '1px solid #333', 
                        color: theme === 'light' ? '#0f172a' : '#f5f5f5',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontFamily: 'JetBrains Mono'
                      }} 
                      itemStyle={{ padding: '2px 0' }}
                    />
                    <Bar dataKey="sales" fill={theme === 'light' ? '#006ce0' : '#0A84FF'} radius={[4, 4, 0, 0]} barSize={20} />
                    <Bar dataKey="expenses" fill={theme === 'light' ? '#cbd5e1' : '#333'} radius={[4, 4, 0, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

              </>
            ) : (
              (() => {
                const periodLabel = timePeriod === 'daily'
                  ? `Today • ${format(new Date(), 'MMM dd, yyyy')}`
                  : timePeriod === 'weekly'
                    ? 'Last 7 Days'
                    : timePeriod === 'monthly'
                      ? 'Last 30 Days'
                      : 'Last Year';
                const paymentLabel = paymentMethodFilter === 'ALL' ? 'All Payments' : paymentMethodFilter;
                const b = stats.current.breakdown;
                const expenseRatio = stats.current.revenue > 0 ? round((stats.current.totalExpenses / stats.current.revenue) * 100) : 0;
                const cogsRatio = stats.current.revenue > 0 ? round((b.cogs / stats.current.revenue) * 100) : 0;

                return (
                  <div className="space-y-8">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setIsPortfolioBreakdownOpen(false)}
                        className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors rowina-mono text-[10px] font-bold cursor-pointer"
                      >
                        <ArrowLeft size={16} /> BACK TO PORTFOLIO
                      </button>
                      <div className="flex flex-wrap gap-3 w-full sm:w-auto">
                        <div className="relative flex-1 sm:flex-none">
                          <select
                            value={timePeriod}
                            onChange={(e) => setTimePeriod(e.target.value as any)}
                            className="w-full bg-rowina-gray border border-zinc-800 rounded-2xl px-4 py-2 text-[10px] rowina-mono font-bold text-zinc-400 focus:text-white focus:border-rowina-blue outline-none appearance-none cursor-pointer transition-all uppercase pr-8"
                          >
                            <option value="daily">TODAY</option>
                            <option value="weekly">LAST 7 DAYS</option>
                            <option value="monthly">LAST 30 DAYS</option>
                            <option value="yearly">LAST YEAR</option>
                          </select>
                          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none" size={12} />
                        </div>
                        <div className="relative flex-1 sm:flex-none">
                          <select
                            value={paymentMethodFilter}
                            onChange={(e) => setPaymentMethodFilter(e.target.value as any)}
                            className="w-full bg-rowina-gray border border-zinc-800 rounded-2xl px-4 py-2 text-[10px] rowina-mono font-bold text-zinc-400 focus:text-white focus:border-rowina-blue outline-none appearance-none cursor-pointer transition-all uppercase pr-8"
                          >
                            <option value="ALL">ALL PAYMENTS</option>
                            <option value="Cash">CASH</option>
                            <option value="Credit">CREDIT</option>
                            <option value="Mobile Money Transfer">MOBILE MONEY</option>
                            <option value="Cheque">CHEQUE</option>
                            <option value="Bank">BANK</option>
                          </select>
                          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none" size={12} />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                      <div>
                        <h2 className="text-2xl sm:text-4xl font-bold rowina-title mb-2">Financial Breakdown</h2>
                        <p className="rowina-mono text-[10px] sm:text-xs text-zinc-500 uppercase tracking-widest">
                          {periodLabel} • {paymentLabel}
                        </p>
                      </div>
                      <div className="bg-rowina-gray/60 px-4 py-3 rounded-2xl border border-zinc-800/80 flex items-center gap-4 self-stretch sm:self-auto justify-between sm:justify-end min-w-0 max-w-full overflow-hidden">
                        <div className="min-w-0 flex-1 sm:flex-initial">
                          <p className="rowina-mono text-[9px] text-zinc-500 mb-0.5 uppercase tracking-wider truncate">Net Profit</p>
                          <AdaptiveFigure
                            text={f(stats.current.netProfit)}
                            variant="breakdown"
                            className={cn(
                              "font-bold",
                              stats.current.netProfit >= 0 ? "text-emerald-500" : "text-rose-500"
                            )}
                          />
                        </div>
                        <div className="pl-4 border-l border-zinc-800 text-right shrink-0">
                          <p className="rowina-mono text-[8px] text-zinc-500 uppercase">Margin</p>
                          <p className={cn(
                            "text-xs font-bold rowina-mono tabular-nums whitespace-nowrap",
                            stats.current.margin >= 0 ? "text-emerald-500" : "text-rose-500"
                          )}>
                            {stats.current.margin.toFixed(1)}%
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Detailed Breakdown Grid: Total Revenue, Total Expenses, Net Profit */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      {/* Total Revenue */}
                      <div className="bg-rowina-gray p-6 rounded-3xl border border-zinc-800 flex flex-col justify-between space-y-5 min-w-0 overflow-hidden">
                        <div className="space-y-5">
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest truncate">Total Revenue</p>
                              <AdaptiveFigure text={f(stats.current.revenue)} variant="breakdown" className="font-bold text-rowina-blue mt-1" />
                            </div>
                            <span className={cn(
                              "flex items-center gap-1 rowina-mono text-[10px] font-bold px-2.5 py-1 rounded-full border shrink-0",
                              stats.trends.revenue >= 0
                                ? "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
                                : "text-rose-500 border-rose-500/30 bg-rose-500/10"
                            )}>
                              {stats.trends.revenue >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                              {Math.abs(stats.trends.revenue).toFixed(1)}%
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-zinc-800/80">
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Gross Sales</p>
                              <AdaptiveFigure text={f(b.grossSales)} variant="sub" className="text-white mt-0.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Discounts</p>
                              <AdaptiveFigure text={b.totalDiscounts > 0 ? `-${f(b.totalDiscounts)}` : f(0)} variant="sub" className="text-rose-500 mt-0.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Sales Count</p>
                              <p className="text-sm font-bold text-white mt-0.5">{b.salesCount}</p>
                            </div>
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Units Sold</p>
                              <p className="text-sm font-bold text-white mt-0.5">{b.unitsSold}</p>
                            </div>
                            <div className="col-span-2 min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Avg Sale Value</p>
                              <AdaptiveFigure text={f(b.avgSaleValue)} variant="sub" className="text-white mt-0.5" />
                            </div>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-zinc-800/80 space-y-2">
                          <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest">By Payment Method</p>
                          {b.paymentBreakdown.length === 0 ? (
                            <p className="rowina-mono text-[10px] text-zinc-600">No sales recorded in this period.</p>
                          ) : (
                            <div className="space-y-1.5">
                              {b.paymentBreakdown.map(item => (
                                <div key={item.method} className="flex justify-between items-center text-xs">
                                  <span className="rowina-mono text-[10px] text-zinc-400 uppercase truncate pr-2">
                                    {item.method} ({item.count})
                                  </span>
                                  <span className="font-bold text-white shrink-0 whitespace-nowrap">{f(item.total)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Total Expenses */}
                      <div className="bg-rowina-gray p-6 rounded-3xl border border-zinc-800 flex flex-col justify-between space-y-5 min-w-0 overflow-hidden">
                        <div className="space-y-5">
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest truncate">Total Expenses</p>
                              <AdaptiveFigure text={f(stats.current.totalExpenses)} variant="breakdown" className="font-bold text-white mt-1" />
                            </div>
                            <span className={cn(
                              "flex items-center gap-1 rowina-mono text-[10px] font-bold px-2.5 py-1 rounded-full border shrink-0",
                              stats.trends.expenses <= 0
                                ? "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
                                : "text-rose-500 border-rose-500/30 bg-rose-500/10"
                            )}>
                              {stats.trends.expenses >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                              {Math.abs(stats.trends.expenses).toFixed(1)}%
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-zinc-800/80">
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Operating Exp</p>
                              <AdaptiveFigure text={f(stats.current.totalExpenses)} variant="sub" className="text-white mt-0.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Cost of Goods</p>
                              <AdaptiveFigure text={f(b.cogs)} variant="sub" className="text-white mt-0.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Expense Entries</p>
                              <p className="text-sm font-bold text-white mt-0.5">{b.expensesCount}</p>
                            </div>
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Avg Expense</p>
                              <AdaptiveFigure text={f(b.avgExpenseValue)} variant="sub" className="text-white mt-0.5" />
                            </div>
                            <div className="col-span-2 min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Total Cost Outflow (COGS + Exp)</p>
                              <AdaptiveFigure text={f(b.totalOutflow)} variant="sub" className="text-white mt-0.5" />
                            </div>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-zinc-800/80 space-y-2">
                          <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest">By Category</p>
                          {b.expenseCategoryBreakdown.length === 0 ? (
                            <p className="rowina-mono text-[10px] text-zinc-600">No expenses recorded in this period.</p>
                          ) : (
                            <div className="space-y-1.5">
                              {b.expenseCategoryBreakdown.map(item => (
                                <div key={item.category} className="flex justify-between items-center text-xs">
                                  <span className="rowina-mono text-[10px] text-zinc-400 uppercase truncate pr-2">
                                    {item.category} ({item.count})
                                  </span>
                                  <span className="font-bold text-white shrink-0 whitespace-nowrap">{f(item.total)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Net Profit */}
                      <div className="bg-rowina-gray p-6 rounded-3xl border border-zinc-800 flex flex-col justify-between space-y-5 min-w-0 overflow-hidden">
                        <div className="space-y-5">
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest truncate">Net Profit</p>
                              <AdaptiveFigure
                                text={f(stats.current.netProfit)}
                                variant="breakdown"
                                className={cn(
                                  "font-bold mt-1",
                                  stats.current.netProfit >= 0 ? "text-emerald-500" : "text-rose-500"
                                )}
                              />
                            </div>
                            <span className={cn(
                              "flex items-center gap-1 rowina-mono text-[10px] font-bold px-2.5 py-1 rounded-full border shrink-0",
                              stats.trends.netProfit >= 0
                                ? "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
                                : "text-rose-500 border-rose-500/30 bg-rose-500/10"
                            )}>
                              {stats.trends.netProfit >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                              {Math.abs(stats.trends.netProfit).toFixed(1)}%
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-zinc-800/80">
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Gross Profit</p>
                              <AdaptiveFigure text={f(stats.current.grossProfit)} variant="sub" className="text-white mt-0.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase truncate">Profit Margin</p>
                              <p className={cn(
                                "text-sm font-bold mt-0.5",
                                stats.current.margin >= 0 ? "text-emerald-500" : "text-rose-500"
                              )}>
                                {stats.current.margin.toFixed(1)}%
                              </p>
                            </div>
                            <div>
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase">COGS % of Rev</p>
                              <p className="text-sm font-bold text-white mt-0.5">{cogsRatio.toFixed(1)}%</p>
                            </div>
                            <div>
                              <p className="rowina-mono text-[9px] text-zinc-500 uppercase">Exp % of Rev</p>
                              <p className="text-sm font-bold text-white mt-0.5">{expenseRatio.toFixed(1)}%</p>
                            </div>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-zinc-800/80 space-y-2">
                          <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest">Profit Reconciliation</p>
                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between items-center">
                              <span className="rowina-mono text-[10px] text-zinc-400 uppercase">Revenue</span>
                              <span className="font-bold text-rowina-blue">{f(stats.current.revenue)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="rowina-mono text-[10px] text-zinc-400 uppercase">Less COGS</span>
                              <span className="font-bold text-white">-{f(b.cogs)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="rowina-mono text-[10px] text-zinc-400 uppercase">Less Expenses</span>
                              <span className="font-bold text-white">-{f(stats.current.totalExpenses)}</span>
                            </div>
                            <div className="flex justify-between items-center pt-1.5 border-t border-zinc-800/60">
                              <span className="rowina-mono text-[10px] font-bold text-white uppercase">Net Profit</span>
                              <span className={cn(
                                "font-bold",
                                stats.current.netProfit >= 0 ? "text-emerald-500" : "text-rose-500"
                              )}>
                                {f(stats.current.netProfit)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()
            )}
          </motion.div>
        )}

        {activeTab === 'store' && (
          <motion.div
            key="store"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {!selectedProductId ? (
              <>
                <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                  <h2 className="text-2xl font-bold rowina-title">Stock Store</h2>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {canManageBusinessLogo && (
                      <button
                        type="button"
                        onClick={() => requireAuth(() => logoFileInputRef.current?.click())}
                        className="text-[10px] rowina-mono text-zinc-300 border border-zinc-700 px-3 sm:px-4 py-2 rounded-full hover:border-rowina-blue hover:text-rowina-blue transition-all flex items-center gap-2 cursor-pointer"
                        title="Upload or change business logo"
                      >
                        {businessLogo ? (
                          <img src={businessLogo} alt="Logo" className="w-3.5 h-3.5 rounded object-contain" />
                        ) : (
                          <ImageIcon size={14} />
                        )}
                        {businessLogo ? 'CHANGE LOGO' : 'UPLOAD LOGO'}
                      </button>
                    )}
                    <button 
                      type="button"
                      onClick={() => requireAuth(() => { closeAllModals(); setIsCsvImportModalOpen(true); })}
                      className="text-[10px] rowina-mono text-rowina-blue border border-rowina-blue/30 px-3 sm:px-4 py-2 rounded-full hover:bg-rowina-blue/10 transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <Upload size={14} /> IMPORT CSV
                    </button>
                    <button 
                      type="button"
                      onClick={() => requireAuth(() => {
                        closeAllModals();
                        const todayStr = format(new Date(), 'yyyy-MM-dd');
                        setRestockForm(prev => {
                          const hasDraft = Boolean(prev.productId || prev.quantity);
                          return {
                            ...getDefaultRestockForm(),
                            ...prev,
                            date: hasDraft ? (normalizeDateKey(prev.date) || todayStr) : todayStr
                          };
                        });
                        setIsRestockModalOpen(true);
                      })}
                      className="text-[10px] rowina-mono text-emerald-500 border border-emerald-500/30 px-3 sm:px-4 py-2 rounded-full hover:bg-emerald-500/10 transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <Package size={14} /> RESTOCK
                    </button>
                    <button 
                      type="button"
                      onClick={() => requireAuth(() => {
                        closeAllModals();
                        setEditingProduct(null);
                        setProductForm(safeStorage.getJSON('rowina_draft_product', getDefaultProductForm()));
                        setIsProductModalOpen(true);
                      })}
                      className="w-10 h-10 rounded-full rowina-pill-active flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                </div>

                <div className="relative mb-6">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                  <input 
                    type="text"
                    placeholder="SEARCH STOCK..."
                    value={productsSearch}
                    onChange={(e) => setProductsSearch(e.target.value)}
                    className="w-full bg-rowina-gray border border-zinc-800 rounded-2xl pl-12 pr-4 py-3 text-xs rowina-mono focus:border-rowina-blue outline-none transition-all"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {products.filter(p => p.name.toLowerCase().includes(productsSearch.toLowerCase())).length === 0 ? (
                    <div className="col-span-full">
                      <EmptyState
                        icon={Package}
                        title={productsSearch ? "No matching products" : "No products found"}
                        description={productsSearch ? "Try checking for spelling or adjusting your filter" : "Your product catalog is empty. Populate your stock catalog to start trading."}
                        actionLabel="ADD PRODUCT"
                        onAction={() => requireAuth(() => {
                          closeAllModals();
                          setEditingProduct(null);
                          setProductForm(safeStorage.getJSON('rowina_draft_product', getDefaultProductForm()));
                          setIsProductModalOpen(true);
                        })}
                      />
                    </div>
                  ) : (
                    products
                      .filter(p => p.name.toLowerCase().includes(productsSearch.toLowerCase()))
                      .map(product => {
                        const productSales = sales.filter(s => s.productId === product.id);
                        const totalProfit = productSales.reduce((acc, sale) => {
                          const revenue = (sale.quantity * sale.sellingPrice) - sale.discount;
                          const cost = sale.quantity * product.buyingPrice;
                          return acc + (revenue - cost);
                        }, 0);

                        return (
                          <div 
                            key={product.id} 
                            onClick={() => setSelectedProductId(product.id)}
                            className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center group cursor-pointer hover:border-rowina-blue/50 transition-all"
                          >
                            <div>
                              <h4 className="font-bold text-white mb-1">{product.name}</h4>
                              <p className="rowina-mono text-[10px] text-zinc-500">{product.stockQuantity} {product.unit} REMAINING</p>
                              {userRole === 'executive' && (
                                <p className="rowina-mono text-[9px] text-emerald-500 mt-2">TOTAL PROFIT: {f(totalProfit)}</p>
                              )}
                            </div>
                            <div className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                {userRole === 'executive' && (
                                  <span className="text-[10px] rowina-mono text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded">
                                    {calculateMargin(product.buyingPrice, product.sellingPrice).toFixed(1)}%
                                  </span>
                                )}
                                <p className="text-rowina-blue font-bold">{f(product.sellingPrice)}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-8">
                <div className="flex justify-between items-center">
                  <button 
                    onClick={() => setSelectedProductId(null)}
                    className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors rowina-mono text-[10px] font-bold"
                  >
                    <ArrowLeft size={16} /> BACK TO STORE
                  </button>
                  <button 
                    onClick={() => requireAuth(() => {
                      const product = products.find(p => p.id === selectedProductId);
                      if (product) {
                        setRestockForm({
                          ...getDefaultRestockForm(),
                          date: format(new Date(), 'yyyy-MM-dd'),
                          productId: product.id,
                          unitCost: product.buyingPrice
                        });
                        setModalSearch('');
                        setIsRestockModalOpen(true);
                      }
                    })}
                    className="flex items-center gap-2 text-emerald-500 hover:text-emerald-400 transition-colors rowina-mono text-[10px] font-bold border border-emerald-500/30 px-4 py-2 rounded-full"
                  >
                    <Package size={14} /> RESTOCK UNIT
                  </button>
                </div>

                {(() => {
                  const product = products.find(p => p.id === selectedProductId);
                  if (!product) return null;
                  const productSales = sales.filter(s => s.productId === product.id);
                  const totalProfit = productSales.reduce((acc, sale) => {
                    const revenue = (sale.quantity * sale.sellingPrice) - sale.discount;
                    const cost = sale.quantity * (sale.buyingPrice ?? product.buyingPrice);
                    return acc + (revenue - cost);
                  }, 0);

                  // Calculate 30-day profit margin trend data
                  const defaultMargin = product.sellingPrice > 0 
                    ? round(((product.sellingPrice - product.buyingPrice) / product.sellingPrice) * 100) 
                    : 0;

                  const last30DaysTrend = Array.from({ length: 30 }).map((_, i) => {
                    const d = subDays(new Date(), 29 - i);
                    const dateStr = format(d, 'yyyy-MM-dd');
                    const daySales = productSales.filter(s => s.date === dateStr);
                    const dayRevenue = daySales.reduce((acc, s) => acc + (s.quantity * s.sellingPrice - s.discount), 0);
                    const dayCost = daySales.reduce((acc, s) => acc + (s.quantity * (s.buyingPrice ?? product.buyingPrice)), 0);
                    const dayProfit = dayRevenue - dayCost;
                    const unitsSold = daySales.reduce((acc, s) => acc + s.quantity, 0);
                    const margin = dayRevenue > 0 ? round((dayProfit / dayRevenue) * 100) : defaultMargin;

                    return {
                      date: format(d, 'MMM dd'),
                      fullDate: format(d, 'MMM dd, yyyy'),
                      margin,
                      profit: round(dayProfit),
                      revenue: round(dayRevenue),
                      unitsSold,
                      hasSales: daySales.length > 0
                    };
                  });

                  const salesDaysCount = last30DaysTrend.filter(d => d.hasSales).length;
                  const avgMargin = last30DaysTrend.length > 0
                    ? round(last30DaysTrend.reduce((acc, curr) => acc + curr.margin, 0) / last30DaysTrend.length)
                    : 0;

                  return (
                    <>
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                        <div>
                          <h2 className="text-2xl sm:text-4xl font-bold rowina-title mb-2">{product.name}</h2>
                          <p className="rowina-mono text-[10px] sm:text-xs text-zinc-500">{product.category}</p>
                        </div>
                        <div className="flex items-center gap-4 text-left sm:text-right self-stretch sm:self-auto justify-between sm:justify-end flex-wrap">
                          {userRole === 'executive' && (
                            <div className="flex items-center gap-3 bg-rowina-gray/60 p-2.5 sm:px-4 sm:py-3 rounded-2xl border border-zinc-800/80 max-w-full overflow-hidden">
                              <div className="min-w-0 flex-1 sm:flex-initial">
                                <p className="rowina-mono text-[9px] text-zinc-500 mb-0.5 uppercase tracking-wider truncate">Total Profit</p>
                                <AdaptiveFigure text={f(totalProfit)} variant="breakdown" className="font-bold text-emerald-500" />
                              </div>

                              {/* Profit Margin Sparkline */}
                              <div className="flex items-center gap-2 pl-3 border-l border-zinc-800">
                                <div className="w-20 sm:w-28 h-8 sm:h-9">
                                  <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={last30DaysTrend} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
                                      <defs>
                                        <linearGradient id="profitMarginGrad" x1="0" y1="0" x2="0" y2="1">
                                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                                        </linearGradient>
                                      </defs>
                                      <Tooltip
                                        content={({ active, payload }) => {
                                          if (active && payload && payload.length) {
                                            const data = payload[0].payload;
                                            return (
                                              <div className="bg-zinc-950 border border-zinc-800 px-2 py-1 rounded text-[10px] rowina-mono shadow-xl z-50">
                                                <p className="text-zinc-400">{data.date}</p>
                                                <p className="text-emerald-400 font-bold">{data.margin}% Margin</p>
                                                {data.hasSales && <p className="text-zinc-300">{f(data.profit)} Profit</p>}
                                              </div>
                                            );
                                          }
                                          return null;
                                        }}
                                      />
                                      <Area
                                        type="monotone"
                                        dataKey="margin"
                                        stroke="#10b981"
                                        strokeWidth={2}
                                        fillOpacity={1}
                                        fill="url(#profitMarginGrad)"
                                        isAnimationActive={true}
                                      />
                                    </AreaChart>
                                  </ResponsiveContainer>
                                </div>
                                <div className="hidden sm:block text-left">
                                  <p className="rowina-mono text-[8px] text-zinc-500 uppercase tracking-tighter">30D Avg Margin</p>
                                  <p className="text-xs font-bold text-emerald-400 rowina-mono">{avgMargin}%</p>
                                </div>
                              </div>
                            </div>
                          )}
                          <div className="flex items-center gap-2 self-center">
                            <button 
                              type="button"
                              onClick={() => requireAuth(() => {
                                closeAllModals();
                                setEditingProduct(product);
                                setProductForm(product);
                                setIsProductModalOpen(true);
                              })}
                              className="text-zinc-400 hover:text-white p-3 rounded-full border border-zinc-800 hover:border-zinc-700 bg-zinc-900/60 hover:bg-zinc-900 transition-all flex items-center justify-center cursor-pointer shadow-sm"
                              title="Edit Product"
                            >
                              <Edit3 size={18} />
                            </button>
                            <button 
                              type="button"
                              onClick={() => requireAuth(() => handleDeleteProduct(product.id))}
                              className="text-zinc-400 hover:text-rose-500 p-3 rounded-full border border-zinc-800 hover:border-rose-500/40 bg-zinc-900/60 hover:bg-rose-500/10 transition-all flex items-center justify-center cursor-pointer shadow-sm"
                              title="Delete Product"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className={cn("grid gap-4", userRole === 'executive' ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2")}>
                        <div className="bg-rowina-gray p-4 sm:p-6 rounded-3xl border border-zinc-800 min-w-0 overflow-hidden">
                          <p className="rowina-mono text-[10px] text-zinc-500 mb-2 uppercase truncate">Stock</p>
                          <AdaptiveFigure text={`${product.stockQuantity} ${product.unit}`} variant="compact" className="font-bold text-white" />
                        </div>
                        {userRole === 'executive' && (
                          <div className="bg-rowina-gray p-4 sm:p-6 rounded-3xl border border-zinc-800 min-w-0 overflow-hidden">
                            <p className="rowina-mono text-[10px] text-zinc-500 mb-2 uppercase truncate">Buying Price</p>
                            <AdaptiveFigure text={f(product.buyingPrice)} variant="compact" className="font-bold text-white" />
                          </div>
                        )}
                        <div className="bg-rowina-gray p-4 sm:p-6 rounded-3xl border border-zinc-800 min-w-0 overflow-hidden">
                          <p className="rowina-mono text-[10px] text-zinc-500 mb-2 uppercase truncate">Selling Price</p>
                          <AdaptiveFigure text={f(product.sellingPrice)} variant="compact" className="font-bold text-rowina-blue" />
                        </div>
                      </div>

                      {userRole === 'executive' && (
                        <div className="bg-rowina-gray p-5 sm:p-6 rounded-3xl border border-zinc-800 space-y-5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <h3 className="rowina-mono text-xs font-bold text-zinc-400 uppercase tracking-widest">
                                30-Day Profit Margin Trend
                              </h3>
                              <p className="rowina-mono text-[10px] text-zinc-500 mt-1">
                                CATALOG BASELINE: {defaultMargin}% • {salesDaysCount} ACTIVE SALES {salesDaysCount === 1 ? 'DAY' : 'DAYS'}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 bg-rowina-black/70 border border-zinc-800 px-3.5 py-2 rounded-2xl self-start sm:self-auto">
                              <span className="rowina-mono text-[9px] text-zinc-500 uppercase">30D Avg Margin</span>
                              <span className={cn(
                                "rowina-mono text-sm font-bold",
                                avgMargin >= 0 ? "text-emerald-400" : "text-rose-400"
                              )}>
                                {avgMargin}%
                              </span>
                            </div>
                          </div>

                          <div className="h-60 sm:h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart data={last30DaysTrend} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'light' ? '#e2e8f0' : '#27272a'} vertical={false} />
                                <XAxis
                                  dataKey="date"
                                  stroke={theme === 'light' ? '#64748b' : '#71717a'}
                                  fontSize={10}
                                  tickLine={false}
                                  axisLine={false}
                                  minTickGap={24}
                                />
                                <YAxis
                                  stroke={theme === 'light' ? '#64748b' : '#71717a'}
                                  fontSize={10}
                                  tickLine={false}
                                  axisLine={false}
                                  tickFormatter={(val) => `${val}%`}
                                  domain={['auto', 'auto']}
                                />
                                <ReferenceLine y={defaultMargin} stroke={theme === 'light' ? '#cbd5e1' : '#3f3f46'} strokeDasharray="4 4" />
                                <Tooltip
                                  content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                      const data = payload[0].payload;
                                      return (
                                        <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl text-[10px] rowina-mono shadow-2xl space-y-1">
                                          <p className="text-zinc-400 font-bold">{data.fullDate}</p>
                                          <p className={cn("font-bold text-xs", data.margin >= 0 ? "text-emerald-400" : "text-rose-400")}>
                                            {data.margin}% Profit Margin
                                          </p>
                                          {data.hasSales ? (
                                            <div className="pt-1 border-t border-zinc-800/80 space-y-0.5 text-zinc-300">
                                              <p>Units Sold: {data.unitsSold} {product.unit}</p>
                                              <p>Revenue: {f(data.revenue)}</p>
                                              <p className={data.profit >= 0 ? "text-emerald-400" : "text-rose-400"}>
                                                Profit: {f(data.profit)}
                                              </p>
                                            </div>
                                          ) : (
                                            <p className="text-zinc-500">No sales (baseline margin)</p>
                                          )}
                                        </div>
                                      );
                                    }
                                    return null;
                                  }}
                                />
                                <Line
                                  type="monotone"
                                  dataKey="margin"
                                  name="Profit Margin (%)"
                                  stroke="#10b981"
                                  strokeWidth={2.5}
                                  dot={(dotProps: any) => {
                                    const { cx, cy, payload, index } = dotProps;
                                    if (!payload?.hasSales || cx === undefined || cy === undefined) {
                                      return <g key={`empty-${index}`} />;
                                    }
                                    return (
                                      <circle
                                        key={`dot-${index}`}
                                        cx={cx}
                                        cy={cy}
                                        r={4}
                                        fill={payload.margin >= 0 ? '#10b981' : '#f43f5e'}
                                        stroke={theme === 'light' ? '#ffffff' : '#050505'}
                                        strokeWidth={2}
                                      />
                                    );
                                  }}
                                  activeDot={{ r: 5, fill: '#10b981', stroke: theme === 'light' ? '#ffffff' : '#050505', strokeWidth: 2 }}
                                  isAnimationActive={true}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}

                      <div className="space-y-4">
                        <h3 className="rowina-mono text-xs font-bold text-zinc-500 uppercase tracking-widest">Sales History</h3>
                        {productSales.length > 0 ? (
                          <div className="space-y-2">
                            {productSales
                              .sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime())
                              .map((sale) => {
                                const buyingPrice = sale.buyingPrice ?? product.buyingPrice;
                                const profit = round((sale.quantity * sale.sellingPrice) - sale.discount - (sale.quantity * buyingPrice));
                                return (
                                  <div key={sale.id} className="bg-rowina-gray/50 border border-zinc-800/50 p-4 rounded-2xl flex justify-between items-center">
                                    <div>
                                      <p className="text-sm font-bold text-white">QTY: {sale.quantity}</p>
                                      <p className="rowina-mono text-[9px] text-zinc-500">{format(parseISO(sale.date), 'MMM dd, yyyy')}</p>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-sm font-bold text-rowina-blue">{f((sale.quantity * sale.sellingPrice) - sale.discount)}</p>
                                      {userRole === 'executive' && (
                                        <p className="rowina-mono text-[9px] text-emerald-500">PROFIT: {f(profit)}</p>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        ) : (
                          <div className="bg-rowina-gray/30 border border-dashed border-zinc-800 p-8 rounded-3xl text-center">
                            <p className="rowina-mono text-[10px] text-zinc-600">NO SALES RECORDED FOR THIS UNIT</p>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'calendar' && (
          <motion.div
            key="calendar"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold rowina-title">Financial Timeline</h2>
              <div className="flex items-center gap-4 bg-rowina-gray p-1 rounded-xl border border-zinc-800">
                <button 
                  onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                  className="p-2 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-all"
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="rowina-mono text-[10px] font-bold px-2 min-w-[120px] text-center uppercase tracking-widest">
                  {format(currentMonth, 'MMMM yyyy')}
                </span>
                <button 
                  onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                  className="p-2 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-all"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            <div className="bg-rowina-gray border border-zinc-800 rounded-3xl overflow-hidden">
              <div className="grid grid-cols-7 border-b border-zinc-800">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                  <div key={day} className="py-3 text-center rowina-mono text-[8px] font-bold text-zinc-600 uppercase tracking-widest">
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {(() => {
                  const monthStart = startOfMonth(currentMonth);
                  const monthEnd = endOfMonth(monthStart);
                  const startDate = startOfWeek(monthStart);
                  const endDate = endOfWeek(monthEnd);
                  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

                  return calendarDays.map((day, i) => {
                    const dayStr = format(day, 'yyyy-MM-dd');
                    const stats = getDayStats(day);
                    const dayGoal = getGoalAmountForDate(dayStr);
                    const goalMet = dayGoal > 0 && stats.revenue >= dayGoal;
                    const barTarget = dayGoal > 0 ? dayGoal : 1000;
                    const isCurrentMonth = isSameMonth(day, monthStart);
                    const isSelected = selectedDate && isSameDay(day, selectedDate);
                    const isTodayDate = isToday(day);

                    return (
                      <button
                        key={day.toString()}
                        onClick={() => setSelectedDate(day)}
                        className={cn(
                          "min-h-[86px] p-2 border-r border-b border-zinc-800/50 flex flex-col items-start transition-all relative group",
                          !isCurrentMonth && "opacity-20",
                          isSelected ? "bg-rowina-blue/10" : "hover:bg-white/5",
                          i % 7 === 6 && "border-r-0"
                        )}
                      >
                        <div className="w-full flex items-center justify-between gap-1 mb-1">
                          <span className={cn(
                            "text-[10px] rowina-mono font-bold",
                            isTodayDate ? "text-rowina-blue" : isSelected ? "text-white" : "text-zinc-500"
                          )}>
                            {format(day, 'd')}
                          </span>
                          {dayGoal > 0 && (
                            <span className={cn(
                              "text-[6px] rowina-mono font-bold uppercase px-1 py-0.5 rounded",
                              goalMet ? "bg-emerald-500/20 text-emerald-500" : "bg-rowina-blue/15 text-rowina-blue"
                            )}>
                              {goalMet ? 'MET' : 'GOAL'}
                            </span>
                          )}
                        </div>
                        
                        <div className="mt-auto w-full space-y-1 text-left">
                          {(stats.revenue > 0 || dayGoal > 0) && (
                            <div className="space-y-0.5">
                              <svg viewBox="0 0 100 4" className="w-full h-1 rounded-full overflow-hidden" aria-hidden="true">
                                <rect
                                  x="0"
                                  y="0"
                                  width="100"
                                  height="4"
                                  rx="2"
                                  fill={theme === 'light' ? '#e2e8f0' : 'rgba(10, 132, 255, 0.2)'}
                                />
                                <rect
                                  x="0"
                                  y="0"
                                  width={Math.min((stats.revenue / barTarget) * 100, 100)}
                                  height="4"
                                  rx="2"
                                  fill={goalMet ? '#10b981' : (theme === 'light' ? '#006ce0' : '#0A84FF')}
                                />
                              </svg>
                              {stats.revenue > 0 && (
                                <p className={cn(
                                  "text-[7px] rowina-mono font-bold truncate",
                                  goalMet ? "text-emerald-500" : "text-rowina-blue"
                                )}>
                                  {f(stats.revenue)}
                                </p>
                              )}
                              {dayGoal > 0 && (
                                <p className="text-[6px] rowina-mono text-zinc-500 truncate">
                                  / {f(dayGoal)}
                                </p>
                              )}
                            </div>
                          )}
                          {stats.restockCost > 0 && (
                            <div className="flex items-center gap-1">
                              <div className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
                              <p className="text-[6px] rowina-mono text-emerald-500 font-bold uppercase">Restocked</p>
                            </div>
                          )}
                        </div>
                        
                        {isSelected && (
                          <motion.div 
                            layoutId="calendar-select"
                            className="absolute inset-0 border-2 border-rowina-blue rounded-sm pointer-events-none"
                          />
                        )}
                      </button>
                    );
                  });
                })()}
              </div>
            </div>

            {selectedDate && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <h3 className="rowina-mono text-xs font-bold text-rowina-blue tracking-widest uppercase">
                    LOGS FOR {format(selectedDate, 'MMMM dd, yyyy')}
                  </h3>
                  <div className="flex gap-4">
                    <div className="text-right">
                      <p className="text-[8px] rowina-mono text-zinc-500 uppercase">Daily Revenue</p>
                      <p className="text-sm font-bold text-white">{f(getDayStats(selectedDate).revenue)}</p>
                    </div>
                    {userRole === 'executive' && (
                      <div className="text-right">
                        <p className="text-[8px] rowina-mono text-zinc-500 uppercase">Net Profit</p>
                        <p className={cn(
                          "text-sm font-bold",
                          getDayStats(selectedDate).netProfit >= 0 ? "text-emerald-500" : "text-rose-500"
                        )}>
                          {f(getDayStats(selectedDate).netProfit)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Daily Sales Goal for Selected Calendar Date */}
                {(() => {
                  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
                  const dayRevenue = getDayStats(selectedDate).revenue;
                  const savedGoal = getGoalAmountForDate(selectedDateStr);
                  const pct = savedGoal > 0 ? round((dayRevenue / savedGoal) * 100) : 0;
                  const met = savedGoal > 0 && dayRevenue >= savedGoal;

                  return (
                    <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Target size={15} className={met ? "text-emerald-500" : "text-rowina-blue"} />
                          <h4 className="rowina-mono text-[10px] font-bold text-rowina-blue uppercase tracking-widest">
                            Daily Sales Goal • {format(selectedDate, 'MMM dd, yyyy')}
                          </h4>
                          {savedGoal > 0 && (
                            <span className={cn(
                              "rowina-mono text-[8px] font-bold uppercase px-2 py-0.5 rounded-full border",
                              met
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                                : "border-rowina-blue/30 bg-rowina-blue/10 text-rowina-blue"
                            )}>
                              {met ? `MET (${Math.round(pct)}%)` : `${Math.round(pct)}%`}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-400">
                          {savedGoal > 0
                            ? `Saved Target: ${f(savedGoal)} • Recorded Sales: ${f(dayRevenue)}`
                            : `No sales goal saved for this date yet. Recorded Sales: ${f(dayRevenue)}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                        <div className="relative flex-1 md:w-44">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 rowina-mono text-[10px] font-bold text-zinc-500 uppercase pointer-events-none">
                            {currencyCode}
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={calendarGoalInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '' || Number(val) >= 0) setCalendarGoalInput(val);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveDailyGoalToCalendar(selectedDateStr, calendarGoalInput);
                              }
                            }}
                            placeholder="TARGET..."
                            aria-label="Selected date sales goal"
                            className="w-full bg-rowina-black border border-zinc-800 rounded-xl pl-12 pr-3 py-2 text-xs font-bold text-white outline-none focus:border-rowina-blue"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={isSavingGoal}
                          onClick={() => saveDailyGoalToCalendar(selectedDateStr, calendarGoalInput)}
                          className="px-4 py-2 rounded-xl rowina-mono text-[10px] font-bold uppercase tracking-widest bg-rowina-blue text-black hover:opacity-90 transition-all cursor-pointer disabled:opacity-50"
                        >
                          {isSavingGoal ? 'SAVING...' : 'SAVE GOAL'}
                        </button>
                        {savedGoal > 0 && (
                          <button
                            type="button"
                            disabled={isSavingGoal}
                            onClick={() => {
                              setCalendarGoalInput('');
                              saveDailyGoalToCalendar(selectedDateStr, '', true);
                            }}
                            className="px-3 py-2 rounded-xl rowina-mono text-[10px] font-bold uppercase tracking-widest border border-zinc-800 text-zinc-400 hover:text-rose-500 hover:border-rose-500/30 transition-all cursor-pointer"
                          >
                            CLEAR
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl space-y-4">
                    <h4 className="rowina-mono text-[10px] font-bold text-zinc-500 uppercase tracking-widest">TRANSACTIONS</h4>
                    {sales.filter(s => s.date === format(selectedDate, 'yyyy-MM-dd')).length > 0 ? (
                      <div className="space-y-3">
                        {sales.filter(s => s.date === format(selectedDate, 'yyyy-MM-dd')).map(sale => {
                          const product = products.find(p => p.id === sale.productId);
                          return (
                            <div key={sale.id} className="flex justify-between items-center py-2 border-b border-zinc-800/50 last:border-0">
                              <div>
                                <p className="text-xs font-bold text-white">{product?.name || 'Unknown'}</p>
                                <p className="text-[8px] rowina-mono text-zinc-600">QTY: {sale.quantity} • {sale.paymentMethod?.toUpperCase()} • {f(sale.sellingPrice)}/ea</p>
                              </div>
                              <p className="text-xs font-bold text-rowina-blue">{f(sale.quantity * sale.sellingPrice - sale.discount)}</p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[10px] rowina-mono text-zinc-700 text-center py-4 italic">NO SALES RECORDED</p>
                    )}
                  </div>

                  <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl space-y-4">
                    <h4 className="rowina-mono text-[10px] font-bold text-zinc-500 uppercase tracking-widest">EXPENDITURES</h4>
                    {expenses.filter(e => e.date === format(selectedDate, 'yyyy-MM-dd')).length > 0 ? (
                      <div className="space-y-3">
                        {expenses.filter(e => e.date === format(selectedDate, 'yyyy-MM-dd')).map(expense => (
                          <div key={expense.id} className="flex justify-between items-center py-2 border-b border-zinc-800/50 last:border-0">
                            <div>
                              <p className="text-xs font-bold text-white">{expense.description}</p>
                              <p className="text-[8px] rowina-mono text-zinc-600 uppercase">{expense.category}</p>
                            </div>
                            <p className="text-xs font-bold text-zinc-400">{f(expense.amount)}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] rowina-mono text-zinc-700 text-center py-4 italic">NO EXPENSES RECORDED</p>
                    )}
                  </div>

                  <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl space-y-4 md:col-span-2">
                    <h4 className="rowina-mono text-[10px] font-bold text-emerald-500 uppercase tracking-widest">INVENTORY RESTOCKS</h4>
                    {restocks.filter(r => r.date === format(selectedDate, 'yyyy-MM-dd')).length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {restocks.filter(r => r.date === format(selectedDate, 'yyyy-MM-dd')).map(restock => {
                          const product = products.find(p => p.id === restock.productId);
                          return (
                            <div key={restock.id} className="flex justify-between items-center py-3 px-4 bg-rowina-black/40 rounded-2xl border border-zinc-800/50">
                              <div>
                                <p className="text-xs font-bold text-white">{product?.name || 'Unknown'}</p>
                                <p className="text-[8px] rowina-mono text-emerald-500 uppercase">ADDED {restock.quantity} {product?.unit || 'units'}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-xs font-bold text-zinc-400">{f(restock.quantity * restock.unitCost)}</p>
                                <p className="text-[8px] rowina-mono text-zinc-600 uppercase">COST: {f(restock.unitCost)}/ea</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[10px] rowina-mono text-zinc-700 text-center py-4 italic">NO RESTOCKS RECORDED</p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {activeTab === 'history' && (
          <motion.div
            key="history"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {(() => {
              const todayStr = format(new Date(), 'yyyy-MM-dd');
              const activeHistoryDate = normalizeDateKey(historyDate) || todayStr;
              const daySales = sales.filter(s => normalizeDateKey(s.date) === activeHistoryDate);
              const dayExpenses = expenses.filter(e => normalizeDateKey(e.date) === activeHistoryDate);
              const dayRestocks = restocks.filter(r => normalizeDateKey(r.date) === activeHistoryDate);
              const dayClientTxs = clientTransactions.filter(t => normalizeDateKey(t.date) === activeHistoryDate);
              const dayInvoices = invoices.filter(inv => normalizeDateKey(inv.date) === activeHistoryDate);
              const dayQuotations = quotations.filter(q => normalizeDateKey(q.date) === activeHistoryDate);

              const latestSaleDate = sales.reduce<string>((latest, s) => {
                const key = normalizeDateKey(s.date);
                return key && key > latest ? key : latest;
              }, '');

              const dayRevenue = round(daySales.reduce((acc, s) => acc + (s.quantity * s.sellingPrice - s.discount), 0));
              const dayExpenseTotal = round(dayExpenses.reduce((acc, e) => acc + e.amount, 0));
              const dayRestockCost = round(dayRestocks.reduce((acc, r) => acc + (r.quantity * r.unitCost), 0));
              const totalDocumentsCount = daySales.length + dayInvoices.length + dayQuotations.length;
              const activityEntriesCount = daySales.length + dayExpenses.length + dayRestocks.length + dayClientTxs.length;

              const selectedHistorySale = selectedHistoryReceiptId ? sales.find(s => s.id === selectedHistoryReceiptId) : undefined;
              if (selectedHistorySale) {
                const matchedClientPhone =
                  (selectedHistorySale.customerPhone || '').trim() ||
                  (selectedHistorySale.customerName
                    ? clients.find(c => c.name.trim().toLowerCase() === selectedHistorySale.customerName!.trim().toLowerCase())?.phone || ''
                    : '');
                return (
                  <ReceiptDetailView
                    sale={selectedHistorySale}
                    product={products.find(p => p.id === selectedHistorySale.productId)}
                    store={stores.find(st => st.id === selectedHistorySale.storeId)}
                    businessLogo={businessLogo || undefined}
                    issuedBy={userProfile?.displayName || userProfile?.email || undefined}
                    customerPhone={matchedClientPhone}
                    backLabel="BACK TO HISTORY"
                    formattedDate={safeFormatDate(selectedHistorySale.date, 'MMMM dd, yyyy')}
                    f={f}
                    onBack={() => setSelectedHistoryReceiptId('')}
                    onSendMessage={() => {
                      const prod = products.find(p => p.id === selectedHistorySale.productId);
                      const st = stores.find(s => s.id === selectedHistorySale.storeId);
                      const formattedDate = safeFormatDate(selectedHistorySale.date, 'MMMM dd, yyyy');
                      setSendMessagePayload({
                        mode: 'receipt',
                        title: `Send Receipt ${getReceiptNumber(selectedHistorySale)}`,
                        subtitle: `${prod?.name || 'Sold Item'} • ${getReceiptCustomerLabel(selectedHistorySale)}`,
                        recipientName: getReceiptCustomerLabel(selectedHistorySale),
                        initialPhone: matchedClientPhone,
                        message: buildReceiptMessage({
                          sale: selectedHistorySale,
                          product: prod,
                          store: st,
                          issuedBy: userProfile?.displayName || userProfile?.email || undefined,
                          formattedDate,
                          f
                        })
                      });
                    }}
                  />
                );
              }

              return (
                <>
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <History size={22} className="text-rowina-blue" />
                        <h2 className="text-2xl font-bold rowina-title">Daily History</h2>
                      </div>
                      <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
                        Activity &amp; Documents for {safeFormatDate(activeHistoryDate, 'MMMM dd, yyyy', activeHistoryDate)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                      <input
                        type="date"
                        value={activeHistoryDate}
                        onChange={(e) => {
                          if (e.target.value) setHistoryDate(e.target.value);
                        }}
                        aria-label="History date"
                        className="bg-rowina-gray border border-zinc-800 rounded-2xl px-4 py-2 text-[10px] rowina-mono font-bold text-white focus:border-rowina-blue outline-none cursor-pointer"
                      />
                      {activeHistoryDate !== todayStr && (
                        <button
                          type="button"
                          onClick={() => setHistoryDate(todayStr)}
                          className="px-4 py-2 rounded-2xl text-[10px] rowina-mono font-bold uppercase tracking-widest border border-rowina-blue/30 text-rowina-blue hover:bg-rowina-blue/10 transition-all cursor-pointer"
                        >
                          TODAY
                        </button>
                      )}
                      {daySales.length === 0 && latestSaleDate && latestSaleDate !== activeHistoryDate && (
                        <button
                          type="button"
                          onClick={() => setHistoryDate(latestSaleDate)}
                          className="px-4 py-2 rounded-2xl text-[10px] rowina-mono font-bold uppercase tracking-widest border border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer"
                        >
                          LATEST SALE ({safeFormatDate(latestSaleDate, 'MMM dd')})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => requireAuth(() => {
                          closeAllModals();
                          setSaleForm(prev => {
                            const hasDraft = Boolean(prev.productId || prev.quantity || prev.discount);
                            return {
                              ...getDefaultSaleForm(),
                              ...prev,
                              date: hasDraft ? (normalizeDateKey(prev.date) || activeHistoryDate) : activeHistoryDate
                            };
                          });
                          setIsSaleModalOpen(true);
                        })}
                        className="px-4 py-2 rounded-2xl text-[10px] rowina-mono font-bold uppercase tracking-widest border border-rowina-blue/30 text-rowina-blue hover:bg-rowina-blue/10 transition-all cursor-pointer"
                      >
                        ADD SALE
                      </button>
                    </div>
                  </div>

                  {/* Filter Tabs */}
                  <div className="flex gap-4 border-b border-zinc-800 pb-2">
                    {([
                      { id: 'ALL', label: `ALL (${activityEntriesCount + dayInvoices.length + dayQuotations.length})` },
                      { id: 'ACTIVITY', label: `RECENT ACTIVITY (${activityEntriesCount})` },
                      { id: 'DOCUMENTS', label: `DOCUMENTS (${totalDocumentsCount})` }
                    ] as const).map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHistoryFilter(item.id)}
                        className={cn(
                          "pb-2 rowina-mono text-[10px] font-bold tracking-widest transition-all px-2 cursor-pointer",
                          historyFilter === item.id ? "text-rowina-blue border-b-2 border-rowina-blue" : "text-zinc-500 hover:text-zinc-300"
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-rowina-gray p-4 sm:p-5 rounded-3xl border border-zinc-800 min-w-0 overflow-hidden flex flex-col justify-between">
                      <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest truncate">Sales ({daySales.length})</p>
                      <AdaptiveFigure text={f(dayRevenue)} variant="history" className="font-bold text-rowina-blue mt-1" />
                    </div>
                    <div className="bg-rowina-gray p-4 sm:p-5 rounded-3xl border border-zinc-800 min-w-0 overflow-hidden flex flex-col justify-between">
                      <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest truncate">Expenses ({dayExpenses.length})</p>
                      <AdaptiveFigure text={f(dayExpenseTotal)} variant="history" className="font-bold text-white mt-1" />
                    </div>
                    <div className="bg-rowina-gray p-4 sm:p-5 rounded-3xl border border-zinc-800 min-w-0 overflow-hidden flex flex-col justify-between">
                      <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest truncate">Restocks ({dayRestocks.length})</p>
                      <AdaptiveFigure text={f(dayRestockCost)} variant="history" className="font-bold text-emerald-500 mt-1" />
                    </div>
                    <div className="bg-rowina-gray p-4 sm:p-5 rounded-3xl border border-zinc-800 min-w-0 overflow-hidden flex flex-col justify-between">
                      <p className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest truncate">Documents</p>
                      <AdaptiveFigure text={String(totalDocumentsCount)} variant="history" className="font-bold text-white mt-1" />
                    </div>
                  </div>

                  {/* Recent Activity for the Day (capped at 10 by default) */}
                  {historyFilter !== 'DOCUMENTS' && (() => {
                    const HISTORY_ACTIVITY_LIMIT = 10;
                    const activityExpandKey = `${activeHistoryDate}:ACTIVITY`;
                    const isActivityExpanded = Boolean(expandedHistorySections[activityExpandKey]);
                    type HistoryActivityEntry =
                      | { kind: 'sale'; item: Sale }
                      | { kind: 'expense'; item: Expense }
                      | { kind: 'restock'; item: Restock }
                      | { kind: 'clientTx'; item: ClientTransaction };

                    const allActivityEntries: HistoryActivityEntry[] = [
                      ...[...daySales].reverse().map(item => ({ kind: 'sale' as const, item })),
                      ...[...dayExpenses].reverse().map(item => ({ kind: 'expense' as const, item })),
                      ...[...dayRestocks].reverse().map(item => ({ kind: 'restock' as const, item })),
                      ...[...dayClientTxs].reverse().map(item => ({ kind: 'clientTx' as const, item })),
                    ];
                    const visibleActivityEntries = isActivityExpanded
                      ? allActivityEntries
                      : allActivityEntries.slice(0, HISTORY_ACTIVITY_LIMIT);
                    const hiddenActivityCount = allActivityEntries.length - visibleActivityEntries.length;

                    return (
                      <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl space-y-4">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div className="flex items-center gap-2">
                            <h3 className="rowina-mono text-xs font-bold text-rowina-blue uppercase tracking-widest">
                              Recent Activity for the Day
                            </h3>
                            {activityEntriesCount > HISTORY_ACTIVITY_LIMIT && (
                              <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 rowina-mono text-[9px] font-bold">
                                {visibleActivityEntries.length} OF {activityEntriesCount}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="rowina-mono text-[9px] text-zinc-500 uppercase">
                              {activityEntriesCount} {activityEntriesCount === 1 ? 'ENTRY' : 'ENTRIES'}
                            </span>
                            {activityEntriesCount > HISTORY_ACTIVITY_LIMIT && (
                              <button
                                type="button"
                                onClick={() => setExpandedHistorySections(prev => ({
                                  ...prev,
                                  [activityExpandKey]: !prev[activityExpandKey]
                                }))}
                                className="rowina-mono text-[9px] font-bold uppercase tracking-widest text-rowina-blue hover:underline cursor-pointer"
                              >
                                {isActivityExpanded ? `SHOW ONLY ${HISTORY_ACTIVITY_LIMIT}` : `SHOW ALL ${activityEntriesCount}`}
                              </button>
                            )}
                          </div>
                        </div>

                        {activityEntriesCount === 0 ? (
                          <EmptyState
                            icon={Activity}
                            title="No Activity Recorded"
                            description={`No sales, expenses, restocks, or ledger entries were recorded on ${safeFormatDate(activeHistoryDate, 'MMM dd, yyyy', activeHistoryDate)}.`}
                            actionLabel={latestSaleDate && latestSaleDate !== activeHistoryDate ? `VIEW LATEST SALE (${safeFormatDate(latestSaleDate, 'MMM dd').toUpperCase()})` : undefined}
                            onAction={latestSaleDate && latestSaleDate !== activeHistoryDate ? () => setHistoryDate(latestSaleDate) : undefined}
                          />
                        ) : (
                          <>
                            <div className="divide-y divide-zinc-800/60">
                              {visibleActivityEntries.map(entry => {
                                if (entry.kind === 'sale') {
                                  const sale = entry.item;
                                  const product = products.find(p => p.id === sale.productId);
                                  return (
                                    <div key={`sale-${sale.id}`} className="flex justify-between items-center py-4">
                                      <div className="flex items-center gap-4 min-w-0">
                                        <div className="p-2 rounded-lg bg-rowina-blue/10 text-rowina-blue shrink-0">
                                          <ShoppingCart size={16} />
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-sm font-bold text-white truncate">{product?.name || 'Unknown Product'}</p>
                                          <p className="rowina-mono text-[9px] text-zinc-500 uppercase">
                                            SALE • QTY: {sale.quantity} • {sale.paymentMethod}
                                            {sale.discount > 0 ? ` • DISC: ${f(sale.discount)}` : ''}
                                          </p>
                                        </div>
                                      </div>
                                      <p className="font-bold text-rowina-blue shrink-0 ml-3 whitespace-nowrap">
                                        +{f(sale.quantity * sale.sellingPrice - sale.discount)}
                                      </p>
                                    </div>
                                  );
                                }

                                if (entry.kind === 'expense') {
                                  const exp = entry.item;
                                  return (
                                    <div key={`exp-${exp.id}`} className="flex justify-between items-center py-4">
                                      <div className="flex items-center gap-4 min-w-0">
                                        <div className="p-2 rounded-lg bg-zinc-800 text-zinc-400 shrink-0">
                                          <ReceiptIndianRupee size={16} />
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-sm font-bold text-white truncate">{exp.description}</p>
                                          <p className="rowina-mono text-[9px] text-zinc-500 uppercase">EXPENSE • {exp.category}</p>
                                        </div>
                                      </div>
                                      <p className="font-bold text-rose-500 shrink-0 ml-3 whitespace-nowrap">-{f(exp.amount)}</p>
                                    </div>
                                  );
                                }

                                if (entry.kind === 'restock') {
                                  const restock = entry.item;
                                  const product = products.find(p => p.id === restock.productId);
                                  return (
                                    <div key={`restock-${restock.id}`} className="flex justify-between items-center py-4">
                                      <div className="flex items-center gap-4 min-w-0">
                                        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 shrink-0">
                                          <Package size={16} />
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-sm font-bold text-white truncate">{product?.name || 'Unknown Product'}</p>
                                          <p className="rowina-mono text-[9px] text-emerald-500/80 uppercase">
                                            RESTOCK • +{restock.quantity} {product?.unit || 'units'} ({f(restock.unitCost)}/ea)
                                          </p>
                                        </div>
                                      </div>
                                      <p className="font-bold text-emerald-500 shrink-0 ml-3 whitespace-nowrap">
                                        {f(restock.quantity * restock.unitCost)}
                                      </p>
                                    </div>
                                  );
                                }

                                const tx = entry.item;
                                const client = clients.find(c => c.id === tx.clientId);
                                return (
                                  <div key={`tx-${tx.id}`} className="flex justify-between items-center py-4">
                                    <div className="flex items-center gap-4 min-w-0">
                                      <div className={cn(
                                        "p-2 rounded-lg shrink-0",
                                        tx.type === 'PAYMENT' ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"
                                      )}>
                                        <Users size={16} />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-sm font-bold text-white truncate">
                                          {client?.name || 'Client'} — {tx.description}
                                        </p>
                                        <p className="rowina-mono text-[9px] text-zinc-500 uppercase">
                                          CLIENT {tx.type}
                                        </p>
                                      </div>
                                    </div>
                                    <p className={cn(
                                      "font-bold shrink-0 ml-3 whitespace-nowrap",
                                      tx.type === 'PAYMENT' ? "text-emerald-500" : "text-rose-500"
                                    )}>
                                      {tx.type === 'PAYMENT' ? '+' : '-'}{f(tx.amount)}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                            {!isActivityExpanded && hiddenActivityCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedHistorySections(prev => ({ ...prev, [activityExpandKey]: true }))}
                                className="w-full py-3 rounded-2xl border border-dashed border-zinc-800 text-[10px] rowina-mono font-bold text-zinc-400 hover:text-rowina-blue hover:border-rowina-blue/40 transition-all cursor-pointer uppercase tracking-widest"
                              >
                                +{hiddenActivityCount} MORE {hiddenActivityCount === 1 ? 'ACTIVITY' : 'ACTIVITIES'} ON THIS DAY (CAPPED AT {HISTORY_ACTIVITY_LIMIT}) — SHOW ALL
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* Documents of the Day (capped at 10 by default) */}
                  {historyFilter !== 'ACTIVITY' && (() => {
                    const HISTORY_DOCS_LIMIT = 10;
                    const docsExpandKey = `${activeHistoryDate}:DOCUMENTS`;
                    const isDocsExpanded = Boolean(expandedHistorySections[docsExpandKey]);
                    type HistoryDocEntry =
                      | { kind: 'receipt'; item: Sale }
                      | { kind: 'invoice'; item: Invoice }
                      | { kind: 'quotation'; item: Quotation };

                    const allHistoryDocs: HistoryDocEntry[] = [
                      ...[...daySales].reverse().map(item => ({ kind: 'receipt' as const, item })),
                      ...[...dayInvoices].reverse().map(item => ({ kind: 'invoice' as const, item })),
                      ...[...dayQuotations].reverse().map(item => ({ kind: 'quotation' as const, item })),
                    ];
                    const visibleHistoryDocs = isDocsExpanded
                      ? allHistoryDocs
                      : allHistoryDocs.slice(0, HISTORY_DOCS_LIMIT);
                    const hiddenHistoryDocsCount = allHistoryDocs.length - visibleHistoryDocs.length;

                    return (
                      <div className="space-y-4">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div className="flex items-center gap-2">
                            <h3 className="rowina-mono text-xs font-bold text-rowina-blue uppercase tracking-widest">
                              Documents of the Day
                            </h3>
                            {totalDocumentsCount > HISTORY_DOCS_LIMIT && (
                              <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 rowina-mono text-[9px] font-bold">
                                {visibleHistoryDocs.length} OF {totalDocumentsCount}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="rowina-mono text-[9px] text-zinc-500 uppercase">
                              {daySales.length} RECEIPTS • {dayInvoices.length} INVOICES • {dayQuotations.length} QUOTES
                            </span>
                            {totalDocumentsCount > HISTORY_DOCS_LIMIT && (
                              <button
                                type="button"
                                onClick={() => setExpandedHistorySections(prev => ({
                                  ...prev,
                                  [docsExpandKey]: !prev[docsExpandKey]
                                }))}
                                className="rowina-mono text-[9px] font-bold uppercase tracking-widest text-rowina-blue hover:underline cursor-pointer"
                              >
                                {isDocsExpanded ? `SHOW ONLY ${HISTORY_DOCS_LIMIT}` : `SHOW ALL ${totalDocumentsCount}`}
                              </button>
                            )}
                          </div>
                        </div>

                        {totalDocumentsCount === 0 ? (
                          <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl">
                            <EmptyState
                              icon={FileText}
                              title="No Documents for This Day"
                              description={`No receipts, invoices, or quotations were issued on ${safeFormatDate(activeHistoryDate, 'MMM dd, yyyy', activeHistoryDate)}.`}
                            />
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-1 gap-4">
                              {visibleHistoryDocs.map(docEntry => {
                                if (docEntry.kind === 'receipt') {
                                  const sale = docEntry.item;
                                  const product = products.find(p => p.id === sale.productId);
                                  const customerLabel = getReceiptCustomerLabel(sale);
                                  const customerId = getReceiptCustomerId(sale);
                                  const receiptNo = getReceiptNumber(sale);
                                  return (
                                    <div
                                      key={`doc-rec-${sale.id}`}
                                      onClick={() => setSelectedHistoryReceiptId(sale.id)}
                                      className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center gap-3 cursor-pointer hover:border-rowina-blue/50 transition-all group"
                                    >
                                      <div className="min-w-0 pr-4">
                                        <div className="flex flex-wrap items-center gap-2 mb-1">
                                          <span className="text-[7px] font-bold px-2 py-0.5 rounded rowina-mono uppercase bg-rowina-blue/20 text-rowina-blue">
                                            RECEIPT
                                          </span>
                                          <span className="rowina-mono text-[8px] text-zinc-400 uppercase">{receiptNo}</span>
                                          <p className="rowina-mono text-[8px] text-zinc-500 uppercase">
                                            {safeFormatDate(sale.date, 'MMM dd, yyyy')}
                                          </p>
                                        </div>
                                        <h4 className="font-bold text-white text-lg truncate">{product?.name || 'Unknown Item'}</h4>
                                        <p className="rowina-mono text-[10px] text-rowina-blue/90 uppercase mt-0.5 truncate">
                                          {sale.customerName ? `CUSTOMER: ${customerLabel} (${customerId})` : `CUSTOMER ID: ${customerId}`}
                                        </p>
                                        <p className="rowina-mono text-[10px] text-zinc-500 uppercase mt-0.5">
                                          METHOD: {sale.paymentMethod} • QTY: {sale.quantity}
                                        </p>
                                      </div>
                                      <div className="text-right shrink-0">
                                        <p className="text-lg sm:text-xl font-bold text-rowina-blue whitespace-nowrap">
                                          {f(sale.quantity * sale.sellingPrice - sale.discount)}
                                        </p>
                                        <div className="flex items-center justify-end gap-3 mt-2">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const st = stores.find(s => s.id === sale.storeId);
                                              const formattedDate = safeFormatDate(sale.date, 'MMMM dd, yyyy');
                                              const matchedPhone =
                                                (sale.customerPhone || '').trim() ||
                                                (sale.customerName
                                                  ? clients.find(c => c.name.trim().toLowerCase() === sale.customerName!.trim().toLowerCase())?.phone || ''
                                                  : '');
                                              setSendMessagePayload({
                                                mode: 'receipt',
                                                title: `Send Receipt ${receiptNo}`,
                                                subtitle: `${product?.name || 'Sold Item'} • ${customerLabel}`,
                                                recipientName: customerLabel,
                                                initialPhone: matchedPhone,
                                                message: buildReceiptMessage({
                                                  sale,
                                                  product,
                                                  store: st,
                                                  issuedBy: userProfile?.displayName || userProfile?.email || undefined,
                                                  formattedDate,
                                                  f
                                                })
                                              });
                                            }}
                                            className="rowina-mono text-[8px] font-bold text-emerald-500 hover:opacity-80 flex items-center gap-1 cursor-pointer"
                                          >
                                            <MessageCircle size={10} /> SEND
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setSelectedHistoryReceiptId(sale.id);
                                              setTimeout(() => window.print(), 120);
                                            }}
                                            className="rowina-mono text-[8px] font-bold text-zinc-500 hover:text-rowina-blue flex items-center gap-1 cursor-pointer"
                                          >
                                            <Printer size={10} /> PRINT RECEIPT
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                }

                                if (docEntry.kind === 'invoice') {
                                  const inv = docEntry.item;
                                  return (
                                    <div key={`doc-inv-${inv.id}`} className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center gap-3">
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                          <span className="text-[7px] font-bold px-2 py-0.5 rounded rowina-mono uppercase bg-emerald-500/20 text-emerald-500">
                                            INVOICE
                                          </span>
                                          <span className={cn(
                                            "text-[7px] font-bold px-1.5 py-0.5 rounded rowina-mono uppercase",
                                            inv.status === 'Paid' ? "bg-emerald-500/20 text-emerald-500" :
                                            inv.status === 'Overdue' ? "bg-rose-500/20 text-rose-500" : "bg-rowina-blue/20 text-rowina-blue"
                                          )}>
                                            {inv.status}
                                          </span>
                                          <p className="rowina-mono text-[8px] text-zinc-500 uppercase">
                                            {safeFormatDate(inv.date, 'MMM dd, yyyy')}
                                          </p>
                                        </div>
                                        <h4 className="font-bold text-white text-lg truncate">{inv.clientName}</h4>
                                        <p className="rowina-mono text-[10px] text-zinc-500 uppercase">
                                          {inv.items.length} ITEMS • BAL: {f(inv.totalAmount - inv.paidAmount)}
                                        </p>
                                      </div>
                                      <div className="text-right shrink-0">
                                        <p className="text-lg sm:text-xl font-bold text-white whitespace-nowrap">{f(inv.totalAmount)}</p>
                                        {inv.status !== 'Paid' && (
                                          <div className="flex items-center justify-end gap-2 mt-2">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const matchedClient = clients.find(
                                                  c => (inv.clientId && c.id === inv.clientId) || c.name.trim().toLowerCase() === inv.clientName.trim().toLowerCase()
                                                );
                                                const st = stores.find(s => s.id === inv.storeId);
                                                const formattedDate = safeFormatDate(inv.date, 'MMM dd, yyyy');
                                                setSendMessagePayload({
                                                  mode: 'invoice_reminder',
                                                  title: `Invoice Reminder • ${inv.clientName}`,
                                                  subtitle: `BALANCE DUE: ${f(Math.max(0, inv.totalAmount - inv.paidAmount))}`,
                                                  recipientName: inv.clientName,
                                                  initialPhone: matchedClient?.phone || '',
                                                  message: buildInvoiceReminderMessage({
                                                    invoice: inv,
                                                    storeName: st?.name,
                                                    formattedDate,
                                                    f
                                                  })
                                                });
                                              }}
                                              className="px-3 py-1 bg-emerald-500/15 text-emerald-500 rounded hover:bg-emerald-500 hover:text-white transition-all text-[8px] rowina-mono font-bold cursor-pointer flex items-center gap-1"
                                            >
                                              <MessageCircle size={10} /> REMIND
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handlePayInvoice(inv)}
                                              className="px-3 py-1 bg-zinc-800 rounded hover:bg-emerald-500 hover:text-black transition-all text-[8px] rowina-mono font-bold cursor-pointer"
                                            >
                                              PAY
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                }

                                const q = docEntry.item;
                                return (
                                  <div key={`doc-q-${q.id}`} className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center gap-3">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2 mb-1">
                                        <span className="text-[7px] font-bold px-2 py-0.5 rounded rowina-mono uppercase bg-zinc-800 text-zinc-300">
                                          QUOTATION
                                        </span>
                                        <span className="text-[7px] font-bold px-1.5 py-0.5 rounded rowina-mono uppercase bg-zinc-800 text-zinc-400">
                                          {q.status}
                                        </span>
                                        <p className="rowina-mono text-[8px] text-zinc-500 uppercase">
                                          {safeFormatDate(q.date, 'MMM dd, yyyy')}
                                        </p>
                                      </div>
                                      <h4 className="font-bold text-white text-lg truncate">{q.clientName}</h4>
                                      <p className="rowina-mono text-[10px] text-zinc-500 uppercase">
                                        {q.items.length} ITEMS • EXPIRES: {q.expiryDate || 'N/A'}
                                      </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <p className="text-lg sm:text-xl font-bold text-white whitespace-nowrap">{f(q.totalAmount)}</p>
                                      {q.status !== 'Accepted' && (
                                        <button
                                          type="button"
                                          onClick={() => handleConvertQuotationToInvoice(q)}
                                          className="mt-2 px-3 py-1 bg-zinc-800 rounded hover:bg-emerald-500 hover:text-black transition-all text-[8px] rowina-mono font-bold cursor-pointer"
                                        >
                                          CONVERT
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            {!isDocsExpanded && hiddenHistoryDocsCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedHistorySections(prev => ({ ...prev, [docsExpandKey]: true }))}
                                className="w-full py-3 rounded-2xl border border-dashed border-zinc-800 text-[10px] rowina-mono font-bold text-zinc-400 hover:text-rowina-blue hover:border-rowina-blue/40 transition-all cursor-pointer uppercase tracking-widest"
                              >
                                +{hiddenHistoryDocsCount} MORE {hiddenHistoryDocsCount === 1 ? 'DOCUMENT' : 'DOCUMENTS'} ON THIS DAY (CAPPED AT {HISTORY_DOCS_LIMIT}) — SHOW ALL
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()}
                </>
              );
            })()}
          </motion.div>
        )}

        {activeTab === 'documents' && (
          <motion.div
            key="documents"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {(() => {
              const selectedReceiptSale = documentSubTab === 'RECEIPTS' && selectedReceiptId
                ? sales.find(s => s.id === selectedReceiptId)
                : undefined;

              if (selectedReceiptSale) {
                const matchedClientPhone =
                  (selectedReceiptSale.customerPhone || '').trim() ||
                  (selectedReceiptSale.customerName
                    ? clients.find(c => c.name.trim().toLowerCase() === selectedReceiptSale.customerName!.trim().toLowerCase())?.phone || ''
                    : '');
                return (
                  <ReceiptDetailView
                    sale={selectedReceiptSale}
                    product={products.find(p => p.id === selectedReceiptSale.productId)}
                    store={stores.find(st => st.id === selectedReceiptSale.storeId)}
                    businessLogo={businessLogo || undefined}
                    issuedBy={userProfile?.displayName || userProfile?.email || undefined}
                    customerPhone={matchedClientPhone}
                    backLabel="BACK TO RECEIPTS"
                    formattedDate={safeFormatDate(selectedReceiptSale.date, 'MMMM dd, yyyy')}
                    f={f}
                    onBack={() => setSelectedReceiptId('')}
                    onSendMessage={() => {
                      const prod = products.find(p => p.id === selectedReceiptSale.productId);
                      const st = stores.find(s => s.id === selectedReceiptSale.storeId);
                      const formattedDate = safeFormatDate(selectedReceiptSale.date, 'MMMM dd, yyyy');
                      setSendMessagePayload({
                        mode: 'receipt',
                        title: `Send Receipt ${getReceiptNumber(selectedReceiptSale)}`,
                        subtitle: `${prod?.name || 'Sold Item'} • ${getReceiptCustomerLabel(selectedReceiptSale)}`,
                        recipientName: getReceiptCustomerLabel(selectedReceiptSale),
                        initialPhone: matchedClientPhone,
                        message: buildReceiptMessage({
                          sale: selectedReceiptSale,
                          product: prod,
                          store: st,
                          issuedBy: userProfile?.displayName || userProfile?.email || undefined,
                          formattedDate,
                          f
                        })
                      });
                    }}
                  />
                );
              }

              const DOCUMENTS_PER_DAY_LIMIT = 7;
              const todayStr = format(new Date(), 'yyyy-MM-dd');
              const activeDocDateFilter = normalizeDateKey(documentsDateFilter) || todayStr;

              function groupByDay<T extends { date?: string }>(items: T[]): Array<{ dateKey: string; items: T[] }> {
                const sorted = [...items].sort((a, b) => (normalizeDateKey(b.date) || '').localeCompare(normalizeDateKey(a.date) || ''));
                const groups: Array<{ dateKey: string; items: T[] }> = [];
                const groupMap = new Map<string, T[]>();
                sorted.forEach(item => {
                  const key = normalizeDateKey(item.date) || 'Undated';
                  const existing = groupMap.get(key);
                  if (existing) {
                    existing.push(item);
                  } else {
                    const arr = [item];
                    groupMap.set(key, arr);
                    groups.push({ dateKey: key, items: arr });
                  }
                });
                return groups;
              }

              const toggleDayExpansion = (subTab: string, dateKey: string) => {
                const expandKey = `${subTab}:${dateKey}`;
                setExpandedDocDays(prev => ({ ...prev, [expandKey]: !prev[expandKey] }));
              };

              const receiptsSearchQuery = receiptsSearch.trim().toLowerCase();
              const filteredReceipts = sales.filter(sale => {
                const saleDateKey = normalizeDateKey(sale.date) || '';
                if (activeDocDateFilter && saleDateKey !== activeDocDateFilter) return false;
                if (!receiptsSearchQuery) return true;
                const product = products.find(p => p.id === sale.productId);
                const customerId = getReceiptCustomerId(sale).toLowerCase();
                const customerName = (sale.customerName || '').toLowerCase();
                const receiptNo = getReceiptNumber(sale).toLowerCase();
                return (
                  Boolean(product?.name.toLowerCase().includes(receiptsSearchQuery)) ||
                  sale.paymentMethod.toLowerCase().includes(receiptsSearchQuery) ||
                  customerId.includes(receiptsSearchQuery) ||
                  customerName.includes(receiptsSearchQuery) ||
                  receiptNo.includes(receiptsSearchQuery)
                );
              });
              const filteredInvoices = invoices.filter(inv => {
                if (!activeDocDateFilter) return true;
                return (normalizeDateKey(inv.date) || '') === activeDocDateFilter;
              });
              const filteredQuotations = quotations.filter(q => {
                if (!activeDocDateFilter) return true;
                return (normalizeDateKey(q.date) || '') === activeDocDateFilter;
              });

              const receiptGroups = groupByDay<Sale>(filteredReceipts);
              const invoiceGroups = groupByDay<Invoice>(filteredInvoices);
              const quotationGroups = groupByDay<Quotation>(filteredQuotations);

              const latestActiveDocDate = (
                documentSubTab === 'RECEIPTS'
                  ? sales
                  : documentSubTab === 'INVOICES'
                    ? invoices
                    : quotations
              ).reduce<string>((latest, docItem) => {
                const key = normalizeDateKey(docItem.date);
                return key && key > latest ? key : latest;
              }, '');

              return (
                <>
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <h2 className="text-2xl font-bold rowina-title">Business Documents</h2>
                      <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
                        {safeFormatDate(activeDocDateFilter, 'MMMM dd, yyyy', activeDocDateFilter)} • Max {DOCUMENTS_PER_DAY_LIMIT} cards/day
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                      <input
                        type="date"
                        value={activeDocDateFilter}
                        onChange={(e) => setDocumentsDateFilter(e.target.value || todayStr)}
                        aria-label="Filter documents by date"
                        className="bg-rowina-gray border border-zinc-800 rounded-2xl px-4 py-2 text-[10px] rowina-mono font-bold text-white focus:border-rowina-blue outline-none cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setDocumentsDateFilter(todayStr)}
                        className={cn(
                          "px-3.5 py-2 rounded-2xl text-[9px] rowina-mono font-bold uppercase tracking-widest border transition-all cursor-pointer",
                          activeDocDateFilter === todayStr
                            ? "bg-rowina-blue/15 border-rowina-blue text-rowina-blue"
                            : "bg-rowina-gray border-zinc-800 text-zinc-400 hover:text-white"
                        )}
                      >
                        TODAY
                      </button>
                      <button 
                        onClick={() => requireAuth(() => {
                          setQuotationForm(prev => {
                            const hasDraft = Boolean((prev.clientName || '').trim() || (prev.items && prev.items.length > 0));
                            return { ...getDefaultQuotationForm(), ...prev, date: hasDraft ? (normalizeDateKey(prev.date) || todayStr) : todayStr };
                          });
                          setIsQuotationModalOpen(true);
                        })}
                        className="bg-zinc-800 text-white px-4 py-2 rounded-full font-bold rowina-mono text-[9px] tracking-widest hover:bg-rowina-blue hover:text-black transition-all cursor-pointer"
                      >
                        NEW QUOTE
                      </button>
                      <button 
                        onClick={() => requireAuth(() => {
                          setInvoiceForm(prev => {
                            const hasDraft = Boolean((prev.clientName || '').trim() || (prev.items && prev.items.length > 0));
                            return { ...getDefaultInvoiceForm(), ...prev, date: hasDraft ? (normalizeDateKey(prev.date) || todayStr) : todayStr };
                          });
                          setIsInvoiceModalOpen(true);
                        })}
                        className="bg-zinc-800 text-white px-4 py-2 rounded-full font-bold rowina-mono text-[9px] tracking-widest hover:bg-emerald-500 hover:text-black transition-all cursor-pointer"
                      >
                        NEW INVOICE
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-2">
                    <div className="flex gap-4">
                      {([
                        { id: 'RECEIPTS', count: filteredReceipts.length },
                        { id: 'INVOICES', count: filteredInvoices.length },
                        { id: 'QUOTATIONS', count: filteredQuotations.length }
                      ] as const).map(sub => (
                        <button
                          key={sub.id}
                          onClick={() => setDocumentSubTab(sub.id)}
                          className={cn(
                            "pb-2 rowina-mono text-[10px] font-bold tracking-widest transition-all px-2 cursor-pointer",
                            documentSubTab === sub.id ? "text-rowina-blue border-b-2 border-rowina-blue" : "text-zinc-500 hover:text-zinc-300"
                          )}
                        >
                          {sub.id} ({sub.count})
                        </button>
                      ))}
                    </div>
                    {activeDocDateFilter && latestActiveDocDate && latestActiveDocDate !== activeDocDateFilter && (
                      <button
                        type="button"
                        onClick={() => setDocumentsDateFilter(latestActiveDocDate)}
                        className="px-3 py-1 rounded-full text-[9px] rowina-mono font-bold uppercase tracking-widest border border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10 transition-all cursor-pointer"
                      >
                        LATEST ({safeFormatDate(latestActiveDocDate, 'MMM dd')})
                      </button>
                    )}
                  </div>

                  {documentSubTab === 'RECEIPTS' && (
                    <div className="space-y-4">
                      <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                        <input 
                          type="text" 
                          placeholder="SEARCH RECEIPTS BY ITEM, CUSTOMER, ID, OR METHOD..." 
                          value={receiptsSearch}
                          onChange={e => setReceiptsSearch(e.target.value)}
                          className="w-full bg-rowina-gray border border-zinc-800 rounded-2xl pl-12 pr-6 py-3 text-xs rowina-mono outline-none"
                        />
                      </div>
                      <div className="space-y-6">
                        {receiptGroups.map(({ dateKey, items: dayReceipts }) => {
                          const expandKey = `RECEIPTS:${dateKey}`;
                          const isExpanded = Boolean(expandedDocDays[expandKey]);
                          const visibleReceipts = isExpanded ? dayReceipts : dayReceipts.slice(0, DOCUMENTS_PER_DAY_LIMIT);
                          const hiddenCount = dayReceipts.length - visibleReceipts.length;
                          const dateLabel =
                            dateKey === 'Undated'
                              ? 'UNDATED RECEIPTS'
                              : dateKey === todayStr
                                ? `TODAY • ${safeFormatDate(dateKey, 'MMM dd, yyyy')}`
                                : safeFormatDate(dateKey, 'MMMM dd, yyyy');

                          return (
                            <div key={dateKey} className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                <div className="flex items-center gap-2">
                                  <span className="rowina-mono text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{dateLabel}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 rowina-mono text-[9px] font-bold">
                                    {visibleReceipts.length} OF {dayReceipts.length}
                                  </span>
                                </div>
                                {dayReceipts.length > DOCUMENTS_PER_DAY_LIMIT && (
                                  <button
                                    type="button"
                                    onClick={() => toggleDayExpansion('RECEIPTS', dateKey)}
                                    className="rowina-mono text-[9px] font-bold uppercase tracking-widest text-rowina-blue hover:underline cursor-pointer"
                                  >
                                    {isExpanded ? `SHOW ONLY ${DOCUMENTS_PER_DAY_LIMIT}` : `SHOW ALL ${dayReceipts.length}`}
                                  </button>
                                )}
                              </div>
                              <div className="grid gap-4">
                                {visibleReceipts.map(sale => {
                                  const product = products.find(p => p.id === sale.productId);
                                  const customerId = getReceiptCustomerId(sale);
                                  const customerLabel = getReceiptCustomerLabel(sale);
                                  const receiptNo = getReceiptNumber(sale);
                                  return (
                                    <div
                                      key={sale.id}
                                      onClick={() => setSelectedReceiptId(sale.id)}
                                      className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center group cursor-pointer hover:border-rowina-blue/50 transition-all"
                                    >
                                      <div className="min-w-0 pr-4">
                                        <div className="flex flex-wrap items-center gap-2 mb-1">
                                          <span className="text-[7px] font-bold px-2 py-0.5 rounded rowina-mono uppercase bg-rowina-blue/20 text-rowina-blue">
                                            {receiptNo}
                                          </span>
                                          <p className="rowina-mono text-[8px] text-zinc-500 uppercase">{safeFormatDate(sale.date, 'MMMM dd, yyyy')}</p>
                                        </div>
                                        <h4 className="font-bold text-white text-lg truncate">{product?.name || 'Unknown Item'}</h4>
                                        <p className="rowina-mono text-[10px] text-rowina-blue/90 uppercase mt-0.5 truncate">
                                          {sale.customerName ? `CUSTOMER: ${customerLabel} (${customerId})` : `CUSTOMER ID: ${customerId}`}
                                        </p>
                                        <p className="rowina-mono text-[10px] text-zinc-500 uppercase mt-0.5">METHOD: {sale.paymentMethod} • QTY: {sale.quantity}</p>
                                      </div>
                                      <div className="text-right shrink-0">
                                        <p className="text-xl font-bold text-rowina-blue">{f(sale.quantity * sale.sellingPrice - sale.discount)}</p>
                                        <div className="flex items-center justify-end gap-3 mt-2">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const st = stores.find(s => s.id === sale.storeId);
                                              const formattedDate = safeFormatDate(sale.date, 'MMMM dd, yyyy');
                                              const matchedPhone =
                                                (sale.customerPhone || '').trim() ||
                                                (sale.customerName
                                                  ? clients.find(c => c.name.trim().toLowerCase() === sale.customerName!.trim().toLowerCase())?.phone || ''
                                                  : '');
                                              setSendMessagePayload({
                                                mode: 'receipt',
                                                title: `Send Receipt ${receiptNo}`,
                                                subtitle: `${product?.name || 'Sold Item'} • ${customerLabel}`,
                                                recipientName: customerLabel,
                                                initialPhone: matchedPhone,
                                                message: buildReceiptMessage({
                                                  sale,
                                                  product,
                                                  store: st,
                                                  issuedBy: userProfile?.displayName || userProfile?.email || undefined,
                                                  formattedDate,
                                                  f
                                                })
                                              });
                                            }}
                                            className="rowina-mono text-[8px] font-bold text-emerald-500 hover:opacity-80 flex items-center gap-1 cursor-pointer"
                                          >
                                            <MessageCircle size={10} /> SEND
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setSelectedReceiptId(sale.id);
                                              setTimeout(() => window.print(), 120);
                                            }}
                                            className="rowina-mono text-[8px] font-bold text-zinc-500 hover:text-rowina-blue flex items-center gap-1 cursor-pointer"
                                          >
                                            <Printer size={10} /> PRINT RECEIPT
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                              {hiddenCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => toggleDayExpansion('RECEIPTS', dateKey)}
                                  className="w-full py-3 rounded-2xl border border-dashed border-zinc-800 text-[10px] rowina-mono font-bold text-zinc-400 hover:text-rowina-blue hover:border-rowina-blue/40 transition-all uppercase tracking-widest cursor-pointer"
                                >
                                  +{hiddenCount} MORE RECEIPT{hiddenCount === 1 ? '' : 'S'} ON THIS DAY (CAPPED AT {DOCUMENTS_PER_DAY_LIMIT}) — SHOW ALL
                                </button>
                              )}
                            </div>
                          );
                        })}
                        {filteredReceipts.length === 0 && (
                          <EmptyState
                            icon={Printer}
                            title="No Receipts Found"
                            description={
                              receiptsSearch
                                ? "No receipts match your search and date filter."
                                : `No receipts recorded on ${safeFormatDate(activeDocDateFilter, 'MMM dd, yyyy', activeDocDateFilter)}.`
                            }
                            actionLabel={latestActiveDocDate && latestActiveDocDate !== activeDocDateFilter ? `VIEW LATEST (${safeFormatDate(latestActiveDocDate, 'MMM dd').toUpperCase()})` : undefined}
                            onAction={latestActiveDocDate && latestActiveDocDate !== activeDocDateFilter ? () => setDocumentsDateFilter(latestActiveDocDate) : undefined}
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {documentSubTab === 'INVOICES' && (
                    <div className="space-y-6">
                      {invoiceGroups.map(({ dateKey, items: dayInvoices }) => {
                        const expandKey = `INVOICES:${dateKey}`;
                        const isExpanded = Boolean(expandedDocDays[expandKey]);
                        const visibleInvoices = isExpanded ? dayInvoices : dayInvoices.slice(0, DOCUMENTS_PER_DAY_LIMIT);
                        const hiddenCount = dayInvoices.length - visibleInvoices.length;
                        const dateLabel =
                          dateKey === 'Undated'
                            ? 'UNDATED INVOICES'
                            : dateKey === todayStr
                              ? `TODAY • ${safeFormatDate(dateKey, 'MMM dd, yyyy')}`
                              : safeFormatDate(dateKey, 'MMMM dd, yyyy');

                        return (
                          <div key={dateKey} className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                              <div className="flex items-center gap-2">
                                <span className="rowina-mono text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{dateLabel}</span>
                                <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 rowina-mono text-[9px] font-bold">
                                  {visibleInvoices.length} OF {dayInvoices.length}
                                </span>
                              </div>
                              {dayInvoices.length > DOCUMENTS_PER_DAY_LIMIT && (
                                <button
                                  type="button"
                                  onClick={() => toggleDayExpansion('INVOICES', dateKey)}
                                  className="rowina-mono text-[9px] font-bold uppercase tracking-widest text-rowina-blue hover:underline cursor-pointer"
                                >
                                  {isExpanded ? `SHOW ONLY ${DOCUMENTS_PER_DAY_LIMIT}` : `SHOW ALL ${dayInvoices.length}`}
                                </button>
                              )}
                            </div>
                            <div className="grid gap-4">
                              {visibleInvoices.map(inv => (
                                <div key={inv.id} className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center">
                                  <div>
                                    <div className="flex items-center gap-2 mb-1">
                                      <p className="rowina-mono text-[8px] text-zinc-500 uppercase">{safeFormatDate(inv.date, 'MMM dd, yyyy')}</p>
                                      <span className={cn(
                                        "text-[7px] font-bold px-1.5 py-0.5 rounded rowina-mono uppercase",
                                        inv.status === 'Paid' ? "bg-emerald-500/20 text-emerald-500" : 
                                        inv.status === 'Overdue' ? "bg-rose-500/20 text-rose-500" : "bg-rowina-blue/20 text-rowina-blue"
                                      )}>
                                        {inv.status}
                                      </span>
                                    </div>
                                    <h4 className="font-bold text-white text-lg">{inv.clientName}</h4>
                                    <p className="rowina-mono text-[10px] text-zinc-500 uppercase">{inv.items.length} ITEMS • BAL: {f(inv.totalAmount - inv.paidAmount)}</p>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-xl font-bold text-white">{f(inv.totalAmount)}</p>
                                    <div className="flex gap-2 mt-2 justify-end">
                                      <button className="p-1 px-2 bg-zinc-800 rounded hover:bg-rowina-blue transition-all"><Printer size={12} /></button>
                                      {inv.status !== 'Paid' && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const matchedClient = clients.find(
                                                c => (inv.clientId && c.id === inv.clientId) || c.name.trim().toLowerCase() === inv.clientName.trim().toLowerCase()
                                              );
                                              const st = stores.find(s => s.id === inv.storeId);
                                              const formattedDate = safeFormatDate(inv.date, 'MMM dd, yyyy');
                                              setSendMessagePayload({
                                                mode: 'invoice_reminder',
                                                title: `Invoice Reminder • ${inv.clientName}`,
                                                subtitle: `BALANCE DUE: ${f(Math.max(0, inv.totalAmount - inv.paidAmount))}`,
                                                recipientName: inv.clientName,
                                                initialPhone: matchedClient?.phone || '',
                                                message: buildInvoiceReminderMessage({
                                                  invoice: inv,
                                                  storeName: st?.name,
                                                  formattedDate,
                                                  f
                                                })
                                              });
                                            }}
                                            className="p-1 px-2 bg-emerald-500/15 text-emerald-500 rounded hover:bg-emerald-500 hover:text-white transition-all text-[8px] rowina-mono font-bold flex items-center gap-1 cursor-pointer"
                                          >
                                            <MessageCircle size={10} /> REMIND
                                          </button>
                                          <button 
                                            onClick={() => handlePayInvoice(inv)}
                                            className="p-1 px-2 bg-zinc-800 rounded hover:bg-emerald-500 transition-all text-[8px] rowina-mono font-bold"
                                          >
                                            PAY
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                            {hiddenCount > 0 && (
                              <button
                                type="button"
                                onClick={() => toggleDayExpansion('INVOICES', dateKey)}
                                className="w-full py-3 rounded-2xl border border-dashed border-zinc-800 text-[10px] rowina-mono font-bold text-zinc-400 hover:text-rowina-blue hover:border-rowina-blue/40 transition-all uppercase tracking-widest cursor-pointer"
                              >
                                +{hiddenCount} MORE INVOICE{hiddenCount === 1 ? '' : 'S'} ON THIS DAY (CAPPED AT {DOCUMENTS_PER_DAY_LIMIT}) — SHOW ALL
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {filteredInvoices.length === 0 && (
                        <EmptyState
                          icon={CreditCard}
                          title="No Invoices Found"
                          description={`No invoices recorded on ${safeFormatDate(activeDocDateFilter, 'MMM dd, yyyy', activeDocDateFilter)}.`}
                          actionLabel="NEW INVOICE"
                          onAction={() => {
                            requireAuth(() => {
                              setInvoiceForm(prev => {
                                const hasDraft = Boolean((prev.clientName || '').trim() || (prev.items && prev.items.length > 0));
                                return { ...getDefaultInvoiceForm(), ...prev, date: hasDraft ? (normalizeDateKey(prev.date) || todayStr) : todayStr };
                              });
                              setIsInvoiceModalOpen(true);
                            });
                          }}
                        />
                      )}
                    </div>
                  )}

                  {documentSubTab === 'QUOTATIONS' && (
                    <div className="space-y-6">
                      {quotationGroups.map(({ dateKey, items: dayQuotations }) => {
                        const expandKey = `QUOTATIONS:${dateKey}`;
                        const isExpanded = Boolean(expandedDocDays[expandKey]);
                        const visibleQuotations = isExpanded ? dayQuotations : dayQuotations.slice(0, DOCUMENTS_PER_DAY_LIMIT);
                        const hiddenCount = dayQuotations.length - visibleQuotations.length;
                        const dateLabel =
                          dateKey === 'Undated'
                            ? 'UNDATED QUOTATIONS'
                            : dateKey === todayStr
                              ? `TODAY • ${safeFormatDate(dateKey, 'MMM dd, yyyy')}`
                              : safeFormatDate(dateKey, 'MMMM dd, yyyy');

                        return (
                          <div key={dateKey} className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                              <div className="flex items-center gap-2">
                                <span className="rowina-mono text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{dateLabel}</span>
                                <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 rowina-mono text-[9px] font-bold">
                                  {visibleQuotations.length} OF {dayQuotations.length}
                                </span>
                              </div>
                              {dayQuotations.length > DOCUMENTS_PER_DAY_LIMIT && (
                                <button
                                  type="button"
                                  onClick={() => toggleDayExpansion('QUOTATIONS', dateKey)}
                                  className="rowina-mono text-[9px] font-bold uppercase tracking-widest text-rowina-blue hover:underline cursor-pointer"
                                >
                                  {isExpanded ? `SHOW ONLY ${DOCUMENTS_PER_DAY_LIMIT}` : `SHOW ALL ${dayQuotations.length}`}
                                </button>
                              )}
                            </div>
                            <div className="grid gap-4">
                              {visibleQuotations.map(q => (
                                <div key={q.id} className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center">
                                  <div>
                                    <div className="flex items-center gap-2 mb-1">
                                      <p className="rowina-mono text-[8px] text-zinc-500 uppercase">{safeFormatDate(q.date, 'MMM dd, yyyy')}</p>
                                      <span className="text-[7px] font-bold px-1.5 py-0.5 rounded rowina-mono uppercase bg-zinc-800 text-zinc-400">
                                        {q.status}
                                      </span>
                                    </div>
                                    <h4 className="font-bold text-white text-lg">{q.clientName}</h4>
                                    <p className="rowina-mono text-[10px] text-zinc-500 uppercase">{q.items.length} ITEMS • EXPIRES: {q.expiryDate || 'N/A'}</p>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-xl font-bold text-white">{f(q.totalAmount)}</p>
                                    <div className="flex gap-2 mt-2 justify-end">
                                      <button className="p-1 px-2 bg-zinc-800 rounded hover:bg-rowina-blue transition-all"><Printer size={12} /></button>
                                      {q.status !== 'Accepted' && (
                                        <button 
                                          onClick={() => handleConvertQuotationToInvoice(q)}
                                          className="p-1 px-2 bg-zinc-800 rounded hover:bg-emerald-500 transition-all text-[8px] rowina-mono font-bold"
                                        >
                                          CONVERT
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                            {hiddenCount > 0 && (
                              <button
                                type="button"
                                onClick={() => toggleDayExpansion('QUOTATIONS', dateKey)}
                                className="w-full py-3 rounded-2xl border border-dashed border-zinc-800 text-[10px] rowina-mono font-bold text-zinc-400 hover:text-rowina-blue hover:border-rowina-blue/40 transition-all uppercase tracking-widest cursor-pointer"
                              >
                                +{hiddenCount} MORE QUOTATION{hiddenCount === 1 ? '' : 'S'} ON THIS DAY (CAPPED AT {DOCUMENTS_PER_DAY_LIMIT}) — SHOW ALL
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {filteredQuotations.length === 0 && (
                        <EmptyState
                          icon={FileText}
                          title="No Quotations Found"
                          description={`No quotations recorded on ${safeFormatDate(activeDocDateFilter, 'MMM dd, yyyy', activeDocDateFilter)}.`}
                          actionLabel="NEW QUOTE"
                          onAction={() => {
                            requireAuth(() => {
                              setQuotationForm(prev => {
                                const hasDraft = Boolean((prev.clientName || '').trim() || (prev.items && prev.items.length > 0));
                                return { ...getDefaultQuotationForm(), ...prev, date: hasDraft ? (normalizeDateKey(prev.date) || todayStr) : todayStr };
                              });
                              setIsQuotationModalOpen(true);
                            });
                          }}
                        />
                      )}
                    </div>
                  )}
                </>
              );
            })()}
          </motion.div>
        )}

        {activeTab === 'clients' && (
          <motion.div
            key="clients"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold rowina-title">Client Ledger</h2>
              <button 
                onClick={() => requireAuth(() => {
                  setEditingClient(null);
                  setClientForm(safeStorage.getJSON('rowina_draft_client', getDefaultClientForm()));
                  setIsClientModalOpen(true);
                })}
                className="w-10 h-10 rounded-full rowina-pill-active flex items-center justify-center"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
                <input 
                  type="text" 
                  placeholder="SEARCH CLIENTS..." 
                  value={clientsSearch}
                  onChange={e => setClientsSearch(e.target.value)}
                  className="w-full bg-rowina-gray border border-zinc-800 rounded-3xl pl-12 pr-6 py-4 text-sm focus:border-rowina-blue outline-none transition-all"
                />
              </div>
              <div className="flex bg-rowina-gray p-1 rounded-2xl border border-zinc-800 shrink-0 self-start sm:self-stretch items-center">
                <button
                  type="button"
                  onClick={() => setClientsDebtFilter('ALL')}
                  className={cn(
                    "px-4 py-2.5 rounded-xl rowina-mono text-[10px] font-bold transition-all cursor-pointer",
                    clientsDebtFilter === 'ALL' ? "bg-rowina-blue text-black" : "text-zinc-500 hover:text-white"
                  )}
                >
                  ALL ({clients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setClientsDebtFilter('OWING')}
                  className={cn(
                    "px-4 py-2.5 rounded-xl rowina-mono text-[10px] font-bold transition-all cursor-pointer",
                    clientsDebtFilter === 'OWING' ? "bg-rose-500 text-white" : "text-zinc-500 hover:text-white"
                  )}
                >
                  OWING ({clients.filter(c => (Number(c.totalDebt) || 0) > 0).length})
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {clients
                .filter(c => {
                  const matchesSearch = c.name.toLowerCase().includes(clientsSearch.toLowerCase()) || c.phone.includes(clientsSearch);
                  const matchesDebt = clientsDebtFilter === 'ALL' || (Number(c.totalDebt) || 0) > 0;
                  return matchesSearch && matchesDebt;
                })
                .map(client => {
                  const clientCredits = clientTransactions
                    .filter(t => t.clientId === client.id && t.type === 'CREDIT')
                    .sort((a, b) => (normalizeDateKey(b.date) || '').localeCompare(normalizeDateKey(a.date) || ''));
                  const activeStoreName =
                    stores.find(s => s.id === client.storeId)?.name ||
                    stores.find(s => s.id === selectedStoreId)?.name ||
                    stores[0]?.name;
                  return (
                  <div key={client.id} className="bg-rowina-gray border border-zinc-800 rounded-3xl p-6 hover:border-zinc-700 transition-all">
                    <div className="flex justify-between items-start mb-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400">
                          <Users size={24} />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-white">{client.name}</h3>
                          <p className="rowina-mono text-[9px] text-zinc-500 uppercase">{client.phone}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="rowina-mono text-[8px] text-zinc-500 uppercase mb-1">Outstanding Debt</p>
                        <p className={cn("text-xl font-bold", client.totalDebt > 0 ? "text-rose-500" : "text-emerald-500")}>
                          {f(client.totalDebt)}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-3 mb-6">
                      <button 
                        onClick={() => requireAuth(() => { setSelectedClient(client); setIsClientTransactionModalOpen(true); })}
                        className="flex-1 min-w-[140px] bg-zinc-800 hover:bg-zinc-700 text-white py-3 px-4 rounded-xl text-[10px] font-bold rowina-mono tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <CreditCard size={14} /> ADJUST BALANCE
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const buildForTone = (tone: 'friendly' | 'firm') =>
                            buildDebtReminderMessage({
                              client,
                              storeName: activeStoreName,
                              f,
                              recentCredits: clientCredits,
                              tone
                            });
                          setSendMessagePayload({
                            mode: 'debt_reminder',
                            title: client.totalDebt > 0 ? `Debt Reminder • ${client.name}` : `Message ${client.name}`,
                            subtitle: client.totalDebt > 0 ? `OUTSTANDING BALANCE: ${f(client.totalDebt)}` : 'NO OUTSTANDING DEBT',
                            recipientName: client.name,
                            initialPhone: client.phone,
                            message: buildForTone('friendly'),
                            onChangeTone: buildForTone
                          });
                        }}
                        className={cn(
                          "flex-1 min-w-[160px] py-3 px-4 rounded-xl text-[10px] font-bold rowina-mono tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer",
                          client.totalDebt > 0
                            ? "bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-500/20"
                            : "bg-zinc-800 hover:bg-emerald-500/20 hover:text-emerald-500 text-zinc-300"
                        )}
                      >
                        <MessageSquare size={14} /> {client.totalDebt > 0 ? 'WHATSAPP / SMS REMINDER' : 'MESSAGE CLIENT'}
                      </button>
                      <button 
                        onClick={() => requireAuth(() => {
                          setEditingClient(client);
                          setClientForm({ name: client.name, phone: client.phone, totalDebt: client.totalDebt });
                          setIsClientModalOpen(true);
                        })}
                        className="w-12 bg-zinc-800 hover:bg-rowina-blue/20 hover:text-rowina-blue text-zinc-500 rounded-xl flex items-center justify-center transition-all"
                        title="Edit Client"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => requireAuth(() => handleDeleteClient(client.id))}
                        className="w-12 bg-zinc-800 hover:bg-rose-500/20 hover:text-rose-500 text-zinc-500 rounded-xl flex items-center justify-center transition-all"
                        title="Delete Client"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                      <div className="pt-4 border-t border-zinc-800/50">
                        <p className="rowina-mono text-[8px] text-zinc-600 uppercase mb-3 tracking-widest">Client Ledger (Recent)</p>
                        <div className="space-y-2">
                          {clientTransactions
                            .filter(t => t.clientId === client.id)
                            .sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime())
                            .slice(0, 3)
                            .map(t => (
                            <div key={t.id} className="flex justify-between items-center text-[10px] rowina-mono">
                              <div className="flex items-center gap-2">
                                <span className={cn(
                                  "w-1 h-1 rounded-full",
                                  t.type === 'CREDIT' ? "bg-rose-500" : "bg-emerald-500"
                                )} />
                                <span className="text-zinc-500">{format(parseISO(t.date), 'MMM dd')}</span>
                                <span className="text-zinc-300 truncate max-w-[120px]">
                                  {t.description} {t.quantity && t.quantity > 1 ? `(x${t.quantity})` : ''}
                                </span>
                              </div>
                              <span className={t.type === 'CREDIT' ? "text-rose-500" : "text-emerald-500"}>
                                {t.type === 'CREDIT' ? '+' : '-'}{f(t.amount)}
                              </span>
                            </div>
                          ))}
                        {clientTransactions.filter(t => t.clientId === client.id).length === 0 && (
                          <p className="text-[9px] rowina-mono text-zinc-700 italic">No ledger activity recorded</p>
                        )}
                      </div>
                    </div>
                  </div>
                  );
                })}
            </div>
          </motion.div>
        )}
        {activeTab === 'reports' && (
          <motion.div
            key="reports"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold rowina-title">Intelligence Reports</h2>
              <button 
                onClick={() => {
                  if ((userProfile?.plan || 'Free') === 'Basic') {
                    setGlobalError("BASIC PLAN LIMIT: PDF Export is a PRO feature. Upgrade to unlock intelligence reports.");
                    return;
                  }
                  requireAuth(exportToPDF);
                }}
                className={cn(
                  "flex items-center gap-2 px-6 py-3 rounded-full font-bold rowina-mono text-[10px] tracking-widest transition-all",
                  (userProfile?.plan || 'Free') === 'Basic' 
                    ? "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700" 
                    : "bg-rowina-blue text-black hover:scale-105 shadow-lg shadow-rowina-blue/20"
                )}
              >
                <Download size={16} /> EXPORT PDF
              </button>
            </div>

            <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl space-y-4">
              <label className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest">Select Report Date</label>
              <input 
                type="date" 
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none rowina-mono"
              />
            </div>

            {(() => {
              const reportDateKey = normalizeDateKey(reportDate) || format(new Date(), 'yyyy-MM-dd');
              const daySales = sales.filter(s => normalizeDateKey(s.date) === reportDateKey);
              const dayExpenses = expenses.filter(e => normalizeDateKey(e.date) === reportDateKey);
              const dayRestocks = restocks.filter(r => normalizeDateKey(r.date) === reportDateKey);
              
              const revenue = round(daySales.reduce((acc, s) => acc + (s.quantity * s.sellingPrice - s.discount), 0));
              const totalExpenses = round(dayExpenses.reduce((acc, e) => acc + e.amount, 0));
              const restockCost = round(dayRestocks.reduce((acc, r) => acc + (r.quantity * r.unitCost), 0));
              
              const cogs = round(daySales.reduce((acc, sale) => {
                const buyingPrice = sale.buyingPrice ?? products.find(p => p.id === sale.productId)?.buyingPrice ?? 0;
                return acc + (sale.quantity * buyingPrice);
              }, 0));
              
              const netProfit = round(revenue - totalExpenses - cogs);

              return (
                <div className="space-y-8">
                  {/* Global Neural Sync Header */}
                  <div className="bg-rowina-gray border border-zinc-800 p-6 rounded-[32px] flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center transition-all",
                        userProfile?.externalNotificationsEnabled ? "bg-rowina-blue/20 text-rowina-blue shadow-[0_0_15px_rgba(37,99,235,0.2)]" : "bg-zinc-800 text-zinc-600"
                      )}>
                        {userProfile?.externalNotificationsEnabled ? <Bell size={24} /> : <BellOff size={24} />}
                      </div>
                      <div>
                        <h3 className="text-white font-bold text-sm tracking-tight">EXTERNAL SIGNALS</h3>
                        <p className="text-zinc-500 text-[10px] rowina-mono uppercase tracking-widest leading-none mt-1">Push notifications outside the terminal</p>
                      </div>
                    </div>
                    <button 
                      onClick={async () => {
                        if (!userProfile) return;
                        const next = !userProfile.externalNotificationsEnabled;
                        try {
                          if (user?.uid && userProfile.id !== 'guest') {
                            await updateDoc(doc(db, 'users', userProfile.id), { externalNotificationsEnabled: next });
                          }
                          setUserProfile({ ...userProfile, externalNotificationsEnabled: next });
                        } catch (err) {
                          handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.id}`);
                        }
                      }}
                      className={cn(
                        "flex items-center gap-2 px-6 py-3 rounded-full font-bold rowina-mono text-[10px] tracking-widest transition-all",
                        userProfile?.externalNotificationsEnabled ? "bg-rowina-blue text-black shadow-lg shadow-rowina-blue/20" : "bg-zinc-800 text-zinc-400"
                      )}
                    >
                      {userProfile?.externalNotificationsEnabled ? "SYNC ACTIVE" : "SYNC OFFLINE"}
                      <div className={cn(
                        "w-2 h-2 rounded-full",
                        userProfile?.externalNotificationsEnabled ? "bg-black animate-pulse" : "bg-zinc-600"
                      )} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-rowina-gray p-5 sm:p-6 rounded-[32px] border border-zinc-800 relative min-h-[110px] min-w-0 overflow-hidden flex flex-col justify-between">
                      <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest truncate">Daily Revenue</p>
                      <div className="mt-2 min-w-0 w-full">
                        <AdaptiveFigure text={f(revenue)} variant="report" className="font-bold tracking-tight text-white" />
                      </div>
                    </div>
                    {userRole === 'executive' && (
                      <div className="bg-rowina-gray p-5 sm:p-6 rounded-[32px] border border-zinc-800 relative min-h-[110px] min-w-0 overflow-hidden flex flex-col justify-between">
                        <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest truncate">Daily Profit</p>
                        <div className="mt-2 min-w-0 w-full">
                          <AdaptiveFigure
                            text={f(netProfit)}
                            variant="report"
                            className={cn("font-bold tracking-tight", netProfit >= 0 ? "text-emerald-500" : "text-rose-500")}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {userRole === 'executive' && (
                    <ProfitMarginHeatmap
                      products={products}
                      sales={sales}
                      reportDate={reportDate}
                      f={f}
                      onSelectProduct={(productId) => {
                        setSelectedProductId(productId);
                        setActiveTab('store');
                      }}
                    />
                  )}

                  <div className="space-y-4">
                    <h3 className="rowina-mono text-[10px] font-bold text-zinc-500 tracking-widest uppercase">Sales Log ({daySales.length})</h3>
                    {daySales.length > 0 ? (
                      <div className="space-y-2">
                        {daySales.map(s => {
                          const product = products.find(p => p.id === s.productId);
                          return (
                            <div key={s.id} className="bg-rowina-gray/50 border border-zinc-800/50 p-4 rounded-2xl flex justify-between items-center">
                              <div>
                                <p className="text-sm font-bold text-white">{product?.name || 'Unknown'}</p>
                                <p className="rowina-mono text-[9px] text-zinc-500">QTY: {s.quantity} • {s.paymentMethod}</p>
                              </div>
                              <p className="text-sm font-bold text-rowina-blue">{f(s.quantity * s.sellingPrice - s.discount)}</p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-center py-8 text-[10px] rowina-mono text-zinc-700 italic border border-dashed border-zinc-800 rounded-3xl">NO SALES RECORDED FOR THIS DATE</p>
                    )}
                  </div>

                  <div className="space-y-4">
                    <h3 className="rowina-mono text-[10px] font-bold text-zinc-500 tracking-widest uppercase">Expense Log ({dayExpenses.length})</h3>
                    {dayExpenses.length > 0 ? (
                      <div className="space-y-2">
                        {dayExpenses.map(e => (
                          <div key={e.id} className="bg-rowina-gray/50 border border-zinc-800/50 p-4 rounded-2xl flex justify-between items-center">
                            <div>
                              <p className="text-sm font-bold text-white">{e.description}</p>
                              <p className="rowina-mono text-[9px] text-zinc-500">{e.category}</p>
                            </div>
                            <p className="text-sm font-bold text-rose-500">{f(e.amount)}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-center py-8 text-[10px] rowina-mono text-zinc-700 italic border border-dashed border-zinc-800 rounded-3xl">NO EXPENSES RECORDED FOR THIS DATE</p>
                    )}
                  </div>
                </div>
              );
            })()}
          </motion.div>
        )}
        {activeTab === 'alerts' && userRole === 'executive' && (
          <motion.div
            key="alerts"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="flex justify-between items-center bg-rowina-gray p-6 rounded-[32px] border border-zinc-800">
               <div>
                <h2 className="text-2xl font-bold rowina-title leading-tight">Surveillance Center</h2>
                <div className="flex items-center gap-2 mt-1">
                  <div className={cn("w-1.5 h-1.5 rounded-full", userProfile?.notificationsEnabled !== false ? "bg-emerald-500 animate-pulse" : "bg-rose-500")} />
                  <p className="rowina-mono text-[8px] text-zinc-500 uppercase tracking-[0.2em]">
                    System {userProfile?.notificationsEnabled !== false ? 'Live' : 'Paused'}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-end gap-1.5 mr-2">
                   <p className="rowina-mono text-[8px] text-zinc-600 uppercase tracking-widest font-bold">Alert Feed</p>
                   <button 
                    onClick={async () => {
                      if (!userProfile) return;
                      const next = userProfile.notificationsEnabled === false;
                      try {
                        if (user?.uid && userProfile.id !== 'guest') {
                          await updateDoc(doc(db, 'users', userProfile.id), { notificationsEnabled: next });
                        }
                        setUserProfile({ ...userProfile, notificationsEnabled: next });
                      } catch (err) {
                        handleFirestoreError(err, OperationType.UPDATE, 'users');
                      }
                    }}
                    className={cn(
                      "w-12 h-6 rounded-full relative transition-all duration-500",
                      userProfile?.notificationsEnabled !== false ? "bg-emerald-500/20 text-emerald-500" : "bg-zinc-800 text-zinc-600"
                    )}
                  >
                    <div className={cn(
                      "absolute top-1 w-4 h-4 rounded-full transition-all duration-300",
                      userProfile?.notificationsEnabled !== false ? "right-1 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "left-1 bg-zinc-600"
                    )} />
                  </button>
                </div>

                <div className="h-10 w-[1px] bg-zinc-800 mx-1" />

                <button 
                  onClick={() => setIsAlertModalOpen(true)}
                  className="w-12 h-12 rounded-2xl rowina-pill-active flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-xl"
                >
                  <Plus size={24} />
                </button>
              </div>
            </div>

            {/* AI Strategic Insights */}
            <div className="bg-gradient-to-br from-rowina-blue/20 to-transparent border border-rowina-blue/30 rounded-[32px] p-8 space-y-6 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
                <Sparkles size={120} />
              </div>
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-rowina-blue text-black rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(37,99,235,0.4)]">
                    <Sparkles size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white tracking-tight uppercase">AI Strategic Command</h3>
                    <p className="rowina-mono text-[10px] text-rowina-blue uppercase tracking-widest font-bold">Neural Inventory Logistics</p>
                  </div>
                </div>
                <button 
                  onClick={generateAiStockInsights}
                  disabled={isGeneratingAi}
                  className={cn(
                    "flex items-center gap-2 px-6 py-3 rounded-full font-bold rowina-mono text-[10px] tracking-widest transition-all",
                    isGeneratingAi ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "bg-rowina-blue text-black hover:scale-105 active:scale-95 shadow-lg shadow-rowina-blue/20"
                  )}
                >
                  {isGeneratingAi ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                  INITIALIZE SCAN
                </button>
              </div>

              <div className="space-y-4 relative z-10">
                {aiInsights.length === 0 ? (
                  <div className="bg-black/40 border border-zinc-800/50 rounded-2xl p-8 text-center border-dashed">
                    <p className="rowina-mono text-[10px] text-zinc-500">SYSTEM IDLE. NO STRATEGIC DATA BROADCASTS DETECTED. SCAN INVENTORY TO ACTIVATE NEURAL LINK.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {aiInsights.map((insight) => (
                      <motion.div 
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        key={insight.id} 
                        className="bg-black/40 border border-zinc-800/30 rounded-2xl p-6 relative overflow-hidden backdrop-blur-sm"
                      >
                        <div className="absolute top-0 left-0 w-1.5 h-full bg-rowina-blue" />
                        <div className="flex items-start gap-4">
                          <div className="mt-1 text-rowina-blue p-2 bg-rowina-blue/5 rounded-lg text-emerald-400">
                            <Sparkles size={14} />
                          </div>
                          <div className="space-y-2 flex-1">
                            <p className="text-sm text-zinc-200 leading-relaxed font-medium italic">"{insight.text}"</p>
                            <div className="flex items-center justify-between">
                              <p className="rowina-mono text-[8px] text-zinc-600 uppercase font-bold tracking-tighter">Strategic Intelligence • Sector-7 Inventory</p>
                              <p className="rowina-mono text-[8px] text-zinc-600 uppercase font-bold">{format(parseISO(insight.timestamp), 'HH:mm • MMM dd')}</p>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Triggered Alerts Section */}
            {triggeredAlerts.length > 0 && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="rowina-mono text-[10px] font-bold text-rowina-blue tracking-widest">ACTIVE INCIDENTS</h3>
                  <div className="flex gap-4">
                    <button 
                      onClick={handleMarkAllAlertsRead}
                      className="text-[8px] rowina-mono text-zinc-500 hover:text-white transition-colors"
                    >
                      MARK ALL AS READ
                    </button>
                    <button 
                      onClick={handleClearAllAlerts}
                      className="text-[8px] rowina-mono text-rose-500 hover:text-rose-400 transition-colors"
                    >
                      CLEAR ALL
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  {triggeredAlerts.slice(0, 5).map((alert) => (
                    <div 
                      key={alert.id} 
                      className={cn(
                        "p-4 rounded-2xl border flex gap-4 items-start transition-all",
                        alert.isRead ? "bg-rowina-gray/30 border-zinc-800/50 opacity-60" : "bg-rose-500/10 border-rose-500/30"
                      )}
                    >
                      <div className={cn("p-2 rounded-lg mt-1", alert.isRead ? "bg-zinc-800 text-zinc-500" : "bg-rose-500 text-white")}>
                        <AlertTriangle size={14} />
                      </div>
                      <div className="flex-1">
                        <p className={cn("text-xs font-bold", alert.isRead ? "text-zinc-400" : "text-white")}>{alert.message}</p>
                        <p className="rowina-mono text-[8px] text-zinc-600 mt-1">{format(parseISO(alert.timestamp), 'HH:mm:ss • MMM dd')}</p>
                      </div>
                      {!alert.isRead && (
                        <button 
                          onClick={async () => {
                            try {
                              await commitOfflineFirst({
                                label: 'Mark alert read',
                                ops: [{ op: 'update', collection: 'triggeredAlerts', id: alert.id, data: { isRead: true } }],
                                commitPromise: () => updateDoc(doc(db, 'triggeredAlerts', alert.id), { isRead: true }),
                                onImmediateLocalUpdate: () => {
                                  setTriggeredAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, isRead: true } : a));
                                }
                              });
                            } catch (err) {
                              handleFirestoreError(err, OperationType.UPDATE, 'triggeredAlerts');
                            }
                          }}
                          className="text-zinc-500 hover:text-white"
                        >
                          <CheckCircle size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Alert Rules Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="rowina-mono text-[10px] font-bold text-zinc-500 tracking-widest">WATCHLIST RULES</h3>
                <div className="relative w-48">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" size={12} />
                  <input 
                    type="text" 
                    placeholder="FILTER RULES..." 
                    value={alertsSearch}
                    onChange={e => setAlertsSearch(e.target.value)}
                    className="w-full bg-rowina-gray border border-zinc-800 rounded-xl pl-8 pr-3 py-2 text-[10px] rowina-mono focus:border-rowina-blue outline-none transition-all"
                  />
                </div>
              </div>
              {alerts.filter(a => a.name.toLowerCase().includes(alertsSearch.toLowerCase())).length === 0 ? (
                <EmptyState
                  icon={Shield}
                  title={alertsSearch ? "No Matching Rules" : "No Surveillance Rules"}
                  description={alertsSearch ? "Try checking for spelling or adjusting your filter" : "Add custom surveillance and automated stock monitoring alert rules."}
                  actionLabel="INITIALIZE RULE"
                  onAction={() => setIsAlertModalOpen(true)}
                />
              ) : (
                <div className="space-y-3">
                  {alerts
                    .filter(a => a.name.toLowerCase().includes(alertsSearch.toLowerCase()))
                    .map((rule) => (
                      <div key={rule.id} className="bg-rowina-gray border border-zinc-800 p-5 rounded-3xl flex justify-between items-center">
                      <div className="flex items-center gap-4">
                        <div className={cn("p-3 rounded-xl", rule.isActive ? "bg-rowina-blue/10 text-rowina-blue" : "bg-zinc-800 text-zinc-600")}>
                          <Shield size={18} />
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-sm">{rule.name}</h4>
                          <p className="rowina-mono text-[9px] text-zinc-500">
                            {rule.type.replace('_', ' ')} • THRESHOLD: {rule.type === 'SALES_TARGET' ? f(rule.threshold) : rule.threshold}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <button 
                          onClick={() => handleToggleAlert(rule)}
                          className={cn(
                            "w-10 h-5 rounded-full relative transition-all",
                            rule.isActive ? "bg-rowina-blue" : "bg-zinc-800"
                          )}
                        >
                          <div className={cn(
                            "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                            rule.isActive ? "right-1" : "left-1"
                          )} />
                        </button>
                        <button onClick={() => handleDeleteAlert(rule.id)} className="text-zinc-700 hover:text-rose-500 transition-colors">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
        {activeTab === 'security' && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            <div className="space-y-2">
              <h2 className="text-2xl font-bold rowina-title">Security &amp; Backup</h2>
              <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-1">Configure App Lock, Business Logo, Offline Sync &amp; Data Backup</p>
            </div>

            <div className="bg-rowina-gray border border-zinc-800 p-8 rounded-[40px] space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-rowina-blue">
                  <div className="w-16 h-16 rounded-2xl border border-zinc-700/70 bg-rowina-black flex items-center justify-center overflow-hidden shrink-0">
                    {businessLogo ? (
                      <img
                        src={businessLogo}
                        alt="Business Logo Preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain p-1.5"
                      />
                    ) : (
                      <img
                        src="/pwa-192x192.png"
                        alt="Default Web App Logo"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div>
                    <h3 className="text-white font-bold">Business Logo &amp; Offline App</h3>
                    <p className="text-zinc-500 text-xs">
                      {canManageBusinessLogo
                        ? 'Upload a PNG, JPG, SVG, or WebP logo to brand your dashboard header, printed receipts, and PDF downloads.'
                        : 'Business logo uploads are restricted to executives.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {canManageBusinessLogo && (
                  <button
                    type="button"
                    onClick={() => requireAuth(() => logoFileInputRef.current?.click())}
                    className="py-4 px-5 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest uppercase rowina-pill-active flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload size={15} /> {businessLogo ? 'CHANGE BUSINESS LOGO' : 'UPLOAD BUSINESS LOGO'}
                  </button>
                )}
                {canManageBusinessLogo && businessLogo ? (
                  <button
                    type="button"
                    onClick={() => requireAuth(handleRemoveBusinessLogo)}
                    className="py-4 px-5 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest uppercase border border-rose-500/30 bg-rowina-black text-rose-500 hover:bg-rose-500/10 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trash2 size={15} /> REMOVE LOGO
                  </button>
                ) : (showInstallButton || (isIOS && !isStandalone)) ? (
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="py-4 px-5 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest uppercase border border-zinc-700 bg-rowina-black text-white hover:border-rowina-blue hover:text-rowina-blue transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download size={15} /> INSTALL OFFLINE APP
                  </button>
                ) : (
                  <div className="py-4 px-5 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest uppercase border border-zinc-800 bg-rowina-black text-zinc-400 flex items-center justify-center gap-2">
                    {isOnline ? <Wifi size={15} className="text-emerald-500" /> : <WifiOff size={15} className="text-amber-400" />}
                    {isOnline
                      ? (offlineSyncQueue.length > 0 ? `AUTO-SYNCING (${offlineSyncQueue.length})...` : 'AUTO-SYNC & OFFLINE READY')
                      : `OFFLINE (${offlineSyncQueue.length} SAVED)`}
                  </div>
                )}
              </div>

              {offlineSyncQueue.length > 0 && (
                <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/80">
                  <RefreshCw size={12} className={cn("text-rowina-blue shrink-0", isOnline && "animate-spin")} />
                  <p className="rowina-mono text-[10px] text-zinc-400 uppercase">
                    {isOnline
                      ? `Automatically syncing ${offlineSyncQueue.length} saved offline ${offlineSyncQueue.length === 1 ? 'entry' : 'entries'}...`
                      : `${offlineSyncQueue.length} offline ${offlineSyncQueue.length === 1 ? 'change' : 'changes'} saved locally — will sync automatically when connected`}
                  </p>
                </div>
              )}
            </div>

            {(userRole === 'executive' || isGuestMode) && (
            <div className="bg-rowina-gray border border-zinc-800 p-8 rounded-[40px] space-y-6">
              <div className="flex items-center gap-4 text-rowina-blue">
                <Save size={28} />
                <div>
                  <h3 className="text-white font-bold">Auto-Save &amp; Full Backup</h3>
                  <p className="text-zinc-500 text-xs">
                    All entries, drafts, and preferences auto-save continuously. Export or restore a backup anytime.
                  </p>
                </div>
              </div>

              <input
                ref={backupFileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    handleRestoreBackupFile(file);
                  }
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleExportFullBackup}
                  className="py-4 px-5 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest uppercase rowina-pill-active flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download size={15} /> SAVE &amp; EXPORT FULL BACKUP (.JSON)
                </button>
                <button
                  type="button"
                  disabled={isRestoringBackup}
                  onClick={() => backupFileInputRef.current?.click()}
                  className="py-4 px-5 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest uppercase border border-zinc-700 bg-rowina-black text-white hover:border-rowina-blue hover:text-rowina-blue transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Upload size={15} /> {isRestoringBackup ? 'RESTORING...' : 'RESTORE FROM BACKUP (.JSON)'}
                </button>
              </div>
            </div>
            )}

            {user ? (
            <div className="bg-rowina-gray border border-zinc-800 p-8 rounded-[40px] space-y-8">
              <div className="flex items-center gap-4 text-rowina-blue">
                <Fingerprint size={32} />
                <div>
                  <h3 className="text-white font-bold">App Lock System</h3>
                  <p className="text-zinc-500 text-xs">Secure your dashboard with a local PIN or password.</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    type="button"
                    onClick={() => {
                      setAppLockDraftType('pin');
                      setAppLockDraftValue('');
                    }}
                    className={cn(
                      "py-4 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest transition-all border cursor-pointer",
                      appLockDraftType === 'pin' ? "bg-rowina-blue text-black border-rowina-blue" : "bg-zinc-900 text-zinc-500 border-zinc-800 hover:border-zinc-600"
                    )}
                  >
                    PIN LOCK
                  </button>
                  <button 
                    type="button"
                    onClick={() => {
                      setAppLockDraftType('password');
                      setAppLockDraftValue('');
                    }}
                    className={cn(
                      "py-4 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest transition-all border cursor-pointer",
                      appLockDraftType === 'password' ? "bg-rowina-blue text-black border-rowina-blue" : "bg-zinc-900 text-zinc-500 border-zinc-800 hover:border-zinc-600"
                    )}
                  >
                    PASSWORD LOCK
                  </button>
                </div>

                {appLockDraftType && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-top-4">
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2 uppercase">
                        SET NEW {appLockDraftType === 'pin' ? '4-DIGIT PIN' : 'PASSWORD'}
                      </label>
                      <input 
                        type="password"
                        inputMode={appLockDraftType === 'pin' ? 'numeric' : 'text'}
                        placeholder={appLockConfig.configured ? 'ENTER NEW PASSCODE TO UPDATE' : (appLockDraftType === 'pin' ? '0000' : '••••••••')}
                        value={appLockDraftValue}
                        onChange={e => setAppLockDraftValue(e.target.value)}
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none transition-all"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isSavingAppLock || !appLockDraftValue.trim()}
                      onClick={handleSaveAppLock}
                      className="w-full py-4 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest uppercase rowina-pill-active transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {isSavingAppLock ? 'SAVING LOCK...' : 'SAVE APP LOCK'}
                    </button>
                    <p className="text-[10px] text-zinc-500 italic px-2">
                      * Your passcode is hashed and verified securely on the backend server.
                    </p>
                  </div>
                )}

                <button 
                  type="button"
                  onClick={handleDisableAppLock}
                  className="w-full py-4 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest text-rose-500 border border-rose-500/20 hover:bg-rose-500/10 transition-all cursor-pointer"
                >
                  DISABLE APP LOCK
                </button>
              </div>
            </div>
            ) : (
            <div className="bg-rowina-gray border border-zinc-800 p-8 rounded-[40px] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Fingerprint size={28} className="text-rowina-blue shrink-0" />
                <div>
                  <h3 className="text-white font-bold">Cloud Sync &amp; App Lock</h3>
                  <p className="text-zinc-500 text-xs">Sign in to enable multi-device cloud sync, staff permissions, and server-backed App Lock.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthScreen(true)}
                className="px-5 py-3 rounded-2xl rowina-pill-active rowina-mono text-[10px] font-bold uppercase tracking-widest shrink-0 cursor-pointer"
              >
                SIGN IN
              </button>
            </div>
            )}

            {user?.email && !user.providerData?.some(p => p.providerId === 'password') && (
              <div className="bg-rowina-gray border border-zinc-800 p-8 rounded-[40px] space-y-6">
                <div className="flex items-center gap-4 text-rowina-blue">
                  <Key size={30} />
                  <div>
                    <h3 className="text-white font-bold">Enable Email &amp; Password Login</h3>
                    <p className="text-zinc-500 text-xs">
                      Your account ({user.email}) currently uses Google Sign-In only. Link a password so you can also sign in directly with email and password.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleLinkEmailPassword} className="space-y-4">
                  <input
                    type="password"
                    minLength={6}
                    placeholder="CREATE PASSWORD (MIN 6 CHARS)"
                    value={linkPasswordValue}
                    onChange={(e) => setLinkPasswordValue(e.target.value)}
                    className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none transition-all"
                    required
                  />
                  {linkPasswordStatus && (
                    <div className={cn(
                      "p-4 rounded-xl text-[10px] rowina-mono font-bold uppercase tracking-wider",
                      linkPasswordStatus.type === 'success'
                        ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-500"
                        : "bg-rose-500/10 border border-rose-500/20 text-rose-500"
                    )}>
                      {linkPasswordStatus.text}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isLinkingPassword}
                    className="w-full py-4 rounded-2xl font-bold rowina-mono text-xs tracking-widest uppercase rowina-pill-active transition-all disabled:opacity-50"
                  >
                    {isLinkingPassword ? 'Linking Password...' : 'Link Password to Account'}
                  </button>
                </form>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'staff' && userRole === 'executive' && (
          <motion.div
            key="staff"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold rowina-title">Staff Command</h2>
              <button 
                type="button"
                onClick={() => {
                  closeAllModals();
                  setEditingStaff(null);
                  const draft = safeStorage.getJSON<Partial<typeof staffForm>>('rowina_draft_staff', {});
                  const defaultStores =
                    Array.isArray(draft.assignedStoreIds) && draft.assignedStoreIds.length > 0
                      ? draft.assignedStoreIds
                      : selectedStoreId !== 'ALL' && stores.some(s => s.id === selectedStoreId)
                        ? [selectedStoreId]
                        : stores.length === 1
                          ? [stores[0].id]
                          : [];
                  setStaffForm({
                    email: draft.email || '',
                    displayName: draft.displayName || '',
                    role: draft.role === 'executive' ? 'executive' : 'employee',
                    assignedStoreIds: defaultStores,
                    canViewFinancialBreakdown: draft.canViewFinancialBreakdown !== false,
                    canUploadLogo: false,
                    tempPassword: ''
                  });
                  setIsStaffModalOpen(true);
                }}
                className="w-10 h-10 rounded-full rowina-pill-active flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
              <input 
                type="text" 
                placeholder="SEARCH STAFF..." 
                value={staffSearch}
                onChange={e => setStaffSearch(e.target.value)}
                className="w-full bg-rowina-gray border border-zinc-800 rounded-3xl pl-12 pr-6 py-4 text-sm focus:border-rowina-blue outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(() => {
                const filteredStaff = staff.filter(s =>
                  (s.email || '').toLowerCase().includes(staffSearch.toLowerCase()) ||
                  (s.displayName || '').toLowerCase().includes(staffSearch.toLowerCase())
                );
                if (filteredStaff.length === 0) {
                  return (
                    <div className="col-span-full bg-rowina-gray border border-zinc-800 p-12 rounded-[40px] text-center space-y-4">
                      <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500 mx-auto">
                        <Users size={32} />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-white">
                          {staffSearch ? 'No Matching Staff' : 'No Staff Authorized'}
                        </h3>
                        <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
                          {staffSearch ? 'Try adjusting your search query' : 'Authorize your first team member to assign stores & access'}
                        </p>
                      </div>
                      {!staffSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            closeAllModals();
                            setEditingStaff(null);
                            const draft = safeStorage.getJSON<Partial<typeof staffForm>>('rowina_draft_staff', {});
                            const defaultStores =
                              Array.isArray(draft.assignedStoreIds) && draft.assignedStoreIds.length > 0
                                ? draft.assignedStoreIds
                                : selectedStoreId !== 'ALL' && stores.some(s => s.id === selectedStoreId)
                                  ? [selectedStoreId]
                                  : stores.length === 1
                                    ? [stores[0].id]
                                    : [];
                            setStaffForm({
                              email: draft.email || '',
                              displayName: draft.displayName || '',
                              role: draft.role === 'executive' ? 'executive' : 'employee',
                              assignedStoreIds: defaultStores,
                              canViewFinancialBreakdown: draft.canViewFinancialBreakdown !== false,
                              canUploadLogo: false,
                              tempPassword: ''
                            });
                            setIsStaffModalOpen(true);
                          }}
                          className="rowina-pill-active px-6 py-2 rounded-full text-[10px] rowina-mono font-bold cursor-pointer active:scale-95 transition-transform"
                        >
                          AUTHORIZE STAFF
                        </button>
                      )}
                    </div>
                  );
                }

                return filteredStaff.map(member => {
                  const emailKey = (member.email || '').trim().toLowerCase();
                  const assignedPassword = userRole === 'executive' && emailKey ? staffAssignedPasswords[emailKey] || '' : '';
                  const isVisible = revealedStaffPasswordEmails[emailKey] !== false;
                  const isCopied = copiedStaffPasswordEmail === emailKey;

                  return (
                    <div
                      key={member.id}
                      className="bg-rowina-gray border border-zinc-800/90 p-4 sm:p-5 rounded-2xl flex flex-col justify-between gap-3.5 min-w-0 hover:border-zinc-700 transition-colors"
                    >
                      {/* Top Header Row: Identity + Edit/Delete */}
                      <div className="flex items-start justify-between gap-3 min-w-0">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-xl bg-zinc-800/90 border border-zinc-700/50 flex items-center justify-center text-zinc-400 shrink-0">
                            <Users size={18} />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h4 className="font-bold text-white text-xs sm:text-sm truncate">
                                {member.displayName || 'Unnamed Staff'}
                              </h4>
                              <span
                                className={cn(
                                  "px-1.5 py-0.5 rounded-md text-[8px] font-bold rowina-mono uppercase tracking-wider shrink-0",
                                  member.id.includes('@')
                                    ? "bg-amber-500/10 text-amber-400"
                                    : "bg-emerald-500/10 text-emerald-400"
                                )}
                              >
                                {member.id.includes('@') ? 'PENDING' : 'ACTIVE'}
                              </span>
                            </div>
                            <p className="rowina-mono text-[10px] text-zinc-400 truncate">
                              {member.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              closeAllModals();
                              setEditingStaff(member);
                              setStaffForm({
                                email: member.email || '',
                                role: member.role || 'employee',
                                displayName: member.displayName || '',
                                assignedStoreIds: member.assignedStoreIds || [],
                                canViewFinancialBreakdown: true,
                                canUploadLogo: member.role === 'executive',
                                tempPassword: ''
                              });
                              setIsStaffModalOpen(true);
                            }}
                            aria-label="Edit staff member"
                            className="w-8 h-8 rounded-xl bg-rowina-black/60 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-rowina-blue hover:border-rowina-blue/40 transition-all cursor-pointer"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(member.id)}
                            aria-label="Delete staff member"
                            className="w-8 h-8 rounded-xl bg-rowina-black/60 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-rose-500 hover:border-rose-500/40 transition-all cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Assigned Password Row (Executive Only) */}
                      {assignedPassword && (
                        <div className="flex items-center justify-between gap-2 bg-rowina-black/70 border border-zinc-800/90 rounded-xl px-3 py-2 min-w-0">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <Key size={12} className="text-rowina-blue shrink-0" />
                            <span className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-wider shrink-0">PASS</span>
                            <span className="font-mono text-[11px] font-bold text-white truncate select-all">
                              {isVisible ? assignedPassword : '••••••••'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedStaffPasswordEmails(prev => ({
                                  ...prev,
                                  [emailKey]: !(prev[emailKey] !== false)
                                }))
                              }
                              aria-label={isVisible ? 'Hide assigned password' : 'Show assigned password'}
                              className="p-1 text-zinc-500 hover:text-white transition-colors cursor-pointer"
                            >
                              {isVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(assignedPassword);
                                  setCopiedStaffPasswordEmail(emailKey);
                                  setTimeout(() => setCopiedStaffPasswordEmail(''), 1800);
                                } catch {
                                  // ignore clipboard error
                                }
                              }}
                              aria-label="Copy assigned password"
                              className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-rowina-blue/40 text-zinc-400 hover:text-rowina-blue transition-colors cursor-pointer flex items-center gap-1 rowina-mono text-[8px] font-bold uppercase"
                            >
                              <Copy size={11} />
                              {isCopied ? 'COPIED' : 'COPY'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Footer Metadata Row: Role & Stores */}
                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-zinc-800/70 flex-wrap">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const newRole: UserRole = member.role === 'executive' ? 'employee' : 'executive';
                              const ownerUid = member.ownerId || accountOwnerId || user?.uid || '';
                              const result = await commitOfflineFirst({
                                label: `Role change: ${member.displayName || member.email}`,
                                ops: [{ op: 'update', collection: 'users', id: member.id, data: { role: newRole, ownerId: ownerUid } }],
                                commitPromise: () => updateDoc(doc(db, 'users', member.id), { role: newRole, tempPassword: deleteField() }),
                                onImmediateLocalUpdate: () => {
                                  setStaff(prev => prev.map(s => s.id === member.id ? { ...s, role: newRole } : s));
                                }
                              });
                              setGlobalSuccess(
                                result.queuedOffline
                                  ? `${member.displayName || member.email} updated offline — auto-syncs when online.`
                                  : `${member.displayName || member.email} updated to ${newRole === 'executive' ? 'Executive' : 'Staff'}.`
                              );
                            } catch (err) {
                              setGlobalError("Failed to update staff role.");
                              handleFirestoreError(err, OperationType.UPDATE, `users/${member.id}`);
                            }
                          }}
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-[9px] font-bold rowina-mono uppercase tracking-wider transition-all hover:opacity-90 cursor-pointer shrink-0",
                            member.role === 'executive' ? "bg-rowina-blue/15 text-rowina-blue border border-rowina-blue/30" : "bg-zinc-800 text-zinc-300 border border-zinc-700/60"
                          )}
                        >
                          {member.role === 'executive' ? 'EXEC' : 'STAFF'}
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {member.assignedStoreIds && member.assignedStoreIds.length > 0 ? (
                            member.assignedStoreIds.map(storeId => {
                              const store = stores.find(s => s.id === storeId);
                              return store ? (
                                <span
                                  key={storeId}
                                  className="px-2 py-1 rounded-lg bg-rowina-black/70 border border-zinc-800/80 text-zinc-300 text-[9px] font-bold rowina-mono uppercase max-w-[140px] truncate"
                                >
                                  {store.name}
                                </span>
                              ) : null;
                            })
                          ) : (
                            <span className="px-2 py-1 rounded-lg bg-rowina-black/50 border border-zinc-800/60 text-zinc-500 text-[9px] font-bold rowina-mono uppercase">
                              {member.role === 'executive' ? 'ALL STORES' : 'NO STORES'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </motion.div>
        )}
        {activeTab === 'stores' && userRole === 'executive' && (
          <motion.div
            key="stores"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold rowina-title">Store Command</h2>
              <button 
                type="button"
                onClick={() => {
                  closeAllModals();
                  setEditingStore(null);
                  setStoreForm(safeStorage.getJSON('rowina_draft_store', getDefaultStoreForm()));
                  setIsStoreModalOpen(true);
                }}
                className="w-10 h-10 rounded-full rowina-pill-active flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {stores.length === 0 ? (
                <div className="col-span-full bg-rowina-gray border border-zinc-800 p-12 rounded-[40px] text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500 mx-auto">
                    <Package size={32} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">No Stores Found</h3>
                    <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-1">Initialize your first store to begin</p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setEditingStore(null);
                      setStoreForm(safeStorage.getJSON('rowina_draft_store', getDefaultStoreForm()));
                      setIsStoreModalOpen(true);
                    }}
                    className="rowina-pill-active px-6 py-2 rounded-full text-[10px] rowina-mono font-bold cursor-pointer active:scale-95 transition-transform"
                  >
                    INITIALIZE STORE
                  </button>
                </div>
              ) : (
                stores.map(store => (
                  <div key={store.id} className="bg-rowina-gray border border-zinc-800 p-6 rounded-3xl flex justify-between items-center group hover:border-rowina-blue/50 transition-all">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 group-hover:bg-rowina-blue/10 group-hover:text-rowina-blue transition-all">
                        <Package size={24} />
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-sm">{store.name}</h4>
                        <p className="rowina-mono text-[9px] text-zinc-500 uppercase">{store.location || 'NO LOCATION SET'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        type="button"
                        onClick={() => {
                          if (isSubmitting) return;
                          closeAllModals();
                          setEditingStore(store);
                          setStoreForm({ name: store.name, location: store.location || '' });
                          setIsStoreModalOpen(true);
                        }}
                        disabled={isSubmitting}
                        className={cn(
                          "p-2 transition-colors cursor-pointer",
                          isSubmitting ? "text-zinc-800 cursor-not-allowed" : "text-zinc-500 hover:text-rowina-blue"
                        )}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        type="button"
                        onClick={() => !isSubmitting && handleDeleteStore(store.id)}
                        disabled={isSubmitting}
                        className={cn(
                          "p-2 transition-colors cursor-pointer",
                          isSubmitting ? "text-zinc-800 cursor-not-allowed" : "text-zinc-500 hover:text-rose-500"
                        )}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
        {activeTab === 'help' && (
          <motion.div
            key="help"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <HelpTutorialsHub
              userRole={userRole}
              completedModuleIds={tutorialCompletedIds}
              onStartTourFromModule={(moduleId) => {
                closeAllModals();
                setTutorialModuleId(moduleId);
                setTutorialStepIndex(0);
                setIsTutorialOpen(true);
              }}
              onToggleComplete={(moduleId, complete) => {
                setTutorialCompletedIds((prev) => {
                  const shouldComplete = complete !== undefined ? complete : !prev.includes(moduleId);
                  if (shouldComplete) {
                    return prev.includes(moduleId) ? prev : [...prev, moduleId];
                  }
                  return prev.filter((id) => id !== moduleId);
                });
              }}
              onResetProgress={() => {
                setTutorialCompletedIds([]);
                setTutorialModuleId('portfolio');
                setTutorialStepIndex(0);
              }}
              onJumpToFeature={(tab: TutorialTargetTab) => {
                if (tab === 'portfolio') setIsPortfolioBreakdownOpen(false);
                if (['alerts', 'stores', 'security'].includes(tab)) {
                  requireAuth(() => setActiveTab(tab));
                } else {
                  setActiveTab(tab);
                }
              }}
            />

            <div className="bg-rowina-blue/10 border border-rowina-blue/20 p-8 rounded-[40px] text-center space-y-4">
              <HelpCircle className="mx-auto text-rowina-blue" size={48} />
              <h3 className="text-white font-bold text-lg uppercase tracking-widest">Need Advanced Support?</h3>
              <p className="text-zinc-400 text-sm max-w-xs mx-auto">
                For technical issues or custom feature requests, contact your system administrator.
              </p>
              <div className="pt-4">
                <p className="rowina-mono text-[10px] text-zinc-600 uppercase tracking-[0.2em]">Rowina Audit • Version 1.0.0</p>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'subscription' && (
          <motion.div 
            key="subscription"
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            className="space-y-12 pb-24"
          >
            <div className="text-center space-y-4">
              <h2 className="text-5xl font-black text-white tracking-tight leading-tight">Available plans</h2>
              <p className="text-zinc-500 max-w-xl mx-auto rowina-mono text-[10px] uppercase tracking-[0.2em] font-bold">Scaling Excellence</p>
            </div>

            <div className="flex justify-center gap-2">
              {['1', '3', '6', '12'].map((cycle) => (
                <button
                  key={cycle}
                  onClick={() => setBillingCycle(cycle as any)}
                  className={cn(
                    "px-6 py-2 rounded-full font-bold rowina-mono text-[10px] transition-all",
                    billingCycle === cycle 
                      ? "bg-rowina-blue text-black shadow-lg" 
                      : "bg-zinc-900 text-zinc-500 hover:text-white"
                  )}
                >
                  {cycle === '12' ? '1 YEAR' : cycle + ' MONTH' + (cycle === '1' ? '' : 'S')}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              {/* Basic Tier - Spotify Style */}
              {(() => {
                const monthlyPrice = 16000;
                const prices: Record<string, number> = { '1': 16000, '3': 37500, '6': 75000, '12': 150000 };
                const isEligibleForTrial = !userProfile?.hasSubscribed && (userProfile?.plan || 'Free') === 'Free';
                const isTrial = isEligibleForTrial && billingCycle === '1';
                const price = isTrial ? 0 : prices[billingCycle];

                return (
                  <div className="bg-[#121212] rounded-xl border border-zinc-800 overflow-hidden flex flex-col hover:border-zinc-700 transition-colors relative">
                    {billingCycle === '12' && (
                      <div className="absolute top-4 right-4 bg-emerald-500 text-black px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter shadow-lg z-10">
                        2 Months Free
                      </div>
                    )}
                    {isTrial && (
                      <div className="bg-[#FFD2D7] text-black px-4 py-1.5 inline-block w-fit m-4 rounded-md text-[11px] font-bold">
                        UGX 0 for 1 month
                      </div>
                    )}
                    
                    <div className="p-8 pt-4 space-y-6 flex-1 flex flex-col">
                      <div className="flex items-center gap-2 text-white">
                        <CheckCircle2 size={24} className="text-[#FFD2D7]" />
                        <span className="font-bold text-sm">Individual</span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-4xl font-black text-white">Rowina Basic</h3>
                        <div className="space-y-1">
                          <p className="text-xl font-bold text-white">
                            {isTrial ? "UGX 0 for 1 month" : `UGX ${price.toLocaleString()} for ${billingCycle} months`}
                          </p>
                          <p className="text-zinc-500 text-[13px]">
                            {isTrial ? `UGX ${monthlyPrice.toLocaleString()}/month after` : `Approx UGX ${(price/parseInt(billingCycle)).toLocaleString()}/month`}
                          </p>
                        </div>
                      </div>

                      <div className="h-[1px] bg-zinc-800/50 w-full" />

                      <ul className="space-y-3 flex-1">
                        {billingCycle === '12' && (
                          <li className="flex items-start gap-3 text-sm text-[#FFD2D7] font-bold animate-pulse">
                            <div className="w-1.5 h-1.5 rounded-full bg-[#FFD2D7] mt-2 shrink-0" />
                            Includes 2 months free
                          </li>
                        )}
                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 mt-2 shrink-0" />
                          1 Physical Store Location
                        </li>
                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 mt-2 shrink-0" />
                          Up to 3 Specialized Staff
                        </li>
                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 mt-2 shrink-0" />
                          Core Inventory Management
                        </li>
                      </ul>

                      <button 
                        onClick={() => {
                            setConfirmModal({
                                isOpen: true,
                                title: isTrial ? "TRY 1 MONTH FOR UGX 0" : `ACTIVATE BASIC`,
                                message: isTrial 
                                  ? "Start your 1-month free trial of Rowina Basic? No charges today."
                                  : `Activate Basic infrastructure for UGX ${price.toLocaleString()}?`,
                                onConfirm: () => handleActivateSubscription('Basic')
                            });
                        }}
                        className="w-full bg-[#FFD2D7] text-black py-4 rounded-full font-bold text-sm tracking-tight transition-transform active:scale-95 mt-6"
                      >
                        {isTrial ? "Try 1 month for UGX 0" : "Get Basic"}
                      </button>
                      
                      <p className="text-[10px] text-zinc-500 leading-relaxed mt-4">
                        {isTrial 
                          ? `UGX 0 for 1 month, then UGX ${monthlyPrice.toLocaleString()} per month after. Offer only available if you haven't tried Premium before and you subscribe via Mobile Money or Card. Terms apply.`
                          : `Plan billed every ${billingCycle} months. Cancel anytime to stop future billing.`}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Pro Tier - Spotify Style */}
              {(() => {
                const monthlyPrice = 25000;
                const prices: Record<string, number> = { '1': 25000, '3': 60000, '6': 115000, '12': 230000 };
                const isEligibleForTrial = !userProfile?.hasSubscribed && (userProfile?.plan || 'Free') === 'Free';
                const isTrial = isEligibleForTrial && billingCycle === '1';
                const price = isTrial ? 0 : prices[billingCycle];

                return (
                  <div className="bg-[#121212] rounded-xl border border-zinc-800 overflow-hidden flex flex-col hover:border-zinc-700 transition-colors relative">
                    {billingCycle === '12' && (
                      <div className="absolute top-4 right-4 bg-emerald-500 text-black px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter shadow-lg z-10">
                        2 Months Free
                      </div>
                    )}
                    {isTrial && (
                      <div className="bg-rowina-blue text-black px-4 py-1.5 inline-block w-fit m-4 rounded-md text-[11px] font-bold">
                        UGX 0 for 1 month
                      </div>
                    )}
                    
                    <div className="p-8 pt-4 space-y-6 flex-1 flex flex-col">
                      <div className="flex items-center gap-2 text-white">
                        <CheckCircle2 size={24} className="text-rowina-blue" />
                        <span className="font-bold text-sm">Enterprise</span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-4xl font-black text-white">Rowina Pro</h3>
                        <div className="space-y-1">
                          <p className="text-xl font-bold text-white">
                            {isTrial ? "UGX 0 for 1 month" : `UGX ${price.toLocaleString()} for ${billingCycle} months`}
                          </p>
                          <p className="text-zinc-500 text-[13px]">
                            {isTrial ? `UGX ${monthlyPrice.toLocaleString()}/month after` : `Approx UGX ${(price/parseInt(billingCycle)).toLocaleString()}/month`}
                          </p>
                        </div>
                      </div>

                      <div className="h-[1px] bg-zinc-800/50 w-full" />

                      <ul className="space-y-3 flex-1">
                        {billingCycle === '12' && (
                          <li className="flex items-start gap-3 text-sm text-rowina-blue font-bold animate-pulse">
                            <div className="w-1.5 h-1.5 rounded-full bg-rowina-blue mt-2 shrink-0" />
                            Includes 2 months free
                          </li>
                        )}
                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 mt-2 shrink-0" />
                          Unlimited Store Locations
                        </li>
                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 mt-2 shrink-0" />
                          Unlimited Personnel Access
                        </li>
                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 mt-2 shrink-0" />
                          WhatsApp Invoice Direct
                        </li>
                      </ul>

                      <button 
                        onClick={() => {
                            setConfirmModal({
                                isOpen: true,
                                title: isTrial ? "TRY 1 MONTH FOR UGX 0" : `UPGRADE PRO`,
                                message: isTrial 
                                  ? "Start your 1-month free trial of Rowina Pro? Unlock everything for $0."
                                  : `Unlock the full enterprise suite for UGX ${price.toLocaleString()}?`,
                                onConfirm: () => handleActivateSubscription('Pro')
                            });
                        }}
                        className="w-full bg-rowina-blue text-black py-4 rounded-full font-bold text-sm tracking-tight transition-transform active:scale-95 mt-6 shadow-lg shadow-rowina-blue/10"
                      >
                        {isTrial ? "Try 1 month for UGX 0" : "Get Pro"}
                      </button>
                      
                      <p className="text-[10px] text-zinc-500 leading-relaxed mt-4">
                        {isTrial 
                          ? `UGX 0 for 1 month, then UGX ${monthlyPrice.toLocaleString()} per month after. Unlock enterprise tools immediately. Terms apply.`
                          : `Plan billed every ${billingCycle} months. Full enterprise status guaranteed.`}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FAB */}
      <button 
        onClick={() => setIsSupportModalOpen(true)}
        className="fixed bottom-8 right-8 w-16 h-16 rounded-full rowina-pill-active flex items-center justify-center shadow-2xl z-40 hover:scale-110 transition-transform"
      >
        <MessageCircle size={28} />
      </button>

      {/* Modals (Simplified for token limit, but functional) */}
      <AnimatePresence>
        {(isProductModalOpen || isSaleModalOpen || isExpenseModalOpen || isRestockModalOpen || isAlertModalOpen || isClientModalOpen || isClientTransactionModalOpen || isStaffModalOpen || isStoreModalOpen || isSupportModalOpen || isQuotationModalOpen || isInvoiceModalOpen) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeAllModals} className="absolute inset-0 bg-black/90 backdrop-blur-md" />
            <motion.div 
              initial={{ y: 30, opacity: 0, scale: 0.98 }} 
              animate={{ y: 0, opacity: 1, scale: 1 }} 
              exit={{ y: 30, opacity: 0, scale: 0.98 }} 
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative bg-rowina-gray border border-zinc-800 w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-8 gap-2">
                <h3 className="text-2xl font-bold rowina-title">
                  {isProductModalOpen ? (editingProduct ? 'EDIT STOCK' : 'NEW STOCK') : 
                   isSaleModalOpen ? 'ADD SALE' : 
                   isExpenseModalOpen ? 'ADD EXPENSE' : 
                   isRestockModalOpen ? 'RESTOCK STOCK' : 
                   isAlertModalOpen ? 'NEW ALERT' : 
                   isClientModalOpen ? (editingClient ? 'EDIT CLIENT' : 'NEW CLIENT') : 
                   isStaffModalOpen ? (editingStaff ? 'EDIT STAFF' : 'NEW STAFF') : 
                   isStoreModalOpen ? (editingStore ? 'EDIT STORE' : 'NEW STORE') : 
                   isQuotationModalOpen ? 'NEW QUOTE' :
                   isInvoiceModalOpen ? 'NEW INVOICE' :
                   isSupportModalOpen ? 'SUPPORT' : 'ADJUST DEBT'}
                </h3>
                <div className="flex items-center gap-3">
                  {!editingProduct && !editingClient && !editingStaff && !editingStore && !isSupportModalOpen && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isProductModalOpen) { setProductForm(getDefaultProductForm()); safeStorage.remove('rowina_draft_product'); }
                        if (isSaleModalOpen) { setSaleForm(getDefaultSaleForm()); safeStorage.remove('rowina_draft_sale'); }
                        if (isExpenseModalOpen) { setExpenseForm(getDefaultExpenseForm()); safeStorage.remove('rowina_draft_expense'); }
                        if (isRestockModalOpen) { setRestockForm(getDefaultRestockForm()); safeStorage.remove('rowina_draft_restock'); }
                        if (isAlertModalOpen) { setAlertForm(getDefaultAlertForm()); safeStorage.remove('rowina_draft_alert'); }
                        if (isClientModalOpen) { setClientForm(getDefaultClientForm()); safeStorage.remove('rowina_draft_client'); }
                        if (isClientTransactionModalOpen) { setClientTransactionForm(getDefaultClientTransactionForm()); safeStorage.remove('rowina_draft_client_tx'); }
                        if (isQuotationModalOpen) { setQuotationForm(getDefaultQuotationForm()); safeStorage.remove('rowina_draft_quotation'); }
                        if (isInvoiceModalOpen) { setInvoiceForm(getDefaultInvoiceForm()); safeStorage.remove('rowina_draft_invoice'); }
                        if (isStaffModalOpen) { setStaffForm(getDefaultStaffForm()); safeStorage.remove('rowina_draft_staff'); }
                        if (isStoreModalOpen) { setStoreForm(getDefaultStoreForm()); safeStorage.remove('rowina_draft_store'); }
                      }}
                      className="text-[9px] rowina-mono text-zinc-500 hover:text-rose-400 uppercase cursor-pointer"
                    >
                      CLEAR DRAFT
                    </button>
                  )}
                  <button type="button" onClick={closeAllModals} className="text-zinc-500 hover:text-white"><X size={24} /></button>
                </div>
              </div>
              
              <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                {isInvoiceModalOpen && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">CLIENT</label>
                      <div className="flex gap-2">
                        <select 
                          className="flex-1 bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none"
                          onChange={(e) => {
                            const client = clients.find(c => c.id === e.target.value);
                            if (client) setInvoiceForm({ ...invoiceForm, clientName: client.name, clientId: client.id });
                          }}
                        >
                          <option value="">SELECT EXISTING CLIENT</option>
                          {clients.map(c => (
                            <option key={c.id} value={c.id} selected={invoiceForm.clientId === c.id}>{c.name}</option>
                          ))}
                        </select>
                        <input 
                          type="text" 
                          placeholder="OR TYPE NAME" 
                          value={invoiceForm.clientName} 
                          onChange={e => setInvoiceForm({ ...invoiceForm, clientName: e.target.value, clientId: '' })} 
                          className="flex-1 bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                    </div>
                    <div className="space-y-4">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">ITEMS</label>
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                        {invoiceForm.items?.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center bg-rowina-black p-3 rounded-xl border border-zinc-900">
                             <div>
                               <p className="text-xs font-bold text-white">{item.name}</p>
                               <div className="flex items-center gap-2 mt-1">
                                 <input 
                                   type="number" 
                                   value={item.quantity}
                                   onChange={(e) => {
                                     const items = [...(invoiceForm.items || [])];
                                     items[idx].quantity = Number(e.target.value);
                                     const total = items.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                                     setInvoiceForm({ ...invoiceForm, items, totalAmount: total });
                                   }}
                                   className="w-16 bg-zinc-800 rounded px-2 py-1 text-[10px] rowina-mono"
                                 />
                                 <span className="text-[8px] rowina-mono text-zinc-500 uppercase">@ {f(item.price)}</span>
                               </div>
                             </div>
                             <div className="text-right flex items-center gap-4">
                               <p className="text-[10px] font-bold text-white">{f(item.price * item.quantity)}</p>
                               <button onClick={() => {
                                 const items = [...(invoiceForm.items || [])];
                                 items.splice(idx, 1);
                                 const total = items.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                                 setInvoiceForm({ ...invoiceForm, items, totalAmount: total });
                               }} className="text-zinc-600 hover:text-rose-500 transition-colors"><X size={14} /></button>
                             </div>
                          </div>
                        ))}
                      </div>
                      <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600" size={16} />
                        <input 
                          type="text" 
                          placeholder="SEARCH STORE ITEMS..." 
                          value={modalSearch}
                          onChange={e => setModalSearch(e.target.value)}
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl pl-12 pr-6 py-4 text-sm focus:border-rowina-blue outline-none"
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto space-y-1 pr-2 custom-scrollbar border border-zinc-900 rounded-xl p-2 bg-black/20">
                        {products
                          .filter(p => p.name.toLowerCase().includes(modalSearch.toLowerCase()) || p.category.toLowerCase().includes(modalSearch.toLowerCase()))
                          .map(p => (
                            <button
                              key={p.id}
                              onClick={() => {
                                const exists = invoiceForm.items?.find(i => i.productId === p.id);
                                if (exists) return;
                                const items = [...(invoiceForm.items || []), { productId: p.id, name: p.name, price: p.sellingPrice, quantity: 1 }];
                                const total = items.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                                setInvoiceForm({ ...invoiceForm, items, totalAmount: total });
                                setModalSearch('');
                              }}
                              className="w-full text-left px-4 py-3 text-[10px] rowina-mono group flex justify-between items-center hover:bg-zinc-800/50 rounded-xl transition-all"
                            >
                              <div>
                                <p className="text-zinc-400 group-hover:text-white font-bold">{p.name}</p>
                                <p className="text-[8px] text-zinc-600 uppercase">{p.category}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-rowina-blue">{f(p.sellingPrice)}</p>
                                <p className="text-[10px] text-zinc-500 uppercase">STOCK: {p.stockQuantity}</p>
                              </div>
                            </button>
                          ))
                        }
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="space-y-2">
                         <label className="text-[10px] rowina-mono text-zinc-500 ml-2">PAID AMOUNT</label>
                         <input type="number" value={invoiceForm.paidAmount ?? 0} onChange={e => setInvoiceForm({ ...invoiceForm, paidAmount: Number(e.target.value) })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" />
                       </div>
                       <div className="space-y-2">
                         <label className="text-[10px] rowina-mono text-zinc-500 ml-2">STATUS</label>
                         <select value={invoiceForm.status} onChange={e => setInvoiceForm({ ...invoiceForm, status: e.target.value as any })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none">
                            <option value="Pending">PENDING</option>
                            <option value="Partial">PARTIAL</option>
                            <option value="Paid">PAID</option>
                         </select>
                       </div>
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-zinc-800">
                      <div>
                        <p className="rowina-mono text-[10px] text-zinc-500 uppercase">INVOICE TOTAL</p>
                        <p className="text-[8px] rowina-mono text-zinc-600 uppercase">BALANCE: {f((invoiceForm.totalAmount || 0) - (invoiceForm.paidAmount || 0))}</p>
                      </div>
                      <p className="text-3xl font-bold text-emerald-500">{f(invoiceForm.totalAmount || 0)}</p>
                    </div>
                    <button onClick={handleAddInvoice} disabled={isSubmitting} className="w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest uppercase transition-all rowina-pill-active">
                      {isSubmitting ? 'PROCESSING...' : 'GENERATE INVOICE'}
                    </button>
                  </div>
                )}

                {isQuotationModalOpen && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">CLIENT</label>
                      <div className="flex gap-2">
                        <select 
                          className="flex-1 bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none"
                          onChange={(e) => {
                            const client = clients.find(c => c.id === e.target.value);
                            if (client) setQuotationForm({ ...quotationForm, clientName: client.name, clientId: client.id });
                          }}
                        >
                          <option value="">SELECT EXISTING CLIENT</option>
                          {clients.map(c => (
                            <option key={c.id} value={c.id} selected={quotationForm.clientId === c.id}>{c.name}</option>
                          ))}
                        </select>
                        <input 
                          type="text" 
                          placeholder="OR TYPE NAME" 
                          value={quotationForm.clientName} 
                          onChange={e => setQuotationForm({ ...quotationForm, clientName: e.target.value, clientId: '' })} 
                          className="flex-1 bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                    </div>
                    <div className="space-y-4">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">ITEMS</label>
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                        {quotationForm.items?.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center bg-rowina-black p-3 rounded-xl border border-zinc-900">
                             <div>
                               <p className="text-xs font-bold text-white">{item.name}</p>
                               <div className="flex items-center gap-2 mt-1">
                                 <input 
                                   type="number" 
                                   value={item.quantity}
                                   onChange={(e) => {
                                     const items = [...(quotationForm.items || [])];
                                     items[idx].quantity = Number(e.target.value);
                                     const total = items.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                                     setQuotationForm({ ...quotationForm, items, totalAmount: total });
                                   }}
                                   className="w-16 bg-zinc-800 rounded px-2 py-1 text-[10px] rowina-mono"
                                 />
                                 <span className="text-[8px] rowina-mono text-zinc-500 uppercase ml-2">@ {f(item.price)}</span>
                               </div>
                             </div>
                             <div className="text-right flex items-center gap-4">
                               <p className="text-[10px] font-bold text-white">{f(item.price * item.quantity)}</p>
                               <button onClick={() => {
                                 const items = [...(quotationForm.items || [])];
                                 items.splice(idx, 1);
                                 const total = items.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                                 setQuotationForm({ ...quotationForm, items, totalAmount: total });
                               }} className="text-zinc-600 hover:text-rose-500 transition-colors"><X size={14} /></button>
                             </div>
                          </div>
                        ))}
                      </div>
                      <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600" size={16} />
                        <input 
                          type="text" 
                          placeholder="SEARCH STORE ITEMS..." 
                          value={modalSearch}
                          onChange={e => setModalSearch(e.target.value)}
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl pl-12 pr-6 py-4 text-sm focus:border-rowina-blue outline-none"
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto space-y-1 pr-2 custom-scrollbar border border-zinc-900 rounded-xl p-2 bg-black/20">
                        {products
                          .filter(p => p.name.toLowerCase().includes(modalSearch.toLowerCase()) || p.category.toLowerCase().includes(modalSearch.toLowerCase()))
                          .map(p => (
                            <button
                              key={p.id}
                              onClick={() => {
                                const exists = quotationForm.items?.find(i => i.productId === p.id);
                                if (exists) return;
                                const items = [...(quotationForm.items || []), { productId: p.id, name: p.name, price: p.sellingPrice, quantity: 1 }];
                                const total = items.reduce((acc, i) => acc + (i.price * i.quantity), 0);
                                setQuotationForm({ ...quotationForm, items, totalAmount: total });
                                setModalSearch('');
                              }}
                              className="w-full text-left px-4 py-3 text-[10px] rowina-mono group flex justify-between items-center hover:bg-zinc-800/50 rounded-xl transition-all"
                            >
                              <div>
                                <p className="text-zinc-400 group-hover:text-white font-bold">{p.name}</p>
                                <p className="text-[8px] text-zinc-600 uppercase">{p.category}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-rowina-blue">{f(p.sellingPrice)}</p>
                                <p className="text-[10px] text-zinc-500 uppercase">STOCK: {p.stockQuantity}</p>
                              </div>
                            </button>
                          ))
                        }
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-zinc-800">
                      <p className="rowina-mono text-[10px] text-zinc-500 uppercase">QUOTATION ESTIMATE</p>
                      <p className="text-3xl font-bold text-rowina-blue">{f(quotationForm.totalAmount || 0)}</p>
                    </div>
                    <button onClick={handleAddQuotation} disabled={isSubmitting} className="w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest uppercase transition-all rowina-pill-active">
                      {isSubmitting ? 'PROCESSING...' : 'GENERATE QUOTATION'}
                    </button>
                  </div>
                )}

                {isStoreModalOpen && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">STORE NAME</label>
                      <input type="text" placeholder="NAME" value={storeForm.name} onChange={e => setStoreForm({ ...storeForm, name: e.target.value })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">LOCATION</label>
                      <input type="text" placeholder="LOCATION" value={storeForm.location} onChange={e => setStoreForm({ ...storeForm, location: e.target.value })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" />
                    </div>
                    <button 
                      onClick={handleAddStore} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest uppercase transition-all",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "rowina-pill-active"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : (editingStore ? 'Update Store' : 'Initialize Store')}
                    </button>
                  </>
                )}
                {isStaffModalOpen && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">DISPLAY NAME</label>
                      <input
                        type="text"
                        placeholder="FULL NAME"
                        value={staffForm.displayName}
                        onChange={e => {
                          if (globalError) setGlobalError(null);
                          setStaffForm({ ...staffForm, displayName: e.target.value });
                        }}
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">EMAIL ADDRESS</label>
                      <input
                        type="email"
                        placeholder="STAFF@COMPANY.COM"
                        value={staffForm.email}
                        onChange={e => {
                          if (globalError) setGlobalError(null);
                          setStaffForm({ ...staffForm, email: e.target.value });
                        }}
                        className={cn(
                          "w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none",
                          editingStaff && "opacity-60 cursor-not-allowed"
                        )}
                        disabled={!!editingStaff}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">ASSIGN LOGIN PASSWORD</label>
                      <div className="relative">
                        <input
                          type={showStaffPassword ? "text" : "password"}
                          placeholder="STAFF PASSWORD (MIN 6 CHARS)"
                          value={staffForm.tempPassword || ''}
                          onChange={e => {
                            if (globalError) setGlobalError(null);
                            setStaffForm({ ...staffForm, tempPassword: e.target.value });
                          }}
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 pr-12 text-sm focus:border-rowina-blue outline-none font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowStaffPassword(prev => !prev)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                          aria-label={showStaffPassword ? "Hide password" : "Show password"}
                        >
                          {showStaffPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <p className="text-[8px] text-zinc-500 px-2 uppercase tracking-tight">
                        {editingStaff
                          ? "Enter a new password to update their login, or leave blank to keep the current password."
                          : "Set a 6+ char temporary password for email login (or leave blank if they will use Sign Up / Google)."}
                      </p>
                      {editingStaff && (() => {
                        const existingAssigned = staffAssignedPasswords[(editingStaff.email || '').trim().toLowerCase()] || '';
                        if (!existingAssigned) return null;
                        return (
                          <div className="mx-2 px-3 py-2 rounded-xl bg-rowina-black border border-zinc-800 flex items-center justify-between gap-2">
                            <span className="rowina-mono text-[9px] text-zinc-400 uppercase flex items-center gap-1.5">
                              <Key size={11} className="text-rowina-blue" /> Current Password:
                              <strong className="font-mono text-white text-[11px] normal-case select-all">{existingAssigned}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => setStaffForm(prev => ({ ...prev, tempPassword: existingAssigned }))}
                              className="rowina-mono text-[8px] font-bold text-rowina-blue hover:underline uppercase cursor-pointer shrink-0"
                            >
                              FILL
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">USER ROLE</label>
                      <div className="flex bg-rowina-black p-1 rounded-2xl border border-zinc-800">
                        <button 
                          type="button"
                          onClick={() => setStaffForm({ ...staffForm, role: 'employee' })}
                          className={cn(
                            "flex-1 py-3 rounded-xl text-[10px] font-bold rowina-mono transition-all cursor-pointer",
                            staffForm.role === 'employee' ? "bg-zinc-700 text-white" : "text-zinc-500"
                          )}
                        >
                          STAFF
                        </button>
                        <button 
                          type="button"
                          onClick={() => setStaffForm({ ...staffForm, role: 'executive' })}
                          className={cn(
                            "flex-1 py-3 rounded-xl text-[10px] font-bold rowina-mono transition-all cursor-pointer",
                            staffForm.role === 'executive' ? "bg-rowina-blue text-black" : "text-zinc-500"
                          )}
                        >
                          EXECUTIVE
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-2">
                        <label className="text-[10px] rowina-mono text-zinc-500">ASSIGNED STORES</label>
                        {stores.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const allSelected = (staffForm.assignedStoreIds || []).length === stores.length;
                              setStaffForm({ ...staffForm, assignedStoreIds: allSelected ? [] : stores.map(s => s.id) });
                            }}
                            className="text-[9px] rowina-mono text-rowina-blue hover:underline uppercase cursor-pointer"
                          >
                            {(staffForm.assignedStoreIds || []).length === stores.length ? 'Clear All' : 'Select All'}
                          </button>
                        )}
                      </div>
                      {stores.length === 0 ? (
                        <p className="text-[9px] rowina-mono text-zinc-500 bg-rowina-black border border-zinc-800 rounded-xl px-4 py-3 uppercase">
                          No stores available yet — you can assign stores after creating one in Stores tab.
                        </p>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            {stores.map(store => (
                              <button
                                type="button"
                                key={store.id}
                                onClick={() => {
                                  const current = staffForm.assignedStoreIds || [];
                                  const next = current.includes(store.id) 
                                    ? current.filter(id => id !== store.id)
                                    : [...current, store.id];
                                  setStaffForm({ ...staffForm, assignedStoreIds: next });
                                }}
                                className={cn(
                                  "px-4 py-3 rounded-xl text-[8px] font-bold rowina-mono transition-all border cursor-pointer",
                                  staffForm.assignedStoreIds?.includes(store.id) 
                                    ? "bg-rowina-blue/10 border-rowina-blue text-rowina-blue" 
                                    : "bg-rowina-black border-zinc-800 text-zinc-500"
                                )}
                              >
                                {store.name.toUpperCase()}
                              </button>
                            ))}
                          </div>
                          {staffForm.role === 'employee' && (staffForm.assignedStoreIds || []).length === 0 && (
                            <p className="text-[8px] rowina-mono text-amber-400 px-2 uppercase">
                              Tip: Select at least one store so this staff member can view stock &amp; log sales.
                            </p>
                          )}
                        </>
                      )}
                    </div>
                    {globalError && (
                      <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl px-4 py-3 text-rose-400 text-[10px] rowina-mono font-bold uppercase tracking-wider flex items-center gap-2">
                        <AlertTriangle size={14} className="shrink-0" />
                        <span>{globalError}</span>
                      </div>
                    )}
                    <button 
                      type="button"
                      onClick={handleAddStaff} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest uppercase transition-all cursor-pointer",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "rowina-pill-active"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : (editingStaff ? 'Update Profile' : 'Authorize Staff')}
                    </button>
                  </>
                )}
                {isAlertModalOpen && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">ALERT NAME</label>
                      <input type="text" placeholder="ALERT NAME" value={alertForm.name} onChange={e => setAlertForm({ ...alertForm, name: e.target.value })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">ALERT TYPE</label>
                      <select 
                        value={alertForm.type} 
                        onChange={e => setAlertForm({ ...alertForm, type: e.target.value as AlertType })} 
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none appearance-none"
                      >
                        <option value="LOW_STOCK">LOW STOCK WARNING</option>
                        <option value="SALES_TARGET">SALES TARGET REACHED</option>
                        <option value="PROFIT_MARGIN">PROFIT MARGIN DROP</option>
                        <option value="SALES_VELOCITY">SALES VELOCITY SPIKE</option>
                      </select>
                    </div>
                    {(alertForm.type === 'LOW_STOCK' || alertForm.type === 'SALES_VELOCITY') && (
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2">TARGET PRODUCT</label>
                        <select 
                          value={alertForm.targetId} 
                          onChange={e => setAlertForm({ ...alertForm, targetId: e.target.value })} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none appearance-none"
                        >
                          <option value="">SELECT PRODUCT...</option>
                          {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </div>
                    )}
                    <div className="space-y-2">
                      <label className="text-[10px] lethal-mono text-zinc-500 ml-2">THRESHOLD VALUE</label>
                      <input 
                        type="number" 
                        placeholder="THRESHOLD" 
                        value={alertForm.threshold ?? ''} 
                        onChange={e => {
                          const val = e.target.value;
                          setAlertForm({ ...alertForm, threshold: val === '' ? undefined : Number(val) });
                        }} 
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                      />
                    </div>
                    <button 
                      onClick={handleAddAlert} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest transition-all",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "rowina-pill-active"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : 'INITIALIZE SURVEILLANCE'}
                    </button>
                  </>
                )}

                {isClientModalOpen && (
                  <>
                    <h2 className="text-xl font-bold rowina-title mb-6 uppercase tracking-widest">
                      {editingClient ? 'Edit Client Profile' : 'Register New Client'}
                    </h2>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">CLIENT NAME</label>
                      <input type="text" placeholder="FULL NAME" value={clientForm.name} onChange={e => setClientForm({ ...clientForm, name: e.target.value })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">PHONE NUMBER</label>
                      <input type="text" placeholder="PHONE" value={clientForm.phone} onChange={e => setClientForm({ ...clientForm, phone: e.target.value })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" />
                    </div>

                    <button 
                      onClick={handleAddClient} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest uppercase transition-all",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "rowina-pill-active"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : (editingClient ? 'Update Client' : 'Register Client')}
                    </button>
                  </>
                )}

                {isClientTransactionModalOpen && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">TRANSACTION TYPE</label>
                      <div className="flex bg-rowina-black p-1 rounded-2xl border border-zinc-800">
                        <button 
                          onClick={() => setClientTransactionForm({ ...clientTransactionForm, type: 'CREDIT' })}
                          className={cn(
                            "flex-1 py-3 rounded-xl text-[10px] font-bold rowina-mono transition-all",
                            clientTransactionForm.type === 'CREDIT' ? "bg-rose-500 text-white" : "text-zinc-500"
                          )}
                        >
                          INCREASE DEBT
                        </button>
                        <button 
                          onClick={() => setClientTransactionForm({ ...clientTransactionForm, type: 'PAYMENT' })}
                          className={cn(
                            "flex-1 py-3 rounded-xl text-[10px] font-bold rowina-mono transition-all",
                            clientTransactionForm.type === 'PAYMENT' ? "bg-emerald-500 text-white" : "text-zinc-500"
                          )}
                        >
                          REDUCE DEBT
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] lethal-mono text-zinc-500 ml-2">AMOUNT</label>
                      <input 
                        type="number" 
                        placeholder="AMOUNT" 
                        value={clientTransactionForm.amount ?? ''} 
                        onChange={e => {
                          const val = e.target.value;
                          setClientTransactionForm({ ...clientTransactionForm, amount: val === '' ? undefined : Number(val) });
                        }} 
                        className="w-full bg-lethal-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-lethal-orange outline-none" 
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] lethal-mono text-zinc-500 ml-2">DESCRIPTION</label>
                      <input type="text" placeholder="e.g. 5kg Sugar, Partial Payment" value={clientTransactionForm.description} onChange={e => setClientTransactionForm({ ...clientTransactionForm, description: e.target.value })} className="w-full bg-lethal-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-lethal-orange outline-none" />
                    </div>
                    {clientTransactionForm.type === 'CREDIT' && (
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] lethal-mono text-zinc-500 ml-2">LINKED PRODUCT</label>
                          <select 
                            value={clientTransactionForm.productId || ''} 
                            onChange={e => {
                              const p = products.find(prod => prod.id === e.target.value);
                              const qty = clientTransactionForm.quantity;
                              setClientTransactionForm({ 
                                ...clientTransactionForm, 
                                productId: e.target.value,
                                quantity: qty,
                                amount: p ? p.sellingPrice * (qty || 0) : clientTransactionForm.amount,
                                description: p ? `${p.name} on Credit` : clientTransactionForm.description
                              });
                            }} 
                            className="w-full bg-lethal-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-lethal-orange outline-none appearance-none"
                          >
                            <option value="">NO PRODUCT LINKED</option>
                            {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] lethal-mono text-zinc-500 ml-2">QUANTITY</label>
                          <input 
                            type="number" 
                            placeholder="QTY" 
                            value={clientTransactionForm.quantity ?? ''} 
                            onChange={e => {
                              const val = e.target.value;
                              const qty = val === '' ? undefined : Number(val);
                              const p = products.find(prod => prod.id === clientTransactionForm.productId);
                              setClientTransactionForm({ 
                                ...clientTransactionForm, 
                                quantity: qty,
                                amount: p ? p.sellingPrice * (qty || 0) : clientTransactionForm.amount
                              });
                            }} 
                            className="w-full bg-lethal-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-lethal-orange outline-none" 
                          />
                        </div>
                      </div>
                    )}
                    <button 
                      onClick={handleAddClientTransaction} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold lethal-mono text-sm tracking-widest uppercase transition-all",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "lethal-pill-active"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : (clientTransactionForm.type === 'CREDIT' ? 'Record Credit' : 'Record Payment')}
                    </button>
                  </>
                )}

                {isProductModalOpen && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">STOCK NAME</label>
                      <input type="text" placeholder="STOCK NAME" value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">STOCK</label>
                      <input 
                        type="number" 
                        placeholder="STOCK" 
                        value={productForm.stockQuantity ?? ''} 
                        onChange={e => {
                          const val = e.target.value;
                          setProductForm({ ...productForm, stockQuantity: val === '' ? undefined : Number(val) });
                        }} 
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2">BUYING PRICE</label>
                        <input 
                          type="number" 
                          placeholder="BUYING" 
                          value={productForm.buyingPrice ?? ''} 
                          onChange={e => {
                            const val = e.target.value;
                            setProductForm({ ...productForm, buyingPrice: val === '' ? undefined : Number(val) });
                          }} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2 uppercase tracking-widest">Selling Price</label>
                        <input 
                          type="number" 
                          placeholder="SELLING" 
                          value={productForm.sellingPrice ?? ''} 
                          onChange={e => {
                            const val = e.target.value;
                            setProductForm({ ...productForm, sellingPrice: val === '' ? undefined : Number(val) });
                          }} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2 uppercase tracking-widest">Category</label>
                        <select 
                          value={productForm.category} 
                          onChange={e => setProductForm({ ...productForm, category: e.target.value })} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none text-white"
                        >
                          <option value="General">General</option>
                          <option value="Food">Food</option>
                          <option value="Clothing">Clothing</option>
                          <option value="Electronics">Electronics</option>
                          <option value="Services">Services</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2 uppercase tracking-widest">Unit</label>
                        <input 
                          type="text" 
                          placeholder="e.g. pcs, kgs" 
                          value={productForm.unit} 
                          onChange={e => setProductForm({ ...productForm, unit: e.target.value })} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2 uppercase tracking-widest">Low Stock Alert Threshold</label>
                      <div className="flex items-center gap-3 bg-rowina-black border border-zinc-800 rounded-2xl px-4">
                        <AlertTriangle className="text-rowina-blue shrink-0" size={16} />
                        <input 
                          type="number" 
                          placeholder="THRESHOLD" 
                          value={productForm.lowStockThreshold ?? ''} 
                          onChange={e => {
                            const val = e.target.value;
                            setProductForm({ ...productForm, lowStockThreshold: val === '' ? undefined : Number(val) });
                          }} 
                          className="w-full py-4 text-sm focus:border-rowina-blue outline-none bg-transparent" 
                        />
                      </div>
                      <div className="flex items-center justify-between bg-rowina-black/60 border border-zinc-800 rounded-xl p-3 mt-1">
                        <div className="flex items-center gap-2">
                          {userProfile?.lowStockSoundEnabled !== false ? (
                            <Volume2 size={14} className="text-rowina-blue animate-pulse" />
                          ) : (
                            <VolumeX size={14} className="text-zinc-500" />
                          )}
                          <span className="text-[10px] rowina-mono text-zinc-400">
                            Audible Chime: <strong className={userProfile?.lowStockSoundEnabled !== false ? "text-rowina-blue font-bold" : "text-zinc-500 font-bold"}>
                              {userProfile?.lowStockSoundEnabled !== false ? 'ACTIVE' : 'MUTED'}
                            </strong>
                          </span>
                        </div>
                        <button 
                          type="button"
                          onClick={playLowStockAlertSound}
                          className="text-[9px] rowina-mono bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 border border-zinc-700/50"
                        >
                          <Volume2 size={10} className="text-rowina-blue" /> Test Chime
                        </button>
                      </div>
                      <p className="text-[8px] rowina-mono text-zinc-500 ml-2 font-bold">SYSTEM WILL TRIGGER AUDIBLE ALERTS AND INSIGHTS WHEN PRODUCT FALLS BELOW THIS LEVEL</p>
                    </div>
                    <button 
                      type="button"
                      onClick={handleAddProduct} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest transition-all cursor-pointer",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "rowina-pill-active"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : (editingProduct ? 'UPDATE PRODUCT' : 'ADD PRODUCT')}
                    </button>
                  </>
                )}

                {isSaleModalOpen && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">TARGET STOCK</label>
                      <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={14} />
                        <input 
                          type="text" 
                          placeholder="SEARCH STOCK..." 
                          value={modalSearch}
                          onChange={e => setModalSearch(e.target.value)}
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl pl-10 pr-4 py-3 text-xs rowina-mono focus:border-rowina-blue outline-none mb-2"
                        />
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-2 pr-2 no-scrollbar">
                        {products
                          .filter(p => p.name.toLowerCase().includes(modalSearch.toLowerCase()))
                          .map(p => (
                            <button
                              type="button"
                              key={p.id}
                              onClick={() => setSaleForm({ ...saleForm, productId: p.id })}
                              className={cn(
                                "w-full text-left px-4 py-3 rounded-xl text-xs rowina-mono transition-all border cursor-pointer",
                                saleForm.productId === p.id 
                                  ? "bg-rowina-blue/20 border-rowina-blue text-rowina-blue" 
                                  : "bg-rowina-black border-zinc-800 text-zinc-400 hover:border-zinc-600"
                              )}
                            >
                              <div className="flex justify-between items-center">
                                <span>{p.name}</span>
                                <span className="text-[8px] opacity-60">{p.stockQuantity} LEFT</span>
                              </div>
                            </button>
                          ))
                        }
                        {products.filter(p => p.name.toLowerCase().includes(modalSearch.toLowerCase())).length === 0 && (
                          <p className="text-center py-4 text-[10px] rowina-mono text-zinc-600">NO MATCHING STOCK FOUND</p>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2">QUANTITY</label>
                        <input 
                          type="number" 
                          placeholder="QUANTITY" 
                          value={saleForm.quantity ?? ''} 
                          onChange={e => {
                            const val = e.target.value;
                            setSaleForm({ ...saleForm, quantity: val === '' ? undefined : Number(val) });
                          }} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2">DISCOUNT</label>
                        <input 
                          type="number" 
                          placeholder="DISCOUNT" 
                          value={saleForm.discount ?? ''} 
                          onChange={e => {
                            const val = e.target.value;
                            setSaleForm({ ...saleForm, discount: val === '' ? undefined : Number(val) });
                          }} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">CUSTOMER NAME (OPTIONAL)</label>
                      <input
                        type="text"
                        list="rowina-sale-customers"
                        placeholder="ENTER NAME OR LEAVE BLANK FOR RANDOM ID"
                        value={saleForm.customerName ?? ''}
                        onChange={e => {
                          const nextName = e.target.value;
                          const matched = clients.find(
                            c => c.name.trim().toLowerCase() === nextName.trim().toLowerCase()
                          );
                          setSaleForm(prev => ({
                            ...prev,
                            customerName: nextName,
                            customerPhone: matched && matched.phone && matched.phone !== 'N/A' && !(prev.customerPhone || '').trim()
                              ? matched.phone
                              : prev.customerPhone
                          }));
                        }}
                        maxLength={120}
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none"
                      />
                      <datalist id="rowina-sale-customers">
                        {clients.map(c => (
                          <option key={c.id} value={c.name} />
                        ))}
                      </datalist>
                      <p className="text-[8px] rowina-mono text-zinc-500 ml-2">
                        A RANDOM CUSTOMER ID IS AUTO-GENERATED FOR EVERY RECEIPT EVEN IF NAME IS BLANK
                      </p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">CUSTOMER PHONE (OPTIONAL • FOR WHATSAPP / SMS)</label>
                      <input
                        type="tel"
                        placeholder="e.g. 0772123456 or +256772123456"
                        value={saleForm.customerPhone ?? ''}
                        onChange={e => setSaleForm({ ...saleForm, customerPhone: e.target.value })}
                        maxLength={32}
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">SALE DATE</label>
                      <input
                        type="date"
                        value={normalizeDateKey(saleForm.date) || format(new Date(), 'yyyy-MM-dd')}
                        onChange={e => setSaleForm({ ...saleForm, date: e.target.value })}
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none rowina-mono"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">PAYMENT METHOD</label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['Cash', 'Credit', 'Mobile Money Transfer', 'Cheque', 'Bank'] as PaymentMethod[]).map(method => (
                          <button
                            type="button"
                            key={method}
                            onClick={() => setSaleForm({ ...saleForm, paymentMethod: method })}
                            className={cn(
                              "py-2 px-1 rounded-xl text-[8px] rowina-mono border transition-all cursor-pointer",
                              saleForm.paymentMethod === method
                                ? "bg-rowina-blue/20 border-rowina-blue text-rowina-blue"
                                : "bg-rowina-black border-zinc-800 text-zinc-500 hover:border-zinc-700"
                            )}
                          >
                            {method.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button 
                      type="button"
                      onClick={handleAddSale} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest transition-all cursor-pointer",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "rowina-pill-active"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : 'CONFIRM SALE'}
                    </button>
                  </>
                )}
                
                {isRestockModalOpen && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">TARGET STOCK</label>
                      <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={14} />
                        <input 
                          type="text" 
                          placeholder="SEARCH STOCK..." 
                          value={modalSearch}
                          onChange={e => setModalSearch(e.target.value)}
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl pl-10 pr-4 py-3 text-xs rowina-mono focus:border-rowina-blue outline-none mb-2"
                        />
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-2 pr-2 no-scrollbar">
                        {products
                          .filter(p => p.name.toLowerCase().includes(modalSearch.toLowerCase()))
                          .map(p => (
                            <button
                              type="button"
                              key={p.id}
                              onClick={() => setRestockForm({ ...restockForm, productId: p.id, unitCost: p.buyingPrice })}
                              className={cn(
                                "w-full text-left px-4 py-3 rounded-xl text-xs rowina-mono transition-all border cursor-pointer",
                                restockForm.productId === p.id 
                                  ? "bg-emerald-500/20 border-emerald-500 text-emerald-500" 
                                  : "bg-rowina-black border-zinc-800 text-zinc-400 hover:border-zinc-600"
                              )}
                            >
                              <div className="flex justify-between items-center">
                                <span>{p.name}</span>
                                <span className="text-[8px] opacity-60">{p.stockQuantity} {p.unit} CURRENT</span>
                              </div>
                            </button>
                          ))
                        }
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2">RESTOCK QTY</label>
                        <input 
                          type="number" 
                          placeholder="QUANTITY" 
                          value={restockForm.quantity ?? ''} 
                          onChange={e => {
                            const val = e.target.value;
                            setRestockForm({ ...restockForm, quantity: val === '' ? undefined : Number(val) });
                          }} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] rowina-mono text-zinc-500 ml-2">UNIT COST</label>
                        <input 
                          type="number" 
                          placeholder="COST" 
                          value={restockForm.unitCost ?? ''} 
                          onChange={e => {
                            const val = e.target.value;
                            setRestockForm({ ...restockForm, unitCost: val === '' ? undefined : Number(val) });
                          }} 
                          className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">RESTOCK DATE</label>
                      <input
                        type="date"
                        value={normalizeDateKey(restockForm.date) || format(new Date(), 'yyyy-MM-dd')}
                        onChange={e => setRestockForm({ ...restockForm, date: e.target.value })}
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-emerald-500 outline-none rowina-mono"
                      />
                    </div>
                    <button 
                      type="button"
                      onClick={handleAddRestock} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest transition-all cursor-pointer",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "bg-emerald-500 text-black hover:bg-emerald-400"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : 'CONFIRM RESTOCK'}
                    </button>
                  </>
                )}

                {isExpenseModalOpen && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">EXPENSE DATE</label>
                      <input
                        type="date"
                        value={normalizeDateKey(expenseForm.date) || format(new Date(), 'yyyy-MM-dd')}
                        onChange={e => setExpenseForm({ ...expenseForm, date: e.target.value })}
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none rowina-mono"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">CATEGORY</label>
                      <select 
                        value={expenseForm.category} 
                        onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value as ExpenseCategory })} 
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none appearance-none"
                      >
                        {['Rent', 'Utilities', 'Supplies', 'Wages', 'Other']
                          .map(c => <option key={c} value={c}>{c.toUpperCase()}</option>)
                        }
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">DESCRIPTION</label>
                      <input type="text" placeholder="DESCRIPTION" value={expenseForm.description} onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })} className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] rowina-mono text-zinc-500 ml-2">AMOUNT</label>
                      <input 
                        type="number" 
                        placeholder="AMOUNT" 
                        value={expenseForm.amount ?? ''} 
                        onChange={e => {
                          const val = e.target.value;
                          setExpenseForm({ ...expenseForm, amount: val === '' ? undefined : Number(val) });
                        }} 
                        className="w-full bg-rowina-black border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:border-rowina-blue outline-none" 
                      />
                    </div>
                    <button 
                      type="button"
                      onClick={handleAddExpense} 
                      disabled={isSubmitting}
                      className={cn(
                        "w-full py-5 rounded-2xl font-bold rowina-mono text-sm tracking-widest transition-all cursor-pointer",
                        isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "rowina-pill-active"
                      )}
                    >
                      {isSubmitting ? 'PROCESSING...' : 'CONFIRM EXPENDITURE'}
                    </button>
                  </>
                )}

                {isSupportModalOpen && (
                  <div className="space-y-6">
                    <div className="bg-rowina-black/50 p-6 rounded-3xl border border-zinc-800 space-y-4">
                      <p className="text-sm text-zinc-400 leading-relaxed">
                        Need assistance with Rowina Audit? Contact our executive support line or check the help documentation.
                      </p>
                      <div className="space-y-3">
                        <a href="tel:+123456789" className="flex items-center gap-4 p-4 bg-zinc-900 rounded-2xl border border-zinc-800 hover:border-rowina-blue transition-colors">
                          <div className="p-2 bg-rowina-blue/10 text-rowina-blue rounded-lg">
                            <HelpCircle size={18} />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-white uppercase tracking-tight">Executive Support</p>
                            <p className="rowina-mono text-[9px] text-zinc-500">+123 456 789</p>
                          </div>
                        </a>
                        <button 
                          onClick={() => { setIsSupportModalOpen(false); setActiveTab('help'); }}
                          className="w-full flex items-center gap-4 p-4 bg-zinc-900 rounded-2xl border border-zinc-800 hover:border-rowina-blue transition-colors"
                        >
                          <div className="p-2 bg-rowina-blue/10 text-rowina-blue rounded-lg">
                            <FileText size={18} />
                          </div>
                          <div className="text-left">
                            <p className="text-xs font-bold text-white uppercase tracking-tight">Help Documentation</p>
                            <p className="rowina-mono text-[9px] text-zinc-500">View User Guides</p>
                          </div>
                        </button>
                      </div>
                    </div>
                    <button 
                      onClick={() => setIsSupportModalOpen(false)}
                      className="w-full bg-zinc-800 text-white py-4 rounded-2xl font-bold rowina-mono text-[10px] tracking-widest hover:bg-zinc-700 transition-colors"
                    >
                      CLOSE
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CSV Stock Import Modal */}
      <CsvStockImportModal
        isOpen={isCsvImportModalOpen}
        onClose={() => setIsCsvImportModalOpen(false)}
        stores={stores}
        selectedStoreId={selectedStoreId}
        products={products}
        userRole={userRole}
        assignedStoreIds={userProfile?.assignedStoreIds}
        f={f}
        isSubmitting={isSubmitting}
        onImport={handleImportCsvStock}
      />

      <InteractiveTutorialModal
        isOpen={isTutorialOpen}
        isMandatory={isMandatoryFirstTimeTour}
        userRole={userRole}
        activeModuleId={tutorialModuleId}
        activeStepIndex={tutorialStepIndex}
        completedModuleIds={tutorialCompletedIds}
        onClose={() => {
          if (!isMandatoryFirstTimeTour) {
            setIsTutorialOpen(false);
          }
        }}
        onCompleteMandatoryTour={async () => {
          const allVisibleIds = TUTORIAL_MODULES
            .filter((m) => userRole === 'executive' || !m.executiveOnly)
            .map((m) => m.id);
          setTutorialCompletedIds(allVisibleIds);
          setIsTutorialOpen(false);
          setActiveTab('portfolio');
          setIsPortfolioBreakdownOpen(false);
          if (user?.uid) {
            setUserProfile((prev) => (prev ? { ...prev, tutorialCompleted: true } : prev));
            try {
              await updateDoc(doc(db, 'users', user.uid), { tutorialCompleted: true });
            } catch (err) {
              console.warn('Failed to persist tutorial completion:', err);
            }
          }
        }}
        onSelectModule={(moduleId, stepIdx = 0) => {
          setTutorialModuleId(moduleId);
          setTutorialStepIndex(stepIdx);
        }}
        onSelectStep={(stepIdx) => setTutorialStepIndex(stepIdx)}
        onToggleComplete={(moduleId, complete) => {
          setTutorialCompletedIds((prev) => {
            const shouldComplete = complete !== undefined ? complete : !prev.includes(moduleId);
            if (shouldComplete) {
              return prev.includes(moduleId) ? prev : [...prev, moduleId];
            }
            return prev.filter((id) => id !== moduleId);
          });
        }}
        onJumpToFeature={(tab, moduleId) => {
          setTutorialModuleId(moduleId);
          setIsTutorialOpen(false);
          if (tab === 'portfolio') setIsPortfolioBreakdownOpen(false);
          if (['alerts', 'stores', 'security'].includes(tab)) {
            requireAuth(() => setActiveTab(tab));
          } else {
            setActiveTab(tab);
          }
        }}
      />

      {/* Confirmation Modal */}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 30 }}
              transition={{ type: "spring", damping: 25, stiffness: 400 }}
              className="bg-rowina-gray w-full max-w-md rounded-[40px] border border-zinc-800 p-8 relative z-10 space-y-8"
            >
              <div className="space-y-2">
                <p className="rowina-mono text-[10px] text-rowina-blue uppercase tracking-widest">{confirmModal.title}</p>
                <h2 className="text-2xl font-bold text-white leading-tight">{confirmModal.message}</h2>
              </div>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                  className="flex-1 bg-zinc-800 text-white py-4 rounded-2xl font-bold rowina-mono text-xs tracking-widest hover:bg-zinc-700 transition-all"
                >
                  CANCEL
                </button>
                <button 
                  onClick={confirmModal.onConfirm}
                  disabled={isSubmitting}
                  className={cn(
                    "flex-1 py-4 rounded-2xl font-bold rowina-mono text-xs tracking-widest transition-all",
                    isSubmitting ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "bg-rose-500 text-white hover:bg-rose-600"
                  )}
                >
                  {isSubmitting ? 'PROCESSING...' : 'CONFIRM'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <SendMessageModal
        isOpen={Boolean(sendMessagePayload)}
        payload={sendMessagePayload}
        clients={clients}
        onClose={() => setSendMessagePayload(null)}
        onSent={(channel, recipient) =>
          setGlobalSuccess(
            `${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} composer opened for ${recipient}.`
          )
        }
      />
    </div>
  );
}

export function AppWithErrorBoundary() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
