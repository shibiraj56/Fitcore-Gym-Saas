import React, { forwardRef, ButtonHTMLAttributes } from 'react';
import { clsx } from 'clsx';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'ghost' | 'danger' | 'premium';
  size?: 'sm' | 'md' | 'lg';
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  loading?: boolean;
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      leftIcon,
      rightIcon,
      fullWidth = false,
      loading = false,
      isLoading,
      disabled,
      className = '',
      ...props
    },
    ref
  ) => {
    const isBusy = Boolean(loading || isLoading);
    const baseStyles =
      'inline-flex items-center justify-center font-medium transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:opacity-50 disabled:cursor-not-allowed select-none cursor-pointer';

    const variantStyles = {
      primary: 'bg-[#7C3AED] text-white hover:bg-[#6D28D9] active:bg-[#5B21B6] shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:shadow-[0_2px_4px_rgba(124,58,237,0.2)]',
      outline: 'bg-white border border-[#E8EAF1] text-[#171827] hover:bg-[#F8F9FC] hover:border-[#7C3AED]/40 hover:text-[#7C3AED] shadow-[0_1px_2px_rgba(16,24,40,0.04)]',
      ghost: 'bg-transparent text-[#667085] hover:bg-[#F3EEFF] hover:text-[#7C3AED]',
      danger: 'bg-[#EF4444] text-white hover:bg-[#DC2626] active:bg-[#B91C1C] shadow-[0_1px_2px_rgba(16,24,40,0.05)]',
      premium: 'bg-[#7C3AED] text-white hover:bg-[#6D28D9] active:bg-[#5B21B6] shadow-[0_1px_2px_rgba(16,24,40,0.05)]',
    };

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs gap-1.5 h-8 rounded-lg',
      md: 'px-4 py-2 text-sm gap-2 h-10 rounded-xl',
      lg: 'px-6 py-3 text-base gap-2.5 h-12 rounded-xl',
    };

    const iconSize = {
      sm: 'w-3.5 h-3.5',
      md: 'w-4 h-4',
      lg: 'w-5 h-5',
    };

    return (
      <button
        ref={ref}
        className={clsx(
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && 'w-full',
          className
        )}
        disabled={disabled || isBusy}
        aria-busy={isBusy}
        {...props}
      >
        {isBusy ? (
          <svg
            className={clsx('animate-spin', iconSize[size])}
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        ) : leftIcon ? (
          <span className={clsx('flex-shrink-0', iconSize[size])} aria-hidden="true">
            {leftIcon}
          </span>
        ) : null}
        <span className="truncate">{children}</span>
        {!isBusy && rightIcon && (
          <span className={clsx('flex-shrink-0', iconSize[size])} aria-hidden="true">
            {rightIcon}
          </span>
        )}
        {variant === 'premium' && (
          <span
            className="absolute inset-0 bg-[var(--premium-shimmer)] bg-[length:200%_100%] opacity-20 pointer-events-none"
            style={{ animation: 'shimmer 3s linear infinite' }}
            aria-hidden="true"
          />
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';