import { useState } from 'react';
import BookForm from './BookForm.jsx';

// One row of the list. The parent's handlers call the API; this component only
// tracks whether a request is running and shows the server's error message.
export default function BookItem({ book, authors, onPatch, onReplace, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  async function run(action) {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  function toggleRead() {
    // Marking a rated book as unread must also clear the rating,
    // otherwise the merged book is invalid and the server answers 400.
    const changes = book.read ? { read: false, rating: null } : { read: true };
    run(() => onPatch(book.id, changes));
  }

  function changeRating(event) {
    const rating = event.target.value === '' ? null : Number(event.target.value);
    run(() => onPatch(book.id, { rating }));
  }

  function remove() {
    if (!window.confirm(`Delete “${book.title}”?`)) return;
    run(() => onDelete(book.id));
  }

  async function saveEdit(values) {
    await onReplace(book.id, values); // BookForm shows the error if this throws
    setEditing(false);
  }

  if (editing) {
    return (
      <li className="book book-editing">
        <BookForm book={book} authors={authors} onSubmit={saveEdit} onCancel={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="book">
      <div className="book-main">
        <strong className="book-title">{book.title}</strong>
        <span className="book-meta">
          {book.author?.name ?? 'Unknown author'} · {book.year} · {book.genre}
        </span>
        {book.tags.length > 0 && (
          <ul className="tags" aria-label="Tags">
            {book.tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        )}
        {error && (
          <span className="item-error" role="alert">
            {error}
          </span>
        )}
      </div>
      <div className="book-actions">
        <label className="inline">
          <input type="checkbox" checked={book.read} onChange={toggleRead} disabled={pending} />
          Read
        </label>
        <select
          aria-label={`Rating for ${book.title}`}
          value={book.rating === null ? '' : String(book.rating)}
          onChange={changeRating}
          disabled={pending || !book.read}
          title={book.read ? 'Set a rating' : 'Mark as read to rate it'}
        >
          <option value="">No rating</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {'★'.repeat(n)}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setEditing(true)} disabled={pending}>
          Edit
        </button>
        <button type="button" className="danger" onClick={remove} disabled={pending}>
          {pending ? '…' : 'Delete'}
        </button>
      </div>
    </li>
  );
}
