export default function StatsPanel({ stats, error }) {
  if (error) {
    return (
      <aside className="stats">
        <h2>Statistics</h2>
        <p className="state state-error" role="alert">Could not load statistics: {error}</p>
      </aside>
    );
  }
  if (!stats) {
    return (
      <aside className="stats">
        <h2>Statistics</h2>
        <p>Loading…</p>
      </aside>
    );
  }

  const genres = Object.entries(stats.byGenre);

  return (
    <aside className="stats">
      <h2>Statistics</h2>
      <dl>
        <dt>Total</dt>
        <dd>{stats.total}</dd>
        <dt>Read</dt>
        <dd>{stats.read}</dd>
        <dt>Unread</dt>
        <dd>{stats.unread}</dd>
        <dt>Average rating</dt>
        <dd>{stats.averageRating === null ? 'No ratings yet' : `${stats.averageRating} / 5`}</dd>
      </dl>
      <h3>By genre</h3>
      {genres.length === 0 ? (
        <p>No books.</p>
      ) : (
        <ul>
          {genres.map(([genre, count]) => (
            <li key={genre}>
              {genre}: {count}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
