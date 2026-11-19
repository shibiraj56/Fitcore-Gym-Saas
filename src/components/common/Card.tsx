import React, { HTMLAttributes, forwardRef } from 'react';
import { clsx } from 'clsx';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  footer?: React.ReactNode;
  noPadding?: boolean;
  variant?: 'default' | 'elevated' | 'outlined' | 'premium';
  hoverable?: boolean;
  overflowHidden?: boolean;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      children,
      title,
      subtitle,
      action,
      footer,
      noPadding = false,
      variant = 'default',
      hoverable = false,
      overflowHidden = true,
      className = '',
      ...props
    },
    ref
  ) => {
    const variantStyles = {
      default: 'bg-white border border-[#E8EAF1] shadow-[0_1px_3px_rgba(16,24,40,0.05)]',
      elevated: 'bg-white border border-[#E8EAF1] shadow-[0_4px_14px_rgba(16,24,40,0.07)]',
      outlined: 'bg-white border border-[#E8EAF1]',
      premium: 'bg-white border border-[#DDD6FE] shadow-[0_4px_16px_rgba(124,58,237,0.08)] relative overflow-hidden',
    };

    const hoverStyles = hoverable
      ? 'transition-all duration-200 hover:border-[#7C3AED]/40 hover:shadow-[0_8px_24px_rgba(16,24,40,0.08)] hover:-translate-y-0.5'
      : '';

    const premiumShimmer = variant === 'premium' ? (
      <div
        className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#7C3AED] via-[#A78BFA] to-[#7C3AED]"
        aria-hidden="true"
      />
    ) : null;

    return (
      <div
        ref={ref}
        className={clsx(
          'rounded-xl',
          overflowHidden && 'overflow-hidden',
          variantStyles[variant],
          hoverStyles,
          className
        )}
        {...props}
      >
        {premiumShimmer}
        {(title || subtitle || action) && (
          <div className="relative flex items-center justify-between px-5 py-3.5 border-b border-[#E8EAF1] bg-[#FAFAFC]">
            <div>
              {title && (
                <h3 className="text-sm sm:text-base font-semibold text-[#171827] leading-tight">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-[#667085] mt-0.5">{subtitle}</p>
              )}
            </div>
            {action && <div className="flex items-center gap-2">{action}</div>}
          </div>
        )}
        <div className={clsx(noPadding ? '' : 'p-5 sm:p-6', 'relative')}>{children}</div>
        {footer && (
          <div className="relative px-5 py-3 border-t border-[#E8EAF1] bg-[#FAFAFC] flex items-center justify-between text-[#667085] text-xs">
            {footer}
          </div>
        )}
      </div>
    );
  }
);

Card.displayName = 'Card';