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
    <div className="bg-surface-card border border-surface-border rounded-xl p-5 shadow-subtle hover:border-surface-border/80 transition-all flex flex-col justify-between">
      <div className="flex items-start justify-between">
        <span className="text-xs font-medium text-navy-600 tracking-wide uppercase">{title}</span>
        <div className="p-2.5 rounded-lg bg-surface-bg border border-surface-border text-navy-700">
          {icon}
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">{value}</span>
          {badge && (
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-brand-50 text-brand-700 border border-brand-200">
              {badge}
            </span>
          )}
        </div>

        {(comparison || trendValue) && (
          <div className="flex items-center gap-1.5 mt-2.5 text-xs text-navy-600">
            {trend === 'up' && (
              <span className="flex items-center text-emerald-600 font-semibold gap-0.5">
                <TrendingUp className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {trend === 'down' && (
              <span className="flex items-center text-rose-600 font-semibold gap-0.5">
                <TrendingDown className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {trend === 'neutral' && (
              <span className="flex items-center text-navy-500 font-semibold gap-0.5">
                <Minus className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {comparison && <span className="text-navy-500">{comparison}</span>}
          </div>
        )}
      </div>
    </div>
  );
};
