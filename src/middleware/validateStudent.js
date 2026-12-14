import { AppError } from './errorHandler.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_STATUSES = new Set(['active', 'inactive', 'graduated']);
const CURRENT_YEAR = new Date().getFullYear();

const REQUIRED_FIELDS = [
  'roll_number',
  'first_name',
  'last_name',
  'email',
  'department',
  'enrollment_year',
];

const ALL_UPDATABLE_FIELDS = [...REQUIRED_FIELDS, 'gpa', 'status'];

function validateNonEmptyString(value, fieldName, maxLength) {
  if (typeof value !== 'string') {
    return `${fieldName} must be a string.`;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return `${fieldName} cannot be empty.`;
  }
  if (trimmed.length > maxLength) {
    return `${fieldName} must be at most ${maxLength} characters.`;
  }
  return null;
}

/**
 * Field-level validation & normalization rules shared across POST, PUT, and PATCH.
 * Returns { error } or { value }.
 */
const FIELD_VALIDATORS = {
  roll_number(value) {
    const error = validateNonEmptyString(value, 'roll_number', 30);
    return error ? { error } : { value: value.trim().toUpperCase() };
  },
  first_name(value) {
    const error = validateNonEmptyString(value, 'first_name', 60);
    return error ? { error } : { value: value.trim() };
  },
  last_name(value) {
    const error = validateNonEmptyString(value, 'last_name', 60);
    return error ? { error } : { value: value.trim() };
  },
  email(value) {
    const error = validateNonEmptyString(value, 'email', 150);
    if (error) {
      return { error };
    }
    const normalized = value.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      return { error: 'email must be a valid email address.' };
    }
    return { value: normalized };
  },
  department(value) {
    const error = validateNonEmptyString(value, 'department', 100);
    return error ? { error } : { value: value.trim() };
  },
  enrollment_year(value) {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      return { error: 'enrollment_year must be an integer.' };
    }
    if (value < 1950 || value > CURRENT_YEAR + 1) {
      return {
        error: `enrollment_year must be between 1950 and ${CURRENT_YEAR + 1}.`,
      };
    }
    return { value };
  },
  gpa(value) {
    if (value === null) {
      return { value: null };
    }
    if (typeof value !== 'number' || Number.isNaN(value)) {
      return { error: 'gpa must be a number between 0.00 and 4.00, or null.' };
    }
    if (value < 0 || value > 4) {
      return { error: 'gpa must be between 0.00 and 4.00.' };
    }
    return { value: Number(value.toFixed(2)) };
  },
  status(value) {
    if (typeof value !== 'string' || !ALLOWED_STATUSES.has(value.trim())) {
      return {
        error: `status must be one of: ${Array.from(ALLOWED_STATUSES).join(', ')}.`,
      };
    }
    return { value: value.trim() };
  },
};

function ensurePlainObject(body) {
  return body !== null && typeof body === 'object' && !Array.isArray(body);
}

/**
 * Validates that route parameter `:id` is a positive integer.
 */
export function validateStudentId(req, _res, next) {
  const rawId = req.params.id;
  const parsedId = Number(rawId);
  if (!/^\d+$/.test(rawId) || !Number.isSafeInteger(parsedId) || parsedId <= 0) {
    return next(new AppError('Student id must be a positive integer.', 400));
  }
  req.studentId = parsedId;
  return next();
}

/**
 * Middleware factory for validating full student payloads (POST & PUT)
 * or partial payloads (PATCH).
 *
 * @param {{ partial: boolean }} options
 */
function buildStudentValidator({ partial }) {
  return function validateStudentPayload(req, _res, next) {
    if (!ensurePlainObject(req.body)) {
      return next(new AppError('Request body must be a JSON object.', 400));
    }

    const errors = [];
    const sanitized = {};
    const bodyKeys = Object.keys(req.body);

    const unknownFields = bodyKeys.filter(
      (key) => !ALL_UPDATABLE_FIELDS.includes(key)
    );
    for (const field of unknownFields) {
      errors.push({ field, message: `Unknown field: ${field}.` });
    }

    if (partial) {
      const presentFields = bodyKeys.filter((key) =>
        ALL_UPDATABLE_FIELDS.includes(key)
      );
      if (presentFields.length === 0 && unknownFields.length === 0) {
        return next(
          new AppError('Provide at least one valid field to update.', 400)
        );
      }
      for (const field of presentFields) {
        const result = FIELD_VALIDATORS[field](req.body[field]);
        if (result.error) {
          errors.push({ field, message: result.error });
        } else {
          sanitized[field] = result.value;
        }
      }
    } else {
      for (const field of REQUIRED_FIELDS) {
        if (req.body[field] === undefined || req.body[field] === null) {
          errors.push({ field, message: `${field} is required.` });
          continue;
        }
        const result = FIELD_VALIDATORS[field](req.body[field]);
        if (result.error) {
          errors.push({ field, message: result.error });
        } else {
          sanitized[field] = result.value;
        }
      }

      if (req.body.gpa !== undefined) {
        const gpaResult = FIELD_VALIDATORS.gpa(req.body.gpa);
        if (gpaResult.error) {
          errors.push({ field: 'gpa', message: gpaResult.error });
        } else {
          sanitized.gpa = gpaResult.value;
        }
      } else {
        sanitized.gpa = null;
      }

      if (req.body.status !== undefined) {
        const statusResult = FIELD_VALIDATORS.status(req.body.status);
        if (statusResult.error) {
          errors.push({ field: 'status', message: statusResult.error });
        } else {
          sanitized.status = statusResult.value;
        }
      } else {
        sanitized.status = 'active';
      }
    }

    if (errors.length > 0) {
      return next(new AppError('Validation failed.', 400, errors));
    }

    req.validatedData = sanitized;
    return next();
  };
}

export const validateCreateStudent = buildStudentValidator({ partial: false });
export const validateReplaceStudent = buildStudentValidator({ partial: false });
export const validatePatchStudent = buildStudentValidator({ partial: true });
