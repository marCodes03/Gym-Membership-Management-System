import React from 'react';

export default function PaginationFooter({ pagination, itemLabel = 'records', onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  return (
    <div className="px-5 py-3.5 border-t border-gray-200 bg-gray-50 flex items-center justify-between gap-4 text-xs">
      <span className="text-gray-600 font-mono-num">
        Page {pagination.page} of {pagination.totalPages} ({pagination.total} {itemLabel})
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white font-semibold text-obsidian hover:bg-gray-100 disabled:opacity-50"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!pagination.hasMore}
          onClick={() => onPageChange(pagination.page + 1)}
          className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white font-semibold text-obsidian hover:bg-gray-100 disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
}
