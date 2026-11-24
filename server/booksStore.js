// In-memory data source. Every function is async and simulates a slow
// database with a short delay. Nothing here changes an existing array or
// object: each change builds a new array / new objects and replaces `books`.

const seedBooks = [
  { id: 1, title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 5 },
  { id: 2, title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction', read: true, rating: 4 },
  { id: 3, title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, genre: 'science', read: false, rating: null },
  { id: 4, title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: true, rating: 4 },
  { id: 5, title: 'A Wizard of Earthsea', author: 'Ursula K. Le Guin', year: 1968, genre: 'fantasy', read: false, rating: null },
  { id: 6, title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: true, rating: 5 },
  { id: 7, title: 'The Selfish Gene', author: 'Richard Dawkins', year: 1976, genre: 'science', read: false, rating: null },
];

let books = seedBooks.map((book) => ({ ...book }));
let nextId = books.length + 1;

const delay = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

const sameBook = (a, b) =>
  a.title.toLowerCase() === b.title.toLowerCase() &&
  a.author.toLowerCase() === b.author.toLowerCase();

export async function getAllBooks() {
  await delay();
  // Return a copy so callers can never touch the stored array.
  return books.map((book) => ({ ...book }));
}

export async function getBookById(id) {
  await delay();
  const book = books.find((b) => b.id === id);
  return book ? { ...book } : null;
}

// True when another book (not `ignoreId`) already has the same title + author.
export async function isDuplicate(candidate, ignoreId = null) {
  await delay(10);
  return books.some((b) => b.id !== ignoreId && sameBook(b, candidate));
}

export async function createBook(data) {
  await delay();
  const book = { id: nextId, ...data };
  nextId += 1;
  books = [...books, book];
  return { ...book };
}

export async function replaceBook(id, data) {
  await delay();
  if (!books.some((b) => b.id === id)) return null;
  const updated = { id, ...data };
  books = books.map((b) => (b.id === id ? updated : b));
  return { ...updated };
}

export async function deleteBook(id) {
  await delay();
  if (!books.some((b) => b.id === id)) return false;
  books = books.filter((b) => b.id !== id);
  return true;
}
