import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Search, MoreVertical } from 'lucide-react';
import { clsx } from 'clsx';
import { TableSkeleton } from './Skeleton';
import { EmptyState } from './EmptyState';

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T, index: number) => React.ReactNode;
  className?: string;
  align?: 'left' | 'center' | 'right';
  sticky?: boolean;
  minWidth?: string;
  hideOnMobile?: boolean;
}

export interface TableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  isLoading?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchFilter?: (item: T, query: string) => boolean;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: React.ReactNode;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  actions?: React.ReactNode;
  striped?: boolean;
  hoverable?: boolean;
  stickyHeader?: boolean;
  showRowNumbers?: boolean;
  onRowClick?: (item: T) => void;
  selectable?: boolean;
  selectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
}

function RowActionsMenu<T>({ item, columns, keyExtractor, index }: {
  item: T;
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  index: number;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const actionColumns = columns.filter(col => col.key === 'actions').flatMap(col =>
    col.render ? [col.render(item, index)] : []
  );

  if (actionColumns.length === 0) return null;

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen(!open)}
        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
        aria-label="Row actions"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <MoreVertical className="w-4 h-4" />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 min-w-[160px] bg-[var(--bg-elevated)] border border-[var(--border-primary)] rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.4)] overflow-hidden animate-fade-in">
          {actionColumns.map((action, i) => (
            <div key={i} className="px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors">
              {action}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Table<T>({
  data,
  columns,
  keyExtractor,
  isLoading = false,
  searchable = true,
  searchPlaceholder = 'Search records...',
  searchFilter,
  pageSize = 10,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items to display right now.',
  emptyIcon,
  emptyActionLabel,
  onEmptyAction,
  actions,
  striped = true,
  hoverable = true,
  stickyHeader = true,
  showRowNumbers = false,
  onRowClick,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
}: TableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

  const filteredData = useMemo(() => {
    let result = data;
    if (searchQuery.trim() && searchFilter) {
      result = result.filter((item) => searchFilter(item, searchQuery.trim().toLowerCase()));
    }
    if (sortConfig) {
      result = [...result].sort((a, b) => {
        const aVal = (a as any)[sortConfig.key];
        const bVal = (b as any)[sortConfig.key];
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return result;
  }, [data, searchQuery, searchFilter, sortConfig]);

  const totalPages = Math.ceil(filteredData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
    setCurrentPage(1);
  };

  const handleSelectionChange = (key: string, checked: boolean) => {
    if (checked) {
      onSelectionChange?.([...selectedKeys, key]);
    } else {
      onSelectionChange?.(selectedKeys.filter(k => k !== key));
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      onSelectionChange?.(paginatedData.map(keyExtractor));
    } else {
      onSelectionChange?.([]);
    }
  };

  const allSelected = paginatedData.length > 0 && paginatedData.every(item => selectedKeys.includes(keyExtractor(item)));
  const someSelected = paginatedData.some(item => selectedKeys.includes(keyExtractor(item)));

  const alignClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
  };

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl shadow-sm overflow-hidden">
      {(searchable || actions) && (
        <div className="p-4 border-b border-[var(--border-primary)] flex flex-col sm:flex-row items-center justify-between gap-3">
          {searchable && searchFilter ? (
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-lg border bg-[var(--bg-elevated)] focus:bg-[var(--bg-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)] transition-all"
                aria-label="Search table"
              />
            </div>
          ) : (
            <div />
          )}
          {actions && <div className="flex items-center gap-2 self-end sm:self-auto">{actions}</div>}
        </div>
      )}

      {isLoading ? (
        <TableSkeleton rows={pageSize} cols={columns.length + (selectable ? 1 : 0) + (showRowNumbers ? 1 : 0)} />
      ) : filteredData.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={emptyIcon || <Search className="w-8 h-8 text-[var(--text-muted)]" />}
            title={searchQuery ? 'No matching results' : emptyTitle}
            description={
              searchQuery
                ? `No results found for "${searchQuery}". Try a different keyword.`
                : emptyDescription
            }
            actionLabel={searchQuery ? 'Clear Search' : emptyActionLabel}
            onAction={searchQuery ? () => setSearchQuery('') : onEmptyAction}
          />
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className={clsx(
                  'border-b border-[#E8EAF1] bg-[#F8F9FC]',
                  stickyHeader && 'sticky top-0 z-10'
                )}>
                  {selectable && (
                    <th className="py-3 px-4 w-12" scope="col">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = Boolean(someSelected && !allSelected);
                        }}
                        onChange={(e) => handleSelectAll(e.target.checked)}
                        className="rounded border-[#D0D5DD] bg-white text-[#7C3AED] focus:ring-[#7C3AED]/20 focus:ring-2 cursor-pointer"
                        aria-label="Select all rows"
                      />
                    </th>
                  )}
                  {showRowNumbers && (
                    <th className="py-3 px-4 w-10 text-xs font-semibold text-[#667085] tracking-wider" scope="col">#</th>
                  )}
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={clsx(
                        'py-3 px-4 text-xs font-semibold text-[#475467] tracking-wider uppercase',
                        col.className || '',
                        alignClasses[col.align || 'left'],
                        col.sticky && 'sticky left-0 z-20 bg-[#F8F9FC]',
                        col.minWidth && 'whitespace-nowrap'
                      )}
                      style={{ minWidth: col.minWidth }}
                      scope="col"
                    >
                      {sortConfig?.key === (col.key as string) ? (
                        <button
                          onClick={() => handleSort(col.key)}
                          className="flex items-center gap-1 hover:text-[#171827] transition-colors cursor-pointer"
                          aria-sort={sortConfig.direction === 'asc' ? 'ascending' : 'descending'}
                        >
                          {col.header}
                          {sortConfig.direction === 'asc' ? (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                          )}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleSort(col.key)}
                          className="hover:text-[#171827] transition-colors cursor-pointer"
                        >
                          {col.header}
                        </button>
                      )}
                    </th>
                  ))}
                  <th className="py-3 px-4 w-12" scope="col"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF1] text-sm bg-white">
                {paginatedData.map((item, rowIndex) => {
                  const key = keyExtractor(item);
                  const isSelected = selectedKeys.includes(key);
                  return (
                    <tr
                      key={key}
                      className={clsx(
                        'transition-colors',
                        hoverable && 'hover:bg-[#F9FAFB]',
                        striped && rowIndex % 2 === 1 && 'bg-[#FAFAFC]',
                        isSelected && 'bg-[#F3EEFF]/40',
                        onRowClick && 'cursor-pointer'
                      )}
                      onClick={() => onRowClick?.(item)}
                    >
                      {selectable && (
                        <td className="py-3 px-4 w-12">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              e.stopPropagation();
                              handleSelectionChange(key, e.target.checked);
                            }}
                            className="rounded border-[#D0D5DD] bg-white text-[#7C3AED] focus:ring-[#7C3AED]/20 focus:ring-2 cursor-pointer"
                            aria-label={`Select row ${rowIndex + 1}`}
                          />
                        </td>
                      )}
                      {showRowNumbers && (
                        <td className="py-3 px-4 w-10 text-[#667085] font-mono text-xs">
                          {(currentPage - 1) * pageSize + rowIndex + 1}
                        </td>
                      )}
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={clsx(
                            'py-3.5 px-4 text-[#171827]',
                            col.className || '',
                            alignClasses[col.align || 'left'],
                            col.sticky && 'sticky left-0 z-10 bg-white'
                          )}
                          style={{ minWidth: col.minWidth }}
                        >
                          {col.render ? col.render(item, rowIndex) : (item as any)[col.key]}
                        </td>
                      ))}
                      <td className="py-3.5 px-4 w-12 text-right">
                        <RowActionsMenu item={item} columns={columns} keyExtractor={keyExtractor} index={rowIndex} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden p-4 space-y-3">
            {paginatedData.map((item, rowIndex) => {
              const key = keyExtractor(item);
              const visibleColumns = columns.filter(col => !col.hideOnMobile);
              return (
                <div
                  key={key}
                  className={clsx(
                    'bg-white border border-[#E8EAF1] rounded-xl p-4 space-y-3 shadow-xs',
                    hoverable && 'hover:border-[#7C3AED]/40 transition-colors',
                    onRowClick && 'cursor-pointer'
                  )}
                  onClick={() => onRowClick?.(item)}
                >
                  {visibleColumns.map((col) => (
                    <div key={col.key} className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-semibold text-[#667085] uppercase tracking-wider">
                        {col.header}
                      </span>
                      <span className="text-sm font-medium text-[#171827]">
                        {col.render ? col.render(item, rowIndex) : (item as any)[col.key]}
                      </span>
                    </div>
                  ))}
                  <RowActionsMenu item={item} columns={columns} keyExtractor={keyExtractor} index={rowIndex} />
                </div>
              );
            })}
          </div>

          {/* Pagination bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-[#E8EAF1] bg-[#FAFAFC] text-xs text-[#667085] gap-2">
            <div>
              Showing <span className="font-semibold text-[#171827]">{(currentPage - 1) * pageSize + 1}</span> to{' '}
              <span className="font-semibold text-[#171827]">
                {Math.min(currentPage * pageSize, filteredData.length)}
              </span>{' '}
              of <span className="font-semibold text-[#171827]">{filteredData.length}</span> entries
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-[#E8EAF1] bg-white hover:bg-[#F8F9FC] disabled:opacity-40 disabled:cursor-not-allowed text-[#344054] transition-colors cursor-pointer"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span>
                Page <span className="font-semibold text-[#171827]">{currentPage}</span> of{' '}
                <span className="font-semibold text-[#171827]">{totalPages}</span>
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-[#E8EAF1] bg-white hover:bg-[#F8F9FC] disabled:opacity-40 disabled:cursor-not-allowed text-[#344054] transition-colors cursor-pointer"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}