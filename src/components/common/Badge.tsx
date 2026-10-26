import React from 'react';

export type BadgeVariant =
  | 'active'
  | 'expiring'
  | 'expired'
  | 'inactive'
  | 'paid'
  | 'pending'
  | 'refunded'
  | 'cancelled'
  | 'neutral'
  | 'primary';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'sm',
  className = '',
}) => {
  const sizeClasses = {
    sm: 'text-xs px-2.5 py-0.5 font-medium',
    md: 'text-xs px-3 py-1 font-semibold',
  };

  const variantClasses = {
    active: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30',
    paid: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30',
    expiring: 'bg-amber-500/10 text-amber-400 border border-amber-500/30',
    pending: 'bg-amber-500/10 text-amber-400 border border-amber-500/30',
    expired: 'bg-rose-500/10 text-rose-400 border border-rose-500/30',
    inactive: 'bg-surface-elevated text-navy-400 border border-surface-border',
    refunded: 'bg-brand-500/10 text-brand-300 border border-brand-500/30',
    cancelled: 'bg-surface-elevated text-navy-400 border border-surface-border line-through',
    neutral: 'bg-surface-hover text-navy-200 border border-surface-border',
    primary: 'bg-brand-500/15 text-brand-300 border border-brand-500/30 shadow-violet-subtle',
  };

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full capitalize select-none ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
};
