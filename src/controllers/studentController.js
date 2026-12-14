import pool from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';

const STUDENT_COLUMNS = `
  id,
  roll_number,
  first_name,
  last_name,
  email,
  department,
  enrollment_year,
  gpa,
  status,
  created_at,
  updated_at
`;

/**
 * Factory creating student route controllers bound to a MySQL pool.
 * Accepting `dbPool` as a parameter keeps production wired to the shared pool
 * while allowing isolated unit/integration tests with a mock pool.
 *
 * @param {import('mysql2/promise').Pool} [dbPool=pool]
 */
export function createStudentController(dbPool = pool) {
  async function findStudentByIdOrThrow(id) {
    const [rows] = await dbPool.execute(
      `SELECT ${STUDENT_COLUMNS} FROM students WHERE id = ?`,
      [id]
    );
    if (rows.length === 0) {
      throw new AppError(`Student with id ${id} was not found.`, 404);
    }
    return rows[0];
  }

  async function applyStudentUpdate(id, updates) {
    const fields = Object.keys(updates);
    const setClause = fields.map((field) => `${field} = ?`).join(', ');
    const values = [...fields.map((field) => updates[field]), id];

    const [result] = await dbPool.execute(
      `UPDATE students SET ${setClause} WHERE id = ?`,
      values
    );

    if (result.affectedRows === 0) {
      throw new AppError(`Student with id ${id} was not found.`, 404);
    }

    return findStudentByIdOrThrow(id);
  }

  return {
    /**
     * POST /api/students
     * Registers a new student and returns the created record (201).
     */
    async createStudent(req, res, next) {
      try {
        const {
          roll_number,
          first_name,
          last_name,
          email,
          department,
          enrollment_year,
          gpa,
          status,
        } = req.validatedData;

        const [result] = await dbPool.execute(
          `INSERT INTO students
            (roll_number, first_name, last_name, email, department, enrollment_year, gpa, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            roll_number,
            first_name,
            last_name,
            email,
            department,
            enrollment_year,
            gpa,
            status,
          ]
        );

        const createdStudent = await findStudentByIdOrThrow(result.insertId);
        return res.status(201).json({
          success: true,
          message: 'Student registered successfully.',
          data: createdStudent,
        });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * GET /api/students
     * Retrieves all students, with optional ?department= and ?status= filters.
     */
    async getAllStudents(req, res, next) {
      try {
        const conditions = [];
        const params = [];

        if (typeof req.query.department === 'string' && req.query.department.trim()) {
          conditions.push('department = ?');
          params.push(req.query.department.trim());
        }

        if (typeof req.query.status === 'string' && req.query.status.trim()) {
          conditions.push('status = ?');
          params.push(req.query.status.trim());
        }

        const whereClause =
          conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        const [rows] = await dbPool.execute(
          `SELECT ${STUDENT_COLUMNS} FROM students ${whereClause} ORDER BY id DESC`,
          params
        );

        return res.status(200).json({
          success: true,
          count: rows.length,
          data: rows,
        });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * GET /api/students/:id
     * Retrieves a single student by primary key id.
     */
    async getStudentById(req, res, next) {
      try {
        const student = await findStudentByIdOrThrow(req.studentId);
        return res.status(200).json({
          success: true,
          data: student,
        });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * PUT /api/students/:id
     * Replaces all mutable fields of an existing student.
     */
    async replaceStudent(req, res, next) {
      try {
        const updatedStudent = await applyStudentUpdate(
          req.studentId,
          req.validatedData
        );
        return res.status(200).json({
          success: true,
          message: 'Student updated successfully.',
          data: updatedStudent,
        });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * PATCH /api/students/:id
     * Partially updates one or more fields of an existing student.
     */
    async updateStudent(req, res, next) {
      try {
        const updatedStudent = await applyStudentUpdate(
          req.studentId,
          req.validatedData
        );
        return res.status(200).json({
          success: true,
          message: 'Student updated successfully.',
          data: updatedStudent,
        });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * DELETE /api/students/:id
     * Deletes a student record by id.
     */
    async deleteStudent(req, res, next) {
      try {
        const [result] = await dbPool.execute(
          'DELETE FROM students WHERE id = ?',
          [req.studentId]
        );

        if (result.affectedRows === 0) {
          throw new AppError(
            `Student with id ${req.studentId} was not found.`,
            404
          );
        }

        return res.status(200).json({
          success: true,
          message: 'Student deleted successfully.',
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}

export default createStudentController();
