// Author calls, built on the same request helper as the books.
import { request } from './request.js';

const authorPath = (id) => `/api/authors/${encodeURIComponent(id)}`;

export async function listAuthors({ signal } = {}) {
  return (await request('/api/authors', { signal })).data;
}

export async function createAuthor(author) {
  return (await request('/api/authors', { method: 'POST', body: author })).data;
}

export async function updateAuthor(id, changes) {
  return (await request(authorPath(id), { method: 'PATCH', body: changes })).data;
}

export async function deleteAuthor(id) {
  await request(authorPath(id), { method: 'DELETE' });
}
