import React, { forwardRef, SelectHTMLAttributes, useId, useRef, useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  icon?: React.ReactNode;
}

export type SelectChangeEventHandler = (e: React.ChangeEvent<HTMLSelectElement> | { target: { value: string; name?: string } } | any) => void;

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'children' | 'onChange'> {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  searchable?: boolean;
  clearable?: boolean;
  onChange?: SelectChangeEventHandler;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      hint,
      error,
      options,
      placeholder,
      size = 'md',
      fullWidth = true,
      searchable = false,
      clearable = false,
      className = '',
      id: providedId,
      required,
      disabled,
      onChange,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const id = providedId || generatedId;
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;
    const [isOpen, setIsOpen] = useState(false);
    const selectRef = useRef<HTMLDivElement>(null);
    const value = props.value as string || '';

    const notifyChange = (val: string) => {
      if (!onChange) return;
      const synthetic = {
        target: { value: val, name: props.name },
        currentTarget: { value: val, name: props.name },
        value: val,
        toString: () => val,
      };
      onChange(synthetic as any);
    };

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs rounded-lg h-8',
      md: 'px-3.5 py-2 text-sm rounded-lg h-10',
      lg: 'px-4 py-2.5 text-base rounded-xl h-12',
    };

    const stateStyles = error
      ? 'border-[#EF4444] text-[#171827] focus:border-[#EF4444] focus:ring-2 focus:ring-[#EF4444]/20'
      : 'border-[#E8EAF1] text-[#171827] hover:border-[#D0D5DD] focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15';

    // Find selected option for display
    const selectedOption = options.find(opt => opt.value === value);

    useEffect(() => {
      const handleClickOutside = (e: MouseEvent) => {
        if (selectRef.current && !selectRef.current.contains(e.target as Node)) {
          setIsOpen(false);
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    if (searchable) {
      // Searchable select with custom dropdown
      return (
        <div className={clsx('w-full', fullWidth && 'w-full', className)} ref={selectRef}>
          {label && (
            <label
              htmlFor={id}
              className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
            >
              {label}
              {required && <span className="text-[var(--error-main)] ml-1" aria-hidden="true">*</span>}
            </label>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className={clsx(
                'w-full text-left bg-[var(--bg-elevated)] transition-all duration-150 ease-out placeholder:text-[var(--text-muted)] disabled:opacity-50 disabled:cursor-not-allowed',
                sizeStyles[size],
                stateStyles,
                'focus:outline-none focus:ring-2 focus:ring-offset-0'
              )}
              aria-haspopup="listbox"
              aria-expanded={isOpen}
              aria-describedby={describedBy}
              disabled={disabled}
              id={id}
            >
              <span className={clsx('flex items-center justify-between w-full', selectedOption ? '' : 'text-[var(--text-muted)]')}>
                {selectedOption ? (
                  <>
                    {selectedOption.icon && <span className="mr-2">{selectedOption.icon}</span>}
                    {selectedOption.label}
                  </>
                ) : (
                  placeholder || 'Select an option'
                )}
              </span>
              <ChevronDown
                className={clsx('w-4 h-4 text-[var(--text-muted)] flex-shrink-0 ml-2', isOpen && 'rotate-180')}
                aria-hidden="true"
              />
            </button>
            {clearable && value && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  notifyChange('');
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--error-main)] transition-colors"
                aria-label="Clear selection"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
            {isOpen && (
              <div className="absolute z-50 mt-1 w-full bg-[var(--bg-elevated)] border border-[var(--border-primary)] rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.4)] overflow-hidden animate-fade-in max-h-60 overflow-y-auto">
                <input
                  type="text"
                  placeholder="Search options..."
                  className="w-full px-3 py-2 text-sm border-b border-[var(--border-primary)] bg-[var(--bg-card)] focus:outline-none"
                  autoFocus
                />
                <div className="max-h-48 overflow-y-auto">
                  {options.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        notifyChange(option.value);
                        setIsOpen(false);
                      }}
                      disabled={option.disabled}
                      className={clsx(
                        'w-full px-3 py-2.5 text-left text-sm transition-colors flex items-center gap-2',
                        option.disabled && 'opacity-50 cursor-not-allowed',
                        value === option.value ? 'bg-[var(--brand-subtle)] text-[var(--brand-primary)]' : 'hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                      )}
                    >
                      {option.icon && <span className="w-5 h-5 flex-shrink-0">{option.icon}</span>}
                      <span className="flex-1 truncate">{option.label}</span>
                      {value === option.value && <Check className="w-4 h-4 text-[var(--brand-primary)]" />}
                    </button>
                  ))}
                </div>
              </div>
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
          {hint && !error && (
            <p id={hintId} className="mt-1.5 text-xs text-[var(--text-muted)]">
              {hint}
            </p>
          )}
        </div>
      );
    }

    // Native select (non-searchable)
    return (
      <div className={clsx('w-full', fullWidth && 'w-full', className)}>
        {label && (
          <label
            htmlFor={id}
            className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
          >
            {label}
            {required && <span className="text-[var(--error-main)] ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={id}
            value={value}
            onChange={(e) => {
              if (onChange) {
                onChange(e);
              }
            }}
            className={clsx(
              'w-full appearance-none bg-white transition-all duration-150 ease-out placeholder:text-[#98A2B3] text-[#171827] shadow-[0_1px_2px_rgba(16,24,40,0.04)] disabled:opacity-50 disabled:bg-[#F8F9FC] disabled:cursor-not-allowed cursor-pointer',
              sizeStyles[size],
              stateStyles,
              'focus:outline-none pr-10'
            )}
            aria-describedby={describedBy}
            aria-invalid={error ? 'true' : 'false'}
            aria-required={required}
            disabled={disabled}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-muted)]">
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
        {error && (
          <p id={errorId} className="mt-1.5 text-xs text-[var(--error-text)] flex items-center gap-1" role="alert">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className="mt-1.5 text-xs text-[var(--text-muted)]">
            {hint}
          </p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';

// MultiSelect component
export interface MultiSelectProps extends Omit<SelectProps, 'onChange'> {
  onChange?: (values: string[]) => void;
  value?: string[];
  maxSelections?: number;
}

export const MultiSelect: React.FC<MultiSelectProps> = ({
  label,
  hint,
  error,
  options,
  placeholder,
  size = 'md',
  fullWidth = true,
  clearable = true,
  className = '',
  id: providedId,
  required,
  disabled,
  onChange,
  value = [],
  maxSelections,
}) => {
  const generatedId = useId();
  const id = providedId || generatedId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;
  const [isOpen, setIsOpen] = useState(false);
  const selectRef = useRef<HTMLDivElement>(null);

  const sizeStyles = {
    sm: 'px-3 py-2 text-sm rounded-lg h-9',
    md: 'px-4 py-2.5 text-sm rounded-xl h-11',
    lg: 'px-5 py-3 text-base rounded-xl h-13',
  };

  const stateStyles = error
    ? 'border-[var(--error-main)] focus:border-[var(--error-main)] focus:ring-[var(--error-main)]/20'
    : 'border-[var(--border-primary)] focus:border-[var(--brand-primary)] focus:ring-[var(--brand-primary)]/20';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (selectRef.current && !selectRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = (optionValue: string) => {
    const newValues = value.includes(optionValue)
      ? value.filter(v => v !== optionValue)
      : [...value, optionValue];
    onChange?.(newValues);
  };

  const selectedOptions = options.filter(opt => value.includes(opt.value));

  return (
    <div className={clsx('w-full', fullWidth && 'w-full', className)} ref={selectRef}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
        >
          {label}
          {required && <span className="text-[var(--error-main)] ml-1" aria-hidden="true">*</span>}
        </label>
      )}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={clsx(
            'w-full text-left bg-[var(--bg-elevated)] transition-all duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed',
            sizeStyles[size],
            stateStyles,
            'focus:outline-none focus:ring-2 focus:ring-offset-0'
          )}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-describedby={describedBy}
          disabled={disabled}
          id={id}
        >
          <div className="flex flex-wrap items-center gap-1.5 min-h-[20px]">
            {selectedOptions.length > 0 ? (
              selectedOptions.map((option) => (
                <span
                  key={option.value}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--brand-subtle)] text-[var(--brand-primary)] text-xs font-medium"
                >
                  {option.label}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggle(option.value);
                    }}
                    className="p-0.5 hover:bg-[var(--brand-primary)]/20 rounded transition-colors"
                    aria-label={`Remove ${option.label}`}
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              ))
            ) : (
              <span className="text-[var(--text-muted)]">{placeholder || 'Select options'}</span>
            )}
          </div>
          <ChevronDown
            className={clsx('w-4 h-4 text-[var(--text-muted)] flex-shrink-0 ml-2', isOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
        {clearable && value.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange?.([]);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--error-main)] transition-colors"
            aria-label="Clear all selections"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        {isOpen && (
          <div className="absolute z-50 mt-1 w-full bg-[var(--bg-elevated)] border border-[var(--border-primary)] rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.4)] overflow-hidden animate-fade-in max-h-60 overflow-y-auto">
            <div className="p-2 border-b border-[var(--border-primary)]">
              <input
                type="text"
                placeholder="Search options..."
                className="w-full px-3 py-2 text-sm border border-[var(--border-primary)] rounded-lg bg-[var(--bg-card)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40"
                autoFocus
              />
            </div>
            <div className="max-h-48 overflow-y-auto">
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleToggle(option.value)}
                  disabled={option.disabled || Boolean(maxSelections && value.length >= maxSelections && !value.includes(option.value))}
                  className={clsx(
                    'w-full px-3 py-2.5 text-left text-sm transition-colors flex items-center gap-2',
                    option.disabled && 'opacity-50 cursor-not-allowed',
                    Boolean(maxSelections && value.length >= maxSelections && !value.includes(option.value)) && 'opacity-50 cursor-not-allowed',
                    value.includes(option.value)
                      ? 'bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                      : 'hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                  )}
                >
                  <span
                    className={clsx(
                      'w-4 h-4 rounded border-2 flex-shrink-0 flex items-center justify-center',
                      value.includes(option.value)
                        ? 'bg-[var(--brand-primary)] border-[var(--brand-primary)] text-[var(--text-inverse)]'
                        : 'border-[var(--border-primary)] text-transparent'
                    )}
                  >
                    {value.includes(option.value) && <Check className="w-3 h-3" />}
                  </span>
                  <span className="flex-1 truncate">{option.label}</span>
                </button>
              ))}
            </div>
          </div>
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
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-[var(--text-muted)]">
          {hint}
        </p>
      )}
    </div>
  );
};