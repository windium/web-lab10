// Book calls. Components use these functions and receive plain data or an Error.
import { request, toQueryString } from './request.js';

const bookPath = (id) => `/api/books/${encodeURIComponent(id)}`;

// The list is an array; the total for the same filter comes in the X-Total-Count header.
export async function listBooks(params = {}, { signal } = {}) {
  const { data, headers } = await request(`/api/books${toQueryString(params)}`, { signal });
  return { books: data, total: Number(headers.get('X-Total-Count') ?? data.length) };
}

export async function getBook(id, { signal } = {}) {
  return (await request(bookPath(id), { signal })).data;
}

export async function createBook(book) {
  return (await request('/api/books', { method: 'POST', body: book })).data;
}

export async function replaceBook(id, book) {
  return (await request(bookPath(id), { method: 'PUT', body: book })).data;
}

export async function updateBook(id, changes) {
  return (await request(bookPath(id), { method: 'PATCH', body: changes })).data;
}

export async function deleteBook(id) {
  await request(bookPath(id), { method: 'DELETE' });
}

export async function getStats({ signal } = {}) {
  return (await request('/api/stats', { signal })).data;
}
