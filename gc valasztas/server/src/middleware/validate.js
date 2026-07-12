const { ZodError } = require('zod');

// Validates and replaces req.body with the parsed (and coerced) result, so
// downstream handlers always receive typed, trusted input.
function validateBody(schema) {
  return (req, res, next) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return res.status(400).json({
          message: 'Érvénytelen bemeneti adatok.',
          errors: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
        });
      }
      next(err);
    }
  };
}

module.exports = { validateBody };
