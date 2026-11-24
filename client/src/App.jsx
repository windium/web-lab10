import { useEffect, useState } from 'react';
import { createBook, getStats, listBooks } from './api/books.js';
import { INITIAL_FILTERS } from './constants.js';
import BookForm from './components/BookForm.jsx';
import BookList from './components/BookList.jsx';
import Controls from './components/Controls.jsx';
import StatsPanel from './components/StatsPanel.jsx';
import './App.css';

export default function App() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(null);
  // Incremented after each confirmed change to trigger a reload.
  const [refreshKey, setRefreshKey] = useState(0);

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
  }, [filters, refreshKey]);

  // Statistics are fetched on load and again after every successful change.
  useEffect(() => {
    const controller = new AbortController();
    getStats({ signal: controller.signal })
      .then((data) => {
        setStats(data);
        setStatsError(null);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setStatsError(err.message);
      });
    return () => controller.abort();
  }, [refreshKey]);

  // Called after the server confirmed a change: reload the list and the stats.
  const refresh = () => setRefreshKey((key) => key + 1);

  // The form shows the server's error if this throws; the list only changes
  // after the server answered 201.
  async function handleCreate(book) {
    await createBook(book);
    refresh();
  }

  return (
    <main className="app">
      <header>
        <h1>Reading List</h1>
        <p className="subtitle">{loading ? 'Loading…' : `${total} book${total === 1 ? '' : 's'} found`}</p>
      </header>
      <div className="layout">
        <section className="books">
          <BookForm onSubmit={handleCreate} />
          <Controls filters={filters} onChange={setFilters} />
          <BookList books={books} loading={loading} error={error} />
        </section>
        <StatsPanel stats={stats} error={statsError} />
      </div>
    </main>
  );
}
