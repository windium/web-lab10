# Assignment 9 – Reading List (Express 5 + React)

A small full-stack application: a REST API written with Node.js and Express 5 (`server/`) and a React
client built with Vite (`client/`) that uses it. Books are kept **in memory** on the server, so a restart
brings the data back to the seed list. There is no database and no login.

## Requirements

- Node.js (LTS; developed with Node 22) and npm
- Two terminals: one for the server, one for the client

## Install and run

### 1. Server (port 3000)

```bash
cd server
npm install
npm run dev      # node --watch server.js (restarts on file changes)
# or
npm start        # node server.js
```

| Variable        | Default                 | Meaning                                                   |
| --------------- | ----------------------- | --------------------------------------------------------- |
| `PORT`          | `3000`                  | Port the API listens on                                   |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only browser origin allowed by CORS (no `*`)          |

Example with other values: `PORT=4000 CLIENT_ORIGIN=http://localhost:5174 npm start`

### 2. Client (port 5173)

```bash
cd client
npm install
cp .env.example .env   # then edit VITE_API_URL if the server is not on port 3000
npm run dev
```

Open <http://localhost:5173>. The client calls the API directly at `VITE_API_URL`; there is **no Vite
proxy**. CORS is solved by the server sending the headers itself with the `cors` package.

| Variable       | Example                 | Meaning                                         |
| -------------- | ----------------------- | ----------------------------------------------- |
| `VITE_API_URL` | `http://localhost:3000` | Base URL of the API, read with `import.meta.env` |

Note: open the client exactly at `http://localhost:5173`. `http://127.0.0.1:5173` is a different origin and
would be blocked by CORS unless `CLIENT_ORIGIN` is changed to match it.

## File organization

```
web-lab9/
├─ server/
│  ├─ server.js        Express app: config, CORS, express.json(), logger, routes, 404 fallback, error middleware
│  ├─ booksStore.js    In-memory data source; async functions, never mutates the stored array or objects
│  ├─ validate.js      Hand-written validation: ids, complete books, PATCH fields, list query options
│  ├─ package.json     "type": "module", start / dev scripts, express 5 + cors only
│  └─ package-lock.json
├─ client/
│  ├─ src/
│  │  ├─ api/books.js        The only file that uses fetch / URLs (shared request helper)
│  │  ├─ components/
│  │  │  ├─ BookForm.jsx     Add form (POST) and edit form (PUT); submit disabled while saving
│  │  │  ├─ BookItem.jsx     One book: read toggle + rating (PATCH), edit, delete
│  │  │  ├─ BookList.jsx     Loading / error / empty states and the list
│  │  │  ├─ Controls.jsx     Search, genre, read filter, sort field and direction
│  │  │  └─ StatsPanel.jsx   GET /api/stats
│  │  ├─ constants.js        Genre list and initial filters
│  │  ├─ App.jsx             State, data loading with AbortController, change handlers
│  │  ├─ App.css / index.css
│  │  └─ main.jsx
│  ├─ .env.example
│  ├─ index.html
│  └─ package.json
├─ .gitignore          node_modules/ and .env are never committed
└─ README.md
```

## API

All responses are JSON. Every error has the shape `{ "error": "message" }`.

| Method and path         | Behaviour                              | Success                     | Errors        |
| ----------------------- | -------------------------------------- | --------------------------- | ------------- |
| `GET /api/books`        | List with query options (below)        | 200                         | 400           |
| `GET /api/books/:id`    | One book                               | 200                         | 400, 404      |
| `POST /api/books`       | Create from a complete body            | 201 + `Location` header     | 400, 409      |
| `PUT /api/books/:id`    | Replace with a complete body           | 200                         | 400, 404, 409 |
| `PATCH /api/books/:id`  | Change only the fields sent            | 200                         | 400, 404, 409 |
| `DELETE /api/books/:id` | Delete                                 | 204, empty body             | 400, 404      |
| `GET /api/stats`        | `total`, `read`, `unread`, `averageRating`, `byGenre` | 200          | —             |
| `GET /api/crash`        | **Deliberately throws** inside an async handler to prove the error middleware works (kept on purpose) | — | 500 |

### Book fields

| Field    | Rules                                                                    |
| -------- | ------------------------------------------------------------------------ |
| `id`     | Positive integer assigned by the server; an `id` in the body is ignored  |
| `title`  | String, 1–100 characters after trimming (stored trimmed)                 |
| `author` | String, 1–100 characters after trimming (stored trimmed)                 |
| `year`   | Integer from 1000 to the current year (a string like `"1999"` is rejected) |
| `genre`  | `fiction`, `non-fiction`, `science`, `history`, `fantasy`, `other`       |
| `read`   | Boolean, default `false`                                                 |
| `rating` | Integer 1–5 or `null`, default `null`; only allowed when `read` is `true` |

Two books cannot have the same title **and** author (compared case-insensitively) → 409.
For PATCH the existing book and the changes are merged first, and the merged book must pass the same
validation as a complete book; unknown fields are ignored.

### Query options for `GET /api/books`

| Parameter         | Meaning                                                        |
| ----------------- | -------------------------------------------------------------- |
| `genre`           | Only this genre (must be a valid genre)                        |
| `read`            | `true` or `false`                                              |
| `q`               | Case-insensitive text in the title or the author               |
| `sort`            | `title`, `author`, `year` or `rating` (default: by id)         |
| `order`           | `asc` (default) or `desc`                                      |
| `limit`, `page`   | Page size 1–50 (default 50), page number ≥ 1 (default 1)        |

Parameters can be combined. An invalid value, a repeated parameter (`?genre=a&genre=b`) or an unknown
parameter name is a 400. Books without a rating always come last when sorting by rating, in both
directions. Sorting uses `toSorted()` on a copy, so the stored array is never reordered.

The list response is an object, so the client also gets the pagination information:

```json
{ "items": [ ... ], "total": 7, "page": 1, "limit": 50, "totalPages": 1 }
```

### Errors

- Any `/api/...` request that matches no route → `404 { "error": "Not found" }` (registered with
  `app.use('/api', ...)`, not the Express 4 `app.get('*')` wildcard).
- Malformed JSON in a body → `400` with a JSON error message (handled in the error middleware by checking
  `err.type === 'entity.parse.failed'`).
- Any other error → the four-parameter error middleware logs it on the server and answers
  `500 { "error": "Something went wrong" }` with no stack trace.
