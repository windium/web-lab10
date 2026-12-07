import { useState } from 'react';
import { GENRES } from '../constants.js';

const EMPTY_FORM = { title: '', author: '', year: '', genre: 'fiction', read: false, rating: '', tags: '' };

function toFormValues(book) {
  if (!book) return EMPTY_FORM;
  return {
    title: book.title,
    author: book.author?.id ?? '', // the API sends the populated author { id, name }
    year: String(book.year),
    genre: book.genre,
    read: book.read,
    rating: book.rating === null ? '' : String(book.rating),
    tags: book.tags.join(', '),
  };
}

// Turns the form strings into the JSON the API expects.
// Only light conversion here: the server does the real validation and its
// error message is shown when something is wrong (e.g. an invalid year).
function toBook(values) {
  return {
    title: values.title,
    author: values.author,
    year: values.year.trim() === '' ? null : Number(values.year),
    genre: values.genre,
    read: values.read,
    rating: values.read && values.rating !== '' ? Number(values.rating) : null,
    // "Sci-Fi, classic," -> ["Sci-Fi", "classic"]; the server trims and lower-cases them.
    tags: values.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag !== ''),
  };
}

// Used both to add a book (no `book` prop) and to edit one with PUT (`book` given).
export default function BookForm({ book = null, authors, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toFormValues(book));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const isEdit = book !== null;

  const update = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setValues((current) => ({ ...current, [field]: value }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await onSubmit(toBook(values));
      if (!isEdit) setValues(EMPTY_FORM);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="book-form" onSubmit={handleSubmit}>
      <h2>{isEdit ? `Edit “${book.title}”` : 'Add a book'}</h2>
      <div className="form-grid">
        <label>
          Title
          <input value={values.title} onChange={update('title')} required />
        </label>
        <label>
          Author
          <select value={values.author} onChange={update('author')} required>
            <option value="">Choose an author…</option>
            {authors.map((author) => (
              <option key={author.id} value={author.id}>
                {author.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Year
          <input type="number" inputMode="numeric" value={values.year} onChange={update('year')} required />
        </label>
        <label>
          Genre
          <select value={values.genre} onChange={update('genre')}>
            {GENRES.map((genre) => (
              <option key={genre} value={genre}>
                {genre}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={values.read} onChange={update('read')} />
          Read
        </label>
        <label>
          Rating
          <select value={values.read ? values.rating : ''} onChange={update('rating')} disabled={!values.read}>
            <option value="">No rating</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="wide">
          Tags (comma-separated, at most 5)
          <input value={values.tags} onChange={update('tags')} placeholder="sci-fi, classic" />
        </label>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" disabled={pending}>
          {pending ? 'Saving…' : isEdit ? 'Save changes' : 'Add book'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={pending}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
