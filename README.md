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

## Testing evidence (curl)

All requests below were run in this order against a freshly started server (`npm start`, seed data),
with `curl --include` so the status line, the headers and the body are all visible. Book 8 is the book
created in request 4.

### 1. GET /api/stats before any change (200)

```
$ curl --include 'http://localhost:3000/api/stats'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 111
ETag: W/"6f-hMZDAmGrfp7BNYGNPJmecUZajic"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":7,"read":4,"unread":3,"averageRating":4.5,"byGenre":{"fantasy":2,"fiction":2,"science":2,"history":1}}
```

### 2. List with several query parameters combined (200)

```
$ curl --include 'http://localhost:3000/api/books?genre=fiction&read=true&sort=year&order=desc'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 260
ETag: W/"104-7dxulwdlj6r7V5hqNIrCgBeTfPQ"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"items":[{"id":6,"title":"Dune","author":"Frank Herbert","year":1965,"genre":"fiction","read":true,"rating":5},{"id":2,"title":"1984","author":"George Orwell","year":1949,"genre":"fiction","read":true,"rating":4}],"total":2,"page":1,"limit":50,"totalPages":1}
```

### 3. One book (200)

```
$ curl --include http://localhost:3000/api/books/1
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 108
ETag: W/"6c-wksYbf6e3ZJvQpjSjKuybvZ7BPQ"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":1,"title":"The Hobbit","author":"J.R.R. Tolkien","year":1937,"genre":"fantasy","read":true,"rating":5}
```

### 4. Create a book (201 with Location header)

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"id":999,"title":"  Neuromancer ","author":"William Gibson","year":1984,"genre":"fiction"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Location: /api/books/8
Content-Type: application/json; charset=utf-8
Content-Length: 113
ETag: W/"71-9NhG42qoSiEnBWeB0BGxRI6qv4U"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":8,"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction","read":false,"rating":null}
```

### 5. Invalid body (400)

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"Future Book","author":"Someone","year":3000,"genre":"fiction"}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 57
ETag: W/"39-2hxkQVGUygT77eAZY8u2BQSh9Ts"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"year must be an integer between 1000 and 2026"}
```

### 6. Malformed JSON (400 as JSON, not Express's HTML page)

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title": "oops",'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 122
ETag: W/"7a-GvZ/4r44aVZXxGpaXzAQ+QDfW0U"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Malformed JSON in request body: Expected double-quoted property name in JSON at position 17 (line 1 column 18)"}
```

### 7. Repeated query parameter (400)

```
$ curl --include 'http://localhost:3000/api/books?genre=fiction&genre=history'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 82
ETag: W/"52-VnH5kN+xiIhVmtu8YHYMNbW3jtM"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Query parameter \"genre\" must be given exactly once as a single value"}
```

### 8. Missing book (404) and an id that is not a positive integer (400)

```
$ curl --include http://localhost:3000/api/books/999; echo; echo; curl --include http://localhost:3000/api/books/abc
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 30
ETag: W/"1e-nII6TvJB0wD3fJxruN5B/LUFAwo"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book 999 not found"}

HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-k8JOlb5okVjFme4eNDvGjAmj2iM"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book id must be a positive integer, got \"abc\""}
```

### 9. Duplicate title + author, compared case-insensitively (409)

```
$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"neuromancer","author":"WILLIAM GIBSON","year":1984,"genre":"fiction"}'
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 74
ETag: W/"4a-XgSngyaW+yw+YEfbsN+1fIozsdM"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A book titled \"neuromancer\" by WILLIAM GIBSON already exists"}
```

### 10a. PATCH book 8: only the fields sent change (200)

```
$ curl --include -X PATCH http://localhost:3000/api/books/8 -H 'Content-Type: application/json' -d '{"read":true,"rating":5}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 109
ETag: W/"6d-zr8F2Qwd7mbkjZXi2s38A06xBdc"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":8,"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction","read":true,"rating":5}
```

### 10b. PUT book 8: the body replaces the whole book (200)

```
$ curl --include -X PUT http://localhost:3000/api/books/8 -H 'Content-Type: application/json' -d '{"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"science"}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 113
ETag: W/"71-w5jgcbf31srhnxo5TIoiUD2zVLs"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":8,"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"science","read":false,"rating":null}
```

### 10c. PUT with only one field is rejected (400)

```
$ curl --include -X PUT http://localhost:3000/api/books/8 -H 'Content-Type: application/json' -d '{"genre":"science"}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 29
ETag: W/"1d-BHjTL76dE6GIMaUT52SMpArStwA"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"title is required"}
```

### 11. Delete (204, no body), then the same delete again (404)

```
$ curl --include -X DELETE http://localhost:3000/api/books/8; echo; echo; curl --include -X DELETE http://localhost:3000/api/books/8
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5



HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 28
ETag: W/"1c-1QQcND0LDOBunuPChekW40nphqw"
Date: Tue, 24 Nov 2026 18:04:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book 8 not found"}
```

### 12. GET /api/stats after a change (200)

```
$ curl --include -X PATCH http://localhost:3000/api/books/3 -H 'Content-Type: application/json' -d '{"read":true,"rating":3}' -o /dev/null; curl --include 'http://localhost:3000/api/stats'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 111
ETag: W/"6f-2z+VWL8/AKUGMW3IzhiQnrhq8qE"
Date: Tue, 24 Nov 2026 18:04:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":7,"read":5,"unread":2,"averageRating":4.2,"byGenre":{"fantasy":2,"fiction":2,"science":2,"history":1}}
```

### 13. Unknown /api route (404 JSON fallback)

```
$ curl --include http://localhost:3000/api/authors
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-bm7tJgu8FHlq5QU+Y6gDxOGPfRc"
Date: Tue, 24 Nov 2026 18:04:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Not found"}
```

### 14. Deliberate crash route (500, no stack trace sent)

```
$ curl --include http://localhost:3000/api/crash
HTTP/1.1 500 Internal Server Error
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 32
ETag: W/"20-cI8B1wZuBEyTE5ClDvphKZx7wd0"
Date: Tue, 24 Nov 2026 18:04:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Something went wrong"}
```

### 15. CORS preflight, replayed with curl

```
$ curl --include -X OPTIONS http://localhost:3000/api/books/5 -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: PATCH' -H 'Access-Control-Request-Headers: content-type'
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: content-type
Content-Length: 0
Date: Tue, 24 Nov 2026 18:04:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5


```

**PUT vs PATCH on the same book (10a / 10b):** the PATCH only sent `read` and `rating`, so title, author,
year and genre stayed as they were. The PUT sent a complete book without `read` and `rating`, so the
whole book was replaced and those two fields went back to their defaults (`false` / `null`) – the
earlier rating of 5 is gone. A PUT with only one field (10c) is rejected because it is not a complete book.

**Stats before / after (1 / 12):** before, 4 of 7 books were read with an average rating of 4.5. After
book 3 was marked read with rating 3 (and book 8 had been created and deleted again), 5 are read and the
average is (5 + 4 + 3 + 4 + 5) / 5 = 4.2. The numbers are computed again on every request.

### Preflight request in the browser (Network tab)

In the running client, ticking **Read** on "A Wizard of Earthsea" sends
`PATCH http://localhost:3000/api/books/5` with a `Content-Type: application/json` header. Because the
page (`http://localhost:5173`) and the API (`http://localhost:3000`) are different origins, and
`PATCH` plus a JSON `Content-Type` are not "simple" request features, the browser first sent a
preflight. The Network tab showed two rows for the same URL:

| # | Method    | URL                                   | Status         |
| - | --------- | ------------------------------------- | -------------- |
| 1 | `OPTIONS` | `http://localhost:3000/api/books/5`   | 204 No Content |
| 2 | `PATCH`   | `http://localhost:3000/api/books/5`   | 200 OK         |

The preflight request carried `Origin: http://localhost:5173`, `Access-Control-Request-Method: PATCH`
and `Access-Control-Request-Headers: content-type`. Its response headers were the ones shown in
request 15 above:

```
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: content-type
Content-Length: 0
```

Only after this answer did the browser send the real `PATCH`. The server's request log shows both:

```
OPTIONS /api/books/5 -> 204 (1 ms, origin: http://localhost:5173)
PATCH /api/books/5 -> 200 (126 ms, origin: http://localhost:5173)
```

A plain `GET` (list, stats) does not need a preflight: it only needs the
`Access-Control-Allow-Origin` header on the response.
