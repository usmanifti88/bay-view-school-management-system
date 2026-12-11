import { ZodError } from 'zod';

export function asyncHandler(handler) {
  return function wrappedHandler(request, response, next) {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

export function parseBody(schema, body) {
  return schema.parse(body);
}

export function parsePagination(query) {
  const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize ?? '25', 10) || 25));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export function sendError(error, request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: 'validation_error',
      details: error.issues.map(({ path, message }) => ({
        path: path.join('.'),
        message
      }))
    });
    return;
  }

  const statusByCode = {
    '23505': 409,
    '23503': 409,
    '23514': 400,
    '22P02': 400,
    '42501': 403,
    P0002: 404
  };
  const status = statusByCode[error.code];

  if (status) {
    response.status(status).json({
      error: status === 403 ? 'forbidden' : 'request_rejected',
      message: error.message
    });
    return;
  }

  console.error('Unhandled API error:', {
    method: request.method,
    path: request.path,
    error
  });
  response.status(500).json({ error: 'internal_server_error' });
}
