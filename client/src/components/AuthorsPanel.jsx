import { useState } from 'react';

const EMPTY_AUTHOR = { name: '', born: '' };

// Small form to add an author and a list with a delete button per author.
// The list only changes after the server confirmed the change (App reloads it).
export default function AuthorsPanel({ authors, onCreate, onDelete }) {
  const [values, setValues] = useState(EMPTY_AUTHOR);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await onCreate({ name: values.name, born: values.born.trim() === '' ? undefined : Number(values.born) });
      setValues(EMPTY_AUTHOR);
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  }

  async function handleDelete(author) {
    if (!window.confirm(`Delete the author ${author.name}?`)) return;
    setDeletingId(author.id);
    setError(null);
    try {
      await onDelete(author.id);
    } catch (err) {
      // 409: the author still has books. The server's message says how many.
      setError(err);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="authors">
      <h2>Authors</h2>
      <form className="author-form" onSubmit={handleSubmit}>
        <label>
          Name
          <input value={values.name} onChange={update('name')} required />
        </label>
        <label>
          Born
          <input type="number" inputMode="numeric" value={values.born} onChange={update('born')} />
        </label>
        <button type="submit" disabled={pending}>
          {pending ? 'Adding…' : 'Add author'}
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error.message}
        </p>
      )}
      <ul className="author-list">
        {authors.map((author) => (
          <li key={author.id}>
            <span>
              {author.name}
              {author.born ? ` (${author.born})` : ''}
            </span>
            <button
              type="button"
              className="danger small"
              onClick={() => handleDelete(author)}
              disabled={deletingId === author.id}
            >
              {deletingId === author.id ? '…' : 'Delete'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
