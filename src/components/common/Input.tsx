import React, { InputHTMLAttributes, forwardRef } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, rightIcon, rightElement, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-semibold text-navy-700">
            {label}
            {props.required && <span className="text-rose-500 ml-0.5">*</span>}
          </label>
        )}
        <div className="relative rounded-lg shadow-subtle flex items-center">
          {leftIcon && (
            <div className="absolute left-3 pointer-events-none text-navy-400 flex items-center">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            className={`w-full rounded-lg border bg-surface-elevated px-3.5 py-2 text-sm text-navy-50 placeholder:text-navy-400 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 disabled:bg-surface-hover disabled:text-navy-400 ${
              leftIcon ? 'pl-9' : ''
            } ${rightIcon || rightElement ? 'pr-10' : ''} ${
              error ? 'border-rose-500/80 focus:ring-rose-500/40 focus:border-rose-500' : 'border-surface-border'
            } ${className}`}
            {...props}
          />
          {rightIcon && !rightElement && (
            <div className="absolute right-3 pointer-events-none text-navy-400 flex items-center">
              {rightIcon}
            </div>
          )}
          {rightElement && (
            <div className="absolute right-2.5 flex items-center">
              {rightElement}
            </div>
          )}
        </div>
        {error ? (
          <p className="text-xs text-rose-600 font-medium">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-navy-500">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
