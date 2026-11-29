import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
} from 'lucide-react';

/**
 * Generates an array of page numbers with smart ellipsis
 */
const getPageNumbers = (current, total) => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  if (current <= 3) {
    return [1, 2, 3, 4, '...', total];
  }

  if (current >= total - 2) {
    return [1, '...', total - 3, total - 2, total - 1, total];
  }

  return [1, '...', current - 1, current, current + 1, '...', total];
};

export const Pagination = ({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  startRange = 0,
  endRange = 0,
  pageSize = 25,
  pageSizeOptions = [25, 50, 100],
  onPageChange,
  onPageSizeChange,
  isLoading = false,
  itemLabel = 'registros'
}) => {
  if (totalItems === 0) return null;

  const pages = getPageNumbers(currentPage, totalPages);
  const isFirst = currentPage <= 1;
  const isLast = currentPage >= totalPages;

  return (
    <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) mt-6 flex items-center justify-between gap-4 flex-wrap select-none transition-all duration-200">
      {/* Total & Range Info */}
      <div className="flex items-center gap-3">
        <span className="text-xs sm:text-sm text-(--text-muted)">
          Mostrando{' '}
          <strong className="text-(--text-primary) font-semibold">
            {startRange.toLocaleString()}–{endRange.toLocaleString()}
          </strong>{' '}
          de{' '}
          <strong className="text-(--text-primary) font-semibold">
            {totalItems.toLocaleString()}
          </strong>{' '}
          {itemLabel}
        </span>

        {isLoading && (
          <span className="inline-flex items-center gap-1.5 text-xs text-(--accent) font-medium animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-(--accent)" />
            Cargando...
          </span>
        )}
      </div>

      {/* Page Navigation Controls */}
      <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-center">
        {/* First Page */}
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={isFirst || isLoading}
          aria-label="Primera página"
          title="Primera página"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-(--border-light) bg-(--bg-surface) text-(--text-muted) hover:bg-(--bg-hover) hover:text-(--text-primary) disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-(--bg-surface) disabled:hover:text-(--text-muted) transition-all cursor-pointer"
        >
          <ChevronsLeft size={16} />
        </button>

        {/* Previous Page */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={isFirst || isLoading}
          aria-label="Página anterior"
          title="Página anterior"
          className="inline-flex items-center gap-1 px-2.5 sm:px-3 h-8 rounded-full border border-(--border-light) bg-(--bg-surface) text-xs font-medium text-(--text-muted) hover:bg-(--bg-hover) hover:text-(--text-primary) disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-(--bg-surface) disabled:hover:text-(--text-muted) transition-all cursor-pointer"
        >
          <ChevronLeft size={15} />
          <span className="hidden sm:inline">Anterior</span>
        </button>

        {/* Page Numbers */}
        <div className="flex items-center gap-1">
          {pages.map((p, idx) => {
            if (p === '...') {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  className="w-7 h-8 flex items-center justify-center text-xs text-(--text-dim) select-none"
                >
                  …
                </span>
              );
            }

            const isActive = p === currentPage;
            return (
              <button
                key={`page-${p}`}
                type="button"
                onClick={() => onPageChange(p)}
                disabled={isLoading}
                aria-current={isActive ? 'page' : undefined}
                className={`min-w-8 h-8 px-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-(--accent) text-white shadow-[0_2px_8px_var(--accent-shadow)] hover:bg-(--accent-hover)'
                    : 'border border-transparent text-(--text-secondary) hover:bg-(--bg-hover) hover:text-(--text-primary)'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>

        {/* Next Page */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={isLast || isLoading}
          aria-label="Página siguiente"
          title="Página siguiente"
          className="inline-flex items-center gap-1 px-2.5 sm:px-3 h-8 rounded-full border border-(--border-light) bg-(--bg-surface) text-xs font-medium text-(--text-muted) hover:bg-(--bg-hover) hover:text-(--text-primary) disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-(--bg-surface) disabled:hover:text-(--text-muted) transition-all cursor-pointer"
        >
          <span className="hidden sm:inline">Siguiente</span>
          <ChevronRight size={15} />
        </button>

        {/* Last Page */}
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={isLast || isLoading}
          aria-label="Última página"
          title="Última página"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-(--border-light) bg-(--bg-surface) text-(--text-muted) hover:bg-(--bg-hover) hover:text-(--text-primary) disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-(--bg-surface) disabled:hover:text-(--text-muted) transition-all cursor-pointer"
        >
          <ChevronsRight size={16} />
        </button>
      </div>

      {/* Page Size Selector */}
      <div className="flex items-center gap-2 text-xs text-(--text-muted)">
        <span className="whitespace-nowrap">Mostrar:</span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          disabled={isLoading}
          className="py-1 px-2.5 bg-(--bg-input) border border-(--border) rounded-full text-xs font-semibold text-(--text-primary) outline-none cursor-pointer hover:border-(--accent) focus:border-(--accent) focus:shadow-[0_0_0_2px_rgba(5,150,105,0.15)] transition-all"
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt} por pág.
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
