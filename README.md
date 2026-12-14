# Week 3 — Student Management REST API

A RESTful Student Management API built from scratch using **Node.js**, **Express.js**, and **MySQL** (`mysql2/promise`). Designed with clean separation of concerns, parameterized SQL queries, input validation, centralized error handling, and startup database connectivity verification.

---

## Project Structure

```text
student-management-rest-api/
├── database/
│   └── schema.sql                # Database and students table DDL
├── src/
│   ├── config/
│   │   └── db.js                 # MySQL connection pool & startup ping helper
│   ├── controllers/
│   │   └── studentController.js  # Request handlers & parameterized SQL queries
│   ├── middleware/
│   │   ├── errorHandler.js       # AppError class, 404 handler, centralized 4xx/5xx handler
│   │   └── validateStudent.js    # Input type/field validation for ID, POST, PUT, PATCH
│   ├── routes/
│   │   └── studentRoutes.js      # Express route definitions for /api/students
│   ├── app.js                    # Express app wiring (JSON parser, health check, routes, errors)
│   └── server.js                 # Entry point: loads .env, verifies DB, starts HTTP server
├── tests/
│   └── studentApi.test.js        # Automated API tests (node:test + mock MySQL pool)
├── .env.example                  # Safe environment variable template
├── .gitignore
└── package.json
```

---

## Prerequisites

- **Node.js** v18+ (tested with Node.js v26)
- **MySQL** 8.0+ (local server or Docker container)
- **Postman** (for manual endpoint testing)

---

## 1. Setup & Installation

### Clone and install dependencies

```bash
git clone <your-repo-url>
cd "student rest api"
npm install
```

### Configure environment variables

Copy `.env.example` to `.env` and fill in your local MySQL credentials:

```bash
cp .env.example .env
```

`.env` example:

```env
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=student_management_db
DB_CONNECTION_LIMIT=10
```

> **Security Note:** Never commit `.env` or hardcode database passwords in source files. `.gitignore` already excludes `.env`.

---

## 2. Database Setup & Connectivity Check

Run the schema script in MySQL to create `student_management_db` and the `students` table:

```bash
mysql -u root -p < database/schema.sql
```

*(On Windows PowerShell, you can run `Get-Content database/schema.sql | mysql -u root -p` or execute `database/schema.sql` directly inside MySQL Workbench.)*

### Start the server and verify connectivity

```bash
npm run dev
```

On startup, `src/server.js` calls `verifyDatabaseConnection()` before opening the HTTP port:

- **Success output:**
  ```text
  MySQL connection verified successfully.
  Server running on http://localhost:3000
  ```
- **Failure output (e.g., wrong password or MySQL stopped):**
  ```text
  Failed to connect to MySQL on startup: Access denied for user ...
  ```
  The process exits with code `1` so the API never runs silently without a working database.

You can also verify the running server with:

```text
GET http://localhost:3000/health
```

---

## 3. REST API Documentation

**Base URL:** `http://localhost:3000/api/students`

### Endpoints Summary

| Method | Endpoint | Description | Success Status |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/students` | Register a new student | `201 Created` |
| `GET` | `/api/students` | Retrieve all students (supports `?department=` & `?status=`) | `200 OK` |
| `GET` | `/api/students/:id` | Retrieve a single student by ID | `200 OK` |
| `PUT` | `/api/students/:id` | Replace all fields of an existing student | `200 OK` |
| `PATCH` | `/api/students/:id` | Partially update one or more fields | `200 OK` |
| `DELETE` | `/api/students/:id` | Delete a student by ID | `200 OK` |

---

### 1. Register a Student — `POST /api/students`

**Request Body:**

```json
{
  "roll_number": "CS-2026-001",
  "first_name": "Aarav",
  "last_name": "Sharma",
  "email": "aarav.sharma@university.edu",
  "department": "Computer Science",
  "enrollment_year": 2026,
  "gpa": 3.85,
  "status": "active"
}
```

*(Note: `gpa` defaults to `null` and `status` defaults to `"active"` if omitted.)*

**Response (`201 Created`):**

```json
{
  "success": true,
  "message": "Student registered successfully.",
  "data": {
    "id": 1,
    "roll_number": "CS-2026-001",
    "first_name": "Aarav",
    "last_name": "Sharma",
    "email": "aarav.sharma@university.edu",
    "department": "Computer Science",
    "enrollment_year": 2026,
    "gpa": 3.85,
    "status": "active",
    "created_at": "2026-12-12T08:00:00.000Z",
    "updated_at": "2026-12-12T08:00:00.000Z"
  }
}
```

---

### 2. Retrieve All Students — `GET /api/students`

Optional query parameters:
- `department` (e.g., `/api/students?department=Computer%20Science`)
- `status` (`active`, `inactive`, or `graduated`)

**Response (`200 OK`):**

```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "id": 1,
      "roll_number": "CS-2026-001",
      "first_name": "Aarav",
      "last_name": "Sharma",
      "email": "aarav.sharma@university.edu",
      "department": "Computer Science",
      "enrollment_year": 2026,
      "gpa": 3.85,
      "status": "active",
      "created_at": "2026-12-12T08:00:00.000Z",
      "updated_at": "2026-12-12T08:00:00.000Z"
    }
  ]
}
```

---

### 3. Retrieve Single Student — `GET /api/students/:id`

**Response (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "roll_number": "CS-2026-001",
    "first_name": "Aarav",
    "last_name": "Sharma",
    "email": "aarav.sharma@university.edu",
    "department": "Computer Science",
    "enrollment_year": 2026,
    "gpa": 3.85,
    "status": "active",
    "created_at": "2026-12-12T08:00:00.000Z",
    "updated_at": "2026-12-12T08:00:00.000Z"
  }
}
```

---

### 4. Replace Student — `PUT /api/students/:id`

Requires all mandatory fields (`roll_number`, `first_name`, `last_name`, `email`, `department`, `enrollment_year`).

**Request Body:**

```json
{
  "roll_number": "CS-2026-001",
  "first_name": "Aarav",
  "last_name": "Verma",
  "email": "aarav.verma@university.edu",
  "department": "Data Science",
  "enrollment_year": 2026,
  "gpa": 3.92,
  "status": "active"
}
```

**Response (`200 OK`):**

```json
{
  "success": true,
  "message": "Student updated successfully.",
  "data": {
    "id": 1,
    "roll_number": "CS-2026-001",
    "first_name": "Aarav",
    "last_name": "Verma",
    "email": "aarav.verma@university.edu",
    "department": "Data Science",
    "enrollment_year": 2026,
    "gpa": 3.92,
    "status": "active",
    "created_at": "2026-12-12T08:00:00.000Z",
    "updated_at": "2026-12-12T08:05:00.000Z"
  }
}
```

---

### 5. Partially Update Student — `PATCH /api/students/:id`

Requires at least one valid updatable field.

**Request Body:**

```json
{
  "gpa": 3.95,
  "status": "graduated"
}
```

**Response (`200 OK`):** Returns `{ "success": true, "message": "Student updated successfully.", "data": { ... } }`.

---

### 6. Delete Student — `DELETE /api/students/:id`

**Response (`200 OK`):**

```json
{
  "success": true,
  "message": "Student deleted successfully."
}
```

---

## 4. Error Responses

| Status | Cause | Example Response |
| :--- | :--- | :--- |
| `400 Bad Request` | Invalid ID, missing fields, wrong types, or malformed JSON | `{ "success": false, "error": { "message": "Validation failed.", "details": [...] } }` |
| `404 Not Found` | Student ID does not exist or unknown route | `{ "success": false, "error": { "message": "Student with id 999 was not found." } }` |
| `409 Conflict` | Duplicate `email` or `roll_number` (`ER_DUP_ENTRY`) | `{ "success": false, "error": { "message": "A student with this email already exists." } }` |
| `500 Internal Server Error` | Unexpected server or database outage | `{ "success": false, "error": { "message": "Internal server error." } }` |

---

## 5. Postman Testing Guide

1. **Verify Server Health**
   - **Method:** `GET` | **URL:** `http://localhost:3000/health`
   - **Expected:** `200 OK` with `"status": "ok"`.

2. **Create a Student**
   - **Method:** `POST` | **URL:** `http://localhost:3000/api/students`
   - **Headers:** `Content-Type: application/json`
   - **Body (raw JSON):** Use the `POST` example above.
   - **Expected:** `201 Created`. Note the returned `data.id` (e.g., `1`).

3. **Test Duplicate Rejection (`409 Conflict`)**
   - Re-send the exact same `POST` request.
   - **Expected:** `409 Conflict` with `"A student with this roll_number already exists."` (or email).

4. **Test Validation (`400 Bad Request`)**
   - Send `POST` with `{ "email": "bad-email", "gpa": 6 }`.
   - **Expected:** `400 Bad Request` with field-level `error.details`.

5. **Get All Students**
   - **Method:** `GET` | **URL:** `http://localhost:3000/api/students`
   - **Expected:** `200 OK` with `count` and `data` array.

6. **Get Student by ID**
   - **Method:** `GET` | **URL:** `http://localhost:3000/api/students/1`
   - **Expected:** `200 OK`. Try `/api/students/999` to confirm `404 Not Found`, and `/api/students/abc` to confirm `400 Bad Request`.

7. **Full Update (`PUT`) & Partial Update (`PATCH`)**
   - **Method:** `PUT` | **URL:** `http://localhost:3000/api/students/1` | **Headers:** `Content-Type: application/json` | **Body:** Full student JSON -> `200 OK`.
   - **Method:** `PATCH` | **URL:** `http://localhost:3000/api/students/1` | **Headers:** `Content-Type: application/json` | **Body:** `{ "gpa": 3.95 }` -> `200 OK`.

8. **Delete Student**
   - **Method:** `DELETE` | **URL:** `http://localhost:3000/api/students/1`
   - **Expected:** `200 OK`. Re-run `GET /api/students/1` to verify `404 Not Found`.

---

## 6. Running Automated Tests

```bash
npm test
```

The test suite uses Node's built-in test runner (`node:test`) with a mock MySQL pool to verify routing, validation, CRUD behavior, and `400`/`404`/`409`/`500` responses.

---

## 7. LinkedIn Post Draft Outline

> **Hook:** Wrapped up Week 3 of backend engineering by building a Student Management REST API from scratch using Node.js, Express.js, and MySQL.
>
> **What I built:**
> - Modular Express architecture separating config, routes, controllers, validation middleware, and centralized error handling.
> - A normalized MySQL `students` schema with unique constraints (`roll_number`, `email`), check constraints (`gpa`), and automatic timestamps.
> - Full CRUD endpoints (`POST`, `GET`, `PUT`, `PATCH`, `DELETE`) using `mysql2/promise` connection pooling and parameterized queries.
>
> **Key engineering takeaways:**
> - Why connection pooling + startup health checks prevent silent DB failures.
> - Mapping database constraint errors (like `ER_DUP_ENTRY`) cleanly to HTTP semantics (`409 Conflict`) in one central error handler instead of repeating `try/catch` boilerplate.
> - Differentiating `PUT` (full resource replacement) vs `PATCH` (partial updates) at both the validation and SQL layers.
>
> **Call to action:** Repo link below — always open to feedback from fellow backend engineers on schema design or API conventions! `#NodeJS #ExpressJS #MySQL #BackendEngineering #RESTAPI`
