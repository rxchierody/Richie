import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  TrendingUp,
  History,
  ShoppingCart,
  Users,
  Calendar as CalendarIcon,
  FileText,
  BarChart3,
  Bell,
  Building2,
  Shield,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  X,
  Compass,
  Play,
  RotateCcw,
  Search,
  ArrowUpRight,
  Check
} from 'lucide-react';
import { UserRole } from '../types';
import { cn } from '../lib/utils';

export type TutorialTargetTab =
  | 'portfolio'
  | 'history'
  | 'store'
  | 'clients'
  | 'calendar'
  | 'documents'
  | 'reports'
  | 'alerts'
  | 'stores'
  | 'security';

export interface TutorialStep {
  title: string;
  instruction: string;
  tip: string;
}

export interface TutorialModule {
  id: string;
  indexLabel: string;
  title: string;
  tab: TutorialTargetTab;
  tabLabel: string;
  summary: string;
  executiveOnly?: boolean;
  icon: 'trending' | 'history' | 'store' | 'clients' | 'calendar' | 'documents' | 'reports' | 'alerts' | 'stores' | 'security';
  steps: TutorialStep[];
}

export const TUTORIAL_MODULES: TutorialModule[] = [
  {
    id: 'portfolio',
    indexLabel: '01',
    title: 'Portfolio & Daily Sales Goal',
    tab: 'portfolio',
    tabLabel: 'Portfolio',
    summary: 'Track revenue, expenses, net profit, and daily targets in real time.',
    icon: 'trending',
    steps: [
      {
        title: 'Filter by Time Period & Payment Method',
        instruction:
          'Use the top-right dropdowns on Portfolio to switch between Today, Last 7 Days, Last 30 Days, or Last Year, and isolate Cash, Credit, Mobile Money, Cheque, or Bank transactions.',
        tip: 'Your selected period and payment filter auto-save across refreshes.',
      },
      {
        title: 'Set & Save Your Daily Sales Goal',
        instruction:
          'Enter your target revenue in the Daily Sales Goal box and click Save to Calendar. The circular progress ring updates live as new sales are recorded today.',
        tip: 'Pressing Enter inside the goal input immediately saves the goal to Calendar.',
      },
      {
        title: 'Open Period Financial Breakdown & Quick Entry',
        instruction:
          'Click the Period Financial Breakdown card to open a full grid of revenue, expenses, COGS, and net profit, or use Add Sale and Add Expense right in the Portfolio header.',
        tip: 'Executives also see Gross Profit, Net Profit, and overall Profit Margin cards.',
      },
    ],
  },
  {
    id: 'history',
    indexLabel: '02',
    title: 'Daily History & Documents Log',
    tab: 'history',
    tabLabel: 'History',
    summary: 'Review every sale, restock, expense, and document for any selected day.',
    icon: 'history',
    steps: [
      {
        title: 'Choose a Date to Audit',
        instruction:
          'Open the History tab and pick any date using the date selector to inspect everything recorded on that specific day.',
        tip: 'Recent activity was moved here from Portfolio so your main dashboard stays uncluttered.',
      },
      {
        title: 'Filter Activity vs. Documents',
        instruction:
          'Switch between All, Activity (sales, restocks, expenses), and Documents (invoices and quotations created that day) using the segmented filter buttons.',
        tip: 'Totals at the top summarize the day’s sales, expenses, and document volume at a glance.',
      },
    ],
  },
  {
    id: 'store',
    indexLabel: '03',
    title: 'Store Inventory, CSV Import & Restocks',
    tab: 'store',
    tabLabel: 'Store',
    summary: 'Manage product catalog, bulk-import stock spreadsheets, and record restocks.',
    icon: 'store',
    steps: [
      {
        title: 'Add Products to Your Catalog',
        instruction:
          'Open the Store tab and tap the + button to enter a product name, category, unit, buying price, selling price, current stock, and low-stock alert threshold.',
        tip: 'Any unfinished modal form is saved as a draft so you never lose progress if you refresh.',
      },
      {
        title: 'Bulk-Import Inventory via CSV',
        instruction:
          'Click Import CSV in the Store header to upload a spreadsheet of products, preview every row before importing, and add multiple items at once.',
        tip: 'Use Restock in the header whenever new stock arrives—your inventory quantity and cost records update automatically.',
      },
      {
        title: 'Inspect Product Margin History',
        instruction:
          'Click any product card to view stock value, profit margin trend charts, and item-specific sales history, or edit and delete items.',
        tip: 'Employees see selling prices and stock levels while buying costs stay restricted to Executives.',
      },
    ],
  },
  {
    id: 'clients',
    indexLabel: '04',
    title: 'Client Ledger & Credit Tracking',
    tab: 'clients',
    tabLabel: 'Clients',
    summary: 'Track customer debts, credit purchases, and repayments in one ledger.',
    icon: 'clients',
    steps: [
      {
        title: 'Register a Client Profile',
        instruction:
          'Open the Clients tab and click the + button to save a customer’s name, phone number, and optional starting debt.',
        tip: 'Use the search bar to locate any customer instantly by name or phone.',
      },
      {
        title: 'Log Credit, Payments & Debt Reminders',
        instruction:
          'Select a client card to view their ledger and tap Adjust Balance to log Credit or Payment, or tap WhatsApp / SMS Reminder to send a customizable friendly or firm debt reminder.',
        tip: 'Switch between All and Owing clients to follow up on unpaid balances via WhatsApp or SMS.',
      },
    ],
  },
  {
    id: 'calendar',
    indexLabel: '05',
    title: 'Calendar & Daily Goal Tracking',
    tab: 'calendar',
    tabLabel: 'Calendar',
    summary: 'Inspect daily net performance on a monthly grid and set date-specific targets.',
    icon: 'calendar',
    steps: [
      {
        title: 'Navigate Months & Spot Profitable Days',
        instruction:
          'Open the Calendar tab and use the arrow buttons to browse months. Each day cell summarizes daily sales activity and saved target status.',
        tip: 'Click any date cell to open its full operational summary below or beside the grid.',
      },
      {
        title: 'Save or Adjust Any Day’s Goal',
        instruction:
          'With a date selected, type a target amount in the Daily Sales Goal field inside the day details panel and click Save Goal.',
        tip: 'Goals saved for today automatically sync with the Portfolio Daily Sales Goal progress ring.',
      },
    ],
  },
  {
    id: 'documents',
    indexLabel: '06',
    title: 'Receipts, Invoices & Quotations',
    tab: 'documents',
    tabLabel: 'Documents',
    summary: 'Open detailed receipts, send them via WhatsApp or SMS, create invoices/quotations, and print copies.',
    icon: 'documents',
    steps: [
      {
        title: 'Switch Document Views',
        instruction:
          'Inside the Documents tab, switch between Receipts (from recorded sales), Invoices, and Quotations using the sub-tabs.',
        tip: 'Search receipts by product name, customer name, customer ID, or payment method.',
      },
      {
        title: 'Build Multi-Item Quotations & Invoices',
        instruction:
          'Click Create Quotation or Create Invoice, choose a client, add one or more products with quantities and unit prices, and save.',
        tip: 'Use Remind on Pending or Overdue invoices to send a payment reminder via WhatsApp or SMS.',
      },
      {
        title: 'Open, Print & Send Detailed Receipts',
        instruction:
          'Click any receipt card to open its full itemized receipt showing Customer ID or Name, Print Receipt, Save PDF, and WhatsApp / SMS buttons.',
        tip: 'Tap Send on any receipt card—or inside the receipt view—to forward the receipt directly via WhatsApp or SMS.',
      },
    ],
  },
  {
    id: 'reports',
    indexLabel: '07',
    title: 'Intelligence Reports & Profit Margin Heatmap',
    tab: 'reports',
    tabLabel: 'Reports',
    summary: 'Inspect daily sales/expense logs, analyze product profit margins, and export PDFs.',
    icon: 'reports',
    steps: [
      {
        title: 'Select a Date & Export PDF Reports',
        instruction:
          'Pick a Report Date to review Daily Revenue, Daily Profit (Executive), Sales Log, and Expense Log, then click Export PDF to download a formatted summary.',
        tip: 'Toggle External Signals if you want push notifications outside the browser.',
      },
      {
        title: 'Analyze the Product Profit Margin Heatmap',
        instruction:
          'In the Executive view under Reports, switch between All Time, 30 Days, or the Selected Date—and sort by Margin % or Net Profit—to spot your Most Profitable and Least Profitable items.',
        tip: 'Click any product tile or spotlight card in the heatmap to jump straight to that item in Store.',
      },
    ],
  },
  {
    id: 'alerts',
    indexLabel: '08',
    title: 'Alert Command & Sound Notifications',
    tab: 'alerts',
    tabLabel: 'Alerts',
    summary: 'Automate low-stock warnings, sales milestones, and margin alerts.',
    executiveOnly: true,
    icon: 'alerts',
    steps: [
      {
        title: 'Create Automated Alert Rules',
        instruction:
          'Open the Alerts tab and create rules for Low Stock, Sales Target, Profit Margin, or Sales Velocity with custom thresholds.',
        tip: 'Scope a rule to a specific product or apply it across your active store.',
      },
      {
        title: 'Configure Sound & Device Notifications',
        instruction:
          'Use the Device Notification Center bar at the top to test the chime, mute/unmute low-stock sounds, or enable browser notifications.',
        tip: 'Triggered alerts display on the bell icon and can be cleared once you restock or review.',
      },
    ],
  },
  {
    id: 'stores-staff',
    indexLabel: '09',
    title: 'Multi-Store Branches & Staff Access',
    tab: 'stores',
    tabLabel: 'Stores',
    summary: 'Manage multiple business locations and control Executive vs. Employee access.',
    executiveOnly: true,
    icon: 'stores',
    steps: [
      {
        title: 'Create & Switch Between Stores',
        instruction:
          'Add locations in the Stores tab, then use the top header dropdown to view All Stores combined or focus on a single branch.',
        tip: 'All sales, expenses, inventory, and reports automatically scope to the selected store.',
      },
      {
        title: 'Add Staff & Assign Permissions',
        instruction:
          'Go to the Staff tab to invite team members with either an Executive (full access) or Employee (sales, store, clients, calendar, history, reports revenue) role and assign their permitted stores.',
        tip: 'Edit a staff member anytime to adjust store access or update roles.',
      },
    ],
  },
  {
    id: 'security',
    indexLabel: '10',
    title: 'Security, Auto-Save, Backups & Theme',
    tab: 'security',
    tabLabel: 'Security',
    summary: 'Lock the terminal with a PIN, manage full JSON backups, and customize theme/currency.',
    icon: 'security',
    steps: [
      {
        title: 'Configure the Local App Lock',
        instruction:
          'In the Security tab, choose a PIN or Password under App Lock System. The app will lock when you switch away or click the Lock button in the header.',
        tip: 'Keep your PIN handy so you can unlock immediately when returning to the terminal.',
      },
      {
        title: 'Export & Restore Full JSON Backups',
        instruction:
          'Everything you enter auto-saves continuously across refreshes. Use Save & Export Full Backup (.JSON) to download a local archive, or Restore From Backup (.JSON) to recover records anytime.',
        tip: 'Use the header currency selector (USD, KES, TZS, UGX, RWF, etc.) and Sun/Moon button to switch currency and Dark/Light mode.',
      },
    ],
  },
];

function renderModuleIcon(icon: TutorialModule['icon'], size = 18) {
  switch (icon) {
    case 'trending':
      return <TrendingUp size={size} />;
    case 'history':
      return <History size={size} />;
    case 'store':
      return <ShoppingCart size={size} />;
    case 'clients':
      return <Users size={size} />;
    case 'calendar':
      return <CalendarIcon size={size} />;
    case 'documents':
      return <FileText size={size} />;
    case 'reports':
      return <BarChart3 size={size} />;
    case 'alerts':
      return <Bell size={size} />;
    case 'stores':
      return <Building2 size={size} />;
    case 'security':
      return <Shield size={size} />;
  }
}

interface FirstTimeTutorialBannerProps {
  completedModuleIds: string[];
  userRole: UserRole;
  onStartTour: () => void;
  onOpenHelp: () => void;
  onDismiss: () => void;
}

export const FirstTimeTutorialBanner: React.FC<FirstTimeTutorialBannerProps> = ({
  completedModuleIds,
  userRole,
  onStartTour,
  onOpenHelp,
  onDismiss,
}) => {
  const visibleModules = useMemo(
    () => TUTORIAL_MODULES.filter((m) => userRole === 'executive' || !m.executiveOnly),
    [userRole]
  );
  const completedCount = visibleModules.filter((m) => completedModuleIds.includes(m.id)).length;
  const hasStarted = completedCount > 0;

  return (
    <div className="bg-rowina-gray border border-rowina-blue/30 rounded-3xl p-5 sm:p-6 mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex items-start sm:items-center gap-4">
        <div className="w-11 h-11 rounded-2xl bg-rowina-blue/15 border border-rowina-blue/30 text-rowina-blue flex items-center justify-center shrink-0">
          <Compass size={22} />
        </div>
        <div>
          <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
            {hasStarted ? 'Continue Your First-Time Feature Walkthrough' : 'First Time Here? Take the Step-by-Step Tour'}
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            Interactive guides for all {visibleModules.length} features ({completedCount} of {visibleModules.length} completed). You can reopen tutorials anytime in Help.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onStartTour}
          className="px-4 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest rowina-pill-active flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play size={13} /> {hasStarted ? 'Continue Tour' : 'Start Step-by-Step Tour'}
        </button>
        <button
          type="button"
          onClick={onOpenHelp}
          className="px-4 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest border border-zinc-700 text-zinc-300 hover:border-rowina-blue hover:text-rowina-blue transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          Browse Guides
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss first-time tutorial banner"
          className="px-3 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};

interface InteractiveTutorialModalProps {
  isOpen: boolean;
  isMandatory?: boolean;
  userRole: UserRole;
  activeModuleId: string;
  activeStepIndex: number;
  completedModuleIds: string[];
  onClose: () => void;
  onCompleteMandatoryTour?: () => void;
  onSelectModule: (moduleId: string, stepIndex?: number) => void;
  onSelectStep: (stepIndex: number) => void;
  onToggleComplete: (moduleId: string, complete?: boolean) => void;
  onJumpToFeature: (tab: TutorialTargetTab, moduleId: string) => void;
}

export const InteractiveTutorialModal: React.FC<InteractiveTutorialModalProps> = ({
  isOpen,
  isMandatory = false,
  userRole,
  activeModuleId,
  activeStepIndex,
  completedModuleIds,
  onClose,
  onCompleteMandatoryTour,
  onSelectModule,
  onSelectStep,
  onToggleComplete,
  onJumpToFeature,
}) => {
  const visibleModules = useMemo(
    () => TUTORIAL_MODULES.filter((m) => userRole === 'executive' || !m.executiveOnly),
    [userRole]
  );

  const moduleIndex = Math.max(
    0,
    visibleModules.findIndex((m) => m.id === activeModuleId)
  );
  const currentModule = visibleModules[moduleIndex] || visibleModules[0];
  const safeStepIndex = Math.min(
    Math.max(0, activeStepIndex),
    Math.max(0, currentModule.steps.length - 1)
  );
  const currentStep = currentModule.steps[safeStepIndex];
  const isLastStepInModule = safeStepIndex >= currentModule.steps.length - 1;
  const isLastModule = moduleIndex >= visibleModules.length - 1;
  const isFirstOverall = moduleIndex === 0 && safeStepIndex === 0;
  const completedCount = visibleModules.filter((m) => completedModuleIds.includes(m.id)).length;
  const isCurrentCompleted = completedModuleIds.includes(currentModule.id);

  const handlePrevious = () => {
    if (safeStepIndex > 0) {
      onSelectStep(safeStepIndex - 1);
      return;
    }
    if (moduleIndex > 0) {
      const prevModule = visibleModules[moduleIndex - 1];
      onSelectModule(prevModule.id, prevModule.steps.length - 1);
    }
  };

  const handleNext = () => {
    if (!isLastStepInModule) {
      onSelectStep(safeStepIndex + 1);
      return;
    }
    onToggleComplete(currentModule.id, true);
    if (!isLastModule) {
      const nextModule = visibleModules[moduleIndex + 1];
      onSelectModule(nextModule.id, 0);
    } else if (isMandatory && onCompleteMandatoryTour) {
      onCompleteMandatoryTour();
    } else {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={isMandatory ? undefined : onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 16 }}
            transition={{ duration: 0.2 }}
            className="bg-rowina-gray border border-zinc-800 rounded-[32px] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden relative z-10"
          >
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-rowina-blue/15 border border-rowina-blue/30 text-rowina-blue flex items-center justify-center shrink-0">
                  {renderModuleIcon(currentModule.icon, 20)}
                </div>
                <div className="min-w-0">
                  <p className="rowina-mono text-[10px] text-rowina-blue uppercase tracking-widest tabular-nums">
                    {isMandatory ? 'First-Time Walkthrough' : 'Interactive Feature Tour'} · {completedCount}/{visibleModules.length} Completed
                  </p>
                  <h2 className="text-base sm:text-lg font-bold text-white truncate">
                    {currentModule.indexLabel}. {currentModule.title}
                  </h2>
                </div>
              </div>
              {isMandatory ? (
                <span className="rowina-mono text-[10px] text-amber-400 uppercase tracking-widest shrink-0 whitespace-nowrap">
                  Required Setup
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close tutorial"
                  className="p-2 rounded-full border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors cursor-pointer shrink-0"
                >
                  <X size={18} />
                </button>
              )}
            </div>

            {/* Body: Sidebar Module Index + Active Step Stage */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 min-h-0">
              {/* Feature Module List */}
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-zinc-800 p-4 space-y-1.5 overflow-x-auto md:overflow-y-auto flex md:block gap-2">
                {visibleModules.map((mod, idx) => {
                  const isActive = mod.id === currentModule.id;
                  const done = completedModuleIds.includes(mod.id);
                  const isLockedFuture = isMandatory && !done && idx > moduleIndex;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      disabled={isLockedFuture}
                      onClick={() => onSelectModule(mod.id, 0)}
                      className={cn(
                        'md:w-full text-left px-3 py-2.5 rounded-2xl border transition-all flex items-center justify-between gap-2.5 shrink-0',
                        isLockedFuture
                          ? 'bg-rowina-black/20 border-zinc-800/40 text-zinc-600 cursor-not-allowed opacity-60'
                          : isActive
                            ? 'bg-rowina-blue/15 border-rowina-blue/50 text-white cursor-pointer'
                            : 'bg-rowina-black/40 border-zinc-800/70 text-zinc-400 hover:text-white hover:border-zinc-700 cursor-pointer'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="rowina-mono text-[10px] text-zinc-500 tabular-nums shrink-0">
                          {mod.indexLabel}
                        </span>
                        <span className="text-xs font-semibold truncate">{mod.title}</span>
                      </div>
                      {done && (
                        <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Feature Step View */}
              <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="rowina-mono text-[10px] text-zinc-400 uppercase tracking-widest tabular-nums">
                      Feature {moduleIndex + 1} of {visibleModules.length} · Step {safeStepIndex + 1} of {currentModule.steps.length}
                    </span>
                    {!isMandatory && (
                      <button
                        type="button"
                        onClick={() => onToggleComplete(currentModule.id, !isCurrentCompleted)}
                        className={cn(
                          'px-3 py-1.5 rounded-xl rowina-mono text-[10px] font-bold uppercase border transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap',
                          isCurrentCompleted
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                            : 'border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500'
                        )}
                      >
                        <Check size={12} />
                        {isCurrentCompleted ? 'Completed' : 'Mark Complete'}
                      </button>
                    )}
                  </div>

                  {/* Step Selector Bar */}
                  <div className="flex flex-wrap gap-2">
                    {currentModule.steps.map((step, idx) => {
                      const stepLocked = isMandatory && !isCurrentCompleted && idx > safeStepIndex;
                      return (
                        <button
                          key={step.title}
                          type="button"
                          disabled={stepLocked}
                          onClick={() => onSelectStep(idx)}
                          className={cn(
                            'px-3 py-1.5 rounded-xl rowina-mono text-[10px] font-bold uppercase transition-all tabular-nums whitespace-nowrap',
                            stepLocked
                              ? 'bg-rowina-black/40 border border-zinc-800/40 text-zinc-600 cursor-not-allowed opacity-60'
                              : idx === safeStepIndex
                                ? 'bg-rowina-blue text-black cursor-pointer'
                                : idx < safeStepIndex
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 cursor-pointer'
                                  : 'bg-rowina-black border border-zinc-800 text-zinc-400 hover:text-white cursor-pointer'
                          )}
                        >
                          Step {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  {/* Step Content */}
                  <div className="bg-rowina-black/70 border border-zinc-800 rounded-3xl p-6 space-y-4">
                    <p className="rowina-mono text-[10px] text-rowina-blue uppercase tracking-widest tabular-nums">
                      Step {safeStepIndex + 1} · {currentModule.tabLabel}
                    </p>
                    <h3 className="text-xl font-bold text-white leading-snug">
                      {currentStep.title}
                    </h3>
                    <p className="text-sm text-zinc-300 leading-relaxed">
                      {currentStep.instruction}
                    </p>
                    <div className="pt-3 border-t border-zinc-800/80">
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        <span className="rowina-mono text-[10px] font-bold text-amber-400 uppercase tracking-wider mr-2">
                          Tip:
                        </span>
                        {currentStep.tip}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Live Feature Shortcut or Sync Indicator */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-800">
                  {isMandatory ? (
                    <span className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-wider">
                      Viewing {currentModule.tabLabel} in background
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onJumpToFeature(currentModule.tab, currentModule.id)}
                      className="px-4 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest border border-rowina-blue/40 bg-rowina-blue/10 text-rowina-blue hover:bg-rowina-blue hover:text-black transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      Open {currentModule.tabLabel} Tab <ArrowUpRight size={14} />
                    </button>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isFirstOverall}
                      onClick={handlePrevious}
                      className="px-4 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest border border-zinc-800 text-zinc-300 hover:border-zinc-600 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <ChevronLeft size={14} /> Back
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-5 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest rowina-pill-active flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {isLastStepInModule && isLastModule
                        ? isMandatory
                          ? 'Complete Setup'
                          : 'Finish Tour'
                        : isLastStepInModule
                          ? 'Next Feature'
                          : 'Next Step'}
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

interface HelpTutorialsHubProps {
  userRole: UserRole;
  completedModuleIds: string[];
  onStartTourFromModule: (moduleId: string) => void;
  onToggleComplete: (moduleId: string, complete?: boolean) => void;
  onResetProgress: () => void;
  onJumpToFeature: (tab: TutorialTargetTab) => void;
}

export const HelpTutorialsHub: React.FC<HelpTutorialsHubProps> = ({
  userRole,
  completedModuleIds,
  onStartTourFromModule,
  onToggleComplete,
  onResetProgress,
  onJumpToFeature,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'remaining' | 'completed'>('all');
  const [expandedModuleId, setExpandedModuleId] = useState<string>('portfolio');

  const visibleModules = useMemo(
    () => TUTORIAL_MODULES.filter((m) => userRole === 'executive' || !m.executiveOnly),
    [userRole]
  );

  const completedCount = visibleModules.filter((m) => completedModuleIds.includes(m.id)).length;

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleModules.filter((mod) => {
      const isDone = completedModuleIds.includes(mod.id);
      if (statusFilter === 'completed' && !isDone) return false;
      if (statusFilter === 'remaining' && isDone) return false;
      if (!q) return true;
      return (
        mod.title.toLowerCase().includes(q) ||
        mod.summary.toLowerCase().includes(q) ||
        mod.tabLabel.toLowerCase().includes(q) ||
        mod.steps.some(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.instruction.toLowerCase().includes(q) ||
            s.tip.toLowerCase().includes(q)
        )
      );
    });
  }, [visibleModules, completedModuleIds, statusFilter, searchQuery]);

  return (
    <div className="space-y-8">
      {/* Header & Interactive Tour Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold rowina-title">Step-by-Step Feature Tutorials</h2>
          <p className="rowina-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-1 tabular-nums">
            Complete Walkthroughs for First-Time Users · {completedCount} of {visibleModules.length} Features Completed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onStartTourFromModule(visibleModules[0]?.id || 'portfolio')}
            className="px-5 py-3 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest rowina-pill-active flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play size={14} /> Launch Interactive Tour
          </button>
          {completedCount > 0 && (
            <button
              type="button"
              onClick={onResetProgress}
              className="px-4 py-3 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-600 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw size={13} /> Reset Progress
            </button>
          )}
        </div>
      </div>

      {/* Search & Completion Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="SEARCH TUTORIALS (E.G. QR, HEATMAP, BACKUP, INVOICE)..."
            className="w-full bg-rowina-gray border border-zinc-800 rounded-2xl pl-11 pr-4 py-3 text-xs font-semibold text-white placeholder:text-zinc-600 placeholder:rowina-mono placeholder:text-[10px] focus:border-rowina-blue outline-none"
          />
        </div>

        <div className="inline-flex bg-rowina-gray border border-zinc-800 rounded-2xl p-1 gap-1 self-start sm:self-auto">
          {(['all', 'remaining', 'completed'] as const).map((filterKey) => (
            <button
              key={filterKey}
              type="button"
              onClick={() => setStatusFilter(filterKey)}
              className={cn(
                'px-3.5 py-2 rounded-xl rowina-mono text-[10px] font-bold uppercase transition-all cursor-pointer whitespace-nowrap',
                statusFilter === filterKey
                  ? 'bg-rowina-blue text-black'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              {filterKey === 'all' ? 'All' : filterKey === 'remaining' ? 'To Do' : 'Done'}
            </button>
          ))}
        </div>
      </div>

      {/* Expandable Step-by-Step Feature Modules */}
      {filteredModules.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-zinc-800 rounded-3xl text-xs rowina-mono text-zinc-500 uppercase">
          No tutorials match your current filter
        </div>
      ) : (
        <div className="space-y-4">
          {filteredModules.map((mod) => {
            const isExpanded = expandedModuleId === mod.id;
            const isDone = completedModuleIds.includes(mod.id);

            return (
              <div
                key={mod.id}
                className={cn(
                  'bg-rowina-gray border rounded-[28px] overflow-hidden transition-colors',
                  isExpanded ? 'border-rowina-blue/40' : 'border-zinc-800'
                )}
              >
                <button
                  type="button"
                  onClick={() => setExpandedModuleId(isExpanded ? '' : mod.id)}
                  className="w-full text-left p-5 sm:p-6 flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className={cn(
                        'w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0',
                        isDone
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : 'bg-rowina-blue/10 border-rowina-blue/30 text-rowina-blue'
                      )}
                    >
                      {renderModuleIcon(mod.icon, 20)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[10px] rowina-mono text-zinc-500 uppercase tracking-widest tabular-nums">
                        <span>{mod.indexLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{mod.steps.length} Steps</span>
                        {isDone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-bold">Completed</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-white truncate mt-0.5">
                        {mod.title}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5 line-clamp-1">
                        {mod.summary}
                      </p>
                    </div>
                  </div>

                  <ChevronRight
                    size={18}
                    className={cn(
                      'text-zinc-500 transition-transform shrink-0',
                      isExpanded && 'rotate-90 text-rowina-blue'
                    )}
                  />
                </button>

                {isExpanded && (
                  <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-zinc-800/70 space-y-5">
                    <div className="space-y-3 pt-2">
                      {mod.steps.map((step, idx) => (
                        <div
                          key={step.title}
                          className="bg-rowina-black/60 border border-zinc-800/80 rounded-2xl p-4 flex items-start gap-4"
                        >
                          <span className="w-7 h-7 rounded-xl bg-rowina-blue/15 border border-rowina-blue/30 text-rowina-blue rowina-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="space-y-1.5 min-w-0">
                            <h4 className="text-sm font-bold text-white">{step.title}</h4>
                            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                              {step.instruction}
                            </p>
                            <p className="text-xs text-zinc-400 leading-relaxed pt-1">
                              <span className="rowina-mono text-[10px] font-bold text-amber-400 uppercase tracking-wider mr-1.5">
                                Tip:
                              </span>
                              {step.tip}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => onToggleComplete(mod.id, !isDone)}
                        className={cn(
                          'px-4 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest border transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap',
                          isDone
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                            : 'border-zinc-700 text-zinc-300 hover:border-white hover:text-white'
                        )}
                      >
                        <CheckCircle2 size={14} />
                        {isDone ? 'Completed' : 'Mark Feature Done'}
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onStartTourFromModule(mod.id)}
                          className="px-4 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest border border-rowina-blue/40 bg-rowina-blue/10 text-rowina-blue hover:bg-rowina-blue hover:text-black transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Play size={13} /> Step-by-Step Tour
                        </button>
                        <button
                          type="button"
                          onClick={() => onJumpToFeature(mod.tab)}
                          className="px-4 py-2.5 rounded-2xl rowina-mono text-[10px] font-bold uppercase tracking-widest border border-zinc-700 text-white hover:border-rowina-blue hover:text-rowina-blue transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          Open {mod.tabLabel} <ArrowUpRight size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
