// The only place in the client that knows about URLs and fetch.
// Components call these functions and receive plain data or an Error.

const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

// Shared helper for every request.
async function request(path, { method = 'GET', body, signal } = {}) {
  const options = { method, signal, headers: {} };

  // Only send Content-Type when there actually is a body.
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, options);
  } catch (err) {
    if (err.name === 'AbortError') throw err; // let callers ignore cancelled requests
    // fetch only rejects for network problems, and the browser hides the details of
    // a CORS failure from JavaScript, so both end up here.
    throw new Error(
      `Cannot reach the API at ${BASE_URL}: the server is down or the request was blocked by CORS (${err.message})`,
    );
  }

  // 204 No Content: there is no body to parse.
  if (response.status === 204) return null;

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    // Turn the server's { error } into an Error the UI can show.
    const message = data && typeof data.error === 'string' ? data.error : `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

// Builds "?genre=fiction&q=..." safely: URLSearchParams encodes every value.
// Empty values are left out so the server uses its defaults.
function toQueryString(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

export function listBooks(params = {}, { signal } = {}) {
  return request(`/api/books${toQueryString(params)}`, { signal });
}

export function getBook(id, { signal } = {}) {
  return request(`/api/books/${encodeURIComponent(id)}`, { signal });
}

export function createBook(book) {
  return request('/api/books', { method: 'POST', body: book });
}

export function replaceBook(id, book) {
  return request(`/api/books/${encodeURIComponent(id)}`, { method: 'PUT', body: book });
}

export function updateBook(id, changes) {
  return request(`/api/books/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });
}

export function deleteBook(id) {
  return request(`/api/books/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getStats({ signal } = {}) {
  return request('/api/stats', { signal });
}
