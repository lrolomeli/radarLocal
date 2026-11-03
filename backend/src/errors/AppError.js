class AppError extends Error {
  constructor(message, status = 500, code) {
    super(message);
    this.status = status;
    if (code) this.code = code;
  }
}

class UnauthorizedError extends AppError {
  constructor(message = "No autorizado", code) {
    super(message, 401, code);
  }
}

class ForbiddenError extends AppError {
  constructor(message = "Prohibido", code) {
    super(message, 403, code);
  }
}

class NotFoundError extends AppError {
  constructor(message = "No encontrado", code) {
    super(message, 404, code);
  }
}

class ConflictError extends AppError {
  constructor(message = "Conflicto", code) {
    super(message, 409, code);
  }
}

class ValidationError extends AppError {
  constructor(message = "Datos inválidos", code) {
    super(message, 400, code);
  }
}

class TooManyRequestsError extends AppError {
  constructor(message = "Demasiadas peticiones", code) {
    super(message, 429, code);
  }
}

export {
  AppError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ValidationError,
  TooManyRequestsError,
};
export default {
  AppError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ValidationError,
  TooManyRequestsError,
};