import BookItem from './BookItem.jsx';

export default function BookList({ books, authors, loading, error, onPatch, onReplace, onDelete }) {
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
        <BookItem
          key={book.id}
          book={book}
          authors={authors}
          onPatch={onPatch}
          onReplace={onReplace}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}
