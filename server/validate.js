// Hand-written validation (no schema libraries allowed).
// Every validator returns either { error: 'message' } or { value: cleanData }.

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
export const SORT_FIELDS = ['title', 'author', 'year', 'rating'];

const isPlainObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

// A route id must be a positive integer written with digits only ("7", not "07", "7.0" or "-1").
export function parseId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

function checkText(name, value) {
  if (value === undefined || value === null) return `${name} is required`;
  if (typeof value !== 'string') return `${name} must be a string`;
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > 100) {
    return `${name} must be 1 to 100 characters after trimming (got ${trimmed.length})`;
  }
  return null;
}

// Validates a complete book (used for POST, PUT and the merged result of PATCH).
// Only the known fields are copied; `id` and unknown fields are ignored.
export function validateBook(body) {
  if (!isPlainObject(body)) return { error: 'Request body must be a JSON object' };

  const { title, author, year, genre } = body;
  const read = body.read === undefined ? false : body.read;
  const rating = body.rating === undefined ? null : body.rating;
  const currentYear = new Date().getFullYear();

  const textError = checkText('title', title) || checkText('author', author);
  if (textError) return { error: textError };

  if (year === undefined || year === null) return { error: 'year is required' };
  if (!Number.isInteger(year) || year < 1000 || year > currentYear) {
    return { error: `year must be an integer between 1000 and ${currentYear}` };
  }
  if (genre === undefined || genre === null) return { error: 'genre is required' };
  if (!GENRES.includes(genre)) {
    return { error: `genre must be one of: ${GENRES.join(', ')}` };
  }
  if (typeof read !== 'boolean') {
    return { error: 'read must be a boolean (true or false)' };
  }
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    return { error: 'rating must be an integer from 1 to 5, or null' };
  }
  if (rating !== null && read !== true) {
    return { error: 'rating is only allowed when read is true (send rating: null for unread books)' };
  }

  return {
    value: { title: title.trim(), author: author.trim(), year, genre, read, rating },
  };
}

// Only these fields may be changed by PATCH; anything else is ignored.
export function pickPatchFields(body) {
  if (!isPlainObject(body)) return { error: 'Request body must be a JSON object' };
  const allowed = ['title', 'author', 'year', 'genre', 'read', 'rating'];
  const changes = Object.fromEntries(
    Object.entries(body).filter(([key]) => allowed.includes(key)),
  );
  if (Object.keys(changes).length === 0) {
    return { error: `PATCH body must contain at least one of: ${allowed.join(', ')}` };
  }
  return { value: changes };
}

const QUERY_KEYS = ['genre', 'read', 'q', 'sort', 'order', 'limit', 'page'];

function parseIntInRange(name, raw, min, max) {
  if (!/^\d+$/.test(raw)) return { error: `${name} must be an integer from ${min} to ${max}` };
  const n = Number(raw);
  if (n < min || n > max) return { error: `${name} must be an integer from ${min} to ${max}` };
  return { value: n };
}

// Validates the query string of GET /api/books and returns normalised options.
export function validateListQuery(query) {
  for (const [key, raw] of Object.entries(query)) {
    if (!QUERY_KEYS.includes(key)) {
      return { error: `Unknown query parameter "${key}". Allowed: ${QUERY_KEYS.join(', ')}` };
    }
    // A repeated parameter (?genre=a&genre=b) or a nested one (?genre[x]=a) is not a plain string.
    if (typeof raw !== 'string') {
      return { error: `Query parameter "${key}" must be given exactly once as a single value` };
    }
  }

  const options = { genre: null, read: null, q: null, sort: 'id', order: 'asc', limit: 50, page: 1 };

  if (query.genre !== undefined) {
    if (!GENRES.includes(query.genre)) return { error: `genre must be one of: ${GENRES.join(', ')}` };
    options.genre = query.genre;
  }
  if (query.read !== undefined) {
    if (query.read !== 'true' && query.read !== 'false') return { error: 'read must be "true" or "false"' };
    options.read = query.read === 'true';
  }
  if (query.q !== undefined) {
    const q = query.q.trim();
    if (q.length > 100) return { error: 'q must be at most 100 characters' };
    options.q = q === '' ? null : q.toLowerCase();
  }
  if (query.sort !== undefined) {
    if (!SORT_FIELDS.includes(query.sort)) return { error: `sort must be one of: ${SORT_FIELDS.join(', ')}` };
    options.sort = query.sort;
  }
  if (query.order !== undefined) {
    if (query.order !== 'asc' && query.order !== 'desc') return { error: 'order must be "asc" or "desc"' };
    options.order = query.order;
  }
  if (query.limit !== undefined) {
    const result = parseIntInRange('limit', query.limit, 1, 50);
    if (result.error) return result;
    options.limit = result.value;
  }
  if (query.page !== undefined) {
    const result = parseIntInRange('page', query.page, 1, Number.MAX_SAFE_INTEGER);
    if (result.error) return { error: 'page must be a positive integer' };
    options.page = result.value;
  }

  return { value: options };
}
