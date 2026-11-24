import { useEffect, useState } from 'react';
import { listBooks } from './api/books.js';
import BookList from './components/BookList.jsx';
import './App.css';

export default function App() {
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    listBooks()
      .then((data) => {
        setBooks(data.items);
        setTotal(data.total);
        setError(null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="app">
      <header>
        <h1>Reading List</h1>
        <p className="subtitle">{loading ? 'Loading…' : `${total} book${total === 1 ? '' : 's'}`}</p>
      </header>
      <BookList books={books} loading={loading} error={error} />
    </main>
  );
}
