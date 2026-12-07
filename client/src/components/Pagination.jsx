// Previous / next buttons and the current page, computed from the total that the
// server sends in the X-Total-Count header.
export default function Pagination({ page, pageSize, total, disabled, onChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;

  return (
    <nav className="pagination" aria-label="Pages">
      <button type="button" onClick={() => onChange(page - 1)} disabled={disabled || !hasPrevious}>
        ← Previous
      </button>
      <span>
        Page {page} of {totalPages}
      </span>
      <button type="button" onClick={() => onChange(page + 1)} disabled={disabled || !hasNext}>
        Next →
      </button>
    </nav>
  );
}
