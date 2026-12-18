# Task Manager API

A RESTful task management API built with Node.js, Express, and PostgreSQL. It supports user registration and login, JWT-based authentication, and user-isolated CRUD operations for tasks.

## Features

### Authentication

- User registration with normalized email addresses.
- Password policy validation.
- Password hashing with bcrypt.
- Login with bcrypt password verification.
- HS256 JWT access-token generation.
- Bearer-token authentication for protected task routes.
- Task ownership enforcement by authenticated user ID.

### Task Management

- Create tasks.
- Retrieve all tasks owned by the authenticated user.
- Retrieve a task by ID.
- Replace a task with `PUT`.
- Partially update a task with `PATCH`.
- Delete a task.
- Titles trimmed to remove leading and trailing whitespace.
- Maximum task-title length of 255 characters.

### Other Features

- PostgreSQL connection pooling.
- Layered route, controller, service, repository, middleware, and utility structure.
- Zod validation for user registration and login.
- Centralized route and error handling.
- Unit and integration coverage with the Node.js test runner and Supertest.

## Tech Stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js |
| Language/Module system | JavaScript (ES modules) |
| Web framework | Express 5 |
| Database | PostgreSQL |
| PostgreSQL driver | `pg` |
| Password hashing | `bcrypt` |
| Authentication | `jsonwebtoken` |
| Validation | `zod` |
| Environment variables | `dotenv` |
| Development server | `nodemon` |
| Testing | Node.js `node:test` and Supertest |

## Project Architecture

The application uses a layered architecture and dependency injection. `createApp(pool)` accepts a PostgreSQL pool, then creates the user and task routers with the same pool.

```text
src/
├── app.js                    # Express app, middleware, route mounting, error handlers
├── server.js                 # Environment loading, validation, pool/server startup
├── config/
│   ├── env.js                # Required environment-variable validation
│   └── database.js           # PostgreSQL connection pool
├── routes/
│   ├── users.routes.js        # Registration and login routes
│   └── tasks.routes.js        # Protected task routes
├── middleware/
│   ├── authenticate.js       # Bearer/JWT verification
│   ├── users.validate.js     # Zod registration/login schemas
│   └── validateTask.js       # Task ID and body validation
├── controllers/
│   ├── users.controller.js   # HTTP handling for users
│   └── tasks.controller.js   # HTTP handling for tasks
├── services/
│   ├── users.service.js      # User registration/login business logic
│   └── tasks.service.js      # Task business rules and ownership checks
├── repositories/
│   ├── users.repository.js    # User SQL queries
│   └── tasks.repository.js    # Task SQL queries
└── utils/
    ├── password.js           # bcrypt hash and compare helpers
    └── token.js              # JWT creation

tests/
├── config/                    # Environment-validation tests
├── controllers/               # Controller unit tests
├── integration/               # PostgreSQL-backed API tests
├── middlewares/               # Authentication middleware tests
├── repositories/              # Repository integration tests
├── services/                  # Service unit tests
├── utils/                     # Password and JWT tests
├── validations/               # Zod validation tests
└── helpers/app.js             # Test app and test database pool
```

### Request lifecycle

1. `src/server.js` loads `.env`, validates configuration, and starts the Express app.
2. `src/app.js` parses JSON and mounts `/users` and `/tasks`.
3. Route middleware validates authentication or request data.
4. Controllers extract request values and invoke services.
5. Services apply business rules.
6. Repositories execute parameterized PostgreSQL queries.
7. Controllers return HTTP responses, or pass errors to the centralized error middleware.

## Prerequisites

- **Node.js:** a modern Node.js release with ES module and top-level `await` support. The project does not declare an exact `engines.node` version.
- **npm:** included with Node.js.
- **PostgreSQL:** a running PostgreSQL server and a database for development. No minimum PostgreSQL version is declared.
- **A test database:** required to run the integration and repository tests.

## Installation and Setup

```bash
git clone https://github.com/Abdul-Rahman-Ahmed/task-manager-api.git
cd task-manager-api
npm install
```

Create the development and test databases in PostgreSQL:

```sql
CREATE DATABASE task_manager;
CREATE DATABASE task_manager_test;
```

Create `.env` for development:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_database_password
DB_NAME=task_manager
SALT_ROUND=12
JWT_SECRET=replace-with-a-random-secret-of-at-least-32-characters
JWT_EXPIRES_IN=1h
```

Create `.env.test` for integration/repository tests:

```env
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_database_password
DB_NAME=task_manager_test
SALT_ROUND=12
JWT_SECRET=replace-with-a-separate-random-test-secret-at-least-32
JWT_EXPIRES_IN=1h
```

Both `.env` and `.env.test` are ignored by Git. Never commit real passwords or JWT secrets.

No migration or SQL setup files are included in this repository. Create the tables before starting or testing the API, using the representative schema in the next section.

Start development mode:

```bash
npm run dev
```

Start without Nodemon:

```bash
npm start
```

The server listens on `PORT`, or defaults to port `3000` if `PORT` is not set.

## Environment Variables

| Variable | Required | Purpose | Safe example |
| --- | --- | --- | --- |
| `PORT` | No | HTTP port used by `src/server.js`. | `3000` |
| `DB_HOST` | Yes | PostgreSQL host. | `localhost` |
| `DB_PORT` | Yes | PostgreSQL port; must be an integer from `1` to `65535`. | `5432` |
| `DB_USER` | Yes | PostgreSQL login username. | `postgres` |
| `DB_PASSWORD` | Yes | PostgreSQL login password. | `replace-with-a-local-password` |
| `DB_NAME` | Yes | PostgreSQL database name. | `task_manager` |
| `SALT_ROUND` | Yes | bcrypt cost factor; must be an integer from `4` to `31`. | `12` |
| `JWT_SECRET` | Yes | Secret used to sign and verify HS256 JWTs; at least 32 characters are required. | `replace-with-a-random-32-character-secret` |
| `JWT_EXPIRES_IN` | Yes | JWT lifetime accepted by `jsonwebtoken`, such as `1h` or `7d`. | `1h` |

Startup fails with an HTTP-style `500`-class configuration error if a required database, JWT, or bcrypt variable is invalid or missing.

## Database Design

The repository does not include migration files, so the application does not create tables automatically. The following representative PostgreSQL schema reflects the table and column names used by the repositories and tests. Adjust existing schemas if they use different defaults or constraints.

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    hash_password TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tasks (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX tasks_user_id_idx ON tasks(user_id);
```

### `users`

| Column | Source/API use |
| --- | --- |
| `id` | Primary key; used as the JWT `sub` subject and task owner ID. |
| `email` | Unique, normalized to lowercase by the user service before storage. |
| `hash_password` | bcrypt password hash; never returned by user endpoints. |
| `created_at` | Returned by repository `RETURNING` and login queries. |
| `updated_at` | Returned by repository `RETURNING` and login queries. |

### `tasks`

| Column | Source/API use |
| --- | --- |
| `id` | Primary key. |
| `title` | Non-empty string, trimmed, maximum 255 characters. |
| `completed` | Boolean, defaulting to `false`. |
| `user_id` | Foreign key to `users.id`; all task queries include this owner ID. |

The relationship is one user to many tasks. Task reads, updates, and deletes are scoped to `WHERE user_id = authenticated_user_id`.

## API Documentation

Base URL:

```text
http://localhost:3000
```

### Headers

For task endpoints:

```http
Authorization: Bearer <access-token>
Content-Type: application/json
```

For registration and login:

```http
Content-Type: application/json
```

---

### Register a user

**POST** `/users`

Creates a user. The email is trimmed and lowercased. The password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number, one special character, and no more than 72 UTF-8 bytes.

```json
{
  "email": "developer@example.com",
  "password": "StrongPass@33"
}
```

Successful response: `201 Created`

```json
{
  "id": 1,
  "email": "developer@example.com",
  "created_at": "2026-12-18T03:00:00.000Z",
  "updated_at": "2026-12-18T03:00:00.000Z"
}
```

Possible errors:

| Status | Message or behavior |
| --- | --- |
| `400` | Zod validation message, for example invalid email or password policy violation. |
| `409` | `{"status":"fail","message":"User already exist"}` |
| `500` | Centralized server error. |

### Login

**POST** `/users/login`

Verifies the email and password and returns the user fields plus an access token.

```json
{
  "email": "developer@example.com",
  "password": "StrongPass@33"
}
```

Successful response: `200 OK`

```json
{
  "id": 1,
  "email": "developer@example.com",
  "created_at": "2026-12-18T03:00:00.000Z",
  "updated_at": "2026-12-18T03:00:00.000Z",
  "accessToken": "<jwt>"
}
```

Possible errors:

| Status | Message |
| --- | --- |
| `400` | Zod validation message. |
| `401` | `{"status":"fail","message":"Invalid email or password"}` |

---

### List tasks

**GET** `/tasks`

Returns every task owned by the authenticated user, ordered by `id` ascending.

Successful response: `200 OK`

```json
[
  {
    "id": 10,
    "title": "Learn PostgreSQL",
    "completed": false,
    "user_id": 1
  }
]
```

### Get a task

**GET** `/tasks/:id`

Returns a task only when it belongs to the authenticated user.

Successful response: `200 OK`

```json
{
  "id": 10,
  "title": "Learn PostgreSQL",
  "completed": false,
  "user_id": 1
}
```

Possible errors:

| Status | Response |
| --- | --- |
| `400` | `{"message":"not vaild ID"}` for a non-positive/non-integer ID |
| `401` | Authentication error |
| `404` | `{"status":"fail","message":"task not found"}` |

### Create a task

**POST** `/tasks`

Creates a task owned by the authenticated user. `user_id` supplied in the request body is ignored.

```json
{
  "title": "Learn PostgreSQL"
}
```

Successful response: `201 Created`

```json
{
  "data": {
    "id": 10,
    "title": "Learn PostgreSQL",
    "completed": false,
    "user_id": 1
  }
}
```

Possible errors:

| Status | Response |
| --- | --- |
| `400` | `{"message":"Invalid request body"}` or `{"message":"Not Valid Title"}` |
| `401` | Authentication error |

Titles longer than 255 characters are rejected. A title containing only whitespace is rejected.

### Replace a task

**PUT** `/tasks/:id`

Requires both `title` and `completed`. Unknown fields are rejected.

```json
{
  "title": "Learn Express",
  "completed": true
}
```

Successful response: `200 OK`

```json
{
  "data": {
    "id": 10,
    "title": "Learn Express",
    "completed": true,
    "user_id": 1
  }
}
```

Possible errors:

| Status | Behavior |
| --- | --- |
| `400` | Invalid ID, body, title, or completed value. |
| `401` | Authentication error. |
| `404` | `{"status":"fail","message":"task not found"}` |

### Partially update a task

**PATCH** `/tasks/:id`

Updates at least one of `title` or `completed`. Unknown fields are rejected.

```json
{
  "completed": true
}
```

Successful response: `200 OK`

```json
{
  "data": {
    "id": 10,
    "title": "Learn PostgreSQL",
    "completed": true,
    "user_id": 1
  }
}
```

Possible errors:

| Status | Behavior |
| --- | --- |
| `400` | Invalid ID, empty body, unknown field, invalid title, or invalid boolean. |
| `401` | Authentication error. |
| `404` | `{"status":"fail","message":"task not found"}` |

### Delete a task

**DELETE** `/tasks/:id`

Deletes a task only when it belongs to the authenticated user.

Successful response: `204 No Content`

No response body is returned.

Possible errors:

| Status | Response |
| --- | --- |
| `400` | `{"message":"Not Valid ID"}` for an invalid ID |
| `401` | Authentication error |
| `404` | `{"status":"fail","message":"Task Not Found"}` |

### Unknown route

`404 Not Found`

```json
{
  "status": "fail",
  "message": "Route Not Found"
}
```

## Authentication and Authorization

### Registration

`POST /users` trims and lowercases the email. The service checks for an existing normalized email and hashes the password with bcrypt.

The `SALT_ROUND` environment variable controls the bcrypt cost. If it is absent, `hashPassword()` falls back to `12`, although startup validation requires `SALT_ROUND` in the server environment.

### Login

`POST /users/login` trims and lowercases the email, finds the user, compares the submitted password with `hash_password`, and removes `hash_password` before returning the user.

The login response contains `accessToken`, signed with:

- Subject claim `sub`: the numeric user ID.
- Algorithm: HS256.
- Expiration: `JWT_EXPIRES_IN`.

### Protected routes

Send the token exactly as a bearer credential:

```http
Authorization: Bearer <access-token>
```

The middleware:

1. Requires an `Authorization` header.
2. Requires exactly `Bearer <token>`.
3. Verifies the signature and expiration with `JWT_SECRET`.
4. Requires the `sub` claim to be a positive integer.
5. Adds `{ id: decoded.sub }` to `req.user`.

All task operations use `req.user.id` to scope SQL queries. A user cannot list, retrieve, modify, or delete another user's tasks.

## Validation and Error Handling

### User validation

The registration and login middleware uses Zod strict objects:

- Unknown fields are rejected.
- Registration email is trimmed and checked as an email.
- Password registration policy is enforced.
- Login password must be a non-empty string.
- Password values cannot exceed 72 UTF-8 bytes.

Zod validation errors use the first issue message.

### Task validation

Task middleware validates request bodies and IDs before controllers run:

- IDs must be positive integers.
- Create title must be a non-empty string.
- Create title must be at most 255 characters after trimming.
- `PUT` requires exactly a title and completed boolean; unknown fields are rejected.
- `PATCH` requires a non-empty object containing only `title` and/or `completed`.

The service layer repeats and extends important validation, including title length and ownership-aware not-found checks.

### Error response format

Most errors from the centralized middleware use:

```json
{
  "status": "fail",
  "message": "Human-readable error message"
}
```

Some task validation middleware responses contain only `{"message":"..."}`. Preserve the actual response shape shown in this README rather than assuming every 400 response has a `status` field.

Malformed JSON is handled by Express and can reach the centralized error handler with status `400`.

## Testing

The test suite uses `node:test` and Supertest. Integration and repository tests connect to PostgreSQL through `.env.test`, while unit tests mock services or repositories.

Create a separate test database and configure `.env.test` before running the full suite. The test helper loads `.env.test`, validates it, and creates the app with the test pool.

Run all tests:

```bash
npm test
```

This executes `node --test`, which discovers the project's `*.test.js` files.

Run a focused test file:

```bash
node --test tests/integration/users.test.js
node --test tests/integration/tasks.test.js
```

## Available Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `start` | `npm start` | Start the API once with `node src/server.js`. |
| `dev` | `npm run dev` | Start with Nodemon and restart on source changes. |
| `test` | `npm test` | Run the Node.js test runner over discovered test files. |

## Future Improvements

The following are suggestions only; they are not implemented:

- Add database migrations and seed scripts.
- Add automated table creation or a migration CLI.
- Add refresh tokens or token revocation.
- Add pagination and filtering for task lists.
- Add task search or sorting options.
- Add Swagger/OpenAPI documentation.
- Add role-based authorization.
- Add rate limiting and security headers.
- Add structured application logging and request tracing.
- Add a Docker Compose setup for the API and PostgreSQL.
- Add CI configuration for linting and test automation.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
