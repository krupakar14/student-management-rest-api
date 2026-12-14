import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createInMemoryPool } from '../src/config/inMemoryDb.js';
import { createStudentRouter } from '../src/routes/studentRoutes.js';
import { createStudentController } from '../src/controllers/studentController.js';

async function startTestServer(mockPool) {
  const controller = createStudentController(mockPool);
  const router = createStudentRouter(controller);
  const app = createApp({ studentRouter: router });

  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

describe('Student Management REST API', () => {
  let server;
  let baseUrl;

  beforeEach(async () => {
    const started = await startTestServer(createInMemoryPool());
    server = started.server;
    baseUrl = started.baseUrl;
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('responds 200 on GET /health', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.status, 'ok');
  });

  it('registers, retrieves, updates (PUT & PATCH), and deletes a student', async () => {
    const createRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roll_number: 'cs-2026-001',
        first_name: 'Aarav',
        last_name: 'Sharma',
        email: 'Aarav.Sharma@Example.EDU',
        department: 'Computer Science',
        enrollment_year: 2026,
        gpa: 3.85,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.success, true);
    assert.equal(created.data.id, 1);
    assert.equal(created.data.roll_number, 'CS-2026-001');
    assert.equal(created.data.email, 'aarav.sharma@example.edu');
    assert.equal(created.data.status, 'active');

    // GET all
    const listRes = await fetch(`${baseUrl}/api/students`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.count, 1);

    // GET by id
    const getRes = await fetch(`${baseUrl}/api/students/1`);
    assert.equal(getRes.status, 200);
    const getBody = await getRes.json();
    assert.equal(getBody.data.first_name, 'Aarav');

    // PUT replace
    const putRes = await fetch(`${baseUrl}/api/students/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roll_number: 'CS-2026-001',
        first_name: 'Aarav',
        last_name: 'Verma',
        email: 'aarav.verma@example.edu',
        department: 'Data Science',
        enrollment_year: 2026,
        gpa: 3.92,
        status: 'active',
      }),
    });
    assert.equal(putRes.status, 200);
    const putBody = await putRes.json();
    assert.equal(putBody.data.last_name, 'Verma');
    assert.equal(putBody.data.department, 'Data Science');

    // PATCH partial update
    const patchRes = await fetch(`${baseUrl}/api/students/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'graduated', gpa: 3.95 }),
    });
    assert.equal(patchRes.status, 200);
    const patchBody = await patchRes.json();
    assert.equal(patchBody.data.status, 'graduated');
    assert.equal(patchBody.data.gpa, 3.95);

    // DELETE
    const delRes = await fetch(`${baseUrl}/api/students/1`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    // GET after delete -> 404
    const afterDelRes = await fetch(`${baseUrl}/api/students/1`);
    assert.equal(afterDelRes.status, 404);
  });

  it('returns 400 on invalid input, invalid id, and malformed JSON', async () => {
    const badCreate = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roll_number: '',
        first_name: 'Maya',
        email: 'not-an-email',
        enrollment_year: '2026',
        gpa: 5.5,
      }),
    });
    assert.equal(badCreate.status, 400);
    const badCreateBody = await badCreate.json();
    assert.equal(badCreateBody.success, false);
    assert.ok(Array.isArray(badCreateBody.error.details));

    const badId = await fetch(`${baseUrl}/api/students/abc`);
    assert.equal(badId.status, 400);

    const emptyPatch = await fetch(`${baseUrl}/api/students/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(emptyPatch.status, 400);

    const malformedJson = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(malformedJson.status, 400);
  });

  it('returns 409 on duplicate email or roll_number', async () => {
    const student = {
      roll_number: 'ECE-2026-010',
      first_name: 'Priya',
      last_name: 'Nair',
      email: 'priya.nair@example.edu',
      department: 'Electronics',
      enrollment_year: 2026,
    };

    const first = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(student),
    });
    assert.equal(first.status, 201);

    const dupEmail = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...student, roll_number: 'ECE-2026-011' }),
    });
    assert.equal(dupEmail.status, 409);

    const dupRoll = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...student, email: 'other@example.edu' }),
    });
    assert.equal(dupRoll.status, 409);
  });

  it('returns 404 for unknown routes and non-existent student IDs', async () => {
    const unknownRoute = await fetch(`${baseUrl}/api/unknown`);
    assert.equal(unknownRoute.status, 404);

    const missingStudent = await fetch(`${baseUrl}/api/students/999`);
    assert.equal(missingStudent.status, 404);

    const missingDelete = await fetch(`${baseUrl}/api/students/999`, {
      method: 'DELETE',
    });
    assert.equal(missingDelete.status, 404);
  });

  it('returns 500 from centralized error handler on unexpected DB errors', async () => {
    const failingServer = await startTestServer(
      createInMemoryPool({ simulateDbFailure: true })
    );
    try {
      const res = await fetch(`${failingServer.baseUrl}/api/students`);
      assert.equal(res.status, 500);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.ok(body.error.message);
    } finally {
      await new Promise((resolve) => failingServer.server.close(resolve));
    }
  });
});
