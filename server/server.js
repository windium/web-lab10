import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';
import { getAllBooks, getBookById, isDuplicate, createBook, replaceBook, deleteBook } from './booksStore.js';
import { parseId, validateBook, pickPatchFields, validateListQuery } from './validate.js';

const PORT = Number(process.env.PORT) || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

const app = express();

// Small request logger: shows every request the server receives, with its Origin.
app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    const origin = req.get('Origin') ?? '-';
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - started} ms, origin: ${origin})`);
  });
  next();
});

// Only the client's exact origin may call the API from a browser.
// exposedHeaders lets the client's JavaScript read these two response headers.
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));

// Must come before the routes, otherwise req.body is undefined.
app.use(express.json());

app.get('/api/health', async (req, res) => {
  res.json({ status: 'ok' });
});

// ---------------------------------------------------------------------------
// Helpers shared by the routes
// ---------------------------------------------------------------------------

const AUTHOR_FIELDS = ['name', 'born'];

// Copies only the listed fields that are present in the body. Everything else
// (id, _id, createdAt, unknown fields) is ignored.
function pick(body, fields) {
  const source = body !== null && typeof body === 'object' ? body : {};
  return Object.fromEntries(fields.filter((field) => source[field] !== undefined).map((field) => [field, source[field]]));
}

// A malformed id is a 400; a well-formed id that matches nothing is a 404 (checked later).
// isObjectIdOrHexString accepts only a 24-character hex string (or an ObjectId).
function isValidId(id) {
  return mongoose.isObjectIdOrHexString(id);
}

function sendInvalidId(res, id) {
  return res.status(400).json({ error: `"${id}" is not a valid id` });
}

// The one place where database errors become HTTP answers. Every route that talks to
// MongoDB sends its errors here. Errors that are not the client's fault go on to the
// error middleware as real server errors (500).
function handleDbError(err, res, next) {
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) =>
      e instanceof mongoose.Error.CastError ? `${e.path} has an invalid value (${JSON.stringify(e.value)})` : e.message,
    );
    return res.status(400).json({ error: 'Validation failed', details });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `${err.path} has an invalid value (${JSON.stringify(err.value)})` });
  }
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern ?? {});
    const message = fields.includes('title')
      ? 'This author already has a book with this title'
      : fields.includes('name')
        ? 'An author with this name already exists'
        : 'This would create a duplicate';
    return res.status(409).json({ error: message });
  }
  return next(err);
}

// ---------------------------------------------------------------------------
// Authors
// ---------------------------------------------------------------------------

app.get('/api/authors', async (req, res, next) => {
  try {
    // Same collation as the unique index, so the order ignores upper/lower case.
    const authors = await Author.find().collation({ locale: 'en', strength: 2 }).sort({ name: 1 });
    res.json(authors);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.get('/api/authors/:id', async (req, res, next) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res, req.params.id);
  try {
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: `Author ${req.params.id} not found` });
    res.json(author);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.post('/api/authors', async (req, res, next) => {
  try {
    const author = await Author.create(pick(req.body, AUTHOR_FIELDS));
    res.status(201).location(`/api/authors/${author.id}`).json(author);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.patch('/api/authors/:id', async (req, res, next) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res, req.params.id);
  try {
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: `Author ${req.params.id} not found` });
    author.set(pick(req.body, AUTHOR_FIELDS));
    await author.save(); // validates the whole document
    res.json(author);
  } catch (err) {
    handleDbError(err, res, next);
  }
});

app.delete('/api/authors/:id', async (req, res, next) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res, req.params.id);
  try {
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: `Author ${req.params.id} not found` });
    // MongoDB has no foreign keys: our own code keeps books from pointing to nobody.
    const bookCount = await Book.countDocuments({ author: author._id });
    if (bookCount > 0) {
      return res.status(409).json({
        error: `Cannot delete ${author.name}: ${bookCount} book${bookCount === 1 ? '' : 's'} still reference this author`,
      });
    }
    await author.deleteOne();
    res.status(204).end();
  } catch (err) {
    handleDbError(err, res, next);
  }
});

// Compare two books by one field. Books without a rating always go last,
// whatever the order, so the null check happens before applying `order`.
function compareBooks(a, b, sort, order) {
  const direction = order === 'desc' ? -1 : 1;
  if (sort === 'rating') {
    if (a.rating === null && b.rating === null) return a.id - b.id;
    if (a.rating === null) return 1;
    if (b.rating === null) return -1;
  }
  let result;
  if (sort === 'title' || sort === 'author') {
    result = a[sort].localeCompare(b[sort], undefined, { sensitivity: 'base' });
  } else {
    result = a[sort] - b[sort];
  }
  // Tie-breaker on id keeps the order stable and predictable.
  return result !== 0 ? result * direction : a.id - b.id;
}

app.get('/api/books', async (req, res) => {
  const { error, value: options } = validateListQuery(req.query);
  if (error) return res.status(400).json({ error });

  const all = await getAllBooks();
  const filtered = all.filter((book) => {
    if (options.genre !== null && book.genre !== options.genre) return false;
    if (options.read !== null && book.read !== options.read) return false;
    if (options.q !== null) {
      // Search title and author separately so a match cannot span both.
      const inTitle = book.title.toLowerCase().includes(options.q);
      const inAuthor = book.author.toLowerCase().includes(options.q);
      if (!inTitle && !inAuthor) return false;
    }
    return true;
  });

  // toSorted() returns a new array; the stored data is never reordered.
  const sorted = filtered.toSorted((a, b) => compareBooks(a, b, options.sort, options.order));
  const start = (options.page - 1) * options.limit;
  const items = sorted.slice(start, start + options.limit);

  res.json({
    items,
    total: sorted.length,
    page: options.page,
    limit: options.limit,
    totalPages: Math.max(1, Math.ceil(sorted.length / options.limit)),
  });
});

app.get('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: `Book id must be a positive integer, got "${req.params.id}"` });

  const book = await getBookById(id);
  if (!book) return res.status(404).json({ error: `Book ${id} not found` });

  res.json(book);
});

app.post('/api/books', async (req, res) => {
  const { error, value } = validateBook(req.body);
  if (error) return res.status(400).json({ error });

  if (await isDuplicate(value)) {
    return res.status(409).json({ error: `A book titled "${value.title}" by ${value.author} already exists` });
  }

  const book = await createBook(value);
  res.status(201).location(`/api/books/${book.id}`).json(book);
});

// PUT replaces the whole book: the body must be complete.
app.put('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: `Book id must be a positive integer, got "${req.params.id}"` });

  const { error, value } = validateBook(req.body);
  if (error) return res.status(400).json({ error });

  const existing = await getBookById(id);
  if (!existing) return res.status(404).json({ error: `Book ${id} not found` });

  if (await isDuplicate(value, id)) {
    return res.status(409).json({ error: `Another book titled "${value.title}" by ${value.author} already exists` });
  }

  const book = await replaceBook(id, value);
  res.json(book);
});

// PATCH changes only the fields sent; the merged result must still be a valid book.
app.patch('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: `Book id must be a positive integer, got "${req.params.id}"` });

  const picked = pickPatchFields(req.body);
  if (picked.error) return res.status(400).json({ error: picked.error });

  const existing = await getBookById(id);
  if (!existing) return res.status(404).json({ error: `Book ${id} not found` });

  const { error, value } = validateBook({ ...existing, ...picked.value });
  if (error) return res.status(400).json({ error });

  if (await isDuplicate(value, id)) {
    return res.status(409).json({ error: `Another book titled "${value.title}" by ${value.author} already exists` });
  }

  const book = await replaceBook(id, value);
  res.json(book);
});

app.delete('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: `Book id must be a positive integer, got "${req.params.id}"` });

  const deleted = await deleteBook(id);
  if (!deleted) return res.status(404).json({ error: `Book ${id} not found` });

  // 204 means "no content": end() sends the status with an empty body.
  res.status(204).end();
});

// Computed from the current data on every request, never stored.
app.get('/api/stats', async (req, res) => {
  const all = await getAllBooks();
  const read = all.filter((book) => book.read).length;
  const rated = all.filter((book) => book.rating !== null);
  const averageRating =
    rated.length === 0
      ? null
      : Math.round((rated.reduce((sum, book) => sum + book.rating, 0) / rated.length) * 10) / 10;
  const byGenre = all.reduce(
    (counts, book) => ({ ...counts, [book.genre]: (counts[book.genre] ?? 0) + 1 }),
    {},
  );

  res.json({ total: all.length, read, unread: all.length - read, averageRating, byGenre });
});

// Deliberate failure, kept on purpose to prove that an error thrown inside an
// async handler reaches the error middleware (documented in the README).
app.get('/api/crash', async (req, res) => {
  await getAllBooks();
  throw new Error('Deliberate crash to test the error-handling middleware');
});

// Any /api request that reached this point matched no route.
// (Express 5: app.use with a path prefix instead of the old app.get('*') wildcard.)
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error-handling middleware: four parameters, registered after every route.
// Express 5 forwards errors thrown (or rejected) inside async handlers here.
app.use((err, req, res, next) => {
  // A response was already (partly) sent: we cannot send a second one.
  // Log it and let Express's default handler close the connection.
  if (res.headersSent) {
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} failed after the response was sent:`, err.message);
    return next(err);
  }
  // express.json() throws this when the body is not valid JSON.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: `Malformed JSON in request body: ${err.message}` });
  }
  // Other client errors from express.json() (body too large, bad charset...) keep their status.
  if (err.expose && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} failed:`, err);
  res.status(500).json({ error: 'Something went wrong' });
});

// Never print a password that may be part of the connection string.
const safeUri = (uri) => uri.replace(/\/\/[^@/]*@/, '//***@');

// Connect first, listen second: the API never accepts a request it cannot answer.
async function start() {
  try {
    // A short timeout so a missing database is reported in seconds, not after 30 s.
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    // Builds the indexes (including the unique ones) before the first request.
    await Promise.all([Author.init(), Book.init()]);
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${safeUri(MONGODB_URI)}: ${err.message}`);
    console.error('Is the database running? Start it with `docker compose up -d` in the repository root.');
    process.exit(1);
  }
  console.log(`Connected to MongoDB (${mongoose.connection.name})`);

  app.listen(PORT, () => {
    console.log(`Reading List API on http://localhost:${PORT} (allowed origin: ${CLIENT_ORIGIN})`);
  });
}

start();
