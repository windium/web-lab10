export default function BookList({ books, loading, error }) {
  if (error) {
    return <p className="state state-error" role="alert">Could not load books: {error}</p>;
  }
  if (loading && books.length === 0) {
    return <p className="state">Loading books…</p>;
  }
  if (books.length === 0) {
    return <p className="state">No books match these filters.</p>;
  }

  return (
    <ul className="book-list" aria-busy={loading}>
      {books.map((book) => (
        <li key={book.id} className="book">
          <div className="book-main">
            <strong className="book-title">{book.title}</strong>
            <span className="book-meta">
              {book.author} · {book.year} · {book.genre}
            </span>
          </div>
          <div className="book-status">
            {book.read ? 'Read' : 'Unread'}
            {book.rating !== null && ` · ${'★'.repeat(book.rating)}${'☆'.repeat(5 - book.rating)}`}
          </div>
        </li>
      ))}
    </ul>
  );
}
