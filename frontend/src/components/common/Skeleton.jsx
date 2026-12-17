import React from 'react';

export function SkeletonTable({ rows = 5, columns = 5 }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="divide-y divide-gray-100">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="px-5 py-4 flex items-center gap-4">
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div
                key={colIdx}
                className={`h-4 rounded skeleton-shimmer ${
                  colIdx === 0 ? 'w-44' : colIdx === 1 ? 'w-36' : 'flex-1'
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
      <div className="h-3.5 w-24 rounded skeleton-shimmer" />
      <div className="h-7 w-32 rounded skeleton-shimmer" />
      <div className="h-3 w-40 rounded skeleton-shimmer" />
    </div>
  );
}
