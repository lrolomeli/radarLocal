const validate = (rules) => (req, res, next) => {
  const errors = [];
  const source = { ...req.body, ...req.params, ...req.query };

  for (const [field, checks] of Object.entries(rules)) {
    const value = source[field];

    if (checks.required && (value === undefined || value === null || value === "")) {
      errors.push(`${field} es requerido`);
      continue;
    }

    if (value === undefined || value === null) continue;

    if (checks.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors.push(`${field} no es un email valido`);
    }
    if (checks.type === "boolean" && typeof value !== "boolean") {
      errors.push(`${field} debe ser un valor booleano`);
    }
    if (checks.type === "number" && (typeof value !== "number" || isNaN(value))) {
      errors.push(`${field} debe ser un numero valido`);
    }
    if (checks.minLength && String(value).length < checks.minLength) {
      errors.push(`${field} debe tener al menos ${checks.minLength} caracteres`);
    }
    if (checks.maxLength && String(value).length > checks.maxLength) {
      errors.push(`${field} no puede exceder ${checks.maxLength} caracteres`);
    }
    if (checks.pattern && !checks.pattern.test(String(value))) {
      errors.push(`${field} tiene un formato invalido`);
    }
    if (checks.oneOf && !checks.oneOf.includes(value)) {
      errors.push(`${field} debe ser uno de: ${checks.oneOf.join(", ")}`);
    }
  }

  if (errors.length) return res.status(400).json({ errors });
  next();
};

const parsePagination = (req) => {
  let page = parseInt(req.query.page);
  let limit = parseInt(req.query.limit);
  if (isNaN(page) || page < 1) page = 1;
  if (isNaN(limit) || limit < 1) limit = 50;
  if (limit > 200) limit = 200;
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

export { validate, parsePagination };
export default { validate, parsePagination };
