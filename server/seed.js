// npm run seed: empties both collections and inserts sample authors and books.
// Safe to run again and again: every run starts from empty collections.
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

const AUTHORS = [
  { name: 'Ursula K. Le Guin', born: 1929 },
  { name: 'Frank Herbert', born: 1920 },
  { name: 'Carl Sagan', born: 1934 },
  { name: 'Mary Beard', born: 1955 },
  { name: 'Ted Chiang', born: 1967 },
];

// `author` is the author's name here; it is replaced by the real ObjectId below.
const BOOKS = [
  { title: 'A Wizard of Earthsea', author: 'Ursula K. Le Guin', year: 1968, genre: 'fantasy', read: true, rating: 5, tags: ['magic', 'classic'] },
  { title: 'The Left Hand of Darkness', author: 'Ursula K. Le Guin', year: 1969, genre: 'fiction', read: true, rating: 4, tags: ['sci-fi'] },
  { title: 'The Dispossessed', author: 'Ursula K. Le Guin', year: 1974, genre: 'fiction' },
  { title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['sci-fi', 'desert', 'classic'] },
  { title: 'Dune Messiah', author: 'Frank Herbert', year: 1969, genre: 'fiction' },
  { title: 'Cosmos', author: 'Carl Sagan', year: 1980, genre: 'science', read: true, rating: 4, tags: ['space'] },
  { title: 'Pale Blue Dot', author: 'Carl Sagan', year: 1994, genre: 'science' },
  { title: 'SPQR', author: 'Mary Beard', year: 2015, genre: 'history', read: true },
  { title: 'Stories of Your Life and Others', author: 'Ted Chiang', year: 2002, genre: 'fiction', tags: ['short-stories'] },
];

async function seed() {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  await Book.deleteMany({});
  await Author.deleteMany({});
  // Make sure the database has exactly the indexes the schemas declare.
  await Author.syncIndexes();
  await Book.syncIndexes();

  const authors = await Author.create(AUTHORS);
  const idByName = new Map(authors.map((author) => [author.name, author._id]));

  const books = await Book.create(BOOKS.map((book) => ({ ...book, author: idByName.get(book.author) })));

  console.log(`Seeded ${authors.length} authors and ${books.length} books into ${mongoose.connection.name}`);
}

try {
  await seed();
} catch (err) {
  console.error('Seeding failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
