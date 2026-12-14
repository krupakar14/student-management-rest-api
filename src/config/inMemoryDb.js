const SAMPLE_STUDENTS = [
  ['CS-2026-001', 'Aarav', 'Sharma', 'aarav.sharma@university.edu', 'Computer Science', 2026, 3.85, 'active'],
  ['EC-2025-014', 'Priya', 'Nair', 'priya.nair@university.edu', 'Electronics', 2025, 3.72, 'active'],
  ['DS-2023-008', 'Rohan', 'Verma', 'rohan.verma@university.edu', 'Data Science', 2023, 3.91, 'graduated'],
];

/**
 * Minimal in-memory mock of a mysql2/promise Pool supporting the SQL statements
 * used by studentController. Enables running the API locally and executing
 * automated tests without a live MySQL server.
 *
 * @param {{ simulateDbFailure?: boolean, seed?: boolean }} [options]
 */
export function createInMemoryPool({ simulateDbFailure = false, seed = false } = {}) {
  let nextId = 1;
  const rows = [];

  if (seed) {
    const now = new Date().toISOString();
    for (const [
      roll_number,
      first_name,
      last_name,
      email,
      department,
      enrollment_year,
      gpa,
      status,
    ] of SAMPLE_STUDENTS) {
      rows.push({
        id: nextId++,
        roll_number,
        first_name,
        last_name,
        email,
        department,
        enrollment_year,
        gpa,
        status,
        created_at: now,
        updated_at: now,
      });
    }
  }

  function throwIfDuplicate(candidate, excludeId = null) {
    if (rows.some((r) => r.id !== excludeId && r.roll_number === candidate.roll_number)) {
      const err = new Error('Duplicate entry');
      err.code = 'ER_DUP_ENTRY';
      err.sqlMessage = `Duplicate entry '${candidate.roll_number}' for key 'students.uq_students_roll_number'`;
      throw err;
    }
    if (rows.some((r) => r.id !== excludeId && r.email === candidate.email)) {
      const err = new Error('Duplicate entry');
      err.code = 'ER_DUP_ENTRY';
      err.sqlMessage = `Duplicate entry '${candidate.email}' for key 'students.uq_students_email'`;
      throw err;
    }
  }

  return {
    async execute(sql, params = []) {
      if (simulateDbFailure) {
        throw new Error('Simulated database failure');
      }

      const normalized = sql.replace(/\s+/g, ' ').trim().toUpperCase();

      if (normalized.startsWith('INSERT INTO STUDENTS')) {
        const [
          roll_number,
          first_name,
          last_name,
          email,
          department,
          enrollment_year,
          gpa,
          status,
        ] = params;

        throwIfDuplicate({ roll_number, email });

        const now = new Date().toISOString();
        const record = {
          id: nextId++,
          roll_number,
          first_name,
          last_name,
          email,
          department,
          enrollment_year,
          gpa,
          status,
          created_at: now,
          updated_at: now,
        };
        rows.push(record);
        return [{ insertId: record.id, affectedRows: 1 }];
      }

      if (normalized.startsWith('SELECT') && normalized.includes('FROM STUDENTS WHERE ID = ?')) {
        const id = params[0];
        return [rows.filter((r) => r.id === id)];
      }

      if (normalized.startsWith('SELECT') && normalized.includes('FROM STUDENTS')) {
        let filtered = [...rows];
        if (normalized.includes('DEPARTMENT = ?') && normalized.includes('STATUS = ?')) {
          filtered = filtered.filter(
            (r) => r.department === params[0] && r.status === params[1]
          );
        } else if (normalized.includes('DEPARTMENT = ?')) {
          filtered = filtered.filter((r) => r.department === params[0]);
        } else if (normalized.includes('STATUS = ?')) {
          filtered = filtered.filter((r) => r.status === params[0]);
        }
        filtered.sort((a, b) => b.id - a.id);
        return [filtered];
      }

      if (normalized.startsWith('UPDATE STUDENTS SET')) {
        const id = params[params.length - 1];
        const student = rows.find((r) => r.id === id);
        if (!student) {
          return [{ affectedRows: 0 }];
        }

        const setPart = sql.match(/SET\s+(.+?)\s+WHERE/i)[1];
        const fields = setPart.split(',').map((part) => part.split('=')[0].trim());

        const candidate = { ...student };
        fields.forEach((field, idx) => {
          candidate[field] = params[idx];
        });

        throwIfDuplicate(candidate, id);

        Object.assign(student, candidate, { updated_at: new Date().toISOString() });
        return [{ affectedRows: 1 }];
      }

      if (normalized.startsWith('DELETE FROM STUDENTS WHERE ID = ?')) {
        const id = params[0];
        const idx = rows.findIndex((r) => r.id === id);
        if (idx === -1) {
          return [{ affectedRows: 0 }];
        }
        rows.splice(idx, 1);
        return [{ affectedRows: 1 }];
      }

      throw new Error(`Unhandled SQL in in-memory pool: ${sql}`);
    },

    async end() {
      rows.length = 0;
    },
  };
}
