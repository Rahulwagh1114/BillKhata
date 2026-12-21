export const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
    abortEarly: true,     // pehla error hi bhejo
    stripUnknown: true,   // extra fields hata do
  });

  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }

  req.body = value; // clean data (trim, lowercase apply ho chuka)
  next();
};