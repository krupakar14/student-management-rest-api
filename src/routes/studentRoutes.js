import { Router } from 'express';
import defaultController from '../controllers/studentController.js';
import {
  validateCreateStudent,
  validatePatchStudent,
  validateReplaceStudent,
  validateStudentId,
} from '../middleware/validateStudent.js';

/**
 * Builds the Express router for `/api/students`.
 */
export function createStudentRouter(controller = defaultController) {
  const router = Router();

  router.post('/', validateCreateStudent, controller.createStudent);
  router.get('/', controller.getAllStudents);
  router.get('/:id', validateStudentId, controller.getStudentById);
  router.put(
    '/:id',
    validateStudentId,
    validateReplaceStudent,
    controller.replaceStudent
  );
  router.patch(
    '/:id',
    validateStudentId,
    validatePatchStudent,
    controller.updateStudent
  );
  router.delete('/:id', validateStudentId, controller.deleteStudent);

  return router;
}

export default createStudentRouter();
