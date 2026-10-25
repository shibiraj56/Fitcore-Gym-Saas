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
    active: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60',
    paid: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60',
    expiring: 'bg-amber-50 text-amber-700 border border-amber-200/60',
    pending: 'bg-amber-50 text-amber-700 border border-amber-200/60',
    expired: 'bg-rose-50 text-rose-700 border border-rose-200/60',
    inactive: 'bg-slate-100 text-slate-600 border border-slate-200',
    refunded: 'bg-purple-50 text-purple-700 border border-purple-200/60',
    cancelled: 'bg-slate-100 text-slate-600 border border-slate-200 line-through',
    neutral: 'bg-surface-hover text-navy-700 border border-surface-border',
    primary: 'bg-emerald-500/10 text-brand-700 border border-brand-500/20',
  };

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full capitalize select-none ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
};
