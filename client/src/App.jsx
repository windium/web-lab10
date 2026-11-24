import { useEffect, useState } from 'react';
import { listBooks } from './api/books.js';
import { INITIAL_FILTERS } from './constants.js';
import BookList from './components/BookList.jsx';
import Controls from './components/Controls.jsx';
import './App.css';

export default function App() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Every change of a control asks the server for a new list.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);

    listBooks(filters, { signal: controller.signal })
      .then((data) => {
        setBooks(data.items);
        setTotal(data.total);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        // A newer request replaced this one: ignore it, the newer one owns the state.
        if (err.name === 'AbortError') return;
        setError(err.message);
        setLoading(false);
      });

    // Cleanup runs before the next effect (and on unmount): cancel the old request
    // so its response can never overwrite a newer one.
    return () => controller.abort();
  }, [filters]);

  return (
    <main className="app">
      <header>
        <h1>Reading List</h1>
        <p className="subtitle">{loading ? 'Loading…' : `${total} book${total === 1 ? '' : 's'} found`}</p>
      </header>
      <Controls filters={filters} onChange={setFilters} />
      <BookList books={books} loading={loading} error={error} />
    </main>
  );
}
