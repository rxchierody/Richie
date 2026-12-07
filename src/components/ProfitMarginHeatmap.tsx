import React, { useMemo, useState, useEffect } from 'react';
import { format, parseISO, subDays, startOfDay, isValid } from 'date-fns';
import { TrendingUp, TrendingDown, ArrowUpRight } from 'lucide-react';
import { Product, Sale } from '../types';
import { cn, round } from '../lib/utils';

type HeatmapScope = 'all' | '30d' | 'date';
type HeatmapSort = 'margin' | 'profit';

interface ProfitMarginHeatmapProps {
  products: Product[];
  sales: Sale[];
  reportDate: string;
  f: (amount: number) => string;
  onSelectProduct: (productId: string) => void;
}

interface ProductMarginEntry {
  product: Product;
  unitsSold: number;
  revenue: number;
  cogs: number;
  netProfit: number;
  marginPct: number;
  unitMargin: number;
  hasRealizedSales: boolean;
}

function readStoredPref<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const val = window.localStorage.getItem(key) as T | null;
    if (val && allowed.includes(val)) return val;
  } catch {
    // Ignore storage read restrictions
  }
  return fallback;
}

const ProfitMarginHeatmap: React.FC<ProfitMarginHeatmapProps> = ({
  products,
  sales,
  reportDate,
  f,
  onSelectProduct,
}) => {
  const [scope, setScope] = useState<HeatmapScope>(() =>
    readStoredPref<HeatmapScope>('rowina_heatmap_scope', 'all', ['all', '30d', 'date'])
  );
  const [sortBy, setSortBy] = useState<HeatmapSort>(() =>
    readStoredPref<HeatmapSort>('rowina_heatmap_sort', 'margin', ['margin', 'profit'])
  );

  useEffect(() => {
    try {
      window.localStorage.setItem('rowina_heatmap_scope', scope);
    } catch {
      // Ignore storage write restrictions
    }
  }, [scope]);

  useEffect(() => {
    try {
      window.localStorage.setItem('rowina_heatmap_sort', sortBy);
    } catch {
      // Ignore storage write restrictions
    }
  }, [sortBy]);

  const scopedSales = useMemo(() => {
    if (scope === 'date') {
      return sales.filter((s) => s.date === reportDate);
    }
    if (scope === '30d') {
      const cutoff = startOfDay(subDays(new Date(), 30));
      return sales.filter((s) => {
        const parsed = parseISO(s.date);
        return isValid(parsed) && parsed >= cutoff;
      });
    }
    return sales;
  }, [sales, scope, reportDate]);

  const entries = useMemo<ProductMarginEntry[]>(() => {
    const salesByProduct = new Map<
      string,
      { unitsSold: number; revenue: number; cogs: number }
    >();

    for (const s of scopedSales) {
      const product = products.find((p) => p.id === s.productId);
      const buyCost = s.buyingPrice ?? product?.buyingPrice ?? 0;
      const rev = s.quantity * s.sellingPrice - s.discount;
      const cost = s.quantity * buyCost;
      const current = salesByProduct.get(s.productId) || {
        unitsSold: 0,
        revenue: 0,
        cogs: 0,
      };
      current.unitsSold += s.quantity;
      current.revenue += rev;
      current.cogs += cost;
      salesByProduct.set(s.productId, current);
    }

    const mapped = products.map((product) => {
      const agg = salesByProduct.get(product.id);
      const unitMargin = round(product.sellingPrice - product.buyingPrice);
      const catalogMargin =
        product.sellingPrice > 0
          ? round(((product.sellingPrice - product.buyingPrice) / product.sellingPrice) * 100, 1)
          : 0;

      if (agg && agg.unitsSold > 0) {
        const revenue = round(agg.revenue);
        const cogs = round(agg.cogs);
        const netProfit = round(revenue - cogs);
        const marginPct =
          revenue > 0 ? round((netProfit / revenue) * 100, 1) : catalogMargin;

        return {
          product,
          unitsSold: agg.unitsSold,
          revenue,
          cogs,
          netProfit,
          marginPct,
          unitMargin,
          hasRealizedSales: true,
        };
      }

      return {
        product,
        unitsSold: 0,
        revenue: 0,
        cogs: 0,
        netProfit: 0,
        marginPct: catalogMargin,
        unitMargin,
        hasRealizedSales: false,
      };
    });

    return mapped.sort((a, b) => {
      if (sortBy === 'profit') {
        if (b.netProfit !== a.netProfit) return b.netProfit - a.netProfit;
        return b.marginPct - a.marginPct;
      }
      if (b.marginPct !== a.marginPct) return b.marginPct - a.marginPct;
      return b.netProfit - a.netProfit;
    });
  }, [products, scopedSales, sortBy]);

  const { mostProfitable, leastProfitable, topFiveEntries, totalRankedCount } = useMemo(() => {
    if (entries.length === 0) {
      return { mostProfitable: null, leastProfitable: null, topFiveEntries: [] as ProductMarginEntry[], totalRankedCount: 0 };
    }
    const pool = entries.some((e) => e.hasRealizedSales)
      ? entries.filter((e) => e.hasRealizedSales)
      : entries;

    const sortedByProfitability = [...pool].sort((a, b) => {
      if (sortBy === 'profit') {
        if (b.netProfit !== a.netProfit) return b.netProfit - a.netProfit;
        return b.marginPct - a.marginPct;
      }
      if (b.marginPct !== a.marginPct) return b.marginPct - a.marginPct;
      return b.netProfit - a.netProfit;
    });

    return {
      mostProfitable: sortedByProfitability[0] || null,
      leastProfitable:
        sortedByProfitability.length > 1
          ? sortedByProfitability[sortedByProfitability.length - 1]
          : null,
      topFiveEntries: sortedByProfitability.slice(0, 5),
      totalRankedCount: sortedByProfitability.length,
    };
  }, [entries, sortBy]);

  const getCellStyle = (marginPct: number, hasRealizedSales: boolean) => {
    const dimClass = hasRealizedSales ? '' : 'opacity-80';
    if (marginPct < 0) {
      return {
        card: cn('bg-rose-500/20 border-rose-500/50 hover:border-rose-400', dimClass),
        text: 'text-rose-400',
        tier: 'LOSS',
      };
    }
    if (marginPct < 15) {
      return {
        card: cn('bg-amber-500/15 border-amber-500/40 hover:border-amber-400', dimClass),
        text: 'text-amber-400',
        tier: 'LOW',
      };
    }
    if (marginPct < 30) {
      return {
        card: cn('bg-rowina-blue/15 border-rowina-blue/40 hover:border-rowina-blue', dimClass),
        text: 'text-rowina-blue',
        tier: 'MODERATE',
      };
    }
    if (marginPct < 50) {
      return {
        card: cn('bg-emerald-500/15 border-emerald-500/40 hover:border-emerald-400', dimClass),
        text: 'text-emerald-400',
        tier: 'STRONG',
      };
    }
    return {
      card: cn('bg-emerald-500/30 border-emerald-500/60 hover:border-emerald-400', dimClass),
      text: 'text-emerald-400',
      tier: 'HIGH YIELD',
    };
  };

  const formattedReportDate = useMemo(() => {
    const parsed = parseISO(reportDate);
    return isValid(parsed) ? format(parsed, 'MMM dd') : reportDate;
  }, [reportDate]);

  return (
    <div className="bg-rowina-gray border border-zinc-800 p-6 sm:p-7 rounded-[32px] space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="rowina-mono text-xs font-bold text-rowina-blue uppercase tracking-widest">
            Product Profit Margin Heatmap
          </h3>
          <p className="text-xs text-zinc-500 mt-1">
            Showing the top 5 most profitable items alongside your #1 lead and least profitable product.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-rowina-black border border-zinc-800 rounded-2xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={cn(
                'px-3 py-1.5 rounded-xl rowina-mono text-[10px] font-bold uppercase transition-all cursor-pointer whitespace-nowrap',
                scope === 'all'
                  ? 'bg-rowina-blue text-black'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              ALL TIME
            </button>
            <button
              type="button"
              onClick={() => setScope('30d')}
              className={cn(
                'px-3 py-1.5 rounded-xl rowina-mono text-[10px] font-bold uppercase transition-all cursor-pointer whitespace-nowrap',
                scope === '30d'
                  ? 'bg-rowina-blue text-black'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              30 DAYS
            </button>
            <button
              type="button"
              onClick={() => setScope('date')}
              className={cn(
                'px-3 py-1.5 rounded-xl rowina-mono text-[10px] font-bold uppercase transition-all cursor-pointer whitespace-nowrap',
                scope === 'date'
                  ? 'bg-rowina-blue text-black'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              {formattedReportDate}
            </button>
          </div>

          <div className="inline-flex bg-rowina-black border border-zinc-800 rounded-2xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setSortBy('margin')}
              className={cn(
                'px-3 py-1.5 rounded-xl rowina-mono text-[10px] font-bold uppercase transition-all cursor-pointer whitespace-nowrap',
                sortBy === 'margin'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-500 hover:text-white'
              )}
            >
              BY MARGIN %
            </button>
            <button
              type="button"
              onClick={() => setSortBy('profit')}
              className={cn(
                'px-3 py-1.5 rounded-xl rowina-mono text-[10px] font-bold uppercase transition-all cursor-pointer whitespace-nowrap',
                sortBy === 'profit'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-500 hover:text-white'
              )}
            >
              BY NET PROFIT
            </button>
          </div>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="text-center py-10 text-[10px] rowina-mono text-zinc-600 border border-dashed border-zinc-800 rounded-2xl uppercase">
          Add products in Store to view product-level profit margins
        </div>
      ) : (
        <>
          {/* 1 Lead Most Profitable & 1 Least Profitable Spotlight */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mostProfitable && (
              <button
                type="button"
                onClick={() => onSelectProduct(mostProfitable.product.id)}
                className="text-left bg-emerald-500/10 border border-emerald-500/30 hover:border-emerald-400 rounded-2xl p-4 transition-all cursor-pointer group min-w-0 overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rowina-mono text-[10px] font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                    <TrendingUp size={13} /> Lead Most Profitable (1)
                  </span>
                  <ArrowUpRight
                    size={14}
                    className="text-emerald-400 opacity-70 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                  />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-3">
                  <p className="text-base font-bold text-white truncate">
                    {mostProfitable.product.name}
                  </p>
                  <span className="text-xl font-bold text-emerald-400 tabular-nums shrink-0">
                    {mostProfitable.marginPct.toFixed(1)}%
                  </span>
                </div>
                <p className="rowina-mono text-[10px] text-zinc-400 mt-1 tabular-nums truncate">
                  {mostProfitable.hasRealizedSales
                    ? `NET PROFIT: ${f(mostProfitable.netProfit)} • ${mostProfitable.unitsSold} SOLD`
                    : `UNIT MARGIN: ${f(mostProfitable.unitMargin)} • CATALOG ESTIMATE`}
                </p>
              </button>
            )}

            {leastProfitable && (
              <button
                type="button"
                onClick={() => onSelectProduct(leastProfitable.product.id)}
                className={cn(
                  'text-left rounded-2xl p-4 border transition-all cursor-pointer group min-w-0 overflow-hidden',
                  leastProfitable.marginPct < 15
                    ? 'bg-rose-500/10 border-rose-500/30 hover:border-rose-400'
                    : 'bg-amber-500/10 border-amber-500/30 hover:border-amber-400'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'rowina-mono text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5',
                      leastProfitable.marginPct < 15 ? 'text-rose-400' : 'text-amber-400'
                    )}
                  >
                    <TrendingDown size={13} /> Least Profitable (1)
                  </span>
                  <ArrowUpRight
                    size={14}
                    className={cn(
                      'opacity-70 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform',
                      leastProfitable.marginPct < 15 ? 'text-rose-400' : 'text-amber-400'
                    )}
                  />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-3">
                  <p className="text-base font-bold text-white truncate">
                    {leastProfitable.product.name}
                  </p>
                  <span
                    className={cn(
                      'text-xl font-bold tabular-nums shrink-0',
                      leastProfitable.marginPct < 15 ? 'text-rose-400' : 'text-amber-400'
                    )}
                  >
                    {leastProfitable.marginPct.toFixed(1)}%
                  </span>
                </div>
                <p className="rowina-mono text-[10px] text-zinc-400 mt-1 tabular-nums truncate">
                  {leastProfitable.hasRealizedSales
                    ? `NET PROFIT: ${f(leastProfitable.netProfit)} • ${leastProfitable.unitsSold} SOLD`
                    : `UNIT MARGIN: ${f(leastProfitable.unitMargin)} • CATALOG ESTIMATE`}
                </p>
              </button>
            )}
          </div>

          {/* Top 5 Most Profitable Heatmap Tiles */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="rowina-mono text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                Top 5 Most Profitable Items
              </span>
              <span className="rowina-mono text-[9px] text-zinc-500 uppercase">
                SHOWING {topFiveEntries.length} OF {totalRankedCount}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {topFiveEntries.map((entry, idx) => {
                const style = getCellStyle(entry.marginPct, entry.hasRealizedSales);
                const isMost = mostProfitable?.product.id === entry.product.id;

                return (
                  <button
                    key={entry.product.id}
                    type="button"
                    onClick={() => onSelectProduct(entry.product.id)}
                    className={cn(
                      'text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between min-h-[116px] min-w-0 overflow-hidden',
                      style.card,
                      isMost && 'ring-1 ring-emerald-400/60'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {entry.product.name}
                      </p>
                      <span
                        className={cn(
                          'rowina-mono text-[8px] font-bold uppercase shrink-0',
                          isMost ? 'text-emerald-400' : 'text-zinc-400'
                        )}
                      >
                        {isMost ? '#1 LEAD' : `#${idx + 1}`}
                      </span>
                    </div>

                    <div className="my-2">
                      <p className={cn('text-2xl font-bold tracking-tight tabular-nums whitespace-nowrap', style.text)}>
                        {entry.marginPct.toFixed(1)}%
                      </p>
                      <p className="rowina-mono text-[9px] text-zinc-400 uppercase mt-0.5 truncate">
                        {entry.hasRealizedSales ? `${entry.unitsSold} SOLD` : 'CATALOG EST.'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-zinc-800/40 flex items-center justify-between gap-2 min-w-0">
                      <span className="rowina-mono text-[9px] text-zinc-400 tabular-nums truncate">
                        {entry.hasRealizedSales
                          ? f(entry.netProfit)
                          : `${f(entry.unitMargin)}/u`}
                      </span>
                      <span className="rowina-mono text-[8px] text-zinc-500 uppercase shrink-0 truncate max-w-[45%]">
                        {entry.product.category}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Margin Heat Scale Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800/70">
            <span className="rowina-mono text-[9px] text-zinc-500 uppercase tracking-widest">
              Margin Heat Scale
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[9px] rowina-mono text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/40 border border-rose-500/60" />
                &lt;0% LOSS
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/35 border border-amber-500/50" />
                0–15% LOW
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rowina-blue/35 border border-rowina-blue/50" />
                15–30% MODERATE
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/30 border border-emerald-500/50" />
                30–50% STRONG
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/50 border border-emerald-500/80" />
                50%+ HIGH
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ProfitMarginHeatmap;
