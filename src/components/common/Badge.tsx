import React from 'react';
import { clsx } from 'clsx';

export type BadgeVariant =
  | 'active'
  | 'inactive'
  | 'paid'
  | 'pending'
  | 'expired'
  | 'expiring'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'neutral'
  | 'cancelled'
  | 'refunded'
  | 'renewed'
  | 'superseded'
  | 'replaced'
  | 'checked_in'
  | 'checked_out';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  dot?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  active: 'bg-[#ECFDF5] text-[#027A48] border-[#A7F3D0]',
  inactive: 'bg-[#F8F9FC] text-[#475467] border-[#E8EAF1]',
  paid: 'bg-[#ECFDF5] text-[#027A48] border-[#A7F3D0]',
  pending: 'bg-[#FFFBEB] text-[#B54708] border-[#FDE68A]',
  expired: 'bg-[#FEF2F2] text-[#B42318] border-[#FECDCA]',
  expiring: 'bg-[#FFFBEB] text-[#B54708] border-[#FDE68A]',
  success: 'bg-[#ECFDF5] text-[#027A48] border-[#A7F3D0]',
  warning: 'bg-[#FFFBEB] text-[#B54708] border-[#FDE68A]',
  error: 'bg-[#FEF2F2] text-[#B42318] border-[#FECDCA]',
  info: 'bg-[#EFF6FF] text-[#175CD3] border-[#BFDBFE]',
  neutral: 'bg-[#F8F9FC] text-[#344054] border-[#E8EAF1]',
  cancelled: 'bg-[#F8F9FC] text-[#667085] border-[#E8EAF1]',
  refunded: 'bg-[#F8F9FC] text-[#667085] border-[#E8EAF1]',
  renewed: 'bg-[#F3EEFF] text-[#6D28D9] border-[#DDD6FE]',
  superseded: 'bg-[#F8F9FC] text-[#667085] border-[#E8EAF1]',
  replaced: 'bg-[#F8F9FC] text-[#667085] border-[#E8EAF1]',
  checked_in: 'bg-[#ECFDF5] text-[#027A48] border-[#A7F3D0]',
  checked_out: 'bg-[#F3EEFF] text-[#6D28D9] border-[#DDD6FE]',
};

const sizeStyles = {
  sm: 'px-2 py-0.5 text-[11px] font-medium gap-1',
  md: 'px-2.5 py-0.5 text-xs font-medium gap-1.5',
};

const dotColors: Record<BadgeVariant, string> = {
  active: 'bg-[#12B76A]',
  inactive: 'bg-[#98A2B3]',
  paid: 'bg-[#12B76A]',
  pending: 'bg-[#F79009]',
  expired: 'bg-[#F04438]',
  expiring: 'bg-[#F79009]',
  success: 'bg-[#12B76A]',
  warning: 'bg-[#F79009]',
  error: 'bg-[#F04438]',
  info: 'bg-[#2E90FA]',
  neutral: 'bg-[#98A2B3]',
  cancelled: 'bg-[#98A2B3]',
  refunded: 'bg-[#98A2B3]',
  renewed: 'bg-[#7C3AED]',
  superseded: 'bg-[#98A2B3]',
  replaced: 'bg-[#98A2B3]',
  checked_in: 'bg-[#12B76A]',
  checked_out: 'bg-[#7C3AED]',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  dot = false,
  className = '',
  ...props
}) => {
  // Present superseded status as 'Replaced' in UI per design specifications
  const displayChildren =
    typeof children === 'string' && children.trim().toLowerCase() === 'superseded'
      ? 'Replaced'
      : children;

  return (
    <span
      className={clsx(
        'inline-flex items-center font-semibold border rounded-full transition-colors',
        variantStyles[variant] || variantStyles.neutral,
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={clsx('w-1.5 h-1.5 rounded-full flex-shrink-0', dotColors[variant] || dotColors.neutral)}
          aria-hidden="true"
        />
      )}
      {displayChildren}
    </span>
  );
};

// Status Pill - larger badge for table status columns
export interface StatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  status:
    | 'active'
    | 'inactive'
    | 'paid'
    | 'pending'
    | 'expired'
    | 'expiring'
    | 'renewed'
    | 'superseded'
    | 'replaced';
  size?: 'sm' | 'md';
}

export const StatusPill: React.FC<StatusPillProps> = ({
  status,
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const label =
    children ||
    (status === 'superseded'
      ? 'Replaced'
      : status.charAt(0).toUpperCase() + status.slice(1));
  return (
    <Badge variant={status as any} size={size} className={className} {...props}>
      {label}
    </Badge>
  );
};