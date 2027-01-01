import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function pageWindow(current, totalPages) {
  if (totalPages <= 1) return [1];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  let start = Math.max(2, current - 1);
  let end = Math.min(totalPages - 1, current + 1);
  if (current <= 3) {
    start = 2;
    end = 4;
  } else if (current >= totalPages - 2) {
    start = totalPages - 3;
    end = totalPages - 1;
  }
  if (start > 2) pages.push("…");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push("…");
  pages.push(totalPages);
  return pages;
}

export function DataPager({
  total,
  limit,
  offset,
  onPageChange,
  onLimitChange,
  pageSizes = [10, 25, 50],
  itemLabel = "items",
  className = "",
  compact = false,
}) {
  const safeTotal = Math.max(0, Number(total) || 0);
  if (!safeTotal) return null;
  const safeLimit = Math.max(1, Number(limit) || 10);
  const pages = Math.max(1, Math.ceil(safeTotal / safeLimit));
  const currentPage = Math.max(
    1,
    Math.min(pages, Math.floor(Math.max(0, Number(offset) || 0) / safeLimit) + 1),
  );
  const from = Math.min(safeTotal, (currentPage - 1) * safeLimit + 1);
  const to = Math.min(safeTotal, currentPage * safeLimit);
  const minSize = pageSizes.length ? Math.min(...pageSizes) : safeLimit;
  const showSize = Boolean(onLimitChange && pageSizes.length > 1 && safeTotal > minSize);

  if (pages <= 1 && !showSize) return null;

  const items = pageWindow(currentPage, pages);

  return (
    <div
      role="navigation"
      className={
        "hp-pager" + (compact ? " compact" : "") + (className ? " " + className : "")
      }
      aria-label={`${itemLabel} pagination`}
    >
      <span className="hp-pager-range">
        Showing {from.toLocaleString()}–{to.toLocaleString()} of{" "}
        {safeTotal.toLocaleString()} {itemLabel}
      </span>
      <div className="hp-pager-controls">
        {showSize && (
          <label className="hp-pager-size">
            <span>Rows</span>
            <select
              aria-label={`Rows per page for ${itemLabel}`}
              value={safeLimit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
            >
              {pageSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
        {pages > 1 && (
          <div className="hp-pager-pages">
            <button
              type="button"
              className="hp-pager-btn"
              aria-label={`Previous ${itemLabel}`}
              disabled={currentPage <= 1}
              onClick={() => onPageChange((currentPage - 2) * safeLimit)}
            >
              <ChevronLeft size={15} aria-hidden="true" />
              <span>Previous</span>
            </button>
            <div className="hp-pager-nums">
              {items.map((entry, idx) =>
                entry === "…" ? (
                  <span
                    key={"gap-" + idx}
                    className="hp-pager-gap"
                    aria-hidden="true"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    className={
                      "hp-pager-btn hp-pager-num" +
                      (entry === currentPage ? " active" : "")
                    }
                    aria-label={`Page ${entry}`}
                    aria-current={entry === currentPage ? "page" : undefined}
                    onClick={() => onPageChange((entry - 1) * safeLimit)}
                  >
                    {entry}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              className="hp-pager-btn"
              aria-label={`Next ${itemLabel}`}
              disabled={currentPage >= pages}
              onClick={() => onPageChange(currentPage * safeLimit)}
            >
              <span>Next</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
