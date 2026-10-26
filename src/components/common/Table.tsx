import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { TableSkeleton } from './Skeleton';
import { EmptyState } from './EmptyState';

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  className?: string;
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
}

export function Table<T>({
  data,
  columns,
  keyExtractor,
  isLoading = false,
  searchable = true,
  searchPlaceholder = 'Search records...',
  searchFilter,
  pageSize = 8,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items to display right now.',
  emptyIcon,
  emptyActionLabel,
  onEmptyAction,
  actions,
}: TableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredData = React.useMemo(() => {
    if (!searchQuery.trim() || !searchFilter) return data;
    return data.filter((item) => searchFilter(item, searchQuery.trim().toLowerCase()));
  }, [data, searchQuery, searchFilter]);

  const totalPages = Math.ceil(filteredData.length / pageSize) || 1;
  const paginatedData = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl shadow-subtle overflow-hidden">
      {(searchable || actions) && (
        <div className="p-4 border-b border-surface-border flex flex-col sm:flex-row items-center justify-between gap-3">
          {searchable && searchFilter ? (
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-lg border border-surface-border bg-surface-elevated focus:bg-surface-hover text-navy-50 placeholder:text-navy-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 transition-all"
              />
            </div>
          ) : (
            <div />
          )}
          {actions && <div className="flex items-center gap-2 self-end sm:self-auto">{actions}</div>}
        </div>
      )}

      {isLoading ? (
        <TableSkeleton rows={pageSize} cols={columns.length} />
      ) : paginatedData.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={emptyIcon || <Search className="w-8 h-8" />}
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
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-surface-border bg-surface-elevated/70">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`py-3 px-4 text-xs font-semibold text-navy-200 tracking-wider ${col.className || ''}`}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border text-sm">
                {paginatedData.map((item) => (
                  <tr
                    key={keyExtractor(item)}
                    className="hover:bg-surface-hover/70 transition-colors"
                  >
                    {columns.map((col) => (
                      <td key={col.key} className={`py-3 px-4 ${col.className || ''}`}>
                        {col.render ? col.render(item) : (item as any)[col.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-surface-border text-xs text-navy-400 gap-2">
            <div>
              Showing <span className="font-medium text-navy-50">{(currentPage - 1) * pageSize + 1}</span> to{' '}
              <span className="font-medium text-navy-50">
                {Math.min(currentPage * pageSize, filteredData.length)}
              </span>{' '}
              of <span className="font-medium text-navy-50">{filteredData.length}</span> results
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-surface-border hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed text-navy-200 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span>
                Page <span className="font-medium text-navy-50">{currentPage}</span> of{' '}
                <span className="font-medium text-navy-50">{totalPages}</span>
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-surface-border hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed text-navy-200 transition-colors"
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
