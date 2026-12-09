import type { Request, RequestHandler } from 'express';

const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

// Cloudflare's tunnel over HTTP/2 forwards a request without a body (signing out, …) in chunks of
// unknown length, so chunks alone say nothing: a body has a length or a type. Chunks without a type
// stay unread, since express.json takes JSON only, and the route sees no body.
const hasBody = (req: Request) =>
  Number(req.get('content-length') ?? 0) > 0 ||
  (req.get('transfer-encoding') !== undefined && req.get('content-type') !== undefined);

export const requireJsonBody: RequestHandler = (req, res, next) => {
  if (METHODS_WITH_BODY.has(req.method) && hasBody(req) && !req.is('application/json')) {
    res.status(415).json({
      error: {
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Content-Type must be application/json',
      },
    });
    return;
  }

  next();
};
