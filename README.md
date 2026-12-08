# Task Manager API

A RESTful Task Management API built with Node.js, Express, and PostgreSQL. The project provides CRUD operations for managing tasks, input validation, centralized error handling, and automated testing.

## Features

- Full CRUD operations for tasks.
- PostgreSQL database integration using `pg` and Connection Pooling.
- Layered architecture separating routes, controllers, services, and repositories.
- Dependency Injection for better modularity and testability.
- Request validation middleware.
- Centralized error handling.
- Unit and integration tests.
- Separate database configurations for development and testing.

## Tech Stack

- **Runtime:** Node.js
- **Backend Framework:** Express.js 5
- **Database:** PostgreSQL
- **Database Driver:** node-postgres (`pg`)
- **Testing:** Node.js Test Runner and Supertest
- **Development:** Nodemon
- **Module System:** ES Modules

## Project Structure

```text
src/
├── app.js
├── server.js
├── config/
│   ├── database.js
│   └── database-testing.js
├── controllers/
│   └── tasks.controller.js
├── middleware/
│   └── validateTask.js
├── repositories/
│   └── tasks.repository.js
├── routes/
│   └── tasks.routes.js
└── services/
    └── tasks.service.js

tests/
├── api/
│   └── tasks.api.test.js
├── controllers/
│   └── tasks.controller.test.js
├── repositories/
│   └── tasks.repository.test.js
└── services/
    └── tasks.service.test.js
```

## Architecture

The application follows a layered architecture:

- **Routes:** Define API endpoints and connect them to middleware and controllers.
- **Middleware:** Validate incoming request data.
- **Controllers:** Handle HTTP requests and responses.
- **Services:** Implement business logic and validation rules.
- **Repositories:** Handle database queries and data access.
- **Config:** Manage PostgreSQL connection pools.

Dependencies are injected through factory functions, allowing the application to use different database pools in development and testing.

## Prerequisites

Make sure you have the following installed:

- Node.js
- npm
- PostgreSQL

## Installation

Clone the repository:

```bash
git clone https://github.com/Abdul-Rahman-Ahmed/task-manager-api
cd task-manager-api
```

Install dependencies:

```bash
npm install
```

## Environment Configuration

Create a `.env` file in the project root:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=task_manager
```

For testing, create a separate `.env.test` file:

```env
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=task_manager_test
```

The project includes an `.env.example` file as a template.

**Important:** Never commit `.env` or `.env.test` files containing real credentials.

## Database Setup

Create the development and testing databases:

```sql
CREATE DATABASE task_manager;
CREATE DATABASE task_manager_test;
```

Connect to each database and execute the following SQL:

```sql
CREATE TABLE tasks (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);
```

Both databases should have the same table structure.

## Running the Application

Start the development server:

```bash
npm run dev
```

Or start the application normally:

```bash
npm start
```

By default, the API runs at:

```text
http://localhost:3000
```

## Running Tests

Run the complete test suite:

```bash
npm test
```

The test suite covers:

- API integration tests.
- Controller tests.
- Service unit tests.
- Repository integration tests.

The testing environment uses a separate PostgreSQL database to avoid affecting development data.

## API Documentation

Base URL:

```text
http://localhost:3000
```

All endpoints use the `/tasks` resource.

### 1. Get All Tasks

**GET** `/tasks`

Returns all tasks ordered by ID in ascending order.

Example response:

```json
[
  {
    "id": 1,
    "title": "Learn Node.js",
    "completed": false,
    "created_at": "2026-12-08T10:00:00.000Z"
  }
]
```

### 2. Get Task by ID

**GET** `/tasks/:id`

Returns a specific task.

Example:

```text
GET /tasks/1
```

### 3. Create Task

**POST** `/tasks`

Request body:

```json
{
  "title": "Learn PostgreSQL"
}
```

Success status: `201 Created`

Example response:

```json
{
  "data": {
    "id": 2,
    "title": "Learn PostgreSQL",
    "completed": false,
    "created_at": "2026-12-08T10:00:00.000Z"
  }
}
```

### 4. Replace Task

**PUT** `/tasks/:id`

Replaces the task's editable fields.

Request body:

```json
{
  "title": "Learn Express",
  "completed": true
}
```

Both `title` and `completed` are required.

Success status: `200 OK`

### 5. Partially Update Task

**PATCH** `/tasks/:id`

Updates one or more task fields.

Request body:

```json
{
  "completed": true
}
```

Or:

```json
{
  "title": "Learn Backend Development"
}
```

At least one valid field is required.

Success status: `200 OK`

### 6. Delete Task

**DELETE** `/tasks/:id`

Deletes a task by its ID.

Success status: `204 No Content`

## HTTP Status Codes

| Status Code | Description                         |
| ----------- | ----------------------------------- |
| 200         | Request completed successfully      |
| 201         | Resource created successfully       |
| 204         | Resource deleted successfully       |
| 400         | Invalid request or validation error |
| 404         | Resource or route not found         |
| 500         | Internal server error               |

## License

This project is available under the MIT License.
