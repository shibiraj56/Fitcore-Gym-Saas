import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  comparison?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  badge?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  comparison,
  trend,
  trendValue,
  badge,
}) => {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-5 shadow-subtle hover:border-brand-500/30 transition-all flex flex-col justify-between">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold text-navy-400 tracking-wide uppercase">{title}</span>
        <div className="p-2.5 rounded-lg bg-surface-elevated border border-surface-border text-brand-400">
          {icon}
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-white">{value}</span>
          {badge && (
            <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-brand-500/20 text-brand-300 border border-brand-500/30">
              {badge}
            </span>
          )}
        </div>

        {(comparison || trendValue) && (
          <div className="flex items-center gap-1.5 mt-2.5 text-xs text-navy-400">
            {trend === 'up' && (
              <span className="flex items-center text-emerald-400 font-semibold gap-0.5">
                <TrendingUp className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {trend === 'down' && (
              <span className="flex items-center text-rose-400 font-semibold gap-0.5">
                <TrendingDown className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {trend === 'neutral' && (
              <span className="flex items-center text-navy-400 font-semibold gap-0.5">
                <Minus className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {comparison && <span className="text-navy-400">{comparison}</span>}
          </div>
        )}
      </div>
    </div>
  );
};
