import { GENRES } from '../constants.js';

// Controlled inputs: every change goes up to App, which asks the server for a new list.
export default function Controls({ filters, authors, onChange }) {
  const update = (field) => (event) => onChange({ ...filters, [field]: event.target.value });

  return (
    <section className="controls" aria-label="Search, filter and sort">
      <label>
        Search
        <input type="search" value={filters.q} onChange={update('q')} placeholder="Text in the title" />
      </label>
      <label>
        Tag
        <input type="search" value={filters.tag} onChange={update('tag')} placeholder="e.g. classic" />
      </label>
      <label>
        Genre
        <select value={filters.genre} onChange={update('genre')}>
          <option value="">All genres</option>
          {GENRES.map((genre) => (
            <option key={genre} value={genre}>
              {genre}
            </option>
          ))}
        </select>
      </label>
      <label>
        Author
        <select value={filters.author} onChange={update('author')}>
          <option value="">All authors</option>
          {authors.map((author) => (
            <option key={author.id} value={author.id}>
              {author.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Status
        <select value={filters.read} onChange={update('read')}>
          <option value="">All</option>
          <option value="true">Read</option>
          <option value="false">Unread</option>
        </select>
      </label>
      <label>
        Sort by
        <select value={filters.sort} onChange={update('sort')}>
          <option value="">Date added</option>
          <option value="title">Title</option>
          <option value="year">Year</option>
          <option value="rating">Rating</option>
        </select>
      </label>
      <label>
        Order
        <select value={filters.order} onChange={update('order')}>
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </label>
    </section>
  );
}
