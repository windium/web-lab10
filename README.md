# Assignment 10 – Reading List with MongoDB (Express 5 + Mongoose + React)

The Reading List application from assignment 9, now with a real database. The books live in **MongoDB**
(run locally with Docker Compose) instead of server memory, so they survive a restart. A second collection,
**authors**, is referenced from every book and returned with `populate`. The React client gained an author
select, an authors panel, tags and page controls.

There is no login in this assignment.

## Requirements

- Docker with Docker Compose (for MongoDB)
- Node.js (LTS; developed with Node 22.14) and npm
- Three terminals: database (once), server, client

## Install and run

### 1. Database (MongoDB 8 in Docker)

```bash
docker compose up -d        # from the repository root
docker compose ps           # the "mongo" service should be "Up"
```

`compose.yaml` defines one service, `mongo`, with the image pinned to `mongo:8`, the port published to this
computer only (`127.0.0.1:27017:27017`) and the data in the named volume `mongo-data`. Stop it with
`docker compose down` (data is kept) or `docker compose down -v` (the volume, and so all data, is deleted).

Open a MongoDB shell inside the container:

```bash
docker compose exec mongo mongosh readinglist
```

### 2. Server (port 3000)

```bash
cd server
npm install
cp .env.example .env    # then edit if needed
npm run seed            # empties both collections, inserts 5 authors and 9 books
npm run dev             # node --env-file=.env --watch server.js
# or
npm start               # node --env-file=.env server.js
```

All three scripts load `server/.env` with Node's `--env-file=.env` option (no dotenv package).

| Variable        | Default                                  | Meaning                                         |
| --------------- | ---------------------------------------- | ----------------------------------------------- |
| `PORT`          | `3000`                                   | Port the API listens on                         |
| `CLIENT_ORIGIN` | `http://localhost:5173`                  | The only browser origin allowed by CORS (no `*`) |
| `MONGODB_URI`   | `mongodb://127.0.0.1:27017/readinglist`  | Connection string; the default matches `compose.yaml` |

The server **connects to MongoDB before it listens** and builds the models' indexes (`Model.init()`) first.
If the database cannot be reached within 5 seconds (`serverSelectionTimeoutMS`) it prints a clear message and
exits with code 1:

```
$ MONGODB_URI=mongodb://127.0.0.1:27999/x node server.js
Could not connect to MongoDB at mongodb://127.0.0.1:27999/x: connect ECONNREFUSED 127.0.0.1:27999
Is the database running? Start it with `docker compose up -d` in the repository root.
$ echo $?
1
```

A password inside the connection string is never printed (`//user:pass@` is replaced by `//***@`).

### 3. Client (port 5173)

```bash
cd client
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:3000
npm run dev
```

Open <http://localhost:5173>. The client calls the API directly at `VITE_API_URL` (no Vite proxy); the server
answers CORS itself with the `cors` package and exposes the `X-Total-Count` and `Location` headers so the
client's JavaScript can read them.

> On my machine port 3000 was already used by another program, so the evidence below was recorded with
> `PORT=3001` in `server/.env` and `VITE_API_URL=http://localhost:3001` in `client/.env`. Nothing in the code
> changes for that: only the two `.env` files.

## File organization

```
web-lab10/
├─ compose.yaml               MongoDB 8 service, localhost-only port, named volume
├─ server/
│  ├─ models/
│  │  ├─ toJSON.js            Shared toJSON transform (id first, no _id / __v) and year validators
│  │  ├─ Author.js            Author schema: name (unique, case-insensitive), born, timestamps
│  │  └─ Book.js              Book schema: author reference, rating rule, embedded tags, unique index
│  ├─ server.js               Config, middleware, helpers, routes, 404 fallback, error middleware, start()
│  ├─ seed.js                 npm run seed: empty both collections, sync indexes, insert sample data
│  ├─ .env.example            PORT, CLIENT_ORIGIN, MONGODB_URI with placeholder values
│  ├─ package.json            "type": "module"; start / dev / seed scripts; express, cors, mongoose
│  └─ package-lock.json
├─ client/
│  ├─ src/
│  │  ├─ api/
│  │  │  ├─ request.js        The shared fetch helper (the only fetch in the client)
│  │  │  ├─ books.js          Book calls; listBooks reads X-Total-Count
│  │  │  └─ authors.js        Author calls
│  │  ├─ components/
│  │  │  ├─ BookForm.jsx      Add (POST) / edit (PUT) form with author select and tags
│  │  │  ├─ BookItem.jsx      One book: read toggle and rating (PATCH), edit, delete, tags
│  │  │  ├─ BookList.jsx      Loading / error / empty states and the list
│  │  │  ├─ Controls.jsx      Search, tag, genre, author, read, sort and order
│  │  │  ├─ Pagination.jsx    Previous / next and "Page x of y" from X-Total-Count
│  │  │  ├─ AuthorsPanel.jsx  Add an author, delete an author (shows the 409 message)
│  │  │  ├─ ErrorMessage.jsx  Server message plus the `details` of a 400 validation answer
│  │  │  └─ StatsPanel.jsx    GET /api/stats
│  │  ├─ constants.js         Genres, initial filters, page size
│  │  ├─ App.jsx              State, loading with AbortController, change handlers
│  │  └─ main.jsx
│  ├─ .env.example            VITE_API_URL
│  ├─ index.html
│  └─ package.json
├─ .gitignore                 node_modules/, .env, dist/ are never committed
└─ README.md
```

`booksStore.js` and `validate.js` from assignment 9 were deleted in a commit of their own: their work now
belongs to the Mongoose schemas and the routes.

## Data model

### Author

| Field                    | Rules                                                                 |
| ------------------------ | --------------------------------------------------------------------- |
| `id`                     | The document's `_id` as a string (`_id` and `__v` are never sent)     |
| `name`                   | String, required, trimmed, 1–100 characters; unique, case-insensitive |
| `born`                   | Optional whole number from 1000 to the current year                   |
| `createdAt`, `updatedAt` | Maintained by Mongoose (`timestamps: true`)                           |

### Book

| Field                    | Rules                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| `id`                     | The document's `_id` as a string                                                          |
| `title`                  | String, required, trimmed, 1–100 characters                                               |
| `author`                 | ObjectId reference to an Author, required; in JSON the populated `{ "id", "name" }`       |
| `year`                   | Whole number, required, from 1000 to the current year                                     |
| `genre`                  | `fiction`, `non-fiction`, `science`, `history`, `fantasy`, `other`; default `other`       |
| `read`                   | Boolean, default `false`                                                                  |
| `rating`                 | Whole number 1–5 or `null`, default `null`; only allowed when `read` is `true`            |
| `tags`                   | Embedded array of strings: at most 5, each trimmed, lower case, 1–20 characters            |
| `createdAt`, `updatedAt` | Maintained by Mongoose                                                                    |

Every rule is in the schema (`required`, `min`, `max`, `minLength`, `maxLength`, `enum`, `default`, and custom
validators for the year, the rating rule and the number of tags). The routes do not repeat them. Both schemas
use the same `toJSON` transform from `models/toJSON.js`. Unknown fields are ignored: the routes copy only the
known fields from the body, and Mongoose's strict mode drops anything else.

Two books may not have the same title and author: a **unique compound index** `{ title: 1, author: 1 }` with
the collation `{ locale: 'en', strength: 2 }`, so "Dune" and "dune" by the same author collide. The authors'
`name` index uses the same collation.

## API

All responses are JSON. Every error has the shape `{ "error": "message" }`; a validation failure also has
`"details": [ ... ]` with one message per failing field.

| Method and path            | Behaviour                                   | Success               | Errors        |
| -------------------------- | ------------------------------------------- | --------------------- | ------------- |
| `GET /api/authors`         | All authors, sorted by name                 | 200                   | —             |
| `GET /api/authors/:id`     | One author                                  | 200                   | 400, 404      |
| `POST /api/authors`        | Create an author                            | 201 + `Location`      | 400, 409      |
| `PATCH /api/authors/:id`   | Change only the fields sent                 | 200                   | 400, 404, 409 |
| `DELETE /api/authors/:id`  | Delete an author who has no books           | 204                   | 400, 404, 409 |
| `GET /api/books`           | List with the query options below           | 200 + `X-Total-Count` | 400           |
| `GET /api/books/:id`       | One book, author populated                  | 200                   | 400, 404      |
| `POST /api/books`          | Create from a complete body                 | 201 + `Location`      | 400, 409      |
| `PUT /api/books/:id`       | Replace with a complete body                | 200                   | 400, 404, 409 |
| `PATCH /api/books/:id`     | Change only the fields sent                 | 200                   | 400, 404, 409 |
| `DELETE /api/books/:id`    | Delete a book                               | 204, empty body       | 400, 404      |
| `GET /api/stats`           | `total`, `read`, `unread`, `averageRating`, `byGenre` | 200         | —             |
| `GET /api/crash`           | Deliberately throws, to prove the error middleware works (kept on purpose) | — | 500 |

Rules:

- An id that is not a valid ObjectId → **400**; a valid id that matches nothing → **404**.
- The `id` (or `_id`) in a body is ignored.
- `author` must be the id of an existing author, otherwise **400** with a clear message (checked in
  `checkAuthor()` with `Author.exists()`, because MongoDB does not check references).
- Deleting an author who still has books → **409** (our own check with `Book.countDocuments`).
- PUT and PATCH use **find → change → `save()`**, so Mongoose validates the whole book. For PUT the body must
  be complete; omitted optional fields return to their defaults (`genre: "other"`, `read: false`,
  `rating: null`, `tags: []`).
- One helper, `handleDbError(err, res, next)`, is used by every route: `ValidationError` → 400 with
  `details`, `CastError` → 400, duplicate key `11000` → 409. Anything else goes on to the error middleware
  as a real server error (500, `{ "error": "Something went wrong" }`, details only in the server log).
- Any `/api/...` route that does not exist → `404 { "error": "Not found" }`; malformed JSON → 400 with a JSON
  error (not Express's HTML page).

### Query options for `GET /api/books`

| Parameter       | Meaning                                                                    |
| --------------- | -------------------------------------------------------------------------- |
| `genre`         | Only this genre (must be a valid genre)                                    |
| `read`          | `true` or `false`                                                          |
| `author`        | Only books of this author (an author id)                                   |
| `tag`           | Only books that have this tag (compared in lower case)                     |
| `q`             | Case-insensitive text in the title; regex characters are escaped first      |
| `sort`          | `title`, `year`, `rating` or `createdAt` (default `createdAt`)             |
| `order`         | `asc` (default) or `desc`                                                  |
| `limit`, `page` | Page size 1–50 (default 10) and page number ≥ 1 (default 1)                 |

Parameters can be combined. An invalid value, a repeated parameter (`?genre=a&genre=b` arrives as an array)
or an unknown parameter name is a 400. The body is an **array** of books; the number of books matching the
same filter before paging is in the **`X-Total-Count`** header. The page query and the count run at the same
time with `Promise.all`. `_id` is added to every sort as a tie-breaker so pages never overlap.

**Books without a rating when sorting by rating:** they come **first** in ascending order and **last** in
descending order. MongoDB sorts `null` as smaller than every number (its BSON type order puts null before
numbers), and the API simply passes the sort on to MongoDB instead of sorting in JavaScript. Seen in the API:
`GET /api/books?sort=rating&limit=50` returned the ratings `null,null,null,null,null,4,4,5,5`.

### Statistics

`GET /api/stats` is computed by MongoDB on every request with two aggregation pipelines (run in parallel):
one `$group` for `total`, `read` (a `$sum` of `$cond`) and `averageRating` (`$avg`, which skips `null`), and
one `$group` by genre. `averageRating` is `null` when no book is rated and is rounded to one decimal;
`byGenre` only contains genres that have at least one book.

## The client

- The API module is split into `src/api/request.js` (the one shared `fetch` helper), `books.js` and
  `authors.js`. Components never call `fetch`.
- Everything from assignment 9 still works: loading / error / empty states, search, genre, read and sort
  controls that ask the server for a new list, add, edit (PUT), read toggle and rating (PATCH), delete, the
  statistics panel reloaded after every confirmed change, and stale requests aborted with `AbortController`.
- Ids are strings now and `book.id` is used everywhere.
- The add and edit forms have an author `<select>` filled from `GET /api/authors`; the list shows the
  author's name; the controls can filter by author and by tag.
- The authors panel adds an author and deletes one. Deleting an author who still has books shows the server's
  409 message ("Cannot delete … books still reference this author").
- Tags are edited as a comma-separated input and shown as small chips.
- Page controls (previous / next / "Page x of y") use `X-Total-Count`; the buttons are disabled when there is
  no previous or next page. A new filter starts again at page 1. If a page becomes empty (for example after
  deleting its last book) the client goes back one page instead of showing an empty page.
- A 400 validation answer shows the main message **and** the `details` list.
- The screen only changes after the server confirmed a change, and submit buttons are disabled while a
  request is running.

## Testing evidence

All outputs below were produced with `curl -s --include` against the running server (database freshly
seeded with `npm run seed` just before). `Date`, `Connection` and `Keep-Alive` headers are left out to keep
the blocks short; everything else is exactly what the server sent.

#### 1. 200 — list with four query parameters; X-Total-Count is the total before paging

```http
$ curl -s --include 'http://localhost:3001/api/books?genre=fiction&read=true&sort=year&order=desc&limit=2'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
X-Total-Count: 2
Content-Type: application/json; charset=utf-8
Content-Length: 573

[{"id":"6b16947b2d0cfb62f66eb1c5","title":"The Left Hand of Darkness","author":{"id":"6b16947b2d0cfb62f66eb1bf","name":"Ursula K. Le Guin"},"year":1969,"genre":"fiction","read":true,"rating":4,"tags":["sci-fi"],"createdAt":"2026-12-07T11:11:55.858Z","updatedAt":"2026-12-07T11:11:55.858Z"},{"id":"6b16947b2d0cfb62f66eb1c7","title":"Dune","author":{"id":"6b16947b2d0cfb62f66eb1c0","name":"Frank Herbert"},"year":1965,"genre":"fiction","read":true,"rating":5,"tags":["sci-fi","desert","classic"],"createdAt":"2026-12-07T11:11:55.858Z","updatedAt":"2026-12-07T11:11:55.858Z"}]

```

#### 2. 200 — one book with the populated author

```http
$ curl -s --include http://localhost:3001/api/books/6b16947b2d0cfb62f66eb1c7
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 282

{"id":"6b16947b2d0cfb62f66eb1c7","title":"Dune","author":{"id":"6b16947b2d0cfb62f66eb1c0","name":"Frank Herbert"},"year":1965,"genre":"fiction","read":true,"rating":5,"tags":["sci-fi","desert","classic"],"createdAt":"2026-12-07T11:11:55.858Z","updatedAt":"2026-12-07T11:11:55.858Z"}

```

#### 3. 200 — statistics before a change

```http
$ curl -s --include http://localhost:3001/api/stats
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 111

{"total":9,"read":5,"unread":4,"averageRating":4.5,"byGenre":{"fantasy":1,"fiction":5,"history":1,"science":2}}

```

#### 4. 201 — create a book (Location header; tags trimmed and lower-cased; unknown field ignored)

```http
$ curl -s --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"Contact","author":"6b16947b2d0cfb62f66eb1c1","year":1985,"genre":"fiction","tags":[" Aliens ","SETI"],"price":10}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b16947d05935679c5b9d009
Content-Type: application/json; charset=utf-8
Content-Length: 274

{"id":"6b16947d05935679c5b9d009","title":"Contact","author":{"id":"6b16947b2d0cfb62f66eb1c1","name":"Carl Sagan"},"year":1985,"genre":"fiction","read":false,"rating":null,"tags":["aliens","seti"],"createdAt":"2026-12-07T11:11:57.405Z","updatedAt":"2026-12-07T11:11:57.405Z"}

```

#### 5. 200 — statistics after the change (total 9 → 10, fiction 5 → 6)

```http
$ curl -s --include http://localhost:3001/api/stats
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 112

{"total":10,"read":5,"unread":5,"averageRating":4.5,"byGenre":{"fantasy":1,"fiction":6,"history":1,"science":2}}

```

#### 6. 400 — invalid body, one detail per failing field

```http
$ curl -s --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"","author":"6b16947b2d0cfb62f66eb1c1","year":3000,"genre":"poetry","tags":["a","b","c","d","e","f"]}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 248

{"error":"Validation failed","details":["title is required","year must not be later than the current year (got 3000)","genre must be one of: fiction, non-fiction, science, history, fantasy, other (got \"poetry\")","a book can have at most 5 tags"]}

```

#### 7. 400 — a rating for a book that is not read

```http
$ curl -s --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"The Demon-Haunted World","author":"6b16947b2d0cfb62f66eb1c1","year":1995,"rating":5}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 84

{"error":"Validation failed","details":["rating is only allowed when read is true"]}

```

#### 8. 400 — PATCH that sends only read:false for a rated book (the whole document is validated)

```http
$ curl -s --include -X PATCH http://localhost:3001/api/books/6b16947b2d0cfb62f66eb1c7 -H 'Content-Type: application/json' -d '{"read":false}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 84

{"error":"Validation failed","details":["rating is only allowed when read is true"]}

```

#### 9. 400 — malformed id

```http
$ curl -s --include http://localhost:3001/api/books/not-an-id
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 43

{"error":"\"not-an-id\" is not a valid id"}

```

#### 10. 404 — well-formed id that matches nothing

```http
$ curl -s --include http://localhost:3001/api/books/6b0000000000000000000000
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 51

{"error":"Book 6b0000000000000000000000 not found"}

```

#### 11. 400 — author id that does not exist

```http
$ curl -s --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"Ghost Book","author":"6b0000000000000000000000","year":2000}'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 63

{"error":"There is no author with id 6b0000000000000000000000"}

```

#### 12. 409 — duplicate book (same author, title differs only in case), from the unique index

```http
$ curl -s --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"contact","author":"6b16947b2d0cfb62f66eb1c1","year":1985}'
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 58

{"error":"This author already has a book with this title"}

```

#### 13. 409 — deleting an author who still has books

```http
$ curl -s --include -X DELETE http://localhost:3001/api/authors/6b16947b2d0cfb62f66eb1bf
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 80

{"error":"Cannot delete Ursula K. Le Guin: 3 books still reference this author"}

```

#### 14. 204 — delete a book (empty body)

```http
$ curl -s --include -X DELETE http://localhost:3001/api/books/6b16947d05935679c5b9d009
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location


```

#### 15. 404 — the same delete repeated

```http
$ curl -s --include -X DELETE http://localhost:3001/api/books/6b16947d05935679c5b9d009
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 51

{"error":"Book 6b16947d05935679c5b9d009 not found"}

```

#### 16. 200 — PUT with a complete body: omitted optional fields (read, rating, tags) go back to their defaults

```http
$ curl -s --include -X PUT http://localhost:3001/api/books/6b16947b2d0cfb62f66eb1c7 -H 'Content-Type: application/json' -d '{"title":"Dune","author":"6b16947b2d0cfb62f66eb1c0","year":1965,"genre":"fiction"}'
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 259

{"id":"6b16947b2d0cfb62f66eb1c7","title":"Dune","author":{"id":"6b16947b2d0cfb62f66eb1c0","name":"Frank Herbert"},"year":1965,"genre":"fiction","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T11:11:55.858Z","updatedAt":"2026-12-07T11:11:59.342Z"}

```

#### 17. 201 then 409 — create an author, then the same name in another case

```http
$ curl -s --include -X POST http://localhost:3001/api/authors -H 'Content-Type: application/json' -d '{"name":"Isaac Asimov","born":1920}'; echo; curl -s --include -X POST http://localhost:3001/api/authors -H 'Content-Type: application/json' -d '{"name":"ISAAC ASIMOV"}'
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/authors/6b16947f05935679c5b9d00d
Content-Type: application/json; charset=utf-8
Content-Length: 145

{"id":"6b16947f05935679c5b9d00d","name":"Isaac Asimov","born":1920,"createdAt":"2026-12-07T11:11:59.548Z","updatedAt":"2026-12-07T11:11:59.548Z"}
HTTP/1.1 409 Conflict
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 51

{"error":"An author with this name already exists"}

```

#### 18. 400 — repeated query parameter

```http
$ curl -s --include 'http://localhost:3001/api/books?genre=fiction&genre=history'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 56

{"error":"Query parameter \"genre\" must be given once"}

```

#### 19. 400 — malformed JSON body (JSON answer, not HTML)

```http
$ curl -s --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title": "Broken",'
HTTP/1.1 400 Bad Request
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 122

{"error":"Malformed JSON in request body: Expected double-quoted property name in JSON at position 19 (line 1 column 20)"}

```

#### 20. 404 — unknown /api route

```http
$ curl -s --include http://localhost:3001/api/nothing-here
HTTP/1.1 404 Not Found
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 21

{"error":"Not found"}

```

### mongosh (inside the container)

Run with `docker compose exec mongo mongosh readinglist`.

```
readinglist> db.books.findOne()
{
  _id: ObjectId('6b16947b2d0cfb62f66eb1c7'),
  title: 'Dune',
  author: ObjectId('6b16947b2d0cfb62f66eb1c0'),
  year: 1965,
  genre: 'fiction',
  read: false,
  rating: null,
  tags: [],
  createdAt: ISODate('2026-12-07T11:11:55.858Z'),
  updatedAt: ISODate('2026-12-07T11:11:59.342Z'),
  __v: 1
}

readinglist> db.authors.findOne()
{
  _id: ObjectId('6b16947b2d0cfb62f66eb1c0'),
  name: 'Frank Herbert',
  born: 1920,
  createdAt: ISODate('2026-12-07T11:11:55.556Z'),
  updatedAt: ISODate('2026-12-07T11:11:55.556Z'),
  __v: 0
}

readinglist> db.books.getIndexes()
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]

```

What this shows:

- **`db.books.findOne()`** – the book stores only the author's **ObjectId** (`author: ObjectId('…')`), not
  the name: the author is *referenced*. The JSON the API sends contains `{ id, name }` because the route calls
  `populate('author', 'name')`. The tags are a plain array *inside* the book (embedded). The document also has
  `_id`, `__v` (Mongoose's version key: this book was saved by a PUT, so it is `1`) and the two timestamps;
  `_id` and `__v` never reach the client thanks to the `toJSON` transform.
- **`db.authors.findOne()`** – an author is a small document of its own with `name`, `born` and timestamps.
- **`db.books.getIndexes()`** – besides the default `_id_` index there is `title_1_author_1` with
  `unique: true` and the collation `locale: 'en', strength: 2`. That index is what rejects a duplicate book
  (also when only the case of the title differs) with error code 11000.

## Reasoning questions

**1. Persistence.** I seeded the database (9 books) and checked `X-Total-Count` after each step. Restarting
the Node server: still 9 books, because the data is in MongoDB, not in the server's memory any more.
`docker compose down` then `docker compose up -d`: still 9 – `down` removes the container and the network but
not volumes. `docker compose down -v` then `up -d`: 0 books and no collections at all (the API answered
`X-Total-Count: 0` and `GET /api/authors` returned `[]`), because `-v` also deleted the named volume
`web-lab10_mongo-data`. The line that explains it is `- mongo-data:/data/db` under `volumes:` in
`compose.yaml`: MongoDB writes its files to `/data/db`, and that folder lives in the named volume, which
outlives the container until it is deleted explicitly.

**2. unique.** Creating the same book twice (the second time as "TWICE") failed with a `MongoServerError`
with `code: 11000` and the message `E11000 duplicate key error collection: readinglist.books index:
title_1_author_1 collation: …`. `unique` is not a validator: Mongoose does not check anything before saving,
it only uses the option to create a unique index, and it is MongoDB itself that refuses the insert. So the
error is not a `ValidationError` and has no `errors` object. My `handleDbError` helper checks
`err.code === 11000` and answers 409; there is no "search first, then insert", which would also have a race
between two requests.

**3. Update validators.** In a scratch script, `Book.findByIdAndUpdate(id, { year: 3000 })` with no options
simply saved the year 3000 – no validation at all. With `{ runValidators: true }` it failed with
`ValidationError: year must not be later than the current year (got 3001)`. But update validators run with
the *query* as `this`, not the document, so my rating rule (`this.read === true`) cannot see the stored
`read` value: sending only `{ rating: 4 }` to *Dune*, which **is** read, was wrongly rejected with "rating is
only allowed when read is true". With find → change → `save()` the whole merged document is validated with the
real values, so both cases are right, defaults and setters (trim, lowercase) apply, and `updatedAt` changes.

**4. Not found vs invalid.** A malformed id (`not-an-id`) cannot be converted to an ObjectId at all; if it
reached Mongoose, `findById` would throw a `CastError`. A well-formed id (24 hex characters) that matches
nothing is a perfectly valid query that simply returns `null`. My routes check the id first with
`mongoose.isObjectIdOrHexString` and answer **400** for a malformed one; for a valid id with no document they
answer **404**. (If a cast error happens anyway, the helper also turns it into a 400.)

**5. Embedding vs referencing.** Tags are small strings that belong to one book, are always shown with it and
have no data of their own, so embedding them means one read and no joins. An author is a thing of its own with
its own data (`born`), is shared by many books and can be renamed once for all of them, so the book stores a
reference. If tags got their own data – a description or a colour chosen by the user, or a page listing all
tags with counts that must be renamed everywhere at once – I would move them to their own collection and
reference them. In the other direction, if authors were only a name typed per book with no shared data, I
would embed the name and drop the `authors` collection.

**6. Integrity and populate.** I temporarily disabled the `bookCount > 0` check and deleted Ursula K. Le Guin:
the API answered 204, and afterwards `GET /api/books/<A Wizard of Earthsea>` returned `"author": null`. In
mongosh the book still had `author: ObjectId('6b1694b7…df87')` – a dangling reference to a document that no
longer exists; `populate` could not find it and put `null`. (I then restored the check with
`git checkout server.js` and reseeded.) With Mongoose's debug option on, a list of ten books sent exactly
**two** queries: `books.find({})` and then one `authors.find({ _id: { $in: [ …5 ids… ] } })`. `populate`
collects the distinct author ids of all books on the page and fetches them in one extra query, then puts each
author into its book in JavaScript – it is not a database join and not one query per book.

**7. Secrets and configuration.** The connection string is only in `server/.env` (my real one) and, as a
placeholder, in `server/.env.example`; `server.js` and `seed.js` read `process.env.MONGODB_URI` with a
local default for the Compose database. Only `.env.example` is committed: `.env` is in `.gitignore`. A
classmate copies `.env.example` to `.env` and changes the value there; for a hosted database (e.g. Atlas, whose
string contains a password) only that line in their own `.env` changes – no code is edited and nothing secret is
committed. On a hosting platform the same variable is set in its environment settings.

## Self-study notes

- **Case-insensitive uniqueness.** A unique index can have a *collation*. With
  `{ locale: 'en', strength: 2 }` MongoDB compares strings ignoring case (strength 1 would also ignore
  accents). I declared `bookSchema.index({ title: 1, author: 1 }, { unique: true, collation: { locale: 'en',
  strength: 2 } })`. Tested with the evidence above: "contact" after "Contact" by the same author → 409. The
  alternative would be a normalised extra field (e.g. `titleLower`) with a normal unique index.
- **Statistics with `$group`.** I used the aggregation pipeline (`$group` with `$sum`, `$cond` and `$avg`)
  so MongoDB counts the books and only two tiny results travel to Node, instead of loading every book into
  JavaScript. `$avg` ignores `null`, which is exactly the "rated books only" average.
- **`isValidObjectId` vs `isObjectIdOrHexString`.** The documentation says `isValidObjectId` returns true for
  anything Mongoose *can cast* to an ObjectId, which historically included any 12-character string, while
  `isObjectIdOrHexString` only accepts an ObjectId or a 24-character hex string. With the Mongoose version used
  here (9.x) both returned `false` for `"123456789012"`, `"hello-world!"` and `123`, and `true` for a real id;
  I still use `isObjectIdOrHexString` because it states exactly the rule I want.
- **Logging queries.** `mongoose.set('debug', true)` (or a function) prints every query Mongoose sends.
  That is how I saw that `populate` adds one `$in` query (question 6).
- **`lean()`.** A lean query returns plain JavaScript objects instead of Mongoose documents: faster, but
  without getters, virtuals, `save()` – and without the schema's `toJSON` transform. In my test the JSON of a
  normal document had the keys `id,title,author,…` while the lean result had `_id,…,__v`. So I do not use
  `lean()` for responses; it would leak `_id` and `__v` to the client.
- **Container logs.** `docker compose logs mongo` (add `-f` to follow, `--tail 50` for the end) shows
  MongoDB's structured JSON log, for example a `"msg":"Connection accepted"` line each time the server or
  the seed script connects.

## Challenges

- **The rating rule in PATCH.** My first idea was `findByIdAndUpdate` with `runValidators`, but the rating
  validator needs `this.read`, which is not available in update validators. Switching to find → change →
  `save()` fixed it and made PUT's "back to defaults" easy as well.
- **Pages and the total.** The client used to get `{ items, total }`; now the body is a plain array and the
  total is a header. The header was invisible to `fetch` until I added `exposedHeaders: ['X-Total-Count',
  'Location']` to the CORS options.
- **Empty last page.** After deleting the only book on the last page the list was empty. The list effect now
  notices an empty page with `page > 1` and steps back one page.
- **Port already in use.** Port 3000 was taken by another program on my computer; changing `PORT` in
  `server/.env` and `VITE_API_URL` in `client/.env` was enough, which showed that the configuration through
  environment variables works.
