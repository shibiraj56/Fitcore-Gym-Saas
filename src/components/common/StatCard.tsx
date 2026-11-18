import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { clsx } from 'clsx';

export interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  comparison?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  badge?: string;
  variant?: 'default' | 'premium';
  animate?: boolean;
}

export const StatCard = forwardRef<HTMLDivElement, StatCardProps>(
  (
    {
      title,
      value,
      icon,
      comparison,
      trend,
      trendValue,
      badge,
      variant = 'default',
      animate = true,
    },
    ref
  ) => {
    const [displayValue, setDisplayValue] = useState(0);
    const hasAnimated = useRef(false);
    const numericValue = typeof value === 'number' ? value : parseFloat(String(value).replace(/[^0-9.-]/g, '')) || 0;

    const variantStyles = {
      default: 'bg-white border border-[#E8EAF1] shadow-[0_1px_3px_rgba(16,24,40,0.05)] hover:border-[#7C3AED]/40 hover:shadow-[0_4px_12px_rgba(16,24,40,0.06)]',
      premium: 'bg-white border border-[#DDD6FE] shadow-[0_4px_16px_rgba(124,58,237,0.08)] relative overflow-hidden',
    };

    const premiumShimmer = variant === 'premium' ? (
      <div
        className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#7C3AED] via-[#A78BFA] to-[#7C3AED]"
        aria-hidden="true"
      />
    ) : null;

    // Animate number counter on mount
    useEffect(() => {
      if (!animate || hasAnimated.current) {
        setDisplayValue(numericValue);
        return;
      }

      hasAnimated.current = true;
      const duration = 1000; // 1 second
      const startTime = performance.now();

      const step = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Ease out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(Math.floor(numericValue * eased));

        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          setDisplayValue(numericValue);
        }
      };

      requestAnimationFrame(step);
    }, [numericValue, animate]);

    // Format the display value with same formatting as original
    const formattedValue = typeof value === 'string' && value.includes('₹')
      ? `₹${displayValue.toLocaleString('en-IN')}`
      : typeof value === 'string' && value.includes('%')
      ? `${displayValue}%`
      : typeof value === 'string'
      ? value.replace(/\d+/, displayValue.toLocaleString('en-IN'))
      : displayValue.toLocaleString('en-IN');

    return (
      <div ref={ref} className={clsx('relative rounded-xl p-5 transition-all', variantStyles[variant])}>
      {premiumShimmer}
      <div className="relative flex items-start justify-between">
        <span className="text-xs font-semibold text-[#667085] tracking-wider uppercase">{title}</span>
        <div className="relative p-2.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1] text-[#7C3AED]">
          {icon}
        </div>
      </div>

      <div className="relative mt-4">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171827]">{formattedValue}</span>
          {badge && (
            <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-[#F3EEFF] text-[#7C3AED] border border-[#DDD6FE]">
              {badge}
            </span>
          )}
        </div>

        {(comparison || trendValue) && (
          <div className="flex items-center gap-1.5 mt-2.5 text-xs text-[var(--text-muted)]">
            {trend === 'up' && (
              <span className="flex items-center text-[var(--success-main)] font-semibold gap-0.5">
                <TrendingUp className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {trend === 'down' && (
              <span className="flex items-center text-[var(--error-main)] font-semibold gap-0.5">
                <TrendingDown className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {trend === 'neutral' && (
              <span className="flex items-center text-[var(--text-muted)] font-semibold gap-0.5">
                <Minus className="w-3.5 h-3.5" />
                {trendValue}
              </span>
            )}
            {comparison && <span className="text-[var(--text-muted)]">{comparison}</span>}
          </div>
        )}
      </div>
    </div>
  );
});

StatCard.displayName = 'StatCard';

// Mini Stat Card - for compact layouts
export interface MiniStatCardProps {
  label: string;
  value: string | number;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  icon?: React.ReactNode;
}

export const MiniStatCard: React.FC<MiniStatCardProps> = ({
  label,
  value,
  trend,
  trendValue,
  icon,
}) => {
  return (
    <div className="p-4 bg-white border border-[#E8EAF1] rounded-xl shadow-[0_1px_3px_rgba(16,24,40,0.05)]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#667085] tracking-wider uppercase">{label}</span>
        {icon && <span className="text-[#7C3AED]">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-xl font-extrabold text-[#171827]">{value}</span>
        {trend && trendValue && (
          <span className={clsx(
            'flex items-center text-xs font-semibold gap-0.5',
            trend === 'up' && 'text-[var(--success-main)]',
            trend === 'down' && 'text-[var(--error-main)]',
            trend === 'neutral' && 'text-[var(--text-muted)]'
          )}>
            {trend === 'up' && <TrendingUp className="w-3 h-3" />}
            {trend === 'down' && <TrendingDown className="w-3 h-3" />}
            {trend === 'neutral' && <Minus className="w-3 h-3" />}
            {trendValue}
          </span>
        )}
      </div>
    </div>
  );
};