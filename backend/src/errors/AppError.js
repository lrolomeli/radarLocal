class AppError extends Error {
  constructor(message, status = 500, code) {
    super(message);
    this.status = status;
    if (code) this.code = code;
  }
}

class UnauthorizedError extends AppError {
  constructor(message = "No autorizado") {
    super(message, 401);
  }
}

class ForbiddenError extends AppError {
  constructor(message = "Prohibido", code) {
    super(message, 403, code);
  }
}

class NotFoundError extends AppError {
  constructor(message = "No encontrado") {
    super(message, 404);
  }
}

class ConflictError extends AppError {
  constructor(message = "Conflicto") {
    super(message, 409);
  }
}

class ValidationError extends AppError {
  constructor(message = "Datos inválidos", code) {
    super(message, 400, code);
  }
}

class TooManyRequestsError extends AppError {
  constructor(message = "Demasiadas peticiones") {
    super(message, 429);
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