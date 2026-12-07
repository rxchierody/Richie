import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { AdaptiveFigure } from './AdaptiveFigure';

interface StatCardProps {
  label: string;
  value: string;
  trend: number;
  inverse?: boolean;
  highlight?: "white" | "emerald" | "rose";
}

export const StatCard = ({ 
  label, 
  value, 
  trend, 
  inverse = false, 
  highlight = "white" 
}: StatCardProps) => {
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
