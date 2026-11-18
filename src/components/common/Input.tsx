import React, { forwardRef, InputHTMLAttributes, TextareaHTMLAttributes, useId } from 'react';
import { clsx } from 'clsx';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  hint?: string;
  helperText?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      helperText,
      error,
      leftIcon,
      rightIcon,
      rightElement,
      size = 'md',
      fullWidth = true,
      className = '',
      id: providedId,
      required,
      disabled,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const id = providedId || generatedId;
    const effectiveHint = hint || helperText;
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const describedBy = [error && errorId, effectiveHint && hintId].filter(Boolean).join(' ') || undefined;

    const baseInputStyles =
      'w-full bg-white border text-[#171827] transition-all duration-150 ease-out placeholder:text-[#98A2B3] disabled:opacity-50 disabled:bg-[#F8F9FC] disabled:cursor-not-allowed shadow-[0_1px_2px_rgba(16,24,40,0.04)]';

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs rounded-lg h-8',
      md: 'px-3.5 py-2 text-sm rounded-lg h-10',
      lg: 'px-4 py-2.5 text-base rounded-xl h-12',
    };

    const iconSize = {
      sm: 'w-4 h-4',
      md: 'w-4 h-4',
      lg: 'w-5 h-5',
    };

    const stateStyles = error
      ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-2 focus:ring-[#EF4444]/20'
      : 'border-[#E8EAF1] hover:border-[#D0D5DD] focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15';

    const focusStyles = 'focus:outline-none';

    return (
      <div className={clsx('w-full', fullWidth && 'w-full', className)}>
        {label && (
          <label
            htmlFor={id}
            className="block text-xs font-semibold text-[#344054] mb-1.5"
          >
            {label}
            {required && (
              <span className="text-[#EF4444] ml-1" aria-hidden="true">*</span>
            )}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div
              className={clsx(
                'absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none',
                iconSize[size]
              )}
              aria-hidden="true"
            >
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={id}
            className={clsx(
              baseInputStyles,
              sizeStyles[size],
              stateStyles,
              focusStyles,
              leftIcon && 'pl-10',
              (rightIcon || rightElement) && 'pr-10'
            )}
            aria-describedby={describedBy}
            aria-invalid={error ? 'true' : 'false'}
            aria-required={required}
            disabled={disabled}
            {...props}
          />
          {rightIcon && (
            <div
              className={clsx(
                'absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none',
                iconSize[size]
              )}
              aria-hidden="true"
            >
              {rightIcon}
            </div>
          )}
          {rightElement && (
            <div
              className={clsx(
                'absolute right-3 top-1/2 -translate-y-1/2',
                iconSize[size]
              )}
            >
              {rightElement}
            </div>
          )}
          {error && (
            <svg
              className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--error-main)] pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          )}
        </div>
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-[var(--error-text)] flex items-center gap-1" role="alert">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {error}
          </p>
        )}
        {effectiveHint && !error && (
          <p id={hintId} className="mt-1.5 text-xs text-[var(--text-muted)]">
            {effectiveHint}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

// Textarea component
export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'> {
  label?: string;
  hint?: string;
  helperText?: string;
  error?: string;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  rows?: number;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      hint,
      helperText,
      error,
      size = 'md',
      fullWidth = true,
      rows = 3,
      className = '',
      id: providedId,
      required,
      disabled,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const id = providedId || generatedId;
    const effectiveHint = hint || helperText;
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const describedBy = [error && errorId, effectiveHint && hintId].filter(Boolean).join(' ') || undefined;

    const baseStyles =
      'w-full bg-white border text-[#171827] transition-all duration-150 ease-out placeholder:text-[#98A2B3] disabled:opacity-50 disabled:bg-[#F8F9FC] disabled:cursor-not-allowed resize-y min-h-[80px] shadow-[0_1px_2px_rgba(16,24,40,0.04)]';

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs rounded-lg',
      md: 'px-3.5 py-2 text-sm rounded-lg',
      lg: 'px-4 py-2.5 text-base rounded-xl',
    };

    const stateStyles = error
      ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-2 focus:ring-[#EF4444]/20'
      : 'border-[#E8EAF1] hover:border-[#D0D5DD] focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15';

    const focusStyles = 'focus:outline-none';

    return (
      <div className={clsx('w-full', fullWidth && 'w-full', className)}>
        {label && (
          <label
            htmlFor={id}
            className="block text-xs font-semibold text-[#344054] mb-1.5"
          >
            {label}
            {required && (
              <span className="text-[#EF4444] ml-1" aria-hidden="true">*</span>
            )}
          </label>
        )}
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          className={clsx(baseStyles, sizeStyles[size], stateStyles, focusStyles)}
          aria-describedby={describedBy}
          aria-invalid={error ? 'true' : 'false'}
          aria-required={required}
          disabled={disabled}
          {...props}
        />
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-[var(--error-text)] flex items-center gap-1" role="alert">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {error}
          </p>
        )}
        {effectiveHint && !error && (
          <p id={hintId} className="mt-1.5 text-xs text-[var(--text-muted)]">
            {effectiveHint}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';