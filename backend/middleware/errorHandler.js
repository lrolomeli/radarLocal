const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  // PostgreSQL error codes
  const pgCodes = {
    "23505": { status: 409, message: "Registro duplicado" },
    "23503": { status: 400, message: "Referencia invalida" },
    "23502": { status: 400, message: "Campo obligatorio faltante" },
    "22P02": { status: 400, message: "Valor invalido" },
  };
  if (pgCodes[err.code]) {
    return res.status(pgCodes[err.code].status).json({ error: pgCodes[err.code].message });
  }

  // JWT errors
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return res.status(401).json({ error: "Token invalido o expirado" });
  }

  // Multer errors
  if (err.name === "MulterError") {
    const messages = { LIMIT_FILE_SIZE: "El archivo excede el tamano maximo permitido" };
    return res.status(400).json({ error: messages[err.code] || "Error al subir archivo" });
  }

  // Custom status errors
  if (err.status && typeof err.status === "number" && err.status >= 400) {
    const message =
      err.status >= 500 && process.env.NODE_ENV !== "development"
        ? "Error interno del servidor"
        : err.message;
    return res
      .status(err.status)
      .json({ error: message, code: err.code, ...(err.details ? { details: err.details } : {}) });
  }

  // Unexpected errors
  console.error(`[${new Date().toISOString()}] Error interno:`, err.stack || err.message);
  const msg = process.env.NODE_ENV === "development" ? err.message : "Error interno del servidor";
  res.status(500).json({ error: msg });
};

export { errorHandler };
export default { errorHandler };
